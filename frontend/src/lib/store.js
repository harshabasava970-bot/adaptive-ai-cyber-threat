/**
 * store.js — Local detection history store
 * Saves every detection result to localStorage so Dashboard,
 * Timeline, Analytics, and Reports always show real data
 * regardless of backend DB state.
 */

const KEY = 'cybershield_detections';
const MAX = 500; // keep last 500 detections

export function saveDetection(result, type) {
  const record = {
    id:           crypto.randomUUID(),
    timestamp:    new Date().toISOString(),
    threat_type:  result.threat_type  || type || 'Unknown',
    is_threat:    result.is_threat    ?? false,
    probability:  result.probability  ?? 0,
    risk_score:   result.risk_score   ?? result.probability ?? 0,
    risk_level:   result.risk_level   || 'info',
    model_name:   result.model_name   || '',
    algorithm:    result.algorithm    || '',
    inference_time_ms: result.inference_time_ms ?? 0,
    explanation:  result.explanation  || null,
  };

  const existing = loadDetections();
  const updated  = [record, ...existing].slice(0, MAX);
  try {
    localStorage.setItem(KEY, JSON.stringify(updated));
  } catch {
    // localStorage full — trim and retry
    const trimmed = [record, ...existing].slice(0, 100);
    localStorage.setItem(KEY, JSON.stringify(trimmed));
  }
  return record;
}

export function saveFusionDetection(fusedResult) {
  if (!fusedResult?.predictions) return;
  // Save each sub-prediction individually
  Object.entries(fusedResult.predictions).forEach(([key, pred]) => {
    if (pred) saveDetection(pred, key);
  });
}

export function loadDetections(limit = 500) {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const all = JSON.parse(raw);
    return Array.isArray(all) ? all.slice(0, limit) : [];
  } catch {
    return [];
  }
}

export function clearDetections() {
  localStorage.removeItem(KEY);
}

export function getThreatCounts() {
  const detections = loadDetections();
  const counts = {};
  detections.forEach(d => {
    if (d.is_threat) {
      const t = d.threat_type || 'Unknown';
      counts[t] = (counts[t] || 0) + 1;
    }
  });
  return counts;
}

export function getStats() {
  const detections = loadDetections();
  const total      = detections.length;
  const threats    = detections.filter(d => d.is_threat).length;
  const avgScore   = total
    ? detections.reduce((s, d) => s + (d.risk_score || 0), 0) / total
    : 0;
  const maxScore   = total
    ? Math.max(...detections.map(d => d.risk_score || 0))
    : 0;
  return { total, threats, avgScore, maxScore };
}
