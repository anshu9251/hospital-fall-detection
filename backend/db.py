import logging
from datetime import datetime
from typing import Optional, List, Dict, Any
from bson import ObjectId
from motor.motor_asyncio import AsyncIOMotorClient
from config import settings

# Setup logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("db")

class DatabaseManager:
    def __init__(self):
        self.is_mock = True
        self.client = None
        self.db = None
        
        # In-memory storage for fallback mode
        self._incidents: Dict[str, Dict[str, Any]] = {}
        self._cameras: Dict[str, Dict[str, Any]] = {}
        self._sessions: Dict[str, Dict[str, Any]] = {}
        self._alerts: Dict[str, Dict[str, Any]] = {}

        if settings.MONGODB_URL:
            try:
                # Use a short timeout so it doesn't hang forever if connection string is invalid
                self.client = AsyncIOMotorClient(
                    settings.MONGODB_URL, 
                    serverSelectionTimeoutMS=5000
                )
                self.db = self.client[settings.DB_NAME]
                self.is_mock = False
                logger.info("Successfully connected to MongoDB Atlas!")
            except Exception as e:
                logger.error(f"Failed to connect to MongoDB, falling back to In-Memory DB. Error: {e}")
                self.is_mock = True
        else:
            logger.warning("MONGODB_URL not set in environment. Running with In-Memory Mock Database!")

    def _clean_doc(self, doc: Optional[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
        if not doc:
            return None
        cleaned = dict(doc)
        if "_id" in cleaned:
            cleaned["id"] = str(cleaned["_id"])
            del cleaned["_id"]
        return cleaned

    # Cameras API
    async def get_cameras(self) -> List[Dict[str, Any]]:
        if not self.is_mock:
            try:
                cursor = self.db.cameras.find({})
                docs = await cursor.to_list(length=100)
                return [self._clean_doc(d) for d in docs]
            except Exception as e:
                logger.error(f"MongoDB error in get_cameras: {e}. Falling back to in-memory.")
        return [dict(c) for c in self._cameras.values()]

    async def get_camera(self, camera_id: str) -> Optional[Dict[str, Any]]:
        if not self.is_mock:
            try:
                d = await self.db.cameras.find_one({"camera_id": camera_id})
                return self._clean_doc(d)
            except Exception as e:
                logger.error(f"MongoDB error in get_camera: {e}. Falling back to in-memory.")
        return self._cameras.get(camera_id)

    async def upsert_camera(self, camera_id: str, camera_dict: Dict[str, Any]) -> None:
        if not self.is_mock:
            try:
                await self.db.cameras.update_one(
                    {"camera_id": camera_id},
                    {"$set": camera_dict},
                    upsert=True
                )
                return
            except Exception as e:
                logger.error(f"MongoDB error in upsert_camera: {e}. Falling back to in-memory.")
        
        camera_dict["camera_id"] = camera_id
        if "created_at" not in camera_dict:
            camera_dict["created_at"] = datetime.utcnow()
        self._cameras[camera_id] = camera_dict

    # Incidents API
    async def create_incident(self, incident_dict: Dict[str, Any]) -> str:
        # Create a copy so we do not mutate parameters
        doc = dict(incident_dict)
        if "timestamp" not in doc:
            doc["timestamp"] = datetime.utcnow()

        if not self.is_mock:
            try:
                res = await self.db.incidents.insert_one(doc)
                return str(res.inserted_id)
            except Exception as e:
                logger.error(f"MongoDB error in create_incident: {e}. Falling back to in-memory.")
        
        inc_id = str(ObjectId())
        doc["id"] = inc_id
        self._incidents[inc_id] = doc
        return inc_id

    async def get_incidents(self, page: int = 1, limit: int = 10, severity: Optional[str] = None) -> List[Dict[str, Any]]:
        skip = (page - 1) * limit
        query = {}
        if severity:
            query["severity"] = severity

        if not self.is_mock:
            try:
                cursor = self.db.incidents.find(query).sort("timestamp", -1).skip(skip).limit(limit)
                docs = await cursor.to_list(length=limit)
                return [self._clean_doc(d) for d in docs]
            except Exception as e:
                logger.error(f"MongoDB error in get_incidents: {e}. Falling back to in-memory.")
        
        # In-memory implementation of filter, sort and pagination
        filtered = [
            d for d in self._incidents.values()
            if not severity or d.get("severity") == severity
        ]
        
        def get_timestamp(x: Dict[str, Any]) -> datetime:
            ts = x.get("timestamp")
            if isinstance(ts, str):
                try:
                    return datetime.fromisoformat(ts.replace("Z", "+00:00"))
                except ValueError:
                    return datetime.utcnow()
            return ts or datetime.utcnow()

        filtered.sort(key=get_timestamp, reverse=True)
        paginated = filtered[skip:skip + limit]
        return [dict(d) for d in paginated]

    async def get_incident(self, incident_id: str) -> Optional[Dict[str, Any]]:
        if not self.is_mock:
            try:
                d = await self.db.incidents.find_one({"_id": ObjectId(incident_id)})
                return self._clean_doc(d)
            except Exception:
                try:
                    # Fallback if ID is a standard string format rather than ObjectId
                    d = await self.db.incidents.find_one({"_id": incident_id})
                    return self._clean_doc(d)
                except Exception as e:
                    logger.error(f"MongoDB error in get_incident: {e}. Falling back to in-memory.")
        return self._incidents.get(incident_id)

    async def update_incident(self, incident_id: str, update_dict: Dict[str, Any]) -> None:
        if not self.is_mock:
            try:
                try:
                    await self.db.incidents.update_one(
                        {"_id": ObjectId(incident_id)},
                        {"$set": update_dict}
                    )
                except Exception:
                    await self.db.incidents.update_one(
                        {"_id": incident_id},
                        {"$set": update_dict}
                    )
                return
            except Exception as e:
                logger.error(f"MongoDB error in update_incident: {e}. Falling back to in-memory.")
        
        if incident_id in self._incidents:
            self._incidents[incident_id].update(update_dict)

    async def count_incidents(self, severity: Optional[str] = None) -> int:
        query = {}
        if severity:
            query["severity"] = severity

        if not self.is_mock:
            try:
                return await self.db.incidents.count_documents(query)
            except Exception as e:
                logger.error(f"MongoDB error in count_incidents: {e}. Falling back to in-memory.")
        
        return len([
            d for d in self._incidents.values()
            if not severity or d.get("severity") == severity
        ])

    # Sessions API
    async def create_session(self, session_dict: Dict[str, Any]) -> str:
        doc = dict(session_dict)
        if "started_at" not in doc:
            doc["started_at"] = datetime.utcnow()
        sess_id = doc.get("session_id") or str(ObjectId())
        doc["session_id"] = sess_id

        if not self.is_mock:
            try:
                await self.db.sessions.insert_one(doc)
                return sess_id
            except Exception as e:
                logger.error(f"MongoDB error in create_session: {e}. Falling back to in-memory.")
        
        self._sessions[sess_id] = doc
        return sess_id

    async def get_session(self, session_id: str) -> Optional[Dict[str, Any]]:
        if not self.is_mock:
            try:
                d = await self.db.sessions.find_one({"session_id": session_id})
                return self._clean_doc(d)
            except Exception as e:
                logger.error(f"MongoDB error in get_session: {e}. Falling back to in-memory.")
        return self._sessions.get(session_id)

    async def get_sessions(self, limit: int = 50) -> List[Dict[str, Any]]:
        if not self.is_mock:
            try:
                cursor = self.db.sessions.find({}).sort("started_at", -1).limit(limit)
                docs = await cursor.to_list(length=limit)
                return [self._clean_doc(d) for d in docs]
            except Exception as e:
                logger.error(f"MongoDB error in get_sessions: {e}. Falling back to in-memory.")
        
        sessions_list = list(self._sessions.values())
        
        def get_start_time(x: Dict[str, Any]) -> datetime:
            st = x.get("started_at")
            if isinstance(st, str):
                try:
                    return datetime.fromisoformat(st.replace("Z", "+00:00"))
                except ValueError:
                    return datetime.utcnow()
            return st or datetime.utcnow()

        sessions_list.sort(key=get_start_time, reverse=True)
        return [dict(s) for s in sessions_list[:limit]]

    async def update_session(self, session_id: str, update_dict: Dict[str, Any]) -> None:
        if not self.is_mock:
            try:
                await self.db.sessions.update_one(
                    {"session_id": session_id},
                    {"$set": update_dict}
                )
                return
            except Exception as e:
                logger.error(f"MongoDB error in update_session: {e}. Falling back to in-memory.")
        
        if session_id in self._sessions:
            self._sessions[session_id].update(update_dict)

    # Alerts API
    async def create_alert(self, alert_dict: Dict[str, Any]) -> str:
        doc = dict(alert_dict)
        if "sent_at" not in doc:
            doc["sent_at"] = datetime.utcnow()

        if not self.is_mock:
            try:
                res = await self.db.alerts.insert_one(doc)
                return str(res.inserted_id)
            except Exception as e:
                logger.error(f"MongoDB error in create_alert: {e}. Falling back to in-memory.")
        
        alert_id = str(ObjectId())
        doc["id"] = alert_id
        self._alerts[alert_id] = doc
        return alert_id

    async def get_alerts_for_incident(self, incident_id: str) -> List[Dict[str, Any]]:
        if not self.is_mock:
            try:
                cursor = self.db.alerts.find({"incident_id": incident_id})
                docs = await cursor.to_list(length=100)
                return [self._clean_doc(d) for d in docs]
            except Exception as e:
                logger.error(f"MongoDB error in get_alerts_for_incident: {e}. Falling back to in-memory.")
        return [
            dict(a) for a in self._alerts.values()
            if a.get("incident_id") == incident_id
        ]

    # Aggregated Stats
    async def get_global_stats(self) -> Dict[str, Any]:
        if not self.is_mock:
            try:
                total_falls = await self.db.incidents.count_documents({})
                active_sessions = await self.db.sessions.count_documents({"status": "active"})
                pipeline = [
                    {"$group": {"_id": None, "avg_conf": {"$avg": "$confidence_score"}}}
                ]
                cursor = self.db.incidents.aggregate(pipeline)
                res = await cursor.to_list(length=1)
                avg_conf = res[0]["avg_conf"] if res else 0.0
                return {
                    "total_falls": total_falls,
                    "active_sessions": active_sessions,
                    "avg_confidence": float(avg_conf) if avg_conf else 0.0
                }
            except Exception as e:
                logger.error(f"MongoDB error in get_global_stats: {e}. Falling back to in-memory.")

        # In-memory implementation
        total_falls = len(self._incidents)
        active_sessions = len([s for s in self._sessions.values() if s.get("status") == "active"])
        avg_conf = 0.0
        if total_falls > 0:
            avg_conf = sum([i.get("confidence_score", 0.0) for i in self._incidents.values()]) / total_falls
        return {
            "total_falls": total_falls,
            "active_sessions": active_sessions,
            "avg_confidence": avg_conf
        }

db_manager = DatabaseManager()
