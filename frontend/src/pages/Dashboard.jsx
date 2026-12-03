import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend,
} from 'recharts';
import { Shield, Mail, Link2, User, Network, AlertTriangle, CheckCircle, TrendingUp, ArrowRight, Trash2 } from 'lucide-react';
import KpiCard from '../components/KpiCard';
import { checkHealth } from '../lib/api';
import { loadDetections, getThreatCounts, getStats, clearDetections } from '../lib/store';
import { riskToStatus, formatDate } from '../lib/riskUtils';
import styles from './Dashboard.module.css';

const COLORS = ['#B86F52', '#8B5A42', '#6B4226', '#4A2C1A', '#C4A882'];

const MODULE_LINKS = [
  { icon: Mail,    label: 'Phishing Email', path: '/phishing', color: '#B86F52' },
  { icon: Link2,   label: 'URL Analyser',   path: '/url',      color: '#8B5A42' },
  { icon: User,    label: 'Login Monitor',  path: '/login',    color: '#6B4226' },
  { icon: Network, label: 'Network IDS',    path: '/network',  color: '#4A2C1A' },
];

export default function Dashboard() {
  const [detections, setDetections] = useState([]);
  const [health, setHealth]         = useState(null);
  const [stats, setStats]           = useState({ total: 0, threats: 0, avgScore: 0, maxScore: 0 });

  function refresh() {
    const d = loadDetections(50);
    setDetections(d);
    setStats(getStats());
  }

  useEffect(() => {
    refresh();
    checkHealth().then(setHealth).catch(() => {});
    // Re-read store every time window gets focus (user came back from detection page)
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, []);

  const threatCounts = getThreatCounts();
  const barData = Object.entries(threatCounts).map(([k, v]) => ({ name: k.replace(/_/g, ' '), count: v }));
  const pieData = [
    { name: 'Threats', value: stats.threats },
    { name: 'Clean',   value: stats.total - stats.threats },
  ];

  return (
    <div className={styles.root}>
      <div className="page-header">
        <div>
          <div className="page-eyebrow">Overview</div>
          <h1 className="page-title">Dashboard</h1>
          <p className="page-desc">All detection activity from this browser session.</p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          <div className={styles.healthBadge} data-ok={String(health?.status === 'healthy')}>
            {health
              ? health.status === 'healthy'
                ? <><CheckCircle size={14} /> API Online</>
                : <><AlertTriangle size={14} /> API Degraded</>
              : '—'}
          </div>
          {detections.length > 0 && (
            <button
              className="btn btn-outline"
              style={{ fontSize: '0.78rem', padding: '0.4rem 0.8rem', color: '#dc2626', borderColor: '#dc2626' }}
              onClick={() => { clearDetections(); refresh(); }}
            >
              <Trash2 size={13} /> Clear history
            </button>
          )}
        </div>
      </div>

      {/* KPIs */}
      <div className={styles.kpiRow}>
        <KpiCard title="Total Detections"  value={stats.total}                                icon={Shield}        />
        <KpiCard title="Threats Detected"  value={stats.threats}                             icon={AlertTriangle} accent={stats.threats > 0} />
        <KpiCard title="Avg Risk Score"    value={stats.total ? stats.avgScore.toFixed(2) : '—'}  icon={TrendingUp}    />
        <KpiCard title="Peak Risk Score"   value={stats.total ? stats.maxScore.toFixed(2) : '—'}  icon={CheckCircle}   />
      </div>

      {/* Quick access */}
      <div className={styles.quickRow}>
        {MODULE_LINKS.map(m => (
          <Link key={m.path} to={m.path} className={styles.quickCard} style={{ '--accent': m.color }}>
            <div className={styles.quickIcon}><m.icon size={20} strokeWidth={1.8} /></div>
            <span className={styles.quickLabel}>{m.label}</span>
            <ArrowRight size={14} className={styles.quickArrow} />
          </Link>
        ))}
      </div>

      {/* Charts */}
      {stats.total > 0 && (
        <div className={styles.chartRow}>
          <div className={styles.chartCard}>
            <h3 className={styles.chartTitle}>Detections by Threat Type</h3>
            {barData.length > 0 ? (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={barData} barCategoryGap="30%">
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#8C7B70' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#8C7B70' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ background: '#FFFDF8', border: '1px solid #E8DDD4', borderRadius: 10, fontSize: 12 }} />
                  <Bar dataKey="count" radius={[6,6,0,0]}>
                    {barData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : <div className={styles.emptyChart}>No threat data yet.</div>}
          </div>

          <div className={styles.chartCard}>
            <h3 className={styles.chartTitle}>Threat vs Clean</h3>
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={pieData} cx="50%" cy="50%" innerRadius={55} outerRadius={80} paddingAngle={3} dataKey="value">
                  <Cell fill="#B86F52" />
                  <Cell fill="#C4A882" />
                </Pie>
                <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
                <Tooltip contentStyle={{ background: '#FFFDF8', border: '1px solid #E8DDD4', borderRadius: 10, fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Recent detections table */}
      <div className={styles.tableCard}>
        <div className={styles.tableHeader}>
          <h3 className={styles.chartTitle}>Recent Detections</h3>
          <Link to="/timeline" className={styles.viewAll}>View all <ArrowRight size={13} /></Link>
        </div>
        {detections.length === 0 ? (
          <div className={styles.emptyChart}>
            No detections yet — go to any detection page and run an analysis.
          </div>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Risk Level</th>
                  <th>Score</th>
                  <th>Verdict</th>
                  <th>Time</th>
                </tr>
              </thead>
              <tbody>
                {detections.slice(0, 10).map((d, i) => (
                  <tr key={i}>
                    <td><span className={styles.typeTag}>{(d.threat_type || '—').replace(/_/g,' ')}</span></td>
                    <td><span className={`badge badge-${riskToStatus(d.risk_level)}`}>{d.risk_level || '—'}</span></td>
                    <td>{d.risk_score != null ? d.risk_score.toFixed(3) : '—'}</td>
                    <td className={d.is_threat ? styles.threatCell : styles.cleanCell}>
                      {d.is_threat ? '⚠ Threat' : '✓ Clean'}
                    </td>
                    <td className={styles.timeCell}>{formatDate(d.timestamp)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
