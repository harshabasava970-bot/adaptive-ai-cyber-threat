import { useEffect, useState } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell,
  LineChart, Line, CartesianGrid,
  PieChart, Pie, Legend,
} from 'recharts';
import { RefreshCw } from 'lucide-react';
import { loadDetections, getStats, getThreatCounts } from '../lib/store';
import KpiCard from '../components/KpiCard';
import { Shield, TrendingUp, Activity, AlertTriangle } from 'lucide-react';
import styles from './Analytics.module.css';

const COLORS = ['#B86F52', '#8B5A42', '#6B4226', '#4A2C1A', '#C4A882', '#A07858'];

export default function Analytics() {
  const [detections, setDetections] = useState([]);
  const [stats, setStats]           = useState({ total: 0, threats: 0, avgScore: 0, maxScore: 0 });

  function refresh() {
    setDetections(loadDetections(500));
    setStats(getStats());
  }

  useEffect(() => {
    refresh();
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, []);

  // Threat type bar data
  const threatCounts = getThreatCounts();
  const barData = Object.entries(threatCounts).map(([k, v]) => ({
    name: k.replace(/_/g, ' '), count: v,
  }));

  // Risk level pie
  const levelCounts = detections.reduce((acc, d) => {
    const l = d.risk_level || 'unknown';
    acc[l] = (acc[l] || 0) + 1;
    return acc;
  }, {});
  const levelData = Object.entries(levelCounts).map(([name, value]) => ({ name, value }));

  // Model usage
  const modelCounts = detections.reduce((acc, d) => {
    const m = d.model_name || 'Unknown';
    acc[m] = (acc[m] || 0) + 1;
    return acc;
  }, {});
  const modelData = Object.entries(modelCounts).map(([name, value]) => ({ name, value }));

  // Risk score timeline (last 30)
  const timelineData = detections.slice(0, 30).reverse().map((d, i) => ({
    idx: i + 1,
    score: parseFloat((d.risk_score || 0).toFixed(3)),
  }));

  return (
    <div className={styles.root}>
      <div className="page-header">
        <div>
          <div className="page-eyebrow">Analysis · Metrics</div>
          <h1 className="page-title">Analytics</h1>
          <p className="page-desc">Aggregated metrics from all your detection sessions.</p>
        </div>
        <button className="btn btn-outline" onClick={refresh} style={{ fontSize: '0.82rem', padding: '0.5rem 1rem' }}>
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      <div className={styles.kpiRow}>
        <KpiCard title="Total Detections" value={stats.total}                                      icon={Shield}        />
        <KpiCard title="Threats Found"    value={stats.threats}                                    icon={AlertTriangle} accent={stats.threats > 0} />
        <KpiCard title="Avg Risk Score"   value={stats.total ? stats.avgScore.toFixed(3) : '—'}   icon={TrendingUp}    />
        <KpiCard title="Peak Risk Score"  value={stats.total ? stats.maxScore.toFixed(3) : '—'}   icon={Activity}      />
      </div>

      {stats.total === 0 ? (
        <div style={{ textAlign: 'center', padding: '4rem', color: 'var(--muted)' }}>
          No detections yet — run some analyses to see charts here.
        </div>
      ) : (
        <div className={styles.chartGrid}>
          {/* Threat type bar */}
          <div className={styles.chartCard}>
            <h3 className={styles.chartTitle}>Threats by Type</h3>
            {barData.length > 0 ? (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={barData} barCategoryGap="30%">
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#8C7B70' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#8C7B70' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ background: '#FFFDF8', border: '1px solid #E8DDD4', borderRadius: 10, fontSize: 12 }} />
                  <Bar dataKey="count" radius={[6,6,0,0]}>
                    {barData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : <div className={styles.empty}>No confirmed threats yet.</div>}
          </div>

          {/* Risk score timeline */}
          <div className={styles.chartCard}>
            <h3 className={styles.chartTitle}>Risk Score Timeline (last 30)</h3>
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={timelineData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(232,221,212,0.8)" />
                <XAxis dataKey="idx" tick={{ fontSize: 11, fill: '#8C7B70' }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 1]} tick={{ fontSize: 11, fill: '#8C7B70' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ background: '#FFFDF8', border: '1px solid #E8DDD4', borderRadius: 10, fontSize: 12 }} />
                <Line type="monotone" dataKey="score" stroke="#B86F52" strokeWidth={2.5}
                  dot={{ fill: '#B86F52', r: 3 }} activeDot={{ r: 5 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* Risk level pie */}
          <div className={styles.chartCard}>
            <h3 className={styles.chartTitle}>Risk Level Distribution</h3>
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={levelData} cx="50%" cy="50%" innerRadius={55} outerRadius={80} paddingAngle={3} dataKey="value">
                  {levelData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11 }} />
                <Tooltip contentStyle={{ background: '#FFFDF8', border: '1px solid #E8DDD4', borderRadius: 10, fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>

          {/* Model usage */}
          <div className={styles.chartCard}>
            <h3 className={styles.chartTitle}>Model Usage</h3>
            {modelData.length > 0 ? (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={modelData} layout="vertical" barCategoryGap="30%">
                  <XAxis type="number" tick={{ fontSize: 11, fill: '#8C7B70' }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="name" tick={{ fontSize: 10, fill: '#8C7B70' }} axisLine={false} tickLine={false} width={130} />
                  <Tooltip contentStyle={{ background: '#FFFDF8', border: '1px solid #E8DDD4', borderRadius: 10, fontSize: 12 }} />
                  <Bar dataKey="value" radius={[0,6,6,0]}>
                    {modelData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : <div className={styles.empty}>No model data.</div>}
          </div>
        </div>
      )}
    </div>
  );
}
