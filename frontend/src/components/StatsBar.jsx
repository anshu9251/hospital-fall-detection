import React, { useEffect, useState, useRef } from 'react';
import { Activity, ShieldAlert, Video, Clock } from 'lucide-react';

export function StatsBar({ status, latestFrame, sessionFallCount }) {
  const [uptime, setUptime] = useState(0);
  const [fps, setFps] = useState(0);
  
  const lastFrameTimeRef = useRef(null);
  const fpsHistoryRef = useRef([]);

  // Uptime Timer
  useEffect(() => {
    let interval = null;
    if (status === 'live') {
      setUptime(0);
      interval = setInterval(() => {
        setUptime((prev) => prev + 1);
      }, 1000);
    } else {
      setUptime(0);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [status]);

  // Smooth FPS calculation
  useEffect(() => {
    if (latestFrame) {
      const now = performance.now();
      if (lastFrameTimeRef.current) {
        const delta = now - lastFrameTimeRef.current;
        if (delta > 0) {
          const currentFps = 1000 / delta;
          fpsHistoryRef.current.push(currentFps);
          
          // Smooth out using a rolling 15-frame buffer
          if (fpsHistoryRef.current.length > 15) {
            fpsHistoryRef.current.shift();
          }
          
          const avgFps = Math.round(
            fpsHistoryRef.current.reduce((a, b) => a + b, 0) / fpsHistoryRef.current.length
          );
          setFps(avgFps);
        }
      }
      lastFrameTimeRef.current = now;
    }
  }, [latestFrame]);

  // Reset FPS history on disconnection
  useEffect(() => {
    if (status !== 'live') {
      fpsHistoryRef.current = [];
      setFps(0);
      lastFrameTimeRef.current = null;
    }
  }, [status]);

  const formatUptime = (totalSeconds) => {
    const h = Math.floor(totalSeconds / 3600).toString().padStart(2, '0');
    const m = Math.floor((totalSeconds % 3600) / 60).toString().padStart(2, '0');
    const s = (totalSeconds % 60).toString().padStart(2, '0');
    return `${h}:${m}:${s}`;
  };

  const getStatusColor = () => {
    switch (status) {
      case 'live': return 'bg-emerald-500 text-emerald-400 border-emerald-500/20';
      case 'connecting': return 'bg-amber-500 text-amber-400 border-amber-500/20';
      case 'paused': return 'bg-zinc-600 text-zinc-400 border-zinc-700';
      default: return 'bg-rose-500 text-rose-400 border-rose-500/20';
    }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      {/* 1. Connection Status Card */}
      <div className="glass-card p-4 rounded-xl flex items-center justify-between transition-all duration-300 hover:border-zinc-700">
        <div className="space-y-1">
          <span className="text-xs text-zinc-400 font-medium tracking-wide">Connection Status</span>
          <div className="flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full ${status === 'live' ? 'animate-ping' : ''} ${
              status === 'live' ? 'bg-emerald-500' : status === 'connecting' ? 'bg-amber-500' : status === 'paused' ? 'bg-zinc-500' : 'bg-rose-500'
            }`} />
            <h3 className="text-base font-bold uppercase tracking-wider">
              {status === 'live' ? 'Live Streaming' : status === 'connecting' ? 'Connecting...' : status === 'paused' ? 'Stream Paused' : 'Disconnected'}
            </h3>
          </div>
        </div>
        <div className={`p-3 rounded-lg border bg-zinc-900/50 ${getStatusColor()}`}>
          <Activity className="w-5 h-5" />
        </div>
      </div>

      {/* 2. Total Falls Card */}
      <div className="glass-card p-4 rounded-xl flex items-center justify-between transition-all duration-300 hover:border-zinc-700">
        <div className="space-y-1">
          <span className="text-xs text-zinc-400 font-medium tracking-wide">Falls in Session</span>
          <h3 className={`text-2xl font-black ${sessionFallCount > 0 ? 'text-rose-500 animate-pulse' : 'text-zinc-100'}`}>
            {sessionFallCount}
          </h3>
        </div>
        <div className={`p-3 rounded-lg border bg-zinc-900/50 ${
          sessionFallCount > 0 
            ? 'text-rose-500 border-rose-500/20 glow-red animate-pulse' 
            : 'text-zinc-400 border-zinc-800'
        }`}>
          <ShieldAlert className="w-5 h-5" />
        </div>
      </div>

      {/* 3. Performance / FPS Card */}
      <div className="glass-card p-4 rounded-xl flex items-center justify-between transition-all duration-300 hover:border-zinc-700">
        <div className="space-y-1">
          <span className="text-xs text-zinc-400 font-medium tracking-wide">Stream Telemetry</span>
          <div className="flex items-baseline gap-2">
            <h3 className="text-2xl font-black text-zinc-100">
              {latestFrame ? latestFrame.frame_count.toLocaleString() : 0}
            </h3>
            <span className="text-xs text-zinc-500 font-semibold uppercase">
              {fps > 0 ? `@ ${fps} FPS` : 'Idle'}
            </span>
          </div>
        </div>
        <div className="p-3 rounded-lg border border-zinc-800 text-sky-400 bg-zinc-900/50">
          <Video className="w-5 h-5" />
        </div>
      </div>

      {/* 4. Session Uptime Card */}
      <div className="glass-card p-4 rounded-xl flex items-center justify-between transition-all duration-300 hover:border-zinc-700">
        <div className="space-y-1">
          <span className="text-xs text-zinc-400 font-medium tracking-wide">Stream Uptime</span>
          <h3 className="text-2xl font-black text-zinc-100 font-mono">
            {formatUptime(uptime)}
          </h3>
        </div>
        <div className="p-3 rounded-lg border border-zinc-800 text-indigo-400 bg-zinc-900/50">
          <Clock className="w-5 h-5" />
        </div>
      </div>
    </div>
  );
}

export default StatsBar;
