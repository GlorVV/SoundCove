export function Loading({ children = 'Loading…' }) { return <p role="status">{children}</p>; }

export function ErrorBox({ message, onRetry }) {
  return (
    <div className="box error" role="alert">
      <p>{message}</p>
      {onRetry && <button type="button" onClick={onRetry}>Try again</button>}
    </div>
  );
}

export function Notice({ children }) { return <div className="box notice" role="status">{children}</div>; }
