import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errorMessage } from '../api/client';
import StatusBadge from '../components/StatusBadge';
import { ErrorState, LoadingState } from '../components/PageState';

const localTime = (value) => value ? new Date(value).toLocaleString() : 'Not checked yet';

export default function Dashboard() {
  const [monitors, setMonitors] = useState([]);
  const [latestChecks, setLatestChecks] = useState({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ name: '', url: '', intervalMinutes: '5' });
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const loadMonitors = useCallback(async (initial = false) => {
    if (initial) setLoading(true);
    else setRefreshing(true);
    setError('');
    try {
      const { data } = await api.get('/api/monitors');
      const rows = data.monitors || [];
      setMonitors(rows);
      const latest = await Promise.all(rows.map(async (monitor) => {
        try {
          const result = await api.get(`/api/monitors/${monitor._id}/checks`, { params: { limit: 1 } });
          return [monitor._id, result.data.checks?.[0] || null];
        } catch {
          return [monitor._id, null];
        }
      }));
      setLatestChecks(Object.fromEntries(latest));
    } catch (loadError) {
      setError(errorMessage(loadError));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadMonitors(true);
    const timer = window.setInterval(() => loadMonitors(false), 30000);
    return () => window.clearInterval(timer);
  }, [loadMonitors]);

  const createMonitor = async (event) => {
    event.preventDefault();
    const intervalMinutes = Number(form.intervalMinutes);
    if (form.name.trim().length < 2 || !form.url.trim()) {
      setFormError('Add a monitor name and URL.');
      return;
    }
    try {
      const url = new URL(form.url);
      if (!['http:', 'https:'].includes(url.protocol)) throw new Error();
    } catch {
      setFormError('Enter a valid HTTP or HTTPS URL.');
      return;
    }
    if (!Number.isInteger(intervalMinutes) || intervalMinutes < 1 || intervalMinutes > 60) {
      setFormError('Interval must be a whole number from 1 to 60 minutes.');
      return;
    }
    setSaving(true);
    setFormError('');
    try {
      await api.post('/api/monitors', { name: form.name.trim(), url: form.url.trim(), intervalMinutes });
      setForm({ name: '', url: '', intervalMinutes: '5' });
      await loadMonitors(false);
    } catch (createError) {
      setFormError(errorMessage(createError));
    } finally {
      setSaving(false);
    }
  };

  const toggleMonitor = async (monitor) => {
    try {
      const { data } = await api.patch(`/api/monitors/${monitor._id}/toggle`);
      setMonitors((current) => current.map((item) => item._id === monitor._id ? data.monitor : item));
    } catch (toggleError) {
      setError(errorMessage(toggleError));
    }
  };

  const deleteMonitor = async (id) => {
    try {
      await api.delete(`/api/monitors/${id}`);
      setMonitors((current) => current.filter((monitor) => monitor._id !== id));
      setDeletingId(null);
    } catch (deleteError) {
      setError(errorMessage(deleteError));
      setDeletingId(null);
    }
  };

  if (loading) return <LoadingState label="Loading your monitors…" />;

  return (
    <div className="dashboard-page">
      <section className="page-heading">
        <div>
          <div className="eyebrow">OVERVIEW</div>
          <h1>Your monitors</h1>
          <p className="muted">A clear view of your websites and services.</p>
        </div>
        <button className="button button-quiet" onClick={() => loadMonitors(false)} disabled={refreshing}>
          {refreshing ? 'Refreshing…' : 'Refresh'}
        </button>
      </section>

      {error && <ErrorState message={error} onRetry={() => loadMonitors(false)} />}

      <section className="panel add-panel">
        <div>
          <div className="eyebrow">NEW MONITOR</div>
          <h2>Add a website</h2>
        </div>
        <form className="monitor-form" onSubmit={createMonitor}>
          <label>
            Name
            <input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Marketing site" required />
          </label>
          <label>
            URL
            <input type="url" value={form.url} onChange={(event) => setForm({ ...form, url: event.target.value })} placeholder="https://example.com" required />
          </label>
          <label className="interval-field">
            Interval
            <span className="input-suffix">
              <input type="number" min="1" max="60" step="1" value={form.intervalMinutes} onChange={(event) => setForm({ ...form, intervalMinutes: event.target.value })} required />
              <span>min</span>
            </span>
          </label>
          <button className="button button-primary" disabled={saving}>{saving ? 'Adding…' : 'Add monitor'}</button>
        </form>
        {formError && <div className="notice notice-error" role="alert">{formError}</div>}
      </section>

      <div className="section-title">
        <h2>All websites <span className="count-pill">{monitors.length}</span></h2>
      </div>
      {monitors.length === 0 ? (
        <div className="empty-state panel">
          <div className="empty-icon">↗</div>
          <h3>No monitors yet</h3>
          <p className="muted">Add a website above to start tracking its uptime.</p>
        </div>
      ) : (
        <div className="monitor-grid">
          {monitors.map((monitor) => {
            const check = latestChecks[monitor._id];
            return (
              <article className="monitor-card panel" key={monitor._id}>
                <div className="monitor-card-top">
                  <div className="site-avatar">{monitor.name?.slice(0, 1).toUpperCase()}</div>
                  <StatusBadge status={monitor.currentStatus} />
                </div>
                <Link className="monitor-title" to={`/monitors/${monitor._id}`}>{monitor.name}</Link>
                <a className="monitor-url" href={monitor.url} target="_blank" rel="noreferrer">{monitor.url}</a>
                <div className="monitor-meta">
                  <div><span>Response</span><strong>{check?.responseTimeMs != null ? `${check.responseTimeMs} ms` : '—'}</strong></div>
                  <div><span>Last checked</span><strong>{localTime(monitor.lastCheckedAt || check?.checkedAt)}</strong></div>
                  <div><span>Interval</span><strong>Every {monitor.intervalMinutes} min</strong></div>
                </div>
                {deletingId === monitor._id ? (
                  <div className="confirm-row">
                    <span>Delete this monitor?</span>
                    <button className="button button-danger" onClick={() => deleteMonitor(monitor._id)}>Delete</button>
                    <button className="button button-quiet" onClick={() => setDeletingId(null)}>Cancel</button>
                  </div>
                ) : (
                  <div className="card-actions">
                    <button className="button button-quiet" onClick={() => toggleMonitor(monitor)}>{monitor.isActive ? 'Pause' : 'Resume'}</button>
                    <button className="button button-quiet danger-text" onClick={() => setDeletingId(monitor._id)}>Delete</button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
