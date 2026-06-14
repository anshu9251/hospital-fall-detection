import React from 'react';
import { ShieldAlert, Maximize2, CameraOff, Play, Pause } from 'lucide-react';

export function VideoFeed({ latestFrame, status, roomLabel, isPaused, onTogglePause }) {
  const fallDetected = latestFrame?.fall_detected || false;
  const confidence = latestFrame?.confidence || 0;

  return (
    <div className={`glass-panel rounded-2xl overflow-hidden transition-all duration-500 border ${
      fallDetected 
        ? 'border-rose-500 glow-red animate-warning-glow' 
        : 'border-zinc-800'
    }`}>
      {/* 1. Header Bar */}
      <div className="px-4 py-3 bg-zinc-900/80 border-b border-zinc-800/60 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className={`w-2.5 h-2.5 rounded-full ${status === 'live' ? 'bg-emerald-500 animate-pulse' : status === 'paused' ? 'bg-zinc-500' : 'bg-zinc-600'}`} />
          <h2 className="text-sm font-bold tracking-wide text-zinc-100 uppercase">
            {roomLabel || 'Loading Feed...'}
          </h2>
        </div>
        
        <div className="flex items-center gap-3">
          {status === 'live' && (
            <div className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-rose-500/10 border border-rose-500/20 text-[10px] font-bold text-rose-500 uppercase tracking-widest animate-pulse">
              <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
              Rec
            </div>
          )}

          {/* Pause / Play Button */}
          <button 
            onClick={onTogglePause}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all border ${
              isPaused 
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20' 
                : 'bg-zinc-800/80 border-zinc-700/60 text-zinc-300 hover:bg-zinc-800'
            }`}
          >
            {isPaused ? (
              <>
                <Play className="w-3 h-3 fill-current" />
                Resume Feed
              </>
            ) : (
              <>
                <Pause className="w-3 h-3 fill-current" />
                Pause Feed
              </>
            )}
          </button>

          <span className="text-[11px] text-zinc-500 font-mono">
            {latestFrame ? `Frame: ${latestFrame.frame_count}` : 'No Signal'}
          </span>
        </div>
      </div>

      {/* 2. Video Screen Area */}
      <div className="relative aspect-video w-full bg-black flex items-center justify-center overflow-hidden group">
        {(status === 'live' || (status === 'paused' && latestFrame?.image)) && latestFrame?.image ? (
          <div className="relative w-full h-full flex items-center justify-center">
            <img
              src={`data:image/jpeg;base64,${latestFrame.image}`}
              alt="Patient Feed"
              className={`w-full h-full object-contain transition-all duration-300 ${status === 'paused' ? 'filter brightness-[0.35] contrast-75' : ''}`}
            />
            
            {status === 'paused' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
                <button 
                  onClick={onTogglePause}
                  className="w-16 h-16 rounded-full bg-zinc-950/80 border border-zinc-700/50 backdrop-blur-md flex items-center justify-center text-emerald-400 hover:text-emerald-300 hover:scale-110 active:scale-95 transition-all shadow-2xl group/playbtn"
                >
                  <Play className="w-8 h-8 fill-current translate-x-0.5 text-emerald-500 group-hover/playbtn:text-emerald-400" />
                </button>
                <span className="px-3 py-1 rounded-full bg-zinc-950/90 border border-zinc-800 text-[10px] font-bold text-zinc-400 uppercase tracking-widest">
                  Feed Frozen / Paused
                </span>
              </div>
            )}
          </div>
        ) : status === 'paused' ? (
          /* Paused Screen without frame */
          <div className="flex flex-col items-center gap-4 text-center px-6">
            <div className="relative">
              <div className="w-16 h-16 rounded-full border border-zinc-800 flex items-center justify-center text-zinc-400 bg-zinc-950">
                <Pause className="w-6 h-6 text-zinc-500 fill-zinc-500" />
              </div>
              <div className="absolute inset-0 rounded-full border border-zinc-500/10 animate-ping" />
            </div>
            
            <div className="space-y-1">
              <p className="text-sm font-semibold text-zinc-200">
                Camera feed paused
              </p>
              <p className="text-xs text-zinc-500 max-w-xs">
                The stream is suspended to conserve resources.
              </p>
              <button 
                onClick={onTogglePause}
                className="mt-2 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500 text-black font-bold text-xs uppercase tracking-wider hover:bg-emerald-600 active:scale-95 transition-all shadow-lg"
              >
                <Play className="w-4 h-4 fill-current" />
                Resume Stream
              </button>
            </div>
          </div>
        ) : (
          /* Connecting / No Feed Screen */
          <div className="flex flex-col items-center gap-4 text-center px-6">
            <div className="relative">
              <div className="w-16 h-16 rounded-full border border-zinc-800 flex items-center justify-center text-zinc-600 bg-zinc-950">
                <CameraOff className="w-6 h-6 animate-pulse" />
              </div>
              <div className="absolute inset-0 rounded-full border border-brand-500/10 animate-ping" />
            </div>
            
            <div className="space-y-1">
              <p className="text-sm font-semibold text-zinc-200">
                {status === 'connecting' ? 'Establishing camera handshake...' : 'Camera stream offline'}
              </p>
              <p className="text-xs text-zinc-500 max-w-xs">
                {status === 'connecting' 
                  ? 'Connecting to WebSocket pipeline and loading YOLOv8 weights...' 
                  : 'Ensure the backend server is running and the video loop is loaded.'
                }
              </p>
            </div>
            
            {/* High-tech scanner overlay */}
            <div className="absolute inset-0 pointer-events-none border border-zinc-800/10 bg-gradient-to-b from-transparent via-brand-500/5 to-transparent opacity-20 animate-pulse" />
          </div>
        )}

        {/* Play/Pause Hover Control Bar */}
        {status === 'live' && latestFrame?.image && (
          <div className="absolute bottom-4 left-4 right-4 p-2.5 rounded-xl bg-zinc-950/80 border border-zinc-800/50 backdrop-blur-md flex items-center justify-between text-zinc-200 opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-10">
            <div className="flex items-center gap-3">
              <button 
                onClick={onTogglePause}
                className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-zinc-100 hover:bg-zinc-800 transition-all"
                title="Pause Feed"
              >
                <Pause className="w-4 h-4 fill-zinc-300 text-zinc-300" />
              </button>
              <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">
                Live Monitoring Cam
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-[10px] font-mono text-zinc-400">
                {latestFrame ? `Frame: ${latestFrame.frame_count}` : ''}
              </span>
            </div>
          </div>
        )}

        {/* 3. Fall Overlay Banner */}
        {fallDetected && status === 'live' && (
          <div className="absolute top-4 left-4 right-4 p-3 rounded-xl bg-rose-950/90 border border-rose-500/40 backdrop-blur-md flex items-center justify-between text-rose-200 shadow-2xl animate-fade-in z-10">
            <div className="flex items-center gap-3">
              <div className="p-1.5 rounded-lg bg-rose-600 text-white animate-bounce">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-bold tracking-wider uppercase text-rose-400">Threat Detected</p>
                <p className="text-sm font-black uppercase text-white">Critical Patient Fall</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-xs text-rose-400 font-semibold">Model Confidence</p>
              <p className="text-base font-black font-mono">{(confidence * 100).toFixed(0)}%</p>
            </div>
          </div>
        )}
      </div>

      {/* 4. Footer Bar */}
      <div className="px-4 py-2.5 bg-zinc-950 border-t border-zinc-900 flex items-center justify-between text-xs text-zinc-500 font-medium">
        <div className="flex items-center gap-4">
          <span>Resolution: <strong className="text-zinc-400">640 x 480</strong></span>
          <span>Engine: <strong className="text-zinc-400">YOLOv8n-pose</strong></span>
        </div>
        <div className="flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
          <span className="font-mono text-[10px]">CPU Inference Enabled</span>
        </div>
      </div>
    </div>
  );
}

export default VideoFeed;
