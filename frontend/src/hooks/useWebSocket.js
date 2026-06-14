import { useEffect, useState, useRef, useCallback } from 'react';

// Get WS base url from Vite environment or default to localhost
const WS_BASE_URL = import.meta.env.VITE_WS_URL || 'ws://localhost:8000';

export function useWebSocket(cameraId, isPaused = false) {
  const [status, setStatus] = useState('connecting'); // 'connecting' | 'live' | 'disconnected' | 'paused'
  const [latestFrame, setLatestFrame] = useState(null);
  const [latestAlert, setLatestAlert] = useState(null);
  const [reconnectCount, setReconnectCount] = useState(0);

  const socketRef = useRef(null);
  const reconnectTimeoutRef = useRef(null);
  const reconnectCountRef = useRef(reconnectCount);

  // Sync ref with state
  useEffect(() => {
    reconnectCountRef.current = reconnectCount;
  }, [reconnectCount]);

  const connect = useCallback(() => {
    if (!cameraId || isPaused) return;
    
    // Close existing connection if open
    if (socketRef.current) {
      socketRef.current.close();
    }

    setStatus('connecting');
    
    // Auto-resolve protocol prefixes in env variables
    let url = WS_BASE_URL;
    if (!url.startsWith('ws://') && !url.startsWith('wss://')) {
      if (url.startsWith('https://')) {
        url = url.replace('https://', 'wss://');
      } else if (url.startsWith('http://')) {
        url = url.replace('http://', 'ws://');
      } else {
        url = (window.location.protocol === 'https:' ? 'wss://' : 'ws://') + url;
      }
    }
    
    const wsUrl = `${url}/ws/${cameraId}`;
    console.log(`[WebSocket] Connecting to: ${wsUrl}`);
    
    const ws = new WebSocket(wsUrl);
    socketRef.current = ws;

    ws.onopen = () => {
      console.log('[WebSocket] Connection opened successfully');
      setStatus('live');
      setReconnectCount(0);
    };

    ws.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        if (message.type === 'frame') {
          setLatestFrame(message.data);
        } else if (message.type === 'fall_alert') {
          setLatestAlert(message.data);
        }
      } catch (err) {
        console.error('[WebSocket] Error parsing frame payload:', err);
      }
    };

    ws.onclose = (event) => {
      console.log(`[WebSocket] Connection closed (code: ${event.code})`);
      setStatus('disconnected');
      
      // Calculate delay with exponential backoff (max 15s)
      const currentCount = reconnectCountRef.current;
      const delay = Math.min(15000, 1000 * Math.pow(2, currentCount));
      console.log(`[WebSocket] Reconnecting in ${delay}ms (attempt #${currentCount + 1})...`);
      
      reconnectTimeoutRef.current = setTimeout(() => {
        setReconnectCount(prev => prev + 1);
        connect();
      }, delay);
    };

    ws.onerror = (error) => {
      console.error('[WebSocket] Error detected:', error);
      // Close will trigger reconnection logic
      ws.close();
    };
  }, [cameraId, isPaused]);

  useEffect(() => {
    if (isPaused) {
      setStatus('paused');
      if (socketRef.current) {
        // Remove event handlers to prevent state updates while closing
        socketRef.current.onopen = null;
        socketRef.current.onmessage = null;
        socketRef.current.onclose = null;
        socketRef.current.onerror = null;
        socketRef.current.close();
        socketRef.current = null;
      }
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      return;
    }

    connect();

    return () => {
      console.log('[WebSocket] Cleaning up connection...');
      if (socketRef.current) {
        // Disable onclose handler before closing to prevent reconnection loops during teardown
        socketRef.current.onclose = null;
        socketRef.current.close();
        socketRef.current = null;
      }
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
    };
  }, [cameraId, connect, isPaused]);

  const sendJson = useCallback((data) => {
    if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify(data));
    } else {
      console.warn('[WebSocket] Cannot send message: connection not open');
    }
  }, []);

  return {
    status,
    latestFrame,
    latestAlert,
    sendJson,
    clearLatestAlert: () => setLatestAlert(null)
  };
}
export default useWebSocket;
