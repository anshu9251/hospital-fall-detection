import os
import time
import logging
import cv2
import numpy as np

logger = logging.getLogger("video_stream")

def frame_generator(video_path: str):
    """
    Infinitely generates frames from a video path.
    Resets to the beginning when the video ends.
    If the video file is not found or fails to open, yields a synthetic test screen
    to keep the WebSocket and pipeline running gracefully.
    """
    # Safety Check: check if file exists
    if not os.path.exists(video_path):
        logger.error(f"Video file not found at: {video_path}. Using synthetic fallback feed.")
        cap = None
    else:
        cap = cv2.VideoCapture(video_path)
        if not cap.isOpened():
            logger.error(f"Failed to open video file at: {video_path}. Using synthetic fallback feed.")
            cap = None
        else:
            logger.info(f"Successfully loaded video stream: {video_path}")

    # Synthetic simulation variables
    frame_w, frame_h = 640, 480
    synthetic_frame_count = 0
    simulated_fall_trigger = 0

    # Timing variables for real-time video sync
    start_time = None
    fps = 30.0
    total_frames = 1
    if cap is not None and cap.isOpened():
        fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
        total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT)) or 1

    while True:
        if cap is not None and cap.isOpened():
            if start_time is None:
                start_time = time.time()
            
            # Calculate target frame based on elapsed real time
            elapsed = time.time() - start_time
            target_frame = int(elapsed * fps)
            
            if target_frame >= total_frames:
                # Video ended, loop back to the start
                cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
                start_time = time.time()
                target_frame = 0
            else:
                cap.set(cv2.CAP_PROP_POS_FRAMES, target_frame)
                
            ret, frame = cap.read()
            if not ret:
                cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
                start_time = time.time()
                ret, frame = cap.read()
                if not ret:
                    yield np.zeros((frame_h, frame_w, 3), dtype=np.uint8)
                    continue
            
            yield frame
        else:
            # Generate a synthetic fallback frame
            # Black frame
            frame = np.zeros((frame_h, frame_w, 3), dtype=np.uint8)
            synthetic_frame_count += 1
            
            # Draw grid lines for visual interest
            for x in range(0, frame_w, 40):
                cv2.line(frame, (x, 0), (x, frame_h), (30, 30, 30), 1)
            for y in range(0, frame_h, 40):
                cv2.line(frame, (0, y), (frame_w, y), (30, 30, 30), 1)

            # Draw camera overlay details
            cv2.putText(frame, "SIMULATED LIVE CAMERA", (20, 40), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 255, 255), 2)
            cv2.putText(frame, f"System Time: {time.strftime('%H:%M:%S')}", (20, 70), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (200, 200, 200), 1)
            cv2.putText(frame, "Warning: assets/demo_fall.mp4 not loaded", (20, 100), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 165, 255), 1)
            
            # Simulate a "patient" (circle) moving around and falling
            # Circle moves horizontally, then collapses vertically every 15 seconds (450 frames @ 30fps)
            sim_cycle = 450
            cycle_frame = synthetic_frame_count % sim_cycle
            
            if cycle_frame < 300:
                # Standing/Walking phase: circle is tall
                px = int(150 + 300 * (cycle_frame / 300))
                py = int(240 + 20 * np.sin(cycle_frame * 0.1))
                # Draw standing skeleton shape
                cv2.ellipse(frame, (px, py), (30, 70), 0, 0, 360, (0, 255, 127), 2) # Green standing
                cv2.circle(frame, (px, py - 90), 15, (0, 255, 127), -1) # Head
                cv2.putText(frame, "Patient State: Ambulated", (px - 70, py + 95), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 255, 127), 1)
            else:
                # Fall phase: circle collapsed to floor
                px = 450
                py = 380
                # Draw fallen skeleton shape
                cv2.ellipse(frame, (px, py), (70, 20), 0, 0, 360, (0, 0, 255), 3) # Red fallen
                cv2.circle(frame, (px - 85, py), 15, (0, 0, 255), -1) # Head
                cv2.putText(frame, "PATIENT FALLEN", (px - 50, py - 40), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (0, 0, 255), 2)
            
            # Limit generator speed to ~30 FPS to avoid eating 100% CPU
            time.sleep(0.033)
            yield frame
