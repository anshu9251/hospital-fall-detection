import uuid
import time
import cv2
import base64
import logging
import asyncio
from datetime import datetime
from fastapi import WebSocket, WebSocketDisconnect
from db import db_manager
from fall_detector import detect_fall
from video_stream import frame_generator
from config import settings
from alert import send_fall_alert

logger = logging.getLogger("websocket_manager")

class WebSocketConnectionManager:
    def __init__(self):
        # Maps camera_id -> set of active session_ids
        self.camera_sessions = {}
        # Maps session_id -> camera_id
        self.session_cameras = {}
        # Maps session_id -> WebSocket connection
        self.session_connections = {}
        # Maps camera_id -> asyncio.Task background worker
        self.camera_workers = {}

    async def connect(self, websocket: WebSocket, camera_id: str) -> str:
        """
        Accepts the WebSocket connection, generates a unique session ID,
        saves the active session to routing tables, and starts a background
        camera processing task if none exists.
        """
        await websocket.accept()
        session_id = str(uuid.uuid4())
        
        # Save session routing info
        self.session_connections[session_id] = websocket
        self.session_cameras[session_id] = camera_id
        if camera_id not in self.camera_sessions:
            self.camera_sessions[camera_id] = set()
        self.camera_sessions[camera_id].add(session_id)
        
        # Log session start in MongoDB/In-Memory
        now = datetime.utcnow()
        session_doc = {
            "session_id": session_id,
            "camera_id": camera_id,
            "started_at": now,
            "ended_at": None,
            "total_frames": 0,
            "fall_count": 0,
            "status": "active"
        }
        await db_manager.create_session(session_doc)
        logger.info(f"WebSocket connected. Created session {session_id} for camera {camera_id}")
        
        # Start camera background task if it is not running
        if camera_id not in self.camera_workers:
            self.camera_workers[camera_id] = asyncio.create_task(self.run_camera_worker(camera_id))
            
        return session_id

    async def disconnect(self, session_id: str) -> None:
        """
        Removes the connection references and updates session status in the database.
        The camera background worker will automatically terminate if all viewers leave.
        """
        camera_id = self.session_cameras.get(session_id)
        
        # Remove connection references
        if session_id in self.session_connections:
            del self.session_connections[session_id]
        if session_id in self.session_cameras:
            del self.session_cameras[session_id]
        if camera_id and camera_id in self.camera_sessions:
            self.camera_sessions[camera_id].discard(session_id)
            if not self.camera_sessions[camera_id]:
                del self.camera_sessions[camera_id]
                # Background worker will notice the empty sessions set and stop itself

        now = datetime.utcnow()
        await db_manager.update_session(session_id, {
            "ended_at": now,
            "status": "ended"
        })
        logger.info(f"WebSocket disconnected. Ended session {session_id}")

    async def broadcast_to_camera(self, camera_id: str, message: dict) -> None:
        """
        Pushes a JSON payload to all WebSockets active on a specific camera.
        """
        sessions = self.camera_sessions.get(camera_id, set())
        if not sessions:
            return
            
        disconnected_sessions = []
        for sess_id in list(sessions):
            ws = self.session_connections.get(sess_id)
            if ws:
                try:
                    await ws.send_json(message)
                except Exception:
                    # Session connection is broken/closed
                    disconnected_sessions.append(sess_id)
                    
        for sess_id in disconnected_sessions:
            await self.disconnect(sess_id)

    async def run_camera_worker(self, camera_id: str) -> None:
        """
        Background worker task that runs exactly once per camera.
        Reads, runs YOLOv8-pose inference, checks falls, logs incidents,
        and broadcasts annotated frames to all connected listeners.
        """
        logger.info(f"Starting background camera worker task for camera: {camera_id}")
        camera = await db_manager.get_camera(camera_id)
        if not camera:
            # Auto-register camera info
            await db_manager.upsert_camera(camera_id, {
                "room_label": settings.ROOM_LABEL if camera_id == settings.CAMERA_ID else f"Room {camera_id.split('_')[-1]}",
                "feed_type": "demo_loop",
                "video_path": settings.VIDEO_PATH,
                "is_active": True,
                "created_at": datetime.utcnow()
            })
            camera = await db_manager.get_camera(camera_id)

        video_path = camera.get("video_path", settings.VIDEO_PATH)
        room_label = camera.get("room_label", settings.ROOM_LABEL)
        
        # Instantiate the generator
        generator = frame_generator(video_path)
        
        frame_count = 0
        fall_count = 0
        fall_start_time = None
        current_incident_id = None
        
        try:
            while True:
                # If there are no active sessions listening to this camera, stop the worker
                sessions = self.camera_sessions.get(camera_id, set())
                if not sessions:
                    logger.info(f"No active viewers for camera {camera_id}. Stopping worker task.")
                    break
                    
                loop_start = time.time()
                
                # Fetch next frame
                try:
                    frame = next(generator)
                except StopIteration:
                    # Reset generator if stopped
                    generator = frame_generator(video_path)
                    frame = next(generator)
                
                frame_count += 1
                
                # Run YOLO fall detector
                result = detect_fall(frame, camera_id=camera_id)
                
                # Compress annotated frame to JPG
                annotated_frame = result["annotated_frame"]
                ret, buffer = cv2.imencode('.jpg', annotated_frame, [cv2.IMWRITE_JPEG_QUALITY, 70])
                if not ret:
                    logger.error("Failed to encode frame to JPEG format.")
                    continue
                
                base64_image = base64.b64encode(buffer).decode('utf-8')
                
                fall_detected = result["fall_detected"]
                confidence = result["confidence"]
                keypoints = result["keypoints"]
                severity = result["severity"]
                
                now_str = datetime.utcnow().isoformat() + "Z"
                
                # Sync session stats to DB (every 60 frames ~2 seconds)
                if frame_count % 60 == 0:
                    for sess_id in list(sessions):
                        await db_manager.update_session(sess_id, {
                            "total_frames": frame_count,
                            "fall_count": fall_count
                        })
                
                # Fall Detection Heuristics & Logging
                if fall_detected:
                    if fall_start_time is None:
                        # Fall is newly detected
                        fall_start_time = time.time()
                        fall_count += 1
                        
                        # Create new Incident document
                        incident_doc = {
                            "camera_id": camera_id,
                            "session_id": list(sessions)[0] if sessions else "system",
                            "timestamp": datetime.utcnow(),
                            "severity": severity,
                            "confidence_score": confidence,
                            "snapshot_url": "",  # Filled asynchronously
                            "keypoints": keypoints,
                            "status": "new",
                            "room_label": room_label,
                            "duration_on_floor": 0.0
                        }
                        current_incident_id = await db_manager.create_incident(incident_doc)
                        
                        # Broadcast instant alert event payload to frontend
                        alert_payload = {
                            "type": "fall_alert",
                            "data": {
                                "incident_id": current_incident_id,
                                "severity": severity,
                                "confidence": confidence,
                                "timestamp": now_str,
                                "room_label": room_label,
                                "snapshot_url": f"data:image/jpeg;base64,{base64_image}"
                            }
                        }
                        await self.broadcast_to_camera(camera_id, alert_payload)
                        
                        # Trigger async notification & snapshot updates
                        asyncio.create_task(
                            send_fall_alert(
                                camera_id=camera_id,
                                incident_id=current_incident_id,
                                severity=severity,
                                confidence=confidence,
                                room_label=room_label,
                                frame_jpeg=buffer.tobytes()
                            )
                        )
                        logger.info(f"New fall detected! Created incident: {current_incident_id}")
                    else:
                        # Fall is ongoing, update duration
                        duration = time.time() - fall_start_time
                        if frame_count % 10 == 0 and current_incident_id:
                            await db_manager.update_incident(current_incident_id, {
                                "duration_on_floor": round(duration, 2)
                            })
                else:
                    # No fall detected in this frame
                    if fall_start_time is not None:
                        # Person recovered - finalize fall incident
                        duration = time.time() - fall_start_time
                        if current_incident_id:
                            await db_manager.update_incident(current_incident_id, {
                                "duration_on_floor": round(duration, 2)
                            })
                        logger.info(f"Person recovered from fall in incident {current_incident_id}. Duration: {duration:.2f}s")
                        
                        # Reset tracking variables
                        fall_start_time = None
                        current_incident_id = None

                # Broadcast frame payload to all clients
                frame_payload = {
                    "type": "frame",
                    "data": {
                        "image": base64_image,
                        "fall_detected": fall_detected,
                        "confidence": confidence,
                        "keypoints": keypoints,
                        "timestamp": now_str,
                        "session_id": "broadcast",
                        "frame_count": frame_count
                    }
                }
                await self.broadcast_to_camera(camera_id, frame_payload)
                
                # Throttle connection sending to match ~30 FPS limit (33ms interval)
                elapsed = time.time() - loop_start
                sleep_time = max(0.001, 0.033 - elapsed)
                await asyncio.sleep(sleep_time)

        except Exception as e:
            logger.error(f"Error streaming video in background worker for {camera_id}: {e}")
        finally:
            # If worker stops while person is on floor, finalize the duration
            if fall_start_time is not None and current_incident_id is not None:
                duration = time.time() - fall_start_time
                await db_manager.update_incident(current_incident_id, {
                    "duration_on_floor": round(duration, 2)
                })
            if camera_id in self.camera_workers:
                del self.camera_workers[camera_id]

    async def stream_video(self, websocket: WebSocket, camera_id: str, session_id: str) -> None:
        """
        Keeps the connection alive. The actual frame stream is pushed
        by the background run_camera_worker loop task.
        """
        try:
            while True:
                # Wait for any message from the client to detect if they close the connection
                await websocket.receive_text()
        except WebSocketDisconnect:
            # Let the connection manager disconnect
            raise

websocket_manager = WebSocketConnectionManager()
