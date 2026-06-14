from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, Field

class IncidentModel(BaseModel):
    id: Optional[str] = None
    camera_id: str
    session_id: str
    timestamp: datetime
    severity: str  # "low" | "high" | "critical"
    confidence_score: float
    snapshot_url: str  # base64 encoded string or local path
    keypoints: List[List[float]]  # 17 keypoints [[x, y, conf], ...]
    status: str = "new"  # "new" | "acknowledged" | "resolved"
    room_label: str
    duration_on_floor: float = 0.0

    class Config:
        populate_by_name = True

class CameraModel(BaseModel):
    id: Optional[str] = None
    camera_id: str
    room_label: str
    feed_type: str = "demo_loop"  # "demo_loop" | "live_stream"
    video_path: str
    is_active: bool = True
    created_at: datetime

    class Config:
        populate_by_name = True

class SessionModel(BaseModel):
    id: Optional[str] = None
    session_id: str
    camera_id: str
    started_at: datetime
    ended_at: Optional[datetime] = None
    total_frames: int = 0
    fall_count: int = 0
    status: str = "active"  # "active" | "ended"

    class Config:
        populate_by_name = True

class AlertModel(BaseModel):
    id: Optional[str] = None
    incident_id: str
    channel: str = "email"
    recipient: str
    sent_at: datetime
    delivered: bool
    error_message: Optional[str] = None

    class Config:
        populate_by_name = True
