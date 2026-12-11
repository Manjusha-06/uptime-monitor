export default function StatusBadge({ status }) {
  const value = (status || 'UNKNOWN').toUpperCase();
  return <span className={`status-badge status-${value.toLowerCase()}`}>{value}</span>;
}
