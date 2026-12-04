import { useState } from 'react';
import { FileText, Download, AlertTriangle, FileSpreadsheet } from 'lucide-react';
import { downloadCsv, downloadPdf } from '../lib/api';
import { loadDetections } from '../lib/store';
import styles from './Reports.module.css';

export default function Reports() {
  const [csvLoading, setCsvLoading] = useState(false);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  function getDetections() {
    const detections = loadDetections(300);
    if (!detections.length) throw new Error('No detection history found. Run at least one analysis first.');
    return detections;
  }

  function handleCsv() {
    setCsvLoading(true);
    setError(null);
    setSuccess(null);
    try {
      const detections = getDetections();
      const headers = [
        'id', 'type', 'is_threat', 'risk_score', 'risk_level',
        'model_name', 'algorithm', 'reasoning', 'top_feature', 'timestamp'
      ];
      const rows = detections.map(d => [
        d.id ?? '',
        d.type ?? '',
        d.is_threat ?? '',
        d.risk_score != null ? (d.risk_score * 100).toFixed(1) : '',
        d.risk_level ?? '',
        d.model_name ?? '',
        d.algorithm ?? '',
        `"${(d.reasoning ?? '').replace(/"/g, '""')}"`,
        `"${(d.top_feature ?? '').replace(/"/g, '""')}"`,
        d.timestamp ?? '',
      ]);
      const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `threat_detections_${new Date().toISOString().slice(0,10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      setSuccess(`CSV downloaded — ${detections.length} detection(s) exported.`);
    } catch (e) {
      setError(e.message);
    } finally {
      setCsvLoading(false);
    }
  }

  function handlePdf() {
    setPdfLoading(true);
    setError(null);
    setSuccess(null);
    try {
      const detections = getDetections();
      const threats = detections.filter(d => d.is_threat);
      const avgScore = detections.reduce((s, d) => s + (d.risk_score ?? 0), 0) / detections.length;

      const typeCounts = detections.reduce((acc, d) => {
        const t = d.type ?? 'unknown';
        acc[t] = (acc[t] ?? 0) + 1;
        return acc;
      }, {});

      const rows = detections.slice(0, 100).map(d => `
        <tr>
          <td>${new Date(d.timestamp).toLocaleString()}</td>
          <td>${(d.type ?? '').replace(/_/g, ' ')}</td>
          <td style="color:${d.is_threat ? '#dc2626' : '#16a34a'};font-weight:600">
            ${d.is_threat ? '⚠ Threat' : '✓ Clean'}
          </td>
          <td>${d.risk_score != null ? (d.risk_score * 100).toFixed(1) + '%' : '—'}</td>
          <td>${d.risk_level ?? '—'}</td>
          <td>${d.model_name ?? '—'}</td>
        </tr>`).join('');

      const typeRows = Object.entries(typeCounts).map(([k, v]) =>
        `<tr><td>${k.replace(/_/g, ' ')}</td><td>${v}</td></tr>`).join('');

      const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  <title>Threat Detection Report</title>
  <style>
    body { font-family: Arial, sans-serif; color: #1a1a1a; margin: 40px; }
    h1 { color: #b86f52; font-size: 22px; border-bottom: 2px solid #b86f52; padding-bottom: 8px; }
    h2 { font-size: 15px; color: #3f291b; margin-top: 28px; }
    .meta { font-size: 12px; color: #666; margin-bottom: 24px; }
    .kpi { display: flex; gap: 24px; margin: 16px 0 28px; }
    .kpi-box { background: #fdf6f0; border: 1px solid #e8d4c3; border-radius: 8px;
                padding: 12px 20px; text-align: center; }
    .kpi-box .num { font-size: 26px; font-weight: 700; color: #b86f52; }
    .kpi-box .lbl { font-size: 11px; color: #666; margin-top: 2px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 10px; }
    th { background: #3f291b; color: #fff; padding: 8px 10px; text-align: left; }
    td { padding: 7px 10px; border-bottom: 1px solid #eee; }
    tr:nth-child(even) td { background: #fdf6f0; }
    .footer { margin-top: 40px; font-size: 11px; color: #999; border-top: 1px solid #eee; padding-top: 10px; }
  </style>
</head>
<body>
  <h1>🛡 Adaptive Cyber Threat Detection — Report</h1>
  <div class="meta">
    Generated: ${new Date().toLocaleString()} &nbsp;|&nbsp;
    Framework: DistilBERT · XGBoost · Isolation Forest · SHAP-LIME
  </div>

  <div class="kpi">
    <div class="kpi-box"><div class="num">${detections.length}</div><div class="lbl">Total Detections</div></div>
    <div class="kpi-box"><div class="num">${threats.length}</div><div class="lbl">Threats Found</div></div>
    <div class="kpi-box"><div class="num">${(avgScore * 100).toFixed(1)}%</div><div class="lbl">Avg Risk Score</div></div>
    <div class="kpi-box"><div class="num">${((threats.length / detections.length) * 100).toFixed(1)}%</div><div class="lbl">Threat Rate</div></div>
  </div>

  <h2>Detections by Type</h2>
  <table style="width:300px">
    <tr><th>Type</th><th>Count</th></tr>
    ${typeRows}
  </table>

  <h2>Detection History (latest ${Math.min(detections.length, 100)})</h2>
  <table>
    <tr>
      <th>Timestamp</th><th>Type</th><th>Verdict</th>
      <th>Risk Score</th><th>Risk Level</th><th>Model</th>
    </tr>
    ${rows}
  </table>

  <div class="footer">
    Adaptive Explainable Multi-Source Cyber Threat Detection Framework
    using DistilBERT, XGBoost, Isolation Forest and SHAP-LIME
  </div>
</body>
</html>`;

      const printWin = window.open('', '_blank', 'width=900,height=700');
      printWin.document.write(html);
      printWin.document.close();
      printWin.focus();
      printWin.print();
      setSuccess(`PDF report opened — ${detections.length} detection(s) included.`);
    } catch (e) {
      setError(e.message);
    } finally {
      setPdfLoading(false);
    }
  }

  return (
    <div className={styles.root}>
      <div className="page-header">
        <div>
          <div className="page-eyebrow">Reports · Export</div>
          <h1 className="page-title">Reports & Exports</h1>
          <p className="page-desc">
            Download a full history of all threat-detection events as a structured CSV
            or a formatted PDF report.
          </p>
        </div>
      </div>

      <div className={styles.hero}>
        <img
          src="https://images.unsplash.com/photo-1456324504439-367cee3b3c32?w=1200&q=80"
          alt="Business reports and analytics on desk"
          className={styles.heroImg}
          loading="lazy"
        />
        <div className={styles.heroOverlay} />
        <div className={styles.heroText}>
          <h2>Compliance-ready threat intelligence exports</h2>
          <p>All detections, scores, model names, and timestamps in one download.</p>
        </div>
      </div>

      {error && (
        <div className="alert alert-danger" style={{ marginBottom: '1.5rem' }}>
          <AlertTriangle size={15} /> {error}
        </div>
      )}
      {success && (
        <div className="alert alert-success" style={{ marginBottom: '1.5rem' }}>
          ✓ {success}
        </div>
      )}

      <div className={styles.cardRow}>
        <div className={styles.reportCard}>
          <div className={styles.reportIcon}>
            <FileSpreadsheet size={28} strokeWidth={1.4} />
          </div>
          <div className={styles.reportBody}>
            <h3 className={styles.reportTitle}>CSV Export</h3>
            <p className={styles.reportDesc}>
              Structured comma-separated file with all detection events from your browser history.
              Columns: id, type, is_threat, risk_score, risk_level, model_name, algorithm, reasoning, top_feature, timestamp.
              Import directly into Excel, pandas, or any BI tool.
            </p>
            <div className={styles.reportMeta}>
              <span>Format: .csv</span>
              <span>LocalStorage data</span>
            </div>
          </div>
          <button
            className="btn btn-primary"
            onClick={handleCsv}
            disabled={csvLoading}
            style={{ marginTop: 'auto', alignSelf: 'flex-start' }}
          >
            {csvLoading ? 'Preparing…' : <><Download size={15} /> Download CSV</>}
          </button>
        </div>

        <div className={styles.reportCard}>
          <div className={styles.reportIcon}>
            <FileText size={28} strokeWidth={1.4} />
          </div>
          <div className={styles.reportBody}>
            <h3 className={styles.reportTitle}>PDF Report</h3>
            <p className={styles.reportDesc}>
              Formatted threat intelligence report with summary statistics from your browser history,
              risk distribution charts, and detailed detection listings.
              Opens in print dialog for PDF save.
            </p>
            <div className={styles.reportMeta}>
              <span>Format: .pdf</span>
              <span>LocalStorage data</span>
            </div>
          </div>
          <button
            className="btn btn-primary"
            onClick={handlePdf}
            disabled={pdfLoading}
            style={{ marginTop: 'auto', alignSelf: 'flex-start' }}
          >
            {pdfLoading ? 'Generating…' : <><Download size={15} /> Download PDF</>}
          </button>
        </div>
      </div>

      <div className={styles.infoGrid}>
        <div className={styles.infoItem}>
          <h4>What's included</h4>
          <ul>
            <li>Full detection event history</li>
            <li>Risk scores and levels for each event</li>
            <li>Model name and algorithm used</li>
            <li>Inference time and probability scores</li>
            <li>Timestamps (UTC)</li>
          </ul>
        </div>
        <div className={styles.infoItem}>
          <h4>Recommended uses</h4>
          <ul>
            <li>SOC audit trail and incident documentation</li>
            <li>Academic research and analysis</li>
            <li>Performance benchmarking across time windows</li>
            <li>Regulatory compliance reporting</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
