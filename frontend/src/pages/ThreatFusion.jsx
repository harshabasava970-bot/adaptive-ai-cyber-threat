import { useState } from 'react';
import { Zap, AlertTriangle, CheckCircle, ChevronDown, ChevronUp, Settings } from 'lucide-react';
import FusionDiagram from '../components/FusionDiagram';
import RiskGauge from '../components/RiskGauge';
import SaveToast from '../components/SaveToast';
import { fuseThreat } from '../lib/api';
import { riskToStatus } from '../lib/riskUtils';
import { saveFusionDetection } from '../lib/store';
import styles from './ThreatFusion.module.css';

// ── Default sample values ─────────────────────────────────────────

const DEFAULT_LOGIN = {
  username:             'attacker_bot',
  country:              'RU',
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
  concurrent_sessions:  3,
  bytes_transferred:    500,
  login_frequency_24h:  15,
};

const DEFAULT_NETWORK = {
  protocol_type:     0,
  src_bytes:         1032,
  dst_bytes:         0,
  duration:          0,
  serror_rate:       1.0,
  rerror_rate:       0.0,
  root_shell:        0,
  num_failed_logins: 0,
  same_srv_rate:     1.0,
  dst_host_count:    255,
  packets_per_sec:   15000,
  bytes_per_sec:     50000,
};

// ── Field definitions ─────────────────────────────────────────────

const LOGIN_FIELDS = [
  { key: 'hour_of_day',          label: 'Hour of Day (0–23)',          min: 0,   max: 23,  step: 1   },
  { key: 'day_of_week',          label: 'Day of Week (0=Mon, 6=Sun)',  min: 0,   max: 6,   step: 1   },
  { key: 'failed_attempts',      label: 'Failed Login Attempts',       min: 0,   max: 50,  step: 1   },
  { key: 'known_device',         label: 'Known Device (1=Yes, 0=No)',  min: 0,   max: 1,   step: 1   },
  { key: 'vpn_enabled',          label: 'VPN Detected (1=Yes, 0=No)', min: 0,   max: 1,   step: 1   },
  { key: 'new_location',         label: 'New Location (1=Yes, 0=No)', min: 0,   max: 1,   step: 1   },
  { key: 'is_business_hours',    label: 'Business Hours (1=Yes)',      min: 0,   max: 1,   step: 1   },
  { key: 'ip_country_mismatch',  label: 'Country Mismatch (1=Yes)',    min: 0,   max: 1,   step: 1   },
  { key: 'typing_speed_anomaly', label: 'Typing Anomaly (0.0–1.0)',    min: 0,   max: 1,   step: 0.1 },
  { key: 'concurrent_sessions',  label: 'Concurrent Sessions',         min: 1,   max: 20,  step: 1   },
];

const NETWORK_FIELDS = [
  { key: 'protocol_type',     label: 'Protocol (0=TCP 1=UDP 2=ICMP)', min: 0,   max: 2,       step: 1    },
  { key: 'src_bytes',         label: 'Source Bytes',                   min: 0,   max: 9999999, step: 1    },
  { key: 'dst_bytes',         label: 'Destination Bytes',              min: 0,   max: 9999999, step: 1    },
  { key: 'duration',          label: 'Duration (seconds)',             min: 0,   max: 86400,   step: 1    },
  { key: 'serror_rate',       label: 'SYN Error Rate (0.0–1.0)',       min: 0,   max: 1,       step: 0.01 },
  { key: 'rerror_rate',       label: 'REJ Error Rate (0.0–1.0)',       min: 0,   max: 1,       step: 0.01 },
  { key: 'root_shell',        label: 'Root Shell (0=No, 1=Yes)',       min: 0,   max: 1,       step: 1    },
  { key: 'num_failed_logins', label: 'Failed Logins',                  min: 0,   max: 100,     step: 1    },
  { key: 'same_srv_rate',     label: 'Same Service Rate (0.0–1.0)',    min: 0,   max: 1,       step: 0.01 },
  { key: 'dst_host_count',    label: 'Destination Host Count',         min: 0,   max: 255,     step: 1    },
  { key: 'packets_per_sec',   label: 'Packets per Second',             min: 0,   max: 100000,  step: 1    },
  { key: 'bytes_per_sec',     label: 'Bytes per Second',               min: 0,   max: 1000000, step: 1    },
];

// ── Reusable collapsible manual input panel ───────────────────────

function ManualPanel({ title, fields, values, onChange, onLoadSample, sampleLabel }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={styles.manualPanel}>
      <button className={styles.manualToggle} type="button" onClick={() => setOpen(o => !o)}>
        <Settings size={13} />
        {open ? 'Hide manual inputs' : 'Edit values manually'}
        {open ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
      </button>
      {open && (
        <div className={styles.manualBody}>
          <div className={styles.manualGrid}>
            {fields.map(f => (
              <div key={f.key} className={styles.manualField}>
                <label className={styles.manualLabel}>{f.label}</label>
                <input
                  type="number"
                  className="form-input"
                  style={{ padding: '0.45rem 0.7rem', fontSize: '0.85rem' }}
                  min={f.min}
                  max={f.max}
                  step={f.step}
                  value={values[f.key] ?? ''}
                  onChange={e => onChange(f.key, e.target.value)}
                />
              </div>
            ))}
          </div>
          <button
            type="button"
            className="btn btn-outline"
            style={{ fontSize: '0.78rem', padding: '0.4rem 0.9rem', marginTop: '0.75rem' }}
            onClick={onLoadSample}
          >
            Reset to {sampleLabel}
          </button>
        </div>
      )}
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────

export default function ThreatFusion() {
  const [emailText, setEmailText]           = useState('');
  const [urlText, setUrlText]               = useState('');
  const [includeLogin, setIncludeLogin]     = useState(false);
  const [includeNetwork, setIncludeNetwork] = useState(false);
  const [loginVals, setLoginVals]           = useState({ ...DEFAULT_LOGIN });
  const [networkVals, setNetworkVals]       = useState({ ...DEFAULT_NETWORK });
  const [result, setResult]                 = useState(null);
  const [loading, setLoading]               = useState(false);
  const [error, setError]                   = useState(null);
  const [expanded, setExpanded]             = useState({});
  const [saved, setSaved]                   = useState(false);

  function updateLogin(key, val) {
    setLoginVals(v => ({ ...v, [key]: parseFloat(val) }));
  }
  function updateNetwork(key, val) {
    setNetworkVals(v => ({ ...v, [key]: parseFloat(val) }));
  }
  function toggleExpand(key) {
    setExpanded(e => ({ ...e, [key]: !e[key] }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const payload = {};

    if (emailText.trim())
      payload.phishing = { email_text: emailText.trim(), model: 'ensemble' };
    if (urlText.trim())
      payload.url = { url: urlText.trim() };
    if (includeLogin)
      payload.login = loginVals;
    if (includeNetwork)
      payload.network = { features: networkVals };

    if (!Object.keys(payload).length) {
      setError('Please provide at least one input.');
      return;
    }

    setLoading(true);
    setResult(null);
    setError(null);
    try {
      const data = await fuseThreat(payload);
      saveFusionDetection(data);
      setResult(data);
      setSaved(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function loadAllSamples() {
    setEmailText('Dear Customer, your account has been suspended. Click to restore: http://secure-login.tk/restore');
    setUrlText('http://paypal-secure-login.tk/account?verify=true');
    setIncludeLogin(true);
    setIncludeNetwork(true);
    setLoginVals({ ...DEFAULT_LOGIN });
    setNetworkVals({ ...DEFAULT_NETWORK });
  }

  return (
    <div className={styles.root}>
      <div className="page-header">
        <div>
          <div className="page-eyebrow">Analysis · Multi-Source</div>
          <h1 className="page-title">Threat Fusion Engine</h1>
          <p className="page-desc">
            Combine email, URL, login behaviour, and network traffic — all four ML models
            run together and return one composite risk verdict.
          </p>
        </div>
        <div className={styles.modelTag}><Zap size={13} /> Multi-Model Fusion</div>
      </div>

      {/* Diagram + Gauge */}
      <div className={styles.topGrid}>
        <div className={styles.diagramWrap}>
          <FusionDiagram width={440} height={240} active={loading || !!result} />
        </div>
        {result && (
          <div className={styles.verdictWrap}>
            <RiskGauge score={result.composite_risk_score * 100} level={result.risk_level} />
            <div className={styles.verdictBadge} data-threat={String(result.is_threat)}>
              {result.is_threat
                ? <><AlertTriangle size={16} /> THREAT DETECTED</>
                : <><CheckCircle size={16} /> NO ACTIVE THREAT</>}
            </div>
            <p className={styles.verdictSummary}>{result.summary}</p>
          </div>
        )}
      </div>

      <div className={styles.layout}>
        {/* ── Form column ── */}
        <div className={styles.formCol}>
          <div className={styles.formCard}>
            <form onSubmit={handleSubmit}>

              {/* Email */}
              <div className="form-group" style={{ marginBottom: '1rem' }}>
                <label className="form-label">📧 Email Content <span style={{ color: 'var(--muted)', fontWeight: 400 }}>(optional)</span></label>
                <textarea
                  className="form-input"
                  rows={4}
                  placeholder="Paste suspicious email body here…"
                  value={emailText}
                  onChange={e => setEmailText(e.target.value)}
                />
              </div>

              {/* URL */}
              <div className="form-group" style={{ marginBottom: '1.4rem' }}>
                <label className="form-label">🔗 URL <span style={{ color: 'var(--muted)', fontWeight: 400 }}>(optional)</span></label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="http://suspicious-site.tk/login"
                  value={urlText}
                  onChange={e => setUrlText(e.target.value)}
                />
              </div>

              {/* Login toggle */}
              <div className={styles.checkSection}>
                <label className={styles.checkRow}>
                  <input
                    type="checkbox"
                    checked={includeLogin}
                    onChange={e => setIncludeLogin(e.target.checked)}
                    className={styles.checkbox}
                  />
                  <div className={styles.checkText}>
                    <span className={styles.checkLabel}>👤 Login Anomaly Check</span>
                    <span className={styles.checkDesc}>3 AM · unknown device · VPN · 8 failed attempts · RU country</span>
                  </div>
                </label>
                {includeLogin && (
                  <ManualPanel
                    title="Login values"
                    fields={LOGIN_FIELDS}
                    values={loginVals}
                    onChange={updateLogin}
                    onLoadSample={() => setLoginVals({ ...DEFAULT_LOGIN })}
                    sampleLabel="anomalous sample"
                  />
                )}
              </div>

              {/* Network toggle */}
              <div className={styles.checkSection} style={{ marginTop: '0.75rem' }}>
                <label className={styles.checkRow}>
                  <input
                    type="checkbox"
                    checked={includeNetwork}
                    onChange={e => setIncludeNetwork(e.target.checked)}
                    className={styles.checkbox}
                  />
                  <div className={styles.checkText}>
                    <span className={styles.checkLabel}>⚡ Network Traffic Check</span>
                    <span className={styles.checkDesc}>DoS pattern · 100% SYN error rate · 15,000 pkt/s · 255 hosts</span>
                  </div>
                </label>
                {includeNetwork && (
                  <ManualPanel
                    title="Network values"
                    fields={NETWORK_FIELDS}
                    values={networkVals}
                    onChange={updateNetwork}
                    onLoadSample={() => setNetworkVals({ ...DEFAULT_NETWORK })}
                    sampleLabel="DoS sample"
                  />
                )}
              </div>

              {loading && (
                <div className="alert alert-warning" style={{ margin: '1rem 0 0' }}>
                  ⏳ Running all models… First request may take up to 60 seconds (server waking up).
                </div>
              )}
              {error && (
                <div className="alert alert-danger" style={{ margin: '1rem 0 0' }}>
                  <AlertTriangle size={15} /> {error.includes('timeout') || error.includes('Network')
                    ? 'Backend is waking up — wait 30 seconds and try again.'
                    : error}
                </div>
              )}

              <div className={styles.formFooter}>
                <button type="button" className="btn btn-outline" onClick={loadAllSamples} style={{ fontSize: '0.82rem' }}>
                  Load all samples
                </button>
                <button type="submit" className="btn btn-primary" disabled={loading}>
                  {loading ? 'Fusing…' : <><Zap size={15} /> Run Fusion Analysis</>}
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* ── Results column ── */}
        {result && (
          <div className={styles.resultCol}>
            {result.predictions && Object.entries(result.predictions).map(([key, pred]) => (
              <div key={key} className={styles.predCard}>
                <button className={styles.predHeader} onClick={() => toggleExpand(key)}>
                  <div className={styles.predLeft}>
                    <span className={`badge badge-${riskToStatus(pred.risk_level)}`}>{pred.risk_level}</span>
                    <span className={styles.predName}>{key.replace(/_/g, ' ').toUpperCase()}</span>
                  </div>
                  <div className={styles.predRight}>
                    <span className={styles.predScore}>
                      {pred.risk_score != null ? (pred.risk_score * 100).toFixed(0) + '%' : '—'}
                    </span>
                    {expanded[key] ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                  </div>
                </button>
                {expanded[key] && (
                  <div className={styles.predBody}>
                    <p className={styles.predDetail}><strong>Verdict:</strong> {pred.is_threat ? '⚠ Threat' : '✓ Clean'}</p>
                    <p className={styles.predDetail}><strong>Algorithm:</strong> {pred.algorithm}</p>
                    {pred.explanation?.reasoning && (
                      <p className={styles.predDetail}><strong>Reasoning:</strong> {pred.explanation.reasoning}</p>
                    )}
                  </div>
                )}
              </div>
            ))}

            {result.recommendations?.length > 0 && (
              <div className={styles.recommendCard}>
                <h3 className={styles.recommendTitle}>Recommendations</h3>
                <ul className={styles.recommendList}>
                  {result.recommendations.map((r, i) => <li key={i}>{r}</li>)}
                </ul>
              </div>
            )}

            {result.active_threats?.length > 0 && (
              <div className={styles.activeThreats}>
                <h3>Active Threats</h3>
                <div className={styles.threatTags}>
                  {result.active_threats.map(t => (
                    <span key={t} className="badge badge-critical">{t}</span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <SaveToast show={saved} onHide={() => setSaved(false)} />
    </div>
  );
}
