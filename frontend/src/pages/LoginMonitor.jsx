import { useState } from 'react';
import { User, AlertTriangle } from 'lucide-react';
import ResultCard from '../components/ResultCard';
import SaveToast from '../components/SaveToast';
import { detectLogin } from '../lib/api';
import { saveDetection } from '../lib/store';
import styles from './DetectionPage.module.css';

// Matches LoginRequest schema exactly
const DEFAULTS = {
  username:             'test_user',
  country:              'IN',
  hour_of_day:          3,
  day_of_week:          6,
  failed_attempts:      8,
  known_device:         0,
  vpn_enabled:          1,
  new_location:         1,
  is_business_hours:    0,
  login_duration:       2,
  ip_country_mismatch:  1,
  new_device:           1,
  typing_speed_anomaly: 0.9,
  session_duration:     60,
  concurrent_sessions:  1,
  bytes_transferred:    500,
  login_frequency_24h:  15,
};

const NORMAL = {
  username:             'regular_user',
  country:              'IN',
  hour_of_day:          10,
  day_of_week:          2,
  failed_attempts:      0,
  known_device:         1,
  vpn_enabled:          0,
  new_location:         0,
  is_business_hours:    1,
  login_duration:       120,
  ip_country_mismatch:  0,
  new_device:           0,
  typing_speed_anomaly: 0.1,
  session_duration:     1800,
  concurrent_sessions:  1,
  bytes_transferred:    5000,
  login_frequency_24h:  2,
};

const FIELDS = [
  { key: 'hour_of_day',          label: 'Hour of Day (0–23)',         type: 'number', min: 0,   max: 23,  step: 1 },
  { key: 'day_of_week',          label: 'Day of Week (0=Mon, 6=Sun)', type: 'number', min: 0,   max: 6,   step: 1 },
  { key: 'failed_attempts',      label: 'Failed Login Attempts',      type: 'number', min: 0,   max: 50,  step: 1 },
  { key: 'known_device',         label: 'Known Device (1=Yes, 0=No)', type: 'number', min: 0,   max: 1,   step: 1 },
  { key: 'vpn_enabled',          label: 'VPN Detected (1=Yes, 0=No)', type: 'number', min: 0,   max: 1,   step: 1 },
  { key: 'new_location',         label: 'New Location (1=Yes, 0=No)', type: 'number', min: 0,   max: 1,   step: 1 },
  { key: 'is_business_hours',    label: 'Business Hours (1=Yes)',     type: 'number', min: 0,   max: 1,   step: 1 },
  { key: 'ip_country_mismatch',  label: 'Country Mismatch (1=Yes)',   type: 'number', min: 0,   max: 1,   step: 1 },
  { key: 'typing_speed_anomaly', label: 'Typing Anomaly Score (0–1)', type: 'number', min: 0,   max: 1,   step: 0.1 },
  { key: 'concurrent_sessions',  label: 'Concurrent Sessions',        type: 'number', min: 1,   max: 20,  step: 1 },
];

export default function LoginMonitor() {
  const [form, setForm] = useState({ ...DEFAULTS });
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(false);

  function update(key, val) {
    setForm(f => ({ ...f, [key]: parseFloat(val) }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setResult(null);
    setError(null);
    try {
      const data = await detectLogin(form);
      saveDetection(data, 'suspicious_login');
      setResult(data);
      setSaved(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className={styles.root}>
      <div className="page-header">
        <div>
          <div className="page-eyebrow">Detection · Login</div>
          <h1 className="page-title">Anomalous Login Monitor</h1>
          <p className="page-desc">
            Enter login-session behavioural features. Isolation Forest and XGBoost ensemble
            detects credential-stuffing, impossible travel, and bot-driven login patterns.
          </p>
        </div>
        <div className={styles.modelTag}>XGBoost + Isolation Forest</div>
      </div>

      <div className={styles.layout}>
        <div className={styles.formCol}>
          <div className={styles.formCard}>
            <form onSubmit={handleSubmit}>
              <div className={styles.formGrid}>
                {FIELDS.map(f => (
                  <div key={f.key} className="form-group">
                    <label className="form-label">{f.label}</label>
                    <input
                      type="number"
                      className="form-input"
                      min={f.min}
                      max={f.max}
                      step={f.step}
                      value={form[f.key]}
                      onChange={e => update(f.key, e.target.value)}
                    />
                  </div>
                ))}
              </div>

              {loading && (
                <div className="alert alert-warning" style={{ marginTop: '1rem' }}>
                  ⏳ Connecting to AI backend… This can take up to 60 seconds on first request (server is waking up). Please wait.
                </div>
              )}

              {error && (
                <div className="alert alert-danger" style={{ marginTop: '1rem' }}>
                  <AlertTriangle size={15} /> {error.includes('timeout') || error.includes('Network')
                    ? 'The backend is still waking up. Please wait 30 seconds and try again.'
                    : error}
                </div>
              )}

              <div className={styles.formFooter}>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setForm({ ...DEFAULTS })}
                  style={{ fontSize: '0.82rem' }}
                >
                  Load anomalous sample
                </button>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setForm({ ...NORMAL })}
                  style={{ fontSize: '0.82rem' }}
                >
                  Load normal sample
                </button>
                <button type="submit" className="btn btn-primary" disabled={loading}>
                  {loading ? 'Analysing…' : 'Analyse Login'}
                </button>
              </div>
            </form>
          </div>

          <div className={styles.infoCard}>
            <h3 className={styles.infoTitle}>Detection signals</h3>
            <ul className={styles.infoList}>
              <li>Night login (3 AM) + unknown device + VPN = high anomaly score.</li>
              <li>8 failed attempts before success = credential stuffing indicator.</li>
              <li>Country mismatch triggers impossible travel detection.</li>
              <li>Typing speed anomaly detects automated/bot logins.</li>
            </ul>
          </div>
        </div>

        <div className={styles.resultCol}>
          {result ? (
            <ResultCard result={result} />
          ) : (
            <div className={styles.emptyResult}>
              <img
                src="https://images.unsplash.com/photo-1614064641938-3bbee52942c7?w=600&q=80"
                alt="Cybersecurity access control"
                className={styles.emptyImg}
                loading="lazy"
              />
              <p className={styles.emptyText}>Analysis results will appear here</p>
            </div>
          )}
        </div>
      </div>

      <SaveToast show={saved} onHide={() => setSaved(false)} />
    </div>
  );
}
