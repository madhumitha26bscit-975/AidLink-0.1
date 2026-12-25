import { X } from 'lucide-react';

export default function ToastRegion({ toasts, onDismiss }) {
  if (!toasts.length) return null;
  return (
    <div className="toast-region" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`toast ${t.type === 'error' ? 'toast--error' : t.type === 'success' ? 'toast--success' : ''}`}
        >
          <span>{t.message}</span>
          <button
            type="button"
            onClick={() => onDismiss(t.id)}
            aria-label="Dismiss notification"
            style={{ background: 'none', border: 0, color: '#fff', cursor: 'pointer', display: 'grid', padding: 2 }}
          >
            <X size={16} />
          </button>
        </div>
      ))}
    </div>
  );
}
