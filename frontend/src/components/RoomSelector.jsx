import React, { useEffect, useState } from 'react';
import { Camera, RefreshCw } from 'lucide-react';
import { fetchCameras } from '../utils/api';

export function RoomSelector({ selectedCameraId, onCameraChange }) {
  const [cameras, setCameras] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadCameras = async () => {
    setLoading(true);
    const data = await fetchCameras();
    setCameras(data);
    setLoading(false);
  };

  useEffect(() => {
    loadCameras();
  }, []);

  return (
    <div className="flex items-center gap-3">
      <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-panel-light border border-zinc-700 text-zinc-300">
        <Camera className="w-4 h-4 text-brand-500" />
        <span className="text-xs font-semibold tracking-wider uppercase">Active Source</span>
      </div>

      <div className="relative min-w-[200px]">
        {loading ? (
          <div className="w-full px-3 py-2 rounded-lg bg-panel-dark border border-zinc-800 text-xs text-zinc-500 flex items-center justify-between">
            <span>Loading sources...</span>
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
          </div>
        ) : (
          <select
            value={selectedCameraId}
            onChange={(e) => onCameraChange(e.target.value)}
            className="w-full appearance-none px-3 py-2 pr-10 rounded-lg bg-panel-dark border border-zinc-800 text-sm text-zinc-100 font-medium focus:outline-none focus:border-brand-500 cursor-pointer transition-colors duration-200"
          >
            {cameras.map((cam) => (
              <option key={cam.camera_id} value={cam.camera_id}>
                {cam.room_label} {cam.is_active ? '●' : '○'}
              </option>
            ))}
          </select>
        )}
        <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-zinc-500">
          <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20">
            <path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z" />
          </svg>
        </div>
      </div>
      
      <button 
        onClick={loadCameras}
        title="Refresh cameras list"
        className="p-2 rounded-lg bg-panel-light hover:bg-zinc-700 border border-zinc-800 hover:border-zinc-700 text-zinc-400 hover:text-zinc-200 transition-all duration-200"
      >
        <RefreshCw className="w-4 h-4" />
      </button>
    </div>
  );
}

export default RoomSelector;
