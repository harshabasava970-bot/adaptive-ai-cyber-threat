import { useState } from 'react';
import { Zap, AlertTriangle, CheckCircle, ChevronDown, ChevronUp } from 'lucide-react';
import FusionDiagram from '../components/FusionDiagram';
import RiskGauge from '../components/RiskGauge';
import { fuseThreat } from '../lib/api';
import { riskToStatus } from '../lib/riskUtils';
import styles from './ThreatFusion.module.css';

// ── Exact schemas matching backend FusedRequest ──────────────────

// LoginRequest fields (exact field names from schemas.py)
const SAMPLE_LOGIN = {
  username:             'attacker_bot',
  country:              'RU',            // non-IN → ip_country_mismatch triggers
  hour_of_day:          3,
  day_of_week:          6,
  failed_attempts:      8,
  known_device:         0,               // unknown device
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

// NetworkRequest: { features: dict[str, float] } — numeric protocol_type
const SAMPLE_NETWORK_FEATURES = {
  protocol_type:    0,       // 0=tcp
  src_bytes:        1032,
  dst_bytes:        0,
  duration:         0,
  serror_rate:      1.0,
  rerror_rate:      0.0,
  root_shell:       0,
  num_failed_logins: 0,
  same_srv_rate:    1.0,
  dst_host_count:   255,
  packets_per_sec:  15000,
  bytes_per_sec:    50000,
};

export default function ThreatFusion() {
  const [emailText, setEmailText]       = useState('');
  const [urlText, setUrlText]           = useState('');
  const [includeLogin, setIncludeLogin] = useState(false);
  const [includeNetwork, setIncludeNetwork] = useState(false);
  const [result, setResult]             = useState(null);
  const [loading, setLoading]           = useState(false);
  const [error, setError]               = useState(null);
  const [expanded, setExpanded]         = useState({});

  function toggleExpand(key) {
    setExpanded(e => ({ ...e, [key]: !e[key] }));
  }

  async function handleSubmit(e) {
    e.preventDefault();

    // Build payload matching FusedRequest schema exactly
    const payload = {};

    if (emailText.trim())
      payload.phishing = { email_text: emailText.trim(), model: 'ensemble' };

    if (urlText.trim())
      payload.url = { url: urlText.trim() };

    if (includeLogin)
      payload.login = SAMPLE_LOGIN;

    if (includeNetwork)
      payload.network = { features: SAMPLE_NETWORK_FEATURES };

    if (!Object.keys(payload).length) {
      setError('Please provide at least one input (email, URL, or toggle login/network).');
      return;
    }

    setLoading(true);
    setResult(null);
    setError(null);
    try {
      const data = await fuseThreat(payload);
      setResult(data);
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
  }

  return (
    <div className={styles.root}>
      <div className="page-header">
        <div>
          <div className="page-eyebrow">Analysis · Multi-Source</div>
          <h1 className="page-title">Threat Fusion Engine</h1>
          <p className="page-desc">
            Submit any combination of email, URL, login, and network inputs.
            All four ML models run in parallel — one composite risk score returned.
          </p>
        </div>
        <div className={styles.modelTag}><Zap size={13} /> Multi-Model Fusion</div>
      </div>

      {/* Animated diagram + result gauge */}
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
        {/* ── Form ── */}
        <div className={styles.formCol}>
          <div className={styles.formCard}>
            <form onSubmit={handleSubmit}>

              {/* Email */}
              <div className="form-group" style={{ marginBottom: '1rem' }}>
                <label className="form-label">📧 Email Content <span style={{ color: 'var(--muted)', fontWeight: 400 }}>(optional)</span></label>
                <textarea
                  className="form-input"
                  rows={5}
                  placeholder="Paste suspicious email body here…"
                  value={emailText}
                  onChange={e => setEmailText(e.target.value)}
                />
              </div>

              {/* URL */}
              <div className="form-group" style={{ marginBottom: '1.2rem' }}>
                <label className="form-label">🔗 URL <span style={{ color: 'var(--muted)', fontWeight: 400 }}>(optional)</span></label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="http://suspicious-site.tk/login"
                  value={urlText}
                  onChange={e => setUrlText(e.target.value)}
                />
              </div>

              {/* Login + Network toggles */}
              <div className={styles.toggleSection}>
                <div className={styles.toggleSectionTitle}>Additional checks (uses built-in anomalous sample data)</div>
                <div className={styles.toggleRow}>
                  <label className={styles.toggle}>
                    <input type="checkbox" checked={includeLogin} onChange={e => setIncludeLogin(e.target.checked)} />
                    <span className={styles.toggleSlider} />
                    <div>
                      <div className={styles.toggleLabel}>👤 Login Anomaly Check</div>
                      <div className={styles.toggleDesc}>3 AM login · unknown device · VPN · 8 failed attempts · RU country</div>
                    </div>
                  </label>
                  <label className={styles.toggle}>
                    <input type="checkbox" checked={includeNetwork} onChange={e => setIncludeNetwork(e.target.checked)} />
                    <span className={styles.toggleSlider} />
                    <div>
                      <div className={styles.toggleLabel}>⚡ Network Traffic Check</div>
                      <div className={styles.toggleDesc}>DoS pattern · 100% SYN error rate · 15,000 pkt/s · 255 hosts</div>
                    </div>
                  </label>
                </div>
              </div>

              {loading && (
                <div className="alert alert-warning" style={{ margin: '1rem 0 0' }}>
                  ⏳ Running all models… First request may take up to 60 seconds (server waking up).
                </div>
              )}

              {error && (
                <div className="alert alert-danger" style={{ margin: '1rem 0 0' }}>
                  <AlertTriangle size={15} /> {error.includes('timeout') || error.includes('Network')
                    ? 'Backend is waking up — please wait 30 seconds and try again.'
                    : error}
                </div>
              )}

              <div className={styles.formFooter}>
                <button type="button" className="btn btn-outline" onClick={loadAllSamples} style={{ fontSize: '0.82rem' }}>
                  Load all sample data
                </button>
                <button type="submit" className="btn btn-primary" disabled={loading}>
                  {loading ? 'Fusing…' : <><Zap size={15} /> Run Fusion Analysis</>}
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* ── Results ── */}
        {result && (
          <div className={styles.resultCol}>

            {/* Per-model accordion */}
            {result.predictions && Object.entries(result.predictions).map(([key, pred]) => (
              <div key={key} className={styles.predCard}>
                <button className={styles.predHeader} onClick={() => toggleExpand(key)}>
                  <div className={styles.predLeft}>
                    <span className={`badge badge-${riskToStatus(pred.risk_level)}`}>{pred.risk_level}</span>
                    <span className={styles.predName}>{key.replace(/_/g, ' ').toUpperCase()}</span>
                  </div>
                  <div className={styles.predRight}>
                    <span className={styles.predScore}>{
                      pred.risk_score != null ? (pred.risk_score * 100).toFixed(0) + '%' : '—'
                    }</span>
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

            {/* Recommendations */}
            {result.recommendations?.length > 0 && (
              <div className={styles.recommendCard}>
                <h3 className={styles.recommendTitle}>Recommendations</h3>
                <ul className={styles.recommendList}>
                  {result.recommendations.map((r, i) => <li key={i}>{r}</li>)}
                </ul>
              </div>
            )}

            {/* Active threats */}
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
    </div>
  );
}
