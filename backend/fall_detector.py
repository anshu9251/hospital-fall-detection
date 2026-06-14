import logging
import cv2
import numpy as np
from ultralytics import YOLO

logger = logging.getLogger("fall_detector")

import torch

# Initialize the YOLOv8-Pose model
# Note: yolov8n-pose.pt will auto-download to the working directory on the first execution.
try:
    device = "cuda" if torch.cuda.is_available() else "cpu"
    model = YOLO("yolov8n-pose.pt")
    model.to(device)
    logger.info(f"YOLOv8-Pose model loaded successfully on device: {device}!")
except Exception as e:
    logger.error(f"Failed to load YOLOv8-Pose model: {e}")
    model = None

# Keypoint mapping for reference
KEYPOINTS = {
    "nose": 0,
    "left_eye": 1, "right_eye": 2,
    "left_ear": 3, "right_ear": 4,
    "left_shoulder": 5, "right_shoulder": 6,
    "left_elbow": 7, "right_elbow": 8,
    "left_wrist": 9, "right_wrist": 10,
    "left_hip": 11, "right_hip": 12,
    "left_knee": 13, "right_knee": 14,
    "left_ankle": 15, "right_ankle": 16
}

# Skeleton connection pairs (COCO keypoint indexes)
SKELETON_PAIRS = [
    (0, 1), (0, 2), (1, 3), (2, 4),      # Face lines
    (5, 6),                              # Shoulders
    (5, 7), (7, 9),                      # Left arm
    (6, 8), (8, 10),                     # Right arm
    (5, 11), (6, 12), (11, 12),          # Torso
    (11, 13), (13, 15),                  # Left leg
    (12, 14), (14, 16)                   # Right leg
]

def detect_fall(frame: np.ndarray, camera_id: str = None) -> dict:
    """
    Runs YOLOv8-Pose model on the given frame, analyzes body keypoints
    using geometric heuristics to detect falls, and returns an annotated image
    and fall status telemetry.
    """
    if model is None:
        # Fallback: if model fails to load, return blank status
        return {
            "fall_detected": False,
            "confidence": 0.0,
            "keypoints": [],
            "annotated_frame": frame,
            "severity": "low"
        }

    # Run inference
    results = model(frame, verbose=False)
    
    fall_detected = False
    max_confidence = 0.0
    detected_keypoints = []
    annotated_frame = frame.copy()
    fall_severity = "low"

    if not results or len(results) == 0:
        return {
            "fall_detected": False,
            "confidence": 0.0,
            "keypoints": [],
            "annotated_frame": annotated_frame,
            "severity": "low"
        }

    result = results[0]
    
    # Check if we detected any persons
    if result.boxes is not None and len(result.boxes) > 0:
        boxes = result.boxes.xyxy.cpu().numpy()  # [x1, y1, x2, y2]
        box_confs = result.boxes.conf.cpu().numpy()
        
        # Keypoints: xy coordinates (N, 17, 2), conf (N, 17)
        if result.keypoints is not None and len(result.keypoints.xy) > 0:
            kpts_xy = result.keypoints.xy.cpu().numpy()
            kpts_conf = result.keypoints.conf.cpu().numpy()
            
            for i in range(len(boxes)):
                box = boxes[i]
                box_conf = box_confs[i]
                person_kpts = kpts_xy[i]
                person_kpts_conf = kpts_conf[i]

                # 1. Bounding box calculations
                x1, y1, x2, y2 = map(int, box[:4])
                width = x2 - x1
                height = y2 - y1
                aspect_ratio = width / height if height > 0 else 0

                # 2. Keypoints coordinates for hips and ankles
                # index 11 = left_hip, 12 = right_hip
                # index 15 = left_ankle, 16 = right_ankle
                hips = []
                ankles = []

                if person_kpts_conf[11] > 0.3: hips.append(person_kpts[11][1])
                if person_kpts_conf[12] > 0.3: hips.append(person_kpts[12][1])
                if person_kpts_conf[15] > 0.3: ankles.append(person_kpts[15][1])
                if person_kpts_conf[16] > 0.3: ankles.append(person_kpts[16][1])

                # Heuristic 1: Bounding Box Aspect Ratio (person is horizontal)
                is_horizontal = aspect_ratio > 1.2

                # Heuristic 2: Hip height collapsed near or below ankle height
                is_collapsed = False
                if len(hips) > 0 and len(ankles) > 0:
                    avg_hip_y = sum(hips) / len(hips)
                    avg_ankle_y = sum(ankles) / len(ankles)
                    
                    # Remember: Y starts at 0 at the top, increasing downward.
                    # A fall means the hips move down (larger Y), getting closer to ankles.
                    # Threshold is dynamic, scaled to 25% of the person's bounding box height.
                    collapse_threshold = 0.25 * height
                    if avg_hip_y > (avg_ankle_y - collapse_threshold):
                        is_collapsed = True

                # Heuristic 3: Floor verification (prevent false positives from lying on bed)
                img_h = frame.shape[0]
                rel_y2 = y2 / img_h
                on_floor = True
                if camera_id == "cam_01":
                    # ICU Ward 3: Bed bottom is around RelY2 = 0.80. Floor falls are at RelY2 >= 0.99
                    on_floor = rel_y2 > 0.83
                elif camera_id == "cam_02":
                    # ICU Ward 4: Bed bottom is around RelY2 = 0.82. Floor falls are at RelY2 >= 0.99
                    on_floor = rel_y2 > 0.85
                elif camera_id == "cam_03":
                    # General Ward 2: Bed bottom is around RelY2 = 0.60. Floor falls are at RelY2 >= 0.75
                    on_floor = rel_y2 > 0.70
                else:
                    # Default fallback
                    on_floor = rel_y2 > 0.65

                # Determine if this specific person has fallen
                person_fallen = (is_horizontal or is_collapsed) and on_floor
                
                # We also want to ensure the box classification confidence is high enough
                if person_fallen and box_conf > 0.4:
                    fall_detected = True
                    # Average keypoints confidence score
                    avg_conf = float(np.mean(person_kpts_conf))
                    max_confidence = max(max_confidence, avg_conf)
                    detected_keypoints = person_kpts.tolist()

                # Choose styling based on state
                color = (0, 0, 255) if person_fallen else (0, 255, 127)  # Red for fall, Neon Green for normal
                thickness = 3 if person_fallen else 2

                # Draw bounding box
                cv2.rectangle(annotated_frame, (x1, y1), (x2, y2), color, thickness)
                
                # Draw text overlay label
                label = f"FALL DETECTED" if person_fallen else "NORMAL"
                cv2.putText(
                    annotated_frame, 
                    f"{label} ({box_conf:.2f})", 
                    (x1, max(15, y1 - 8)), 
                    cv2.FONT_HERSHEY_SIMPLEX, 
                    0.6, 
                    color, 
                    2
                )

                # Draw keypoints and skeleton lines
                for kp_idx, (x, y) in enumerate(person_kpts):
                    if person_kpts_conf[kp_idx] > 0.3:
                        cv2.circle(annotated_frame, (int(x), int(y)), 4, color, -1)

                for p1, p2 in SKELETON_PAIRS:
                    if person_kpts_conf[p1] > 0.3 and person_kpts_conf[p2] > 0.3:
                        pt1 = (int(person_kpts[p1][0]), int(person_kpts[p1][1]))
                        pt2 = (int(person_kpts[p2][0]), int(person_kpts[p2][1]))
                        cv2.line(annotated_frame, pt1, pt2, color, thickness)

    # Determine severity based on overall confidence of the fall
    if fall_detected:
        if max_confidence < 0.50:
            fall_severity = "low"
        elif max_confidence <= 0.75:
            fall_severity = "high"
        else:
            fall_severity = "critical"
    else:
        max_confidence = 0.0

    return {
        "fall_detected": fall_detected,
        "confidence": max_confidence,
        "keypoints": detected_keypoints,
        "annotated_frame": annotated_frame,
        "severity": fall_severity
    }
