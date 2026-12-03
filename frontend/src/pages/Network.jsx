import { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import ResultCard from '../components/ResultCard';
import SaveToast from '../components/SaveToast';
import { detectNetwork } from '../lib/api';
import { saveDetection } from '../lib/store';
import styles from './DetectionPage.module.css';

// NetworkRequest expects: { features: dict[str, float] }
// protocol_type: 0=tcp, 1=udp, 2=icmp (numeric)

const DOS_SAMPLE = {
  protocol_type: 0,      // tcp
  src_bytes: 1032,
  dst_bytes: 0,
  duration: 0,
  serror_rate: 1.0,
  rerror_rate: 0.0,
  root_shell: 0,
  num_failed_logins: 0,
  same_srv_rate: 1.0,
  dst_host_count: 255,
  packets_per_sec: 15000,
  bytes_per_sec: 50000,
};

const NORMAL_SAMPLE = {
  protocol_type: 0,
  src_bytes: 500,
  dst_bytes: 2000,
  duration: 5,
  serror_rate: 0.0,
  rerror_rate: 0.0,
  root_shell: 0,
  num_failed_logins: 0,
  same_srv_rate: 1.0,
  dst_host_count: 1,
  packets_per_sec: 10,
  bytes_per_sec: 500,
};

const PROBE_SAMPLE = {
  protocol_type: 0,
  src_bytes: 0,
  dst_bytes: 0,
  duration: 0,
  serror_rate: 0.0,
  rerror_rate: 0.9,
  root_shell: 0,
  num_failed_logins: 0,
  same_srv_rate: 0.05,
  dst_host_count: 200,
  packets_per_sec: 500,
  bytes_per_sec: 100,
};

const FIELDS = [
  { key: 'protocol_type',    label: 'Protocol (0=TCP, 1=UDP, 2=ICMP)', min: 0, max: 2,          step: 1 },
  { key: 'src_bytes',        label: 'Source Bytes',                     min: 0, max: 10000000,   step: 1 },
  { key: 'dst_bytes',        label: 'Destination Bytes',                min: 0, max: 10000000,   step: 1 },
  { key: 'duration',         label: 'Duration (seconds)',               min: 0, max: 86400,      step: 1 },
  { key: 'serror_rate',      label: 'SYN Error Rate (0–1)',             min: 0, max: 1,          step: 0.01 },
  { key: 'rerror_rate',      label: 'REJ Error Rate (0–1)',             min: 0, max: 1,          step: 0.01 },
  { key: 'root_shell',       label: 'Root Shell (0=No, 1=Yes)',         min: 0, max: 1,          step: 1 },
  { key: 'num_failed_logins',label: 'Failed Logins',                    min: 0, max: 100,        step: 1 },
  { key: 'same_srv_rate',    label: 'Same Service Rate (0–1)',          min: 0, max: 1,          step: 0.01 },
  { key: 'dst_host_count',   label: 'Destination Host Count',          min: 0, max: 255,        step: 1 },
  { key: 'packets_per_sec',  label: 'Packets per Second',              min: 0, max: 100000,     step: 1 },
  { key: 'bytes_per_sec',    label: 'Bytes per Second',                min: 0, max: 1000000,    step: 1 },
];

export default function Network() {
  const [form, setForm] = useState({ ...DOS_SAMPLE });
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
      // API expects: { features: { key: float, ... } }
      const data = await detectNetwork({ features: form });
      saveDetection(data, 'network_anomaly');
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
          <div className="page-eyebrow">Detection · Network</div>
          <h1 className="page-title">Network Intrusion Detection</h1>
          <p className="page-desc">
            Enter network flow features. XGBoost trained on NSL-KDD classifies
            traffic as Normal, DoS, Probe, R2L, or U2R attack.
          </p>
        </div>
        <div className={styles.modelTag}>XGBoost · NSL-KDD · 41 Features</div>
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
                      step={f.step}
                      min={f.min}
                      max={f.max}
                      value={form[f.key]}
                      onChange={e => update(f.key, e.target.value)}
                    />
                  </div>
                ))}
              </div>

              {loading && (
                <div className="alert alert-warning" style={{ marginTop: '1rem' }}>
                  ⏳ Connecting to AI backend… This can take up to 60 seconds on first request. Please wait.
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
                <button type="button" className="btn btn-outline" onClick={() => setForm({ ...DOS_SAMPLE })} style={{ fontSize: '0.82rem' }}>
                  DoS Attack
                </button>
                <button type="button" className="btn btn-outline" onClick={() => setForm({ ...PROBE_SAMPLE })} style={{ fontSize: '0.82rem' }}>
                  Port Probe
                </button>
                <button type="button" className="btn btn-outline" onClick={() => setForm({ ...NORMAL_SAMPLE })} style={{ fontSize: '0.82rem' }}>
                  Normal Traffic
                </button>
                <button type="submit" className="btn btn-primary" disabled={loading}>
                  {loading ? 'Analysing…' : 'Analyse Traffic'}
                </button>
              </div>
            </form>
          </div>

          <div className={styles.infoCard}>
            <h3 className={styles.infoTitle}>Attack taxonomy (NSL-KDD)</h3>
            <ul className={styles.infoList}>
              <li><strong>DoS</strong> — High SYN error rate + high packet rate.</li>
              <li><strong>Probe</strong> — High REJ error rate + many destination hosts.</li>
              <li><strong>U2R</strong> — Root shell spawned during session.</li>
              <li><strong>R2L</strong> — Multiple failed network logins.</li>
            </ul>
          </div>
        </div>

        <div className={styles.resultCol}>
          {result ? (
            <ResultCard result={result} />
          ) : (
            <div className={styles.emptyResult}>
              <img
                src="https://images.unsplash.com/photo-1544197150-b99a580bb7a8?w=600&q=80"
                alt="Network traffic monitoring"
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
