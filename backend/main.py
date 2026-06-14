import time
import logging
from datetime import datetime
from typing import Optional
from fastapi import FastAPI, WebSocket, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from config import settings
from db import db_manager
from websocket_manager import websocket_manager

# Setup logger
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("main")

# Track server startup time for uptime metric
START_TIME = time.time()

app = FastAPI(
    title="Hospital Patient Fall Detection System",
    description="Real-time Pose Estimation & Fall Alerts REST + WebSocket API",
    version="1.0.0"
)

# CORS configuration
origins = settings.cors_origins_list
if not origins:
    origins = ["*"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Request schema for status changes
class UpdateStatusRequest(BaseModel):
    status: str = Field(..., description="The status of the incident: 'new', 'acknowledged', or 'resolved'")

@app.on_event("startup")
async def startup_event():
    """
    On startup, verify DB connections and register standard default cameras in the database.
    """
    logger.info("Initializing Hospital Patient Fall Detection Service...")
    
    # Register default cameras
    default_cameras = [
        {"camera_id": "cam_01", "room_label": "ICU Ward 3", "feed_type": "demo_loop", "video_path": settings.VIDEO_PATH_CAM01, "is_active": True},
        {"camera_id": "cam_02", "room_label": "ICU Ward 4 (Simulated)", "feed_type": "demo_loop", "video_path": settings.VIDEO_PATH_CAM02, "is_active": True},
        {"camera_id": "cam_03", "room_label": "General Ward 2 (Simulated)", "feed_type": "demo_loop", "video_path": settings.VIDEO_PATH_CAM03, "is_active": True}
    ]
    
    for cam in default_cameras:
        await db_manager.upsert_camera(cam["camera_id"], {
            **cam,
            "created_at": datetime.utcnow()
        })
        logger.info(f"Registered/updated camera: {cam['camera_id']} ({cam['room_label']}) -> {cam['video_path']}")

@app.get("/")
async def health_check():
    """
    Service health check endpoint.
    """
    return {
        "status": "healthy",
        "timestamp": datetime.utcnow().isoformat() + "Z",
        "database": "mock" if db_manager.is_mock else "mongodb",
        "version": "1.0.0"
    }

@app.get("/api/cameras")
async def get_cameras():
    """
    Retrieves the list of registered cameras.
    """
    cameras = await db_manager.get_cameras()
    return cameras

@app.get("/api/incidents")
async def get_incidents(
    page: int = Query(1, ge=1, description="Page number"),
    limit: int = Query(10, ge=1, le=100, description="Items per page"),
    severity: Optional[str] = Query(None, description="Filter by severity ('low', 'high', 'critical')")
):
    """
    Returns a paginated list of logged fall incidents.
    """
    incidents = await db_manager.get_incidents(page=page, limit=limit, severity=severity)
    total = await db_manager.count_incidents(severity=severity)
    return {
        "incidents": incidents,
        "page": page,
        "limit": limit,
        "total": total
    }

@app.get("/api/incidents/{incident_id}")
async def get_incident(incident_id: str):
    """
    Retrieve details for a specific incident by ID.
    """
    incident = await db_manager.get_incident(incident_id)
    if not incident:
        raise HTTPException(status_code=404, detail=f"Incident with ID {incident_id} not found.")
    
    alerts = await db_manager.get_alerts_for_incident(incident_id)
    return {
        "incident": incident,
        "alerts": alerts
    }

@app.patch("/api/incidents/{incident_id}")
async def update_incident_status(incident_id: str, payload: UpdateStatusRequest):
    """
    Updates the status of a logged incident. Valid statuses: 'new', 'acknowledged', 'resolved'.
    """
    status = payload.status.lower()
    if status not in ["new", "acknowledged", "resolved"]:
        raise HTTPException(status_code=400, detail="Invalid status value. Use 'new', 'acknowledged', or 'resolved'")
    
    incident = await db_manager.get_incident(incident_id)
    if not incident:
        raise HTTPException(status_code=404, detail=f"Incident with ID {incident_id} not found.")
    
    await db_manager.update_incident(incident_id, {"status": status})
    return {
        "status": "success",
        "message": f"Incident {incident_id} status updated to {status}"
    }

@app.get("/api/sessions")
async def get_sessions(limit: int = Query(20, ge=1, le=100)):
    """
    Returns active or historic camera stream WebSocket sessions.
    """
    sessions = await db_manager.get_sessions(limit=limit)
    return sessions

@app.get("/api/stats")
async def get_stats():
    """
    Aggregates global system statistics (total falls, uptime, average confidence, DB status).
    """
    db_stats = await db_manager.get_global_stats()
    uptime_seconds = int(time.time() - START_TIME)
    
    return {
        "total_falls": db_stats["total_falls"],
        "active_sessions": db_stats["active_sessions"],
        "avg_confidence": round(db_stats["avg_confidence"], 2),
        "uptime_seconds": uptime_seconds,
        "database_type": "in_memory_mock" if db_manager.is_mock else "mongodb_atlas"
    }

@app.websocket("/ws/{camera_id}")
async def websocket_endpoint(websocket: WebSocket, camera_id: str):
    """
    WebSocket streaming endpoint. Pushes processed video frames and fall warning triggers.
    """
    session_id = await websocket_manager.connect(websocket, camera_id)
    try:
        await websocket_manager.stream_video(websocket, camera_id, session_id)
    except Exception as e:
        logger.error(f"WebSocket session closed due to exception: {e}")
    finally:
        await websocket_manager.disconnect(session_id)
