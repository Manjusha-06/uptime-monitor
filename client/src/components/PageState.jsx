export function LoadingState({ label = 'Loading…' }) {
  return <div className="page-state" role="status">{label}</div>;
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="notice notice-error" role="alert">
      <span>{message}</span>
      {onRetry && <button className="button button-quiet" onClick={onRetry}>Try again</button>}
    </div>
  );
}
