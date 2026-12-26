import { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, BookOpen, CheckCheck, FileText, MessageSquare, X } from 'lucide-react';
import { apiRequest } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';

const TYPE_META = {
  request_update: { label: 'Request Update', Icon: FileText, cls: 'badge-info' },
  legal_awareness: { label: 'Legal Awareness', Icon: BookOpen, cls: 'badge-success' },
  message: { label: 'New Message', Icon: MessageSquare, cls: 'badge-navy' },
  system: { label: 'Update', Icon: Bell, cls: 'badge-navy' },
};

export default function NotificationBell({ onNavigate, onOpenGuide }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [filter, setFilter] = useState('all'); // 'all' | 'unread'
  const wrapRef = useRef(null);

  const load = useCallback(async () => {
    if (!user) {
      setItems([]);
      setUnread(0);
      return;
    }
    try {
      const data = await apiRequest('/api/notifications');
      setItems(data.notifications || []);
      setUnread(data.unread_count || 0);
    } catch {
      // ignore transient network errors
    }
  }, [user]);

  useEffect(() => {
    load();
    if (!user) return;
    const timer = window.setInterval(load, 25000);
    return () => window.clearInterval(timer);
  }, [user, load]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  if (!user) return null;

  const markRead = async (item) => {
    if (!item.is_read) {
      try {
        const res = await apiRequest(`/api/notifications/${item.id}/read`, { method: 'PATCH' });
        setUnread(res.unread_count);
        setItems((prev) => prev.map((n) => (n.id === item.id ? { ...n, is_read: true } : n)));
      } catch {
        // ignore
      }
    }
  };

  const handleOpenItem = async (item) => {
    await markRead(item);
    setOpen(false);
    if (item.target_page === 'rights' && item.target_id && item.target_id.includes('-')) {
      onOpenGuide?.(item.target_id);
    } else {
      onNavigate?.(item.target_page || 'dashboard');
    }
  };

  const markAllRead = async () => {
    try {
      await apiRequest('/api/notifications/read-all', { method: 'POST' });
      setUnread(0);
      setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
    } catch {
      // ignore
    }
  };

  const dismissItem = async (e, id) => {
    e.stopPropagation();
    try {
      const res = await apiRequest(`/api/notifications/${id}`, { method: 'DELETE' });
      setItems((prev) => prev.filter((n) => n.id !== id));
      setUnread(res.unread_count);
    } catch {
      // ignore
    }
  };

  const visible = filter === 'unread' ? items.filter((n) => !n.is_read) : items;

  return (
    <div className="notif-wrap" ref={wrapRef}>
      <button
        type="button"
        className="notif-bell-btn"
        aria-expanded={open}
        aria-label={`Notifications${unread > 0 ? `, ${unread} unread` : ''}`}
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) load();
        }}
      >
        <Bell size={19} aria-hidden="true" />
        {unread > 0 && (
          <span className="notif-badge" aria-hidden="true">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="notif-panel" role="region" aria-label="Notifications panel">
          <div className="notif-panel__head">
            <div>
              <strong>Notifications</strong>
              <span className="field-hint" style={{ marginLeft: 6 }}>
                {unread} unread
              </span>
            </div>
            {unread > 0 && (
              <button type="button" className="auth-inline-link" onClick={markAllRead}>
                <CheckCheck size={13} style={{ verticalAlign: '-2px', marginRight: 3 }} aria-hidden="true" />
                Mark all read
              </button>
            )}
          </div>

          <div className="notif-panel__filters">
            <button
              type="button"
              className={`chip-btn${filter === 'all' ? ' is-active' : ''}`}
              onClick={() => setFilter('all')}
            >
              All ({items.length})
            </button>
            <button
              type="button"
              className={`chip-btn${filter === 'unread' ? ' is-active' : ''}`}
              onClick={() => setFilter('unread')}
            >
              Unread ({unread})
            </button>
          </div>

          <div className="notif-list">
            {visible.length === 0 ? (
              <div style={{ padding: '22px 16px', textAlign: 'center' }} className="field-hint">
                {filter === 'unread' ? 'You are all caught up!' : 'No notifications yet.'}
              </div>
            ) : (
              visible.map((n) => {
                const meta = TYPE_META[n.type] || TYPE_META.system;
                const { Icon } = meta;
                return (
                  <div
                    key={n.id}
                    role="button"
                    tabIndex={0}
                    className={`notif-item${!n.is_read ? ' is-unread' : ''}`}
                    onClick={() => handleOpenItem(n)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleOpenItem(n);
                      }
                    }}
                  >
                    <div className="notif-item__top">
                      <span className={`badge ${meta.cls}`}>
                        <Icon size={11} aria-hidden="true" />
                        {meta.label}
                      </span>
                      <button
                        type="button"
                        aria-label="Dismiss notification"
                        className="notif-dismiss"
                        onClick={(e) => dismissItem(e, n.id)}
                      >
                        <X size={13} />
                      </button>
                    </div>
                    <strong className="notif-item__title">{n.title}</strong>
                    <span className="notif-item__body">{n.body}</span>
                    <span className="field-hint" style={{ fontSize: '0.72rem' }}>
                      {new Date(n.created_at + (n.created_at.endsWith('Z') ? '' : 'Z')).toLocaleString()}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
