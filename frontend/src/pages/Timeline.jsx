import { useEffect, useState } from 'react';
import { RefreshCw, Trash2 } from 'lucide-react';
import { loadDetections, clearDetections } from '../lib/store';
import { riskToStatus, formatDate } from '../lib/riskUtils';
import styles from './Timeline.module.css';

export default function Timeline() {
  const [detections, setDetections] = useState([]);

  function refresh() {
    setDetections(loadDetections(500));
  }

  useEffect(() => {
    refresh();
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, []);

  return (
    <div className={styles.root}>
      <div className="page-header">
        <div>
          <div className="page-eyebrow">Analysis · History</div>
          <h1 className="page-title">Detection Timeline</h1>
          <p className="page-desc">Every detection you have run — stored locally in this browser.</p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button className="btn btn-outline" onClick={refresh} style={{ fontSize: '0.82rem', padding: '0.5rem 1rem' }}>
            <RefreshCw size={14} /> Refresh
          </button>
          {detections.length > 0 && (
            <button
              className="btn btn-outline"
              style={{ fontSize: '0.82rem', padding: '0.5rem 1rem', color: '#dc2626', borderColor: '#dc2626' }}
              onClick={() => { clearDetections(); refresh(); }}
            >
              <Trash2 size={14} /> Clear all
            </button>
          )}
        </div>
      </div>

      {detections.length === 0 ? (
        <div className={styles.empty}>
          <img
            src="https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=400&q=80"
            alt="Empty"
            style={{ width: 200, borderRadius: 16, opacity: 0.5 }}
            loading="lazy"
          />
          <p>No detections yet. Run an analysis on any detection page.</p>
        </div>
      ) : (
        <div className={styles.tableCard}>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Threat Type</th>
                  <th>Model</th>
                  <th>Algorithm</th>
                  <th>Risk Level</th>
                  <th>Score</th>
                  <th>Probability</th>
                  <th>Verdict</th>
                  <th>Time</th>
                </tr>
              </thead>
              <tbody>
                {detections.map((d, i) => (
                  <tr key={d.id || i}>
                    <td className={styles.numCell}>{i + 1}</td>
                    <td><span className={styles.typeTag}>{(d.threat_type || '—').replace(/_/g,' ')}</span></td>
                    <td className={styles.modelCell}>{d.model_name || '—'}</td>
                    <td className={styles.algoCell}>{d.algorithm || '—'}</td>
                    <td><span className={`badge badge-${riskToStatus(d.risk_level)}`}>{d.risk_level || '—'}</span></td>
                    <td className={styles.numCell}>{d.risk_score != null ? d.risk_score.toFixed(3) : '—'}</td>
                    <td className={styles.numCell}>{d.probability != null ? `${(d.probability * 100).toFixed(1)}%` : '—'}</td>
                    <td className={d.is_threat ? styles.threatCell : styles.cleanCell}>
                      {d.is_threat ? '⚠ Threat' : '✓ Clean'}
                    </td>
                    <td className={styles.timeCell}>{formatDate(d.timestamp)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className={styles.tableFooter}>
            {detections.length} detection{detections.length !== 1 ? 's' : ''} recorded
          </div>
        </div>
      )}
    </div>
  );
}
