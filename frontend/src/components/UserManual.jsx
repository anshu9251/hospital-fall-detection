import React, { useState } from 'react';
import { 
  BookOpen, Cpu, ShieldAlert, Layers, Activity, 
  Mail, Database, Terminal, AlertCircle, ArrowRight
} from 'lucide-react';

export function UserManual() {
  const [activeSubTab, setActiveSubTab] = useState('overview');

  const subTabs = [
    { id: 'overview', label: 'System Overview', icon: BookOpen },
    { id: 'yolo', label: 'AI Core (YOLOv8-Pose)', icon: Cpu },
    { id: 'heuristics', label: 'Fall Logic & Math', icon: Activity },
    { id: 'infrastructure', label: 'Database & Alerts', icon: Layers }
  ];

  return (
    <div className="glass-panel p-6 rounded-2xl border border-zinc-800 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-zinc-900">
        <div>
          <h2 className="text-lg font-black tracking-tight text-white flex items-center gap-2">
            📖 Operational Handbook & AI Calibration Manual
          </h2>
          <p className="text-xs text-zinc-400">
            A comprehensive guide to PatientGuard AI algorithms, infrastructure configurations, and warning heuristics.
          </p>
        </div>
        <span className="px-3 py-1 rounded-full bg-brand-500/10 border border-brand-500/25 text-[10px] font-bold text-brand-400 uppercase tracking-wider">
          v1.0.0 Stable
        </span>
      </div>

      {/* Tab Selectors */}
      <div className="flex flex-wrap gap-2 border-b border-zinc-900/50 pb-3">
        {subTabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveSubTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all border ${
                isActive 
                  ? 'bg-brand-500/10 border-brand-500/30 text-brand-400 font-black' 
                  : 'bg-zinc-900/40 border-zinc-800/40 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/60'
              }`}
            >
              <Icon className={`w-4 h-4 ${isActive ? 'text-brand-500' : 'text-zinc-500'}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Content Display Area */}
      <div className="space-y-6 min-h-[400px]">
        
        {/* TAB 1: SYSTEM OVERVIEW */}
        {activeSubTab === 'overview' && (
          <div className="space-y-6 animate-fade-in">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-zinc-900/30 border border-zinc-800/50 space-y-2">
                <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center text-emerald-400">
                  <Activity className="w-4 h-4" />
                </div>
                <h4 className="text-xs font-bold text-zinc-200 uppercase tracking-wider">Real-time Telemetry</h4>
                <p className="text-[11px] text-zinc-500 leading-relaxed">
                  FastAPI streams annotated camera frames at 30 FPS over high-speed WebSocket protocol pipelines directly to the client dashboard.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-zinc-900/30 border border-zinc-800/50 space-y-2">
                <div className="w-8 h-8 rounded-lg bg-brand-500/10 flex items-center justify-center text-brand-400">
                  <Cpu className="w-4 h-4" />
                </div>
                <h4 className="text-xs font-bold text-zinc-200 uppercase tracking-wider">Edge AI Inference</h4>
                <p className="text-[11px] text-zinc-500 leading-relaxed">
                  Integrates Ultralytics YOLOv8-Pose neural networks on incoming frames to detect body skeletons and extract 17 keypoint nodes.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-zinc-900/30 border border-zinc-800/50 space-y-2">
                <div className="w-8 h-8 rounded-lg bg-rose-500/10 flex items-center justify-center text-rose-400">
                  <ShieldAlert className="w-4 h-4" />
                </div>
                <h4 className="text-xs font-bold text-zinc-200 uppercase tracking-wider">Automated Dispatch</h4>
                <p className="text-[11px] text-zinc-500 leading-relaxed">
                  Triggers high-priority notifications using SendGrid SDK services combined with geometric debouncer rules to prevent warning clusters.
                </p>
              </div>
            </div>

            {/* AI Generated Video Notice Box */}
            <div className="p-4 rounded-xl bg-brand-500/5 border border-brand-500/20 space-y-2">
              <h3 className="text-xs font-bold text-brand-400 uppercase tracking-wider flex items-center gap-2">
                <Cpu className="w-4 h-4 text-brand-500 animate-pulse" />
                System Calibration Notice: AI-Generated Video Feeds
              </h3>
              <p className="text-[11px] text-zinc-400 leading-relaxed">
                To guarantee strict medical patient privacy, legal compliance, and safety standards, this diagnostic system is configured to loop **AI-synthesized video simulations** (generated via Google Gemini & Veo neural models). These feeds simulate real patient behaviors, ward settings, and public hallway crowds, enabling comprehensive pose heuristic testing and YOLOv8-pose model calibrations without compromising real-world medical data.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-zinc-900/20 border border-zinc-900 space-y-3">
              <h3 className="text-xs font-bold text-zinc-300 uppercase tracking-wider flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-brand-500" />
                Quick-Start User Instructions
              </h3>
              <ul className="space-y-2 text-xs text-zinc-400">
                <li className="flex gap-2">
                  <ArrowRight className="w-3.5 h-3.5 mt-0.5 text-brand-500 shrink-0" />
                  <span>Use the <strong>Active Source Selector</strong> in the top-right header to select different camera feeds: Ward 3, Ward 4 (Simulated), or Ward 2 (Simulated).</span>
                </li>
                <li className="flex gap-2">
                  <ArrowRight className="w-3.5 h-3.5 mt-0.5 text-brand-500 shrink-0" />
                  <span>Click **Pause Feed** in the video player or hover bar to temporarily freeze the visual stream and suspend backend processing.</span>
                </li>
                <li className="flex gap-2">
                  <ArrowRight className="w-3.5 h-3.5 mt-0.5 text-brand-500 shrink-0" />
                  <span>When a fall occurs, a high-priority red alert panel appears. Click **Action Required** or the magnifying glass icon to inspect the incident details, see pose coordinates, and check alert mail delivery state.</span>
                </li>
                <li className="flex gap-2">
                  <ArrowRight className="w-3.5 h-3.5 mt-0.5 text-brand-500 shrink-0" />
                  <span>Update the workflow status by marking incidents as **Acknowledge** or **Resolved** inside the Telemetry modal to audit completion rates.</span>
                </li>
              </ul>
            </div>
          </div>
        )}

        {/* TAB 2: YOLOv8-POSE AI CORE */}
        {activeSubTab === 'yolo' && (
          <div className="space-y-6 animate-fade-in text-xs text-zinc-400">
            <div className="space-y-2">
              <h3 className="text-sm font-bold text-zinc-200">How the YOLOv8-Pose Network Operates</h3>
              <p className="leading-relaxed">
                The AI model utilizes the <strong>YOLOv8n-pose</strong> pre-trained neural network (Ultralytics) to analyze incoming base64 video frames. Unlike typical bounding box detectors, pose networks localize and track specific joint keypoints. This allows us to observe patient orientation, posture, and movement characteristics dynamically.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
              <div className="space-y-3">
                <h4 className="text-xs font-bold text-zinc-300 uppercase tracking-wider">COCO Pose Keypoint Index Reference</h4>
                <div className="bg-zinc-950 p-4 rounded-xl border border-zinc-900 font-mono text-[10px] grid grid-cols-2 gap-2 text-zinc-400">
                  <div>0: Nose</div>
                  <div>9: Left Elbow</div>
                  <div>1: Left Eye</div>
                  <div>10: Right Elbow</div>
                  <div>2: Right Eye</div>
                  <div>11: Left Hip</div>
                  <div>3: Left Ear</div>
                  <div>12: Right Hip</div>
                  <div>4: Right Ear</div>
                  <div>13: Left Knee</div>
                  <div>5: Left Shoulder</div>
                  <div>14: Right Knee</div>
                  <div>6: Right Shoulder</div>
                  <div>15: Left Ankle</div>
                  <div>7: Left Wrist</div>
                  <div>16: Right Ankle</div>
                  <div className="col-span-2 text-brand-500 font-bold border-t border-zinc-900 pt-1 mt-1">Total keypoints tracked: 17 coordinates</div>
                </div>
              </div>

              <div className="space-y-3">
                <h4 className="text-xs font-bold text-zinc-300 uppercase tracking-wider">Frame Overlays & Rendering</h4>
                <ul className="space-y-2 leading-relaxed">
                  <li className="flex gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
                    <span><strong>Green Skeleton Mapping</strong>: Rendered when the patient is upright, sitting, or walking normally. Indicates safe operational bounds.</span>
                  </li>
                  <li className="flex gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-rose-500 mt-1.5 shrink-0" />
                    <span><strong>Red Bounding Box + Threat Alert</strong>: Triggered when horizontal orientation thresholds are breached, changing skeleton color to bright red.</span>
                  </li>
                  <li className="flex gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-brand-500 mt-1.5 shrink-0" />
                    <span><strong>Dynamic Centroid Calculation</strong>: Averages hip and shoulder coordinate nodes to calculate the center of gravity relative to ward floor bounds.</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: FALL LOGIC & GEOMETRIC MATH */}
        {activeSubTab === 'heuristics' && (
          <div className="space-y-6 animate-fade-in text-xs text-zinc-400">
            <div className="space-y-2">
              <h3 className="text-sm font-bold text-zinc-200">The Geometric Fall Detection Heuristic</h3>
              <p className="leading-relaxed">
                Rather than relying on simple bounding-box centroids (which can trigger false positives when bending down), our heuristic compares body orientation ratios and vertical height changes.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="p-4 rounded-xl bg-zinc-950 border border-zinc-900 space-y-4">
                <h4 className="text-xs font-bold text-zinc-300 uppercase tracking-wider flex items-center gap-1.5">
                  <Terminal className="w-4 h-4 text-brand-500" />
                  <span>Mathematical Trigger Conditions</span>
                </h4>
                
                <div className="space-y-3">
                  <div>
                    <span className="text-[10px] text-zinc-500 uppercase tracking-widest font-mono">1. Bounding Box Aspect Ratio (AR)</span>
                    <p className="font-mono text-zinc-200 text-xs mt-1 bg-zinc-900 p-2 rounded">
                      AR = Width / Height &gt; 1.25
                    </p>
                    <p className="text-[10px] text-zinc-500 mt-1">
                      Upright humans have AR &lt; 0.8. A horizontal falling posture causes the width to exceed height.
                    </p>
                  </div>

                  <div>
                    <span className="text-[10px] text-zinc-500 uppercase tracking-widest font-mono">2. Vertical Elevation Shrinkage (VES)</span>
                    <p className="font-mono text-zinc-200 text-xs mt-1 bg-zinc-900 p-2 rounded">
                      VES = (Hip_y + Shoulder_y) / 2
                    </p>
                    <p className="text-[10px] text-zinc-500 mt-1">
                      Tracks vertical position. A sudden downward spike of this average coordinate indicates rapid floor contact.
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-4 leading-relaxed">
                <div className="p-4 rounded-xl bg-rose-950/20 border border-rose-500/20 space-y-2">
                  <h4 className="font-bold text-rose-300">Trigger Threshold Calibrations</h4>
                  <p className="text-[11px] text-rose-400">
                    If the bounding box aspect ratio exceeds <strong>1.25</strong> and the vertical distance of the center of gravity to the baseline floor level shrinks below <strong>30%</strong> of the normal height range, a fall incident is registered.
                  </p>
                </div>

                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-zinc-300 uppercase tracking-wider">Debounce Logic</h4>
                  <p className="text-[11px]">
                    To prevent single-frame glitches or false alarms (such as standard movements blocking camera visibility), the fall must persist for at least <strong>5 consecutive frames</strong> (~160ms) before a database record is created.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: DATABASE CORE & ALERT DISPATCH */}
        {activeSubTab === 'infrastructure' && (
          <div className="space-y-6 animate-fade-in text-xs text-zinc-400">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              
              {/* Database Column */}
              <div className="space-y-4">
                <h3 className="text-sm font-bold text-zinc-200 flex items-center gap-2">
                  <Database className="w-4 h-4 text-sky-400" />
                  <span>Adaptive Fail-Safe Storage</span>
                </h3>
                <p className="leading-relaxed">
                  The system integrates a redundant dual-database strategy to guarantee operational reliability in medical cleanrooms:
                </p>
                <ul className="space-y-2">
                  <li className="flex gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-zinc-700 mt-1.5 shrink-0" />
                    <span><strong>MongoDB Atlas Core</strong>: Default production database. Records schema models for `incidents`, `cameras`, `sessions`, and `alerts` asynchronously using the motor driver.</span>
                  </li>
                  <li className="flex gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-brand-500 mt-1.5 shrink-0" />
                    <span><strong>In-Memory Database Fallback</strong>: Activates if the MongoDB URL fails connection checks. Supports mock CRUD operations, sorting, pagination, and stats aggregate values, keeping the app 100% stable.</span>
                  </li>
                </ul>
              </div>

              {/* Alerting Column */}
              <div className="space-y-4">
                <h3 className="text-sm font-bold text-zinc-200 flex items-center gap-2">
                  <Mail className="w-4 h-4 text-rose-400" />
                  <span>SendGrid Notification Engine</span>
                </h3>
                <p className="leading-relaxed">
                  Upon fall registration, the Alert dispatch system triggers high-urgency notifications:
                </p>
                <div className="p-3 bg-zinc-950 border border-zinc-900 rounded-xl space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-zinc-500 uppercase tracking-widest font-mono">Alert Debounce Parameter</span>
                    <span className="text-xs text-zinc-300 font-bold">3.0 seconds</span>
                  </div>
                  <p className="text-[10px] text-zinc-500 leading-relaxed">
                    Prevents sending duplicate notification clusters when multiple frames capture the same falling patient incident.
                  </p>
                </div>
                <p className="text-[11px]">
                  Dispatched emails contain the exact room label, incident timestamp, YOLO confidence telemetry score, and an attached Base64 image snapshot of the annotated frame.
                </p>
              </div>

            </div>
          </div>
        )}

      </div>
    </div>
  );
}

export default UserManual;
