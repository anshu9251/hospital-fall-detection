import React from 'react';
import { AlertTriangle, Clock, X, Eye } from 'lucide-react';

export function AlertFeed({ alerts, onDismissAlert, onSelectIncident }) {
  const getSeverityStyles = (severity) => {
    switch (severity.toLowerCase()) {
      case 'critical':
        return {
          bg: 'bg-rose-950/60 hover:bg-rose-900/60',
          border: 'border-rose-500/45',
          text: 'text-rose-200',
          badge: 'bg-rose-500/20 text-rose-400 border-rose-500/30',
        };
      case 'high':
        return {
          bg: 'bg-amber-950/60 hover:bg-amber-900/60',
          border: 'border-amber-500/45',
          text: 'text-amber-200',
          badge: 'bg-amber-500/20 text-amber-400 border-amber-500/30',
        };
      default:
        return {
          bg: 'bg-yellow-950/60 hover:bg-yellow-900/60',
          border: 'border-yellow-500/45',
          text: 'text-yellow-200',
          badge: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30',
        };
    }
  };

  const formatTime = (isoString) => {
    try {
      const date = new Date(isoString);
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    } catch {
      return '--:--:--';
    }
  };

  return (
    <div className="glass-panel p-4 rounded-2xl flex flex-col h-full border border-zinc-800">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-zinc-800/60 mb-3">
        <div className="flex items-center gap-2">
          <div className="relative">
            <AlertTriangle className="w-5 h-5 text-rose-500" />
            {alerts.length > 0 && (
              <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-500"></span>
              </span>
            )}
          </div>
          <h2 className="text-sm font-bold tracking-wide text-zinc-100 uppercase">
            Active Alerts ({alerts.length})
          </h2>
        </div>
        {alerts.length > 0 && (
          <span className="text-[10px] bg-rose-500/10 text-rose-400 border border-rose-500/20 px-2 py-0.5 rounded font-black tracking-wider uppercase">
            Action Required
          </span>
        )}
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto space-y-3 pr-1 max-h-[360px] md:max-h-none">
        {alerts.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-6 text-zinc-600">
            <div className="w-12 h-12 rounded-full border border-zinc-900 flex items-center justify-center mb-3 bg-zinc-950">
              <AlertTriangle className="w-5 h-5 text-zinc-700" />
            </div>
            <p className="text-xs font-semibold text-zinc-400">All rooms secure</p>
            <p className="text-[11px] text-zinc-500">No patient falls logged in active websocket streams.</p>
          </div>
        ) : (
          alerts.slice(0, 10).map((alert, idx) => {
            const styles = getSeverityStyles(alert.severity);
            return (
              <div
                key={alert.incident_id || idx}
                className={`glass-card p-3.5 rounded-xl border flex flex-col gap-3 relative transition-all duration-300 transform animate-slide-in-right ${styles.bg} ${styles.border}`}
              >
                {/* Dismiss Button */}
                <button
                  onClick={() => onDismissAlert(alert.incident_id)}
                  className="absolute top-2.5 right-2.5 p-1 rounded-md text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800/40 transition-all"
                  title="Dismiss alert card"
                >
                  <X className="w-3.5 h-3.5" />
                </button>

                {/* Details */}
                <div className="flex items-start gap-3">
                  {/* Thumbnail */}
                  {alert.snapshot_url && (
                    <div className="relative w-16 h-12 rounded-lg overflow-hidden border border-zinc-700/50 bg-black flex-shrink-0 group">
                      <img
                        src={alert.snapshot_url}
                        alt="Fall Snapshot"
                        className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
                      />
                      <button
                        onClick={() => onSelectIncident(alert.incident_id)}
                        className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white transition-opacity duration-200"
                        title="View Incident Details"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  <div className="space-y-1 pr-6">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-bold text-zinc-100">{alert.room_label}</span>
                      <span className={`text-[9px] px-1.5 py-0.5 rounded-full border font-bold uppercase tracking-wider ${styles.badge}`}>
                        {alert.severity}
                      </span>
                    </div>

                    <div className="flex items-center gap-3 text-[10px] text-zinc-400">
                      <div className="flex items-center gap-1">
                        <Clock className="w-3 h-3 text-zinc-500" />
                        <span>{formatTime(alert.timestamp)}</span>
                      </div>
                      <div>
                        <span>Conf: <strong>{(alert.confidence * 100).toFixed(0)}%</strong></span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

export default AlertFeed;
