import React, { useEffect, useState, useCallback } from 'react';
import { Eye, ShieldAlert, CheckCircle2, AlertCircle, RefreshCw, ChevronLeft, ChevronRight, Filter } from 'lucide-react';
import { fetchIncidents, updateIncidentStatus } from '../utils/api';

export function IncidentLog({ onSelectIncident, refreshTrigger }) {
  const [incidents, setIncidents] = useState([]);
  const [page, setPage] = useState(1);
  const [limit] = useState(6);
  const [severityFilter, setSeverityFilter] = useState('');
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);

  const loadIncidents = useCallback(async () => {
    setLoading(true);
    const data = await fetchIncidents(page, limit, severityFilter);
    setIncidents(data.incidents || []);
    setTotal(data.total || 0);
    setLoading(false);
  }, [page, limit, severityFilter]);

  // Load on change of criteria
  useEffect(() => {
    loadIncidents();
  }, [loadIncidents, refreshTrigger]);

  // Auto-refresh every 10 seconds
  useEffect(() => {
    const timer = setInterval(() => {
      loadIncidents();
    }, 10000);
    return () => clearInterval(timer);
  }, [loadIncidents]);

  const handleStatusChange = async (incidentId, newStatus) => {
    // Optimistic UI update
    setIncidents(prev => 
      prev.map(inc => inc.id === incidentId ? { ...inc, status: newStatus } : inc)
    );
    await updateIncidentStatus(incidentId, newStatus);
    loadIncidents();
  };

  const getStatusBadge = (status) => {
    switch (status.toLowerCase()) {
      case 'resolved':
        return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30';
      case 'acknowledged':
        return 'bg-amber-500/10 text-amber-400 border-amber-500/30';
      default:
        return 'bg-rose-500/10 text-rose-400 border-rose-500/30 animate-pulse';
    }
  };

  const formatTimestamp = (isoString) => {
    try {
      const date = new Date(isoString);
      return date.toLocaleString();
    } catch {
      return 'Unknown';
    }
  };

  const totalPages = Math.ceil(total / limit) || 1;

  return (
    <div className="glass-panel p-5 rounded-2xl border border-zinc-800 flex flex-col gap-4">
      {/* Title Bar & Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-zinc-800/60">
        <div className="space-y-0.5">
          <h2 className="text-sm font-bold tracking-wide text-zinc-100 uppercase">Incident History Registry</h2>
          <p className="text-[11px] text-zinc-500">Chronological log of detected patient falls and threat levels.</p>
        </div>

        <div className="flex items-center gap-3">
          {/* Severity Filter */}
          <div className="flex items-center gap-2">
            <Filter className="w-3.5 h-3.5 text-zinc-500" />
            <select
              value={severityFilter}
              onChange={(e) => {
                setSeverityFilter(e.target.value);
                setPage(1);
              }}
              className="px-2 py-1.5 rounded-lg bg-panel-dark border border-zinc-800 text-xs text-zinc-300 font-medium focus:outline-none focus:border-brand-500 cursor-pointer"
            >
              <option value="">All Severities</option>
              <option value="critical">Critical Only</option>
              <option value="high">High Only</option>
              <option value="low">Low Only</option>
            </select>
          </div>

          <button
            onClick={loadIncidents}
            disabled={loading}
            className="p-1.5 rounded-lg bg-panel-light hover:bg-zinc-700 text-zinc-400 hover:text-zinc-200 border border-zinc-800 disabled:opacity-50 transition-all"
            title="Refresh logs table"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Table Container */}
      <div className="overflow-x-auto min-h-[300px]">
        <table className="w-full text-left text-xs text-zinc-300 border-collapse">
          <thead>
            <tr className="border-b border-zinc-800 text-zinc-400 font-bold uppercase tracking-wider">
              <th className="py-2.5 px-3">Time</th>
              <th className="py-2.5 px-3">Location</th>
              <th className="py-2.5 px-3 text-center">Threat Level</th>
              <th className="py-2.5 px-3 text-center">Confidence</th>
              <th className="py-2.5 px-3 text-center">On Floor</th>
              <th className="py-2.5 px-3 text-center">Status</th>
              <th className="py-2.5 px-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-900">
            {incidents.length === 0 ? (
              <tr>
                <td colSpan="7" className="py-12 text-center text-zinc-500">
                  {loading ? (
                    <div className="flex items-center justify-center gap-2">
                      <RefreshCw className="w-4 h-4 animate-spin text-brand-500" />
                      <span>Loading logs database...</span>
                    </div>
                  ) : (
                    "No logged incidents found matching filter constraints."
                  )}
                </td>
              </tr>
            ) : (
              incidents.map((inc) => (
                <tr key={inc.id} className="hover:bg-zinc-900/35 transition-colors">
                  {/* Time */}
                  <td className="py-3 px-3 font-medium text-zinc-200">
                    {formatTimestamp(inc.timestamp)}
                  </td>
                  
                  {/* Room Label */}
                  <td className="py-3 px-3 font-semibold text-zinc-300">
                    {inc.room_label}
                  </td>
                  
                  {/* Severity Badge */}
                  <td className="py-3 px-3 text-center">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider ${
                      inc.severity === 'critical' 
                        ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20 animate-pulse' 
                        : inc.severity === 'high' 
                        ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' 
                        : 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                    }`}>
                      {inc.severity}
                    </span>
                  </td>
                  
                  {/* Confidence */}
                  <td className="py-3 px-3 text-center font-mono font-bold text-zinc-400">
                    {(inc.confidence_score * 100).toFixed(0)}%
                  </td>
                  
                  {/* Duration on Floor */}
                  <td className="py-3 px-3 text-center font-mono font-bold text-zinc-300">
                    {inc.duration_on_floor}s
                  </td>
                  
                  {/* Status Dropdown */}
                  <td className="py-3 px-3 text-center">
                    <select
                      value={inc.status}
                      onChange={(e) => handleStatusChange(inc.id, e.target.value)}
                      className={`px-2 py-1.5 rounded-lg border text-xs font-semibold focus:outline-none cursor-pointer ${getStatusBadge(inc.status)}`}
                    >
                      <option value="new" className="bg-zinc-900 text-zinc-200">New</option>
                      <option value="acknowledged" className="bg-zinc-900 text-zinc-200">Acknowledged</option>
                      <option value="resolved" className="bg-zinc-900 text-zinc-200">Resolved</option>
                    </select>
                  </td>
                  
                  {/* Actions */}
                  <td className="py-3 px-3 text-right">
                    <button
                      onClick={() => onSelectIncident(inc.id)}
                      className="p-1.5 rounded bg-zinc-800 hover:bg-zinc-700 hover:text-white border border-zinc-700/50 text-zinc-400 transition-all inline-flex items-center gap-1"
                      title="Inspect incident snapshot"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Inspect</span>
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-3 border-t border-zinc-900 text-xs text-zinc-500">
          <div>
            Showing page <strong className="text-zinc-300">{page}</strong> of <strong className="text-zinc-300">{totalPages}</strong> ({total} entries total)
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page === 1}
              className="p-1.5 rounded-lg bg-panel-light hover:bg-zinc-700 border border-zinc-800 disabled:opacity-30 disabled:hover:bg-panel-light text-zinc-300 transition-all"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="p-1.5 rounded-lg bg-panel-light hover:bg-zinc-700 border border-zinc-800 disabled:opacity-30 disabled:hover:bg-panel-light text-zinc-300 transition-all"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default IncidentLog;
