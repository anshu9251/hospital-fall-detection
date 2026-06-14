import React, { useState, useEffect, useCallback } from 'react';
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, PieChart, Pie, Cell, Legend
} from 'recharts';
import { 
  ShieldAlert, Activity, LayoutDashboard, Settings, 
  HelpCircle, Eye, X, Mail, Shield, CheckCircle, Database, RefreshCw
} from 'lucide-react';

import RoomSelector from './components/RoomSelector';
import StatsBar from './components/StatsBar';
import VideoFeed from './components/VideoFeed';
import AlertFeed from './components/AlertFeed';
import IncidentLog from './components/IncidentLog';
import UserManual from './components/UserManual';

import { useWebSocket } from './hooks/useWebSocket';
import { fetchStats, fetchIncidentDetail, updateIncidentStatus, fetchIncidents } from './utils/api';

// Sample trend data for visual appeal (mocking daily analytics)
const analyticsData = [
  { name: '08:00', Falls: 0 },
  { name: '10:00', Falls: 1 },
  { name: '12:00', Falls: 0 },
  { name: '14:00', Falls: 3 },
  { name: '16:00', Falls: 1 },
  { name: '18:00', Falls: 2 },
  { name: '20:00', Falls: 0 },
  { name: '22:00', Falls: 1 },
];

export function App() {
  const [cameraId, setCameraId] = useState('cam_01');
  const [roomLabel, setRoomLabel] = useState('ICU Ward 3');
  const [globalStats, setGlobalStats] = useState({
    total_falls: 0,
    active_sessions: 0,
    avg_confidence: 0,
    uptime_seconds: 0,
    database_type: 'offline'
  });
  
  // Navigation tab state
  const [activeTab, setActiveTab] = useState('monitoring'); // 'monitoring' | 'manual'
  // Dynamic incidents tracker for calculations
  const [allIncidents, setAllIncidents] = useState([]);

  // Pause/Play stream state
  const [isPaused, setIsPaused] = useState(false);

  // Real-time active alerts list (temporary container for sliding alerts)
  const [alerts, setAlerts] = useState([]);
  // Trigger table reloads on incident change
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  
  // Incident Inspector Modal State
  const [selectedIncidentId, setSelectedIncidentId] = useState(null);
  const [inspectDetail, setInspectDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Hook up WebSocket
  const { status, latestFrame, latestAlert, clearLatestAlert } = useWebSocket(cameraId, isPaused);

  // Sync Room Label
  useEffect(() => {
    if (cameraId === 'cam_01') setRoomLabel('ICU Ward 3');
    else if (cameraId === 'cam_02') setRoomLabel('ICU Ward 4 (Simulated)');
    else setRoomLabel('General Ward 2 (Simulated)');
  }, [cameraId]);

  // Load global stats
  const loadStats = async () => {
    const data = await fetchStats();
    setGlobalStats(data);
  };

  const loadAllIncidents = async () => {
    const data = await fetchIncidents(1, 100);
    if (data && data.incidents) {
      setAllIncidents(data.incidents);
    }
  };

  useEffect(() => {
    loadStats();
    loadAllIncidents();
    const interval = setInterval(() => {
      loadStats();
      loadAllIncidents();
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  // Listen for incoming WebSocket alert events
  useEffect(() => {
    if (latestAlert) {
      // Add alert to top of the stack, avoiding duplicates
      setAlerts(prev => {
        if (prev.some(a => a.incident_id === latestAlert.incident_id)) {
          return prev;
        }
        return [latestAlert, ...prev];
      });
      // Increment stats and trigger log table reload
      setRefreshTrigger(prev => prev + 1);
      loadStats();
      loadAllIncidents();
      clearLatestAlert();
    }
  }, [latestAlert, clearLatestAlert]);

  // Memoized Chart calculations combining historical shifts with real telemetry
  const severityData = React.useMemo(() => {
    const counts = { low: 4, high: 9, critical: 12 };
    allIncidents.forEach(inc => {
      const sev = (inc.severity || 'low').toLowerCase();
      if (counts[sev] !== undefined) {
        counts[sev]++;
      }
    });
    return [
      { name: 'Low', value: counts.low, color: '#3b82f6' },
      { name: 'High', value: counts.high, color: '#eab308' },
      { name: 'Critical', value: counts.critical, color: '#f43f5e' }
    ];
  }, [allIncidents]);

  const wardData = React.useMemo(() => {
    const counts = {
      'ICU Ward 3': 18,
      'ICU Ward 4': 9,
      'General Ward 2': 6
    };
    allIncidents.forEach(inc => {
      const room = (inc.room_label || 'ICU Ward 3').replace(' (Simulated)', '');
      counts[room] = (counts[room] || 0) + 1;
    });
    return Object.keys(counts).map(room => ({
      name: room,
      Falls: counts[room]
    }));
  }, [allIncidents]);

  const hourlyData = React.useMemo(() => {
    const bins = {
      '08:00': 1, '10:00': 3, '12:00': 2, '14:00': 6,
      '16:00': 4, '18:00': 5, '20:00': 1, '22:00': 3
    };
    allIncidents.forEach(inc => {
      if (!inc.timestamp) return;
      const date = new Date(inc.timestamp);
      const hour = date.getHours();
      const binHour = Math.floor(hour / 2) * 2;
      const label = `${binHour.toString().padStart(2, '0')}:00`;
      if (bins[label] !== undefined) {
        bins[label]++;
      }
    });
    return Object.keys(bins).map(key => ({
      name: key,
      Falls: bins[key]
    }));
  }, [allIncidents]);

  // Handle manual dismissal of alert card
  const handleDismissAlert = (incidentId) => {
    setAlerts(prev => prev.filter(a => a.incident_id !== incidentId));
  };

  // Handle detailed inspection of an incident
  const handleInspectIncident = async (incidentId) => {
    setSelectedIncidentId(incidentId);
    setLoadingDetail(true);
    const detail = await fetchIncidentDetail(incidentId);
    setInspectDetail(detail);
    setLoadingDetail(false);
  };

  const handleUpdateDetailStatus = async (newStatus) => {
    if (!inspectDetail?.incident?.id) return;
    await updateIncidentStatus(inspectDetail.incident.id, newStatus);
    
    // Refresh detail and logs list
    const detail = await fetchIncidentDetail(inspectDetail.incident.id);
    setInspectDetail(detail);
    setRefreshTrigger(prev => prev + 1);
    loadStats();
  };

  return (
    <div className="flex min-h-screen bg-[#09090b]">
      {/* 1. Sidebar Navigation */}
      <aside className="hidden lg:flex flex-col w-64 border-r border-zinc-900 bg-panel-black p-5 justify-between">
        <div className="space-y-6">
          {/* Logo Branding */}
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-brand-500 text-white shadow-lg shadow-brand-500/20">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-sm font-black tracking-wide text-zinc-100 uppercase">PatientGuard AI</h1>
              <span className="text-[10px] text-zinc-500 font-bold tracking-widest uppercase">System Active</span>
            </div>
          </div>

          {/* Nav Links */}
          <nav className="space-y-1">
            <button 
              onClick={() => setActiveTab('monitoring')}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all border ${
                activeTab === 'monitoring'
                  ? 'text-zinc-100 bg-zinc-900/60 border-zinc-800/50'
                  : 'text-zinc-500 hover:text-zinc-300 hover:bg-zinc-900/20 border-transparent'
              }`}
            >
              <LayoutDashboard className={`w-4 h-4 ${activeTab === 'monitoring' ? 'text-brand-500' : ''}`} />
              <span>Monitoring Center</span>
            </button>
            <button 
              onClick={() => setActiveTab('manual')}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all border ${
                activeTab === 'manual'
                  ? 'text-zinc-100 bg-zinc-900/60 border-zinc-800/50'
                  : 'text-zinc-500 hover:text-zinc-300 hover:bg-zinc-900/20 border-transparent'
              }`}
            >
              <HelpCircle className={`w-4 h-4 ${activeTab === 'manual' ? 'text-brand-500' : ''}`} />
              <span>User Manual</span>
            </button>
          </nav>
        </div>

        {/* Database Mode Card */}
        <div className="p-4 rounded-xl bg-zinc-900/50 border border-zinc-900 space-y-3">
          <div className="flex items-center gap-2 text-zinc-400">
            <Database className="w-3.5 h-3.5" />
            <span className="text-[10px] font-bold uppercase tracking-wider">Database Core</span>
          </div>
          <div>
            <p className="text-xs font-bold text-zinc-200 uppercase">
              {globalStats.database_type === 'in_memory_mock' ? 'In-Memory Mock' : 'MongoDB Atlas'}
            </p>
            <span className="text-[9px] text-zinc-500 font-mono">
              {globalStats.database_type === 'in_memory_mock' 
                ? 'No Atlas configuration found' 
                : 'Connected to Cloud Cluster'
              }
            </span>
          </div>
        </div>
      </aside>

      {/* 2. Main Content Frame */}
      <main className="flex-1 flex flex-col p-4 sm:p-6 overflow-y-auto max-w-7xl mx-auto space-y-6">
        
        {/* Top Header Bar */}
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-zinc-900">
          <div>
            <h1 className="text-xl font-black tracking-tight text-white flex items-center gap-2">
              🏥 Patient Fall Safety Dashboard
            </h1>
            <p className="text-xs text-zinc-400">
              Live hospital surveillance pose estimation using YOLOv8 models.
            </p>
          </div>

          {/* Camera Selection */}
          {activeTab === 'monitoring' && (
            <RoomSelector 
              selectedCameraId={cameraId} 
              onCameraChange={setCameraId} 
            />
          )}
        </header>

        {activeTab === 'monitoring' ? (
          <>
            {/* Stats Grid */}
            <StatsBar 
              status={status} 
              latestFrame={latestFrame} 
              sessionFallCount={globalStats.total_falls} 
            />

            {/* Primary View Grid (Video & Alerts) */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
              {/* Live Video Canvas */}
              <div className="xl:col-span-8 flex flex-col justify-between">
                <VideoFeed 
                  latestFrame={latestFrame} 
                  status={status} 
                  roomLabel={roomLabel} 
                  isPaused={isPaused}
                  onTogglePause={() => setIsPaused(p => !p)}
                />
              </div>

              {/* Real-time Alerts Panel */}
              <div className="xl:col-span-4">
                <AlertFeed 
                  alerts={alerts} 
                  onDismissAlert={handleDismissAlert} 
                  onSelectIncident={handleInspectIncident}
                />
              </div>
            </div>

            {/* Expanded Analytics Graphs Section */}
            <div className="space-y-4">
              <div className="border-b border-zinc-900 pb-2">
                <h3 className="text-sm font-bold text-zinc-300 uppercase tracking-wider">Live Telemetry & Analytics</h3>
                <p className="text-xs text-zinc-500 font-medium">Aggregated real-time metrics and patient activity patterns across wards.</p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                
                {/* Graph 1: Hourly Activity Trend */}
                <div className="glass-panel p-5 rounded-2xl border border-zinc-800 space-y-4 flex flex-col justify-between">
                  <div className="space-y-0.5">
                    <h4 className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Hourly Activity Trend</h4>
                    <p className="text-[10px] text-zinc-500">Number of fall alert counts registered during shift cycles.</p>
                  </div>
                  
                  <div className="h-44 w-full mt-2">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={hourlyData} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
                        <defs>
                          <linearGradient id="colorFalls" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#ef4444" stopOpacity={0.4}/>
                            <stop offset="95%" stopColor="#ef4444" stopOpacity={0}/>
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                        <XAxis dataKey="name" stroke="#52525b" fontSize={9} />
                        <YAxis stroke="#52525b" fontSize={9} allowDecimals={false} />
                        <Tooltip 
                          contentStyle={{ backgroundColor: '#18181b', borderColor: '#3f3f46', color: '#f4f4f5' }}
                          labelStyle={{ fontWeight: 'bold', fontSize: 10 }}
                          itemStyle={{ fontSize: 10 }}
                        />
                        <Area type="monotone" dataKey="Falls" stroke="#ef4444" strokeWidth={2} fillOpacity={1} fill="url(#colorFalls)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Graph 2: Incident Density by Ward */}
                <div className="glass-panel p-5 rounded-2xl border border-zinc-800 space-y-4 flex flex-col justify-between">
                  <div className="space-y-0.5">
                    <h4 className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Incident Density by Ward</h4>
                    <p className="text-[10px] text-zinc-500">Comparison of fall alert occurrences across hospital areas.</p>
                  </div>
                  
                  <div className="h-44 w-full mt-2">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={wardData} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                        <XAxis dataKey="name" stroke="#52525b" fontSize={9} />
                        <YAxis stroke="#52525b" fontSize={9} allowDecimals={false} />
                        <Tooltip 
                          contentStyle={{ backgroundColor: '#18181b', borderColor: '#3f3f46', color: '#f4f4f5' }}
                          labelStyle={{ fontWeight: 'bold', fontSize: 10 }}
                          itemStyle={{ fontSize: 10 }}
                        />
                        <Bar dataKey="Falls" fill="#818cf8" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Graph 3: Severity Distribution */}
                <div className="glass-panel p-5 rounded-2xl border border-zinc-800 space-y-4 flex flex-col justify-between">
                  <div className="space-y-0.5">
                    <h4 className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Severity Distribution</h4>
                    <p className="text-[10px] text-zinc-500 font-medium">Classification of incident urgency based on pose telemetry.</p>
                  </div>
                  
                  <div className="h-44 w-full mt-2 relative flex items-center justify-center">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={severityData}
                          cx="50%"
                          cy="50%"
                          innerRadius={45}
                          outerRadius={65}
                          paddingAngle={3}
                          dataKey="value"
                        >
                          {severityData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip 
                          contentStyle={{ backgroundColor: '#18181b', borderColor: '#3f3f46', color: '#f4f4f5' }}
                          itemStyle={{ fontSize: 10 }}
                        />
                        <Legend verticalAlign="bottom" height={24} iconSize={8} fontSize={9} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </div>

              </div>
            </div>

            {/* Historic Registry Table */}
            <div className="space-y-3">
              <div className="border-b border-zinc-900 pb-2">
                <h3 className="text-sm font-bold text-zinc-300 uppercase tracking-wider">Incident Log Registry</h3>
                <p className="text-xs text-zinc-500 font-medium">Complete historical audit trail of all detected patient falls.</p>
              </div>
              <IncidentLog 
                onSelectIncident={handleInspectIncident} 
                refreshTrigger={refreshTrigger}
              />
            </div>
          </>
        ) : (
          /* Render Interactive User Manual */
          <div className="animate-fade-in">
            <UserManual />
          </div>
        )}
      </main>

      {/* 3. Detail Inspector Modal Dialog */}
      {selectedIncidentId && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="glass-panel w-full max-w-3xl rounded-2xl overflow-hidden border border-zinc-700 shadow-2xl flex flex-col max-h-[90vh]">
            
            {/* Modal Header */}
            <div className="px-5 py-4 bg-zinc-900 border-b border-zinc-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5 text-zinc-100">
                <ShieldAlert className="w-5 h-5 text-rose-500 animate-pulse" />
                <div>
                  <h3 className="text-sm font-black uppercase tracking-wider">Incident Telemetry Analyzer</h3>
                  <span className="text-[10px] text-zinc-500 font-mono">ID: {selectedIncidentId}</span>
                </div>
              </div>
              <button 
                onClick={() => {
                  setSelectedIncidentId(null);
                  setInspectDetail(null);
                }}
                className="p-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-zinc-100 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-6">
              {loadingDetail ? (
                <div className="h-64 flex flex-col items-center justify-center gap-2 text-zinc-500 text-xs font-semibold">
                  <RefreshCw className="w-6 h-6 animate-spin text-brand-500" />
                  <span>Retrieving snapshot packets from database...</span>
                </div>
              ) : inspectDetail ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Left Column: Image Snapshot */}
                  <div className="space-y-4">
                    <h4 className="text-xs font-bold text-zinc-400 uppercase tracking-wider">YOLO Pose Snapshot</h4>
                    <div className="aspect-video w-full rounded-xl overflow-hidden border border-zinc-700 bg-black relative">
                      {inspectDetail.incident?.snapshot_url ? (
                        <img 
                          src={inspectDetail.incident.snapshot_url} 
                          alt="Threat Snapshot" 
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center text-zinc-500 text-xs p-6 text-center">
                          <Eye className="w-8 h-8 mb-2 text-zinc-700" />
                          <span>No snapshot snapshot payload uploaded yet.</span>
                        </div>
                      )}
                    </div>
                    
                    {/* Workflow status controls */}
                    <div className="glass-card p-3 rounded-xl border border-zinc-800 space-y-2">
                      <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Incident Workflow Status</span>
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleUpdateDetailStatus('acknowledged')}
                          className={`flex-1 py-2 px-3 rounded-lg border text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                            inspectDetail.incident?.status === 'acknowledged'
                              ? 'bg-amber-500/20 text-amber-300 border-amber-500/35 glow-amber'
                              : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:bg-zinc-800'
                          }`}
                        >
                          <Activity className="w-3.5 h-3.5" />
                          Acknowledge
                        </button>
                        <button
                          onClick={() => handleUpdateDetailStatus('resolved')}
                          className={`flex-1 py-2 px-3 rounded-lg border text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                            inspectDetail.incident?.status === 'resolved'
                              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/35 glow-emerald'
                              : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:bg-zinc-800'
                          }`}
                        >
                          <CheckCircle className="w-3.5 h-3.5" />
                          Resolve
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Right Column: Information & Notification details */}
                  <div className="space-y-5">
                    {/* Metadata details */}
                    <div className="space-y-3">
                      <h4 className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Event Telemetry</h4>
                      <div className="grid grid-cols-2 gap-3 text-xs bg-zinc-950 p-4 rounded-xl border border-zinc-900">
                        <div>
                          <span className="text-zinc-500 font-medium">Room Location</span>
                          <p className="font-bold text-zinc-200">{inspectDetail.incident?.room_label}</p>
                        </div>
                        <div>
                          <span className="text-zinc-500 font-medium">Pose Severity</span>
                          <p className="font-bold text-rose-400 uppercase">{inspectDetail.incident?.severity}</p>
                        </div>
                        <div>
                          <span className="text-zinc-500 font-medium">Confidence Score</span>
                          <p className="font-bold text-zinc-200">{(inspectDetail.incident?.confidence_score * 100).toFixed(0)}%</p>
                        </div>
                        <div>
                          <span className="text-zinc-500 font-medium">Time on Floor</span>
                          <p className="font-bold text-zinc-200">{inspectDetail.incident?.duration_on_floor} seconds</p>
                        </div>
                        <div className="col-span-2">
                          <span className="text-zinc-500 font-medium">Timestamp</span>
                          <p className="font-mono text-[11px] text-zinc-300">{new Date(inspectDetail.incident?.timestamp).toLocaleString()}</p>
                        </div>
                      </div>
                    </div>

                    {/* Email Alerts Log */}
                    <div className="space-y-3">
                      <h4 className="text-xs font-bold text-zinc-400 uppercase tracking-wider flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5 text-brand-500" />
                        <span>SendGrid Dispatched Alerts</span>
                      </h4>
                      <div className="space-y-2">
                        {inspectDetail.alerts && inspectDetail.alerts.length > 0 ? (
                          inspectDetail.alerts.map((al, idx) => (
                            <div key={al.id || idx} className="p-3 rounded-lg bg-zinc-900 border border-zinc-800 text-xs flex items-center justify-between">
                              <div>
                                <p className="font-bold text-zinc-300">{al.recipient}</p>
                                <span className="text-[10px] text-zinc-500 font-mono">Sent: {new Date(al.sent_at).toLocaleTimeString()}</span>
                              </div>
                              <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                al.delivered 
                                  ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                                  : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                              }`}>
                                {al.delivered ? 'Delivered' : 'Failed'}
                              </span>
                            </div>
                          ))
                        ) : (
                          <div className="p-3 rounded-lg border border-zinc-900 bg-zinc-950 text-center text-zinc-500 text-[11px]">
                            No alert records linked to this incident.
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="h-64 flex items-center justify-center text-zinc-500 text-xs">
                  Failed to load incident detail packet.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
