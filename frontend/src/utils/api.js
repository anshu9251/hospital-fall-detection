// API Helper for REST communication with the FastAPI backend
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

export async function fetchCameras() {
  try {
    const res = await fetch(`${API_URL}/api/cameras`);
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    return await res.json();
  } catch (error) {
    console.error('Error fetching cameras:', error);
    return [];
  }
}

export async function fetchIncidents(page = 1, limit = 10, severity = '') {
  try {
    let url = `${API_URL}/api/incidents?page=${page}&limit=${limit}`;
    if (severity) {
      url += `&severity=${severity}`;
    }
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    return await res.json();
  } catch (error) {
    console.error('Error fetching incidents:', error);
    return { incidents: [], total: 0, page, limit };
  }
}

export async function fetchIncidentDetail(id) {
  try {
    const res = await fetch(`${API_URL}/api/incidents/${id}`);
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    return await res.json();
  } catch (error) {
    console.error(`Error fetching incident ${id} details:`, error);
    return null;
  }
}

export async function updateIncidentStatus(id, status) {
  try {
    const res = await fetch(`${API_URL}/api/incidents/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ status }),
    });
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    return await res.json();
  } catch (error) {
    console.error(`Error updating incident ${id} status:`, error);
    return { status: 'error', message: error.message };
  }
}

export async function fetchSessions(limit = 20) {
  try {
    const res = await fetch(`${API_URL}/api/sessions?limit=${limit}`);
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    return await res.json();
  } catch (error) {
    console.error('Error fetching sessions:', error);
    return [];
  }
}

export async function fetchStats() {
  try {
    const res = await fetch(`${API_URL}/api/stats`);
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    return await res.json();
  } catch (error) {
    console.error('Error fetching dashboard stats:', error);
    return {
      total_falls: 0,
      active_sessions: 0,
      avg_confidence: 0.0,
      uptime_seconds: 0,
      database_type: 'offline'
    };
  }
}
