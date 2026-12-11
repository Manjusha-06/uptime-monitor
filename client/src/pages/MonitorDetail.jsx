import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import api, { errorMessage } from '../api/client';
import { ErrorState, LoadingState } from '../components/PageState';
import StatusBadge from '../components/StatusBadge';

const formatDate = (value) => value ? new Date(value).toLocaleString() : 'Ongoing';
const duration = (start, end) => {
  if (!start) return '—';
  const milliseconds = Math.max(0, new Date(end || Date.now()) - new Date(start));
  const totalMinutes = Math.floor(milliseconds / 60000);
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;
  return [days ? `${days}d` : null, hours ? `${hours}h` : null, `${minutes}m`].filter(Boolean).join(' ');
};

export default function MonitorDetail() {
  const { id } = useParams();
  const [monitor, setMonitor] = useState(null);
  const [checks, setChecks] = useState([]);
  const [stats, setStats] = useState(null);
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDetails = useCallback(async () => {
    setError('');
    try {
      const [monitorResponse, checksResponse, statsResponse, incidentsResponse] = await Promise.all([
        api.get(`/api/monitors/${id}`),
        api.get(`/api/monitors/${id}/checks`, { params: { limit: 50 } }),
        api.get(`/api/monitors/${id}/stats`),
        api.get(`/api/monitors/${id}/incidents`),
      ]);
      setMonitor(monitorResponse.data.monitor);
      setChecks((checksResponse.data.checks || []).slice().reverse().map((check) => ({
        ...check,
        timeLabel: check.checkedAt ? new Date(check.checkedAt).toLocaleTimeString() : '',
      })));
      setStats(statsResponse.data.stats);
      setIncidents(incidentsResponse.data.incidents || []);
    } catch (loadError) {
      setError(errorMessage(loadError));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    setLoading(true);
    loadDetails();
  }, [loadDetails]);

  if (loading) return <LoadingState label="Loading monitor history…" />;
  if (error && !monitor) return <div className="detail-page"><ErrorState message={error} onRetry={loadDetails} /><Link className="back-link" to="/">← Back to dashboard</Link></div>;

  return (
    <div className="detail-page">
      <Link className="back-link" to="/">← All monitors</Link>
      {error && <ErrorState message={error} onRetry={loadDetails} />}
      <section className="detail-heading">
        <div>
          <div className="eyebrow">MONITOR DETAILS</div>
          <h1>{monitor?.name}</h1>
          <a className="monitor-url" href={monitor?.url} target="_blank" rel="noreferrer">{monitor?.url}</a>
        </div>
        <StatusBadge status={monitor?.currentStatus} />
      </section>

      <section className="stat-grid">
        <article className="stat-card panel">
          <span>24-hour uptime</span>
          <strong>{Number(stats?.uptimePercentage || 0).toFixed(2)}<small>%</small></strong>
        </article>
        <article className="stat-card panel">
          <span>Average response</span>
          <strong>{Math.round(stats?.averageResponseTimeMs || 0)}<small> ms</small></strong>
        </article>
        <article className="stat-card panel">
          <span>Checks in 24 hours</span>
          <strong>{stats?.totalChecks || 0}</strong>
        </article>
      </section>

      <section className="panel chart-panel">
        <div className="panel-heading">
          <div><div className="eyebrow">PERFORMANCE</div><h2>Response time</h2></div>
          <span className="muted">Last 50 checks</span>
        </div>
        {checks.length === 0 ? (
          <div className="empty-chart">No check history yet.</div>
        ) : (
          <div className="chart-wrap">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={checks} margin={{ top: 12, right: 12, bottom: 4, left: 0 }}>
                <CartesianGrid stroke="#e9edf4" vertical={false} />
                <XAxis dataKey="timeLabel" tick={{ fill: '#8a94a6', fontSize: 11 }} axisLine={false} tickLine={false} minTickGap={28} />
                <YAxis unit=" ms" tick={{ fill: '#8a94a6', fontSize: 11 }} axisLine={false} tickLine={false} width={66} />
                <Tooltip labelFormatter={(label) => label} formatter={(value) => [`${value} ms`, 'Response']} />
                <Line type="monotone" dataKey="responseTimeMs" stroke="#4f6df5" strokeWidth={2.5} dot={false} activeDot={{ r: 5 }} connectNulls />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      <section className="panel incidents-panel">
        <div className="panel-heading">
          <div><div className="eyebrow">HISTORY</div><h2>Incidents</h2></div>
          <span className="count-pill">{incidents.length}</span>
        </div>
        {incidents.length === 0 ? (
          <p className="muted empty-incidents">No incidents recorded for this monitor.</p>
        ) : (
          <div className="incident-list">
            {incidents.map((incident) => (
              <article className="incident-row" key={incident._id}>
                <div className={`incident-indicator ${incident.status === 'OPEN' ? 'incident-open' : ''}`} />
                <div className="incident-main">
                  <strong>{incident.reason || 'Monitor unavailable'}</strong>
                  <span>Started {formatDate(incident.startedAt)}</span>
                </div>
                <div className="incident-end">
                  <span>{incident.status === 'OPEN' ? 'Ongoing' : `Resolved ${formatDate(incident.resolvedAt)}`}</span>
                  <small>{duration(incident.startedAt, incident.resolvedAt)}</small>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
