# Hospital Patient Fall Detection System 🏥 AI-Powered Safety Surveillance

This is a production-ready, full-stack Hospital Patient Fall Detection System designed for real-time body skeleton analysis. The system uses **YOLOv8-Pose** to extract human keypoints from live video streams, processes posture orientations via geometric heuristics, logs occurrences to MongoDB, dispatches email notifications via SendGrid, and showcases telemetry feeds on a responsive React+Vite dark-mode dashboard.

---

## 🛠️ Tech Stack

| Layer | Technologies |
|---|---|
| **AI/ML Inference** | YOLOv8n-pose (Ultralytics), OpenCV (cv2) |
| **Backend API** | FastAPI, WebSockets, asyncio, Pydantic |
| **Database** | MongoDB Atlas (Motor async driver) / Automatic In-Memory fallback |
| **Alert Service** | SendGrid API (email notification dispatch) / Mock console logger |
| **Frontend UI** | React v18, Vite, Tailwind CSS v3, Recharts, Lucide Icons |
| **Deployment** | Docker & Docker Compose, Railway (Backend), Vercel (Frontend) |

---

## 📐 Architecture Diagram

```mermaid
graph TD
    A[Demo Video Feed / Camera] -->|cv2.VideoCapture| B(FastAPI Frame Pipeline)
    B -->|YOLOv8n-pose Inference| C{Fall Logic Algorithm}
    C -->|Normal State| D[Draw Green Skeleton]
    C -->|Fall Detected| E[Draw Red Box + Trigger Alerts]
    E -->|Motor Async Driver| F[(MongoDB Atlas / In-Memory Mock)]
    E -->|SendGrid SDK| G[Email Dispatcher]
    
    B -->|Base64 JPEG Frame @ 30FPS| H[WebSocket Connection /ws/cam_01]
    H -->|ws://| I[React Dashboard VideoFeed]
    E -->|WebSocket Push Event| J[React Dashboard AlertFeed]
    F -->|REST API Endpoint /api/incidents| K[React Dashboard IncidentLog]
```

---

## ⚡ Key Highlights
1. **Adaptive Database Fail-Safe**: If `MONGODB_URL` is not provided or fails to connect, the system automatically falls back to an **Asynchronous In-Memory Database** that supports full CRUD, pagination, sorting, and stats calculation.
2. **Dynamic Alert Debounce**: Implements a 3-second debounce per camera, preventing duplicate notification clusters from being fired during active fall states.
3. **Skeleton Visual Overlays**: Skeletons are drawn dynamically (Green for normal, Red for fall detected) and overlaid directly on the high-quality JPEG stream.
4. **Calculated Frame Telemetry**: Calculates exact frame rates (FPS) on the client side using a rolling 15-frame timestamp average.

---

## 🚀 Local Quickstart (via Docker Compose)

The easiest way to run the entire system is using Docker Compose:

1. Clone this repository and navigate to the project root.
2. Build and start the containers:
   ```bash
   docker-compose up --build
   ```
3. Open your browser and go to **`http://localhost:5173`** to access the React dashboard. The API will be running on `http://localhost:8000`.

---

## 💻 Manual Setup & Local Running

If you wish to run the backend and frontend separately outside of Docker:

### 1. Backend Setup
1. Move to the `backend/` directory:
   ```bash
   cd backend
   ```
2. Create and activate a python virtual environment:
   ```bash
   python -m venv venv
   # On Windows:
   venv\Scripts\activate
   # On macOS/Linux:
   source venv/bin/activate
   ```
3. Install package requirements:
   ```bash
   pip install -r requirements.txt
   ```
4. Configure environment flags inside `backend/.env` (modify variables if connecting to live database clusters or SendGrid):
   ```
   MONGODB_URL=
   DB_NAME=fall_detection
   SENDGRID_API_KEY=
   ALERT_EMAIL=admin@example.com
   ```
5. Start the FastAPI server:
   ```bash
   uvicorn main:app --reload --host 127.0.0.1 --port 8000
   ```

### 2. Frontend Setup
1. Move to the `frontend/` directory:
   ```bash
   cd ../frontend
   ```
2. Install npm dependencies:
   ```bash
   npm install
   ```
3. Run the Vite developer server:
   ```bash
   npm run dev
   ```
4. Access the client UI at **`http://localhost:5173`**.

---

## ☁️ Production Deployment

### 1. Backend Deployment (Railway)
1. Link your GitHub repository to **Railway**.
2. Create a new service from the repository, pointing to the root path of the project.
3. In the service Settings, set the **Root Directory** to `backend/`. Railway will auto-detect the `Dockerfile` and build it.
4. In the **Variables** tab, add the environment variables from `backend/.env`. Ensure you provide a secure database connection in `MONGODB_URL`.
5. Railway will deploy and output a public URL (e.g. `https://your-backend.up.railway.app`).

### 2. Frontend Deployment (Vercel)
1. Link your GitHub repository to **Vercel**.
2. Select the repository and configure the build settings:
   - **Framework Preset**: Vite
   - **Root Directory**: `frontend/`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
3. Add Environment Variables:
   - `VITE_API_URL` = `https://your-backend.up.railway.app` (Your Railway backend HTTPS URL)
   - `VITE_WS_URL` = `wss://your-backend.up.railway.app` (Your Railway backend WebSocket URL)
4. Trigger the deploy. Vercel will output a live URL (e.g. `https://your-dashboard.vercel.app`).
5. (Optional) Update `CORS_ORIGINS` in your Railway backend settings to include your Vercel URL to avoid CORS errors.

---

## 📄 Database Collections Schema

### `incidents`
Records detailed metrics on detected falls.
```json
{
  "_id": "ObjectId",
  "camera_id": "str",
  "session_id": "str",
  "timestamp": "datetime",
  "severity": "str",
  "confidence_score": "float",
  "snapshot_url": "str",
  "keypoints": "list",
  "status": "str",
  "room_label": "str",
  "duration_on_floor": "float"
}
```

### `cameras`
Stores registration logs for monitoring sources.
```json
{
  "_id": "ObjectId",
  "camera_id": "str",
  "room_label": "str",
  "feed_type": "str",
  "video_path": "str",
  "is_active": "bool",
  "created_at": "datetime"
}
```

### `sessions`
Logs durations and details for active WebSocket streams.
```json
{
  "_id": "ObjectId",
  "session_id": "str",
  "camera_id": "str",
  "started_at": "datetime",
  "ended_at": "datetime",
  "total_frames": "int",
  "fall_count": "int",
  "status": "str"
}
```

### `alerts`
Audits dispatch deliveries from the notification engine.
```json
{
  "_id": "ObjectId",
  "incident_id": "str",
  "channel": "str",
  "recipient": "str",
  "sent_at": "datetime",
  "delivered": "bool",
  "error_message": "str"
}
```
