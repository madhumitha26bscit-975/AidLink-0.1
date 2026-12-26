import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Lightbulb,
  MessageSquareHeart,
  Send,
  Star,
  Trash2,
} from 'lucide-react';
import { apiRequest } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';

const RATING_LABELS = {
  1: 'Needs improvement',
  2: 'Fair',
  3: 'Good',
  4: 'Very helpful',
  5: 'Excellent',
};

function StarRow({ value, size = 15 }) {
  return (
    <span className="star-row" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          size={size}
          fill={n <= value ? '#f59e0b' : 'none'}
          color={n <= value ? '#d97706' : '#cbd5e1'}
          aria-hidden="true"
        />
      ))}
    </span>
  );
}

export default function FeedbackPage({ notify }) {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState(['Overall Experience']);
  const [stats, setStats] = useState({
    total: 0,
    reviews_count: 0,
    suggestions_count: 0,
    average_rating: 0,
    rating_breakdown: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
  });
  const [filterKind, setFilterKind] = useState('all'); // 'all' | 'review' | 'suggestion'
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [hoverRating, setHoverRating] = useState(0);
  const [error, setError] = useState('');
  const [submittedMsg, setSubmittedMsg] = useState('');

  const [form, setForm] = useState({
    kind: 'review',
    category: 'Overall Experience',
    rating: 5,
    title: '',
    message: '',
    author_name: user?.name || '',
    author_email: user?.email || '',
  });

  useEffect(() => {
    if (user) {
      setForm((prev) => ({
        ...prev,
        author_name: prev.author_name || user.name || '',
        author_email: prev.author_email || user.email || '',
      }));
    }
  }, [user]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = filterKind !== 'all' ? `?kind=${filterKind}` : '';
      const data = await apiRequest(`/api/feedback${qs}`);
      setItems(data.items || []);
      if (data.categories?.length) setCategories(data.categories);
      if (data.stats) setStats(data.stats);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [filterKind]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmittedMsg('');

    if (form.author_name.trim().length < 2) {
      setError('Please enter your name (at least 2 characters).');
      return;
    }
    if (form.kind === 'review' && (form.rating < 1 || form.rating > 5)) {
      setError('Please select a star rating from 1 to 5.');
      return;
    }
    if (form.title.trim().length < 4) {
      setError('Please enter a short headline (at least 4 characters).');
      return;
    }
    if (form.message.trim().length < 10) {
      setError('Please write at least 10 characters in your review or suggestion.');
      return;
    }

    setBusy(true);
    try {
      const res = await apiRequest('/api/feedback', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          rating: form.kind === 'review' ? form.rating : null,
        }),
      });
      setSubmittedMsg(res.message);
      notify?.(res.message, 'success');
      setForm((prev) => ({
        ...prev,
        title: '',
        message: '',
        rating: 5,
      }));
      await load();
    } catch (err) {
      setError(err.message || 'Could not submit feedback.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await apiRequest(`/api/feedback/${id}`, { method: 'DELETE' });
      notify?.('Feedback entry removed.', 'success');
      load();
    } catch (err) {
      notify?.(err.message, 'error');
    }
  };

  const activeStar = hoverRating || form.rating;

  return (
    <>
      <section className="page-hero">
        <div className="container">
          <span className="eyebrow" style={{ marginBottom: 10 }}>
            <MessageSquareHeart size={14} aria-hidden="true" />
            Community Feedback
          </span>
          <h1 className="page-hero__title">Reviews &amp; Suggestions</h1>
          <p className="page-hero__sub">
            Help us improve AidLink. Rate your experience with our legal awareness guides, directory, and assistance requests — or share ideas for new features.
          </p>

          <div className="stats-strip" style={{ marginTop: 24 }}>
            <div className="stat-card">
              <div className="stat-card__value" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {stats.average_rating > 0 ? stats.average_rating.toFixed(1) : '—'}
                <Star size={22} fill="#f59e0b" color="#d97706" aria-hidden="true" />
              </div>
              <div className="stat-card__label">Average Rating (out of 5)</div>
            </div>
            <div className="stat-card">
              <div className="stat-card__value">{stats.reviews_count}</div>
              <div className="stat-card__label">Citizen Reviews</div>
            </div>
            <div className="stat-card">
              <div className="stat-card__value">{stats.suggestions_count}</div>
              <div className="stat-card__label">Suggestions Shared</div>
            </div>
            <div className="stat-card">
              <div className="metric-bars" style={{ gap: 4 }}>
                {[5, 4, 3, 2, 1].map((s) => {
                  const count = stats.rating_breakdown?.[s] || 0;
                  const pct = stats.reviews_count ? Math.round((count / stats.reviews_count) * 100) : 0;
                  return (
                    <div key={s} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.73rem' }}>
                      <span style={{ width: 20, fontWeight: 600 }}>{s}★</span>
                      <div className="metric-bar-track" style={{ flex: 1, height: 6 }}>
                        <div className="metric-bar-fill" style={{ width: `${pct}%` }} />
                      </div>
                      <span style={{ width: 14, textAlign: 'right', color: 'var(--ink-muted)' }}>{count}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container dash-layout" style={{ gridTemplateColumns: 'minmax(0, 0.95fr) minmax(0, 1.05fr)' }}>
          {/* Submit Review / Suggestion Form */}
          <form className="card form-stack" onSubmit={handleSubmit} aria-labelledby="feedback-form-title">
            <h2 id="feedback-form-title" className="card__title" style={{ fontSize: '1.28rem' }}>
              Share Your Feedback
            </h2>

            <div className="auth-mode-tabs" role="tablist" aria-label="Feedback type" style={{ alignSelf: 'flex-start' }}>
              <button
                type="button"
                role="tab"
                aria-selected={form.kind === 'review'}
                className={`auth-mode-tab${form.kind === 'review' ? ' is-active' : ''}`}
                onClick={() => setForm({ ...form, kind: 'review' })}
              >
                <Star size={14} style={{ marginRight: 5, verticalAlign: '-2px' }} aria-hidden="true" />
                Leave a Review
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={form.kind === 'suggestion'}
                className={`auth-mode-tab${form.kind === 'suggestion' ? ' is-active' : ''}`}
                onClick={() => setForm({ ...form, kind: 'suggestion' })}
              >
                <Lightbulb size={14} style={{ marginRight: 5, verticalAlign: '-2px' }} aria-hidden="true" />
                Share a Suggestion
              </button>
            </div>

            {error && <div className="alert alert-danger" role="alert">{error}</div>}
            {submittedMsg && (
              <div className="alert alert-success" role="status">
                <CheckCircle2 size={18} aria-hidden="true" />
                <span>{submittedMsg}</span>
              </div>
            )}

            {form.kind === 'review' && (
              <div className="field">
                <span className="field-label">Your rating</span>
                <div className="star-picker" role="radiogroup" aria-label="Star rating">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      role="radio"
                      aria-checked={form.rating === n}
                      aria-label={`${n} star${n > 1 ? 's' : ''} — ${RATING_LABELS[n]}`}
                      className="star-picker__btn"
                      onMouseEnter={() => setHoverRating(n)}
                      onMouseLeave={() => setHoverRating(0)}
                      onClick={() => setForm({ ...form, rating: n })}
                    >
                      <Star
                        size={28}
                        fill={n <= activeStar ? '#f59e0b' : 'none'}
                        color={n <= activeStar ? '#d97706' : '#cbd5e1'}
                        aria-hidden="true"
                      />
                    </button>
                  ))}
                  <span style={{ fontSize: '0.86rem', fontWeight: 600, color: 'var(--blue-800)', marginLeft: 6 }}>
                    {RATING_LABELS[activeStar]}
                  </span>
                </div>
              </div>
            )}

            <div className="form-grid-2">
              <div className="field">
                <label htmlFor="fb-name">Your name <span aria-hidden="true">*</span></label>
                <input
                  id="fb-name"
                  required
                  minLength={2}
                  placeholder="e.g., Arjun Menon"
                  value={form.author_name}
                  onChange={(e) => setForm({ ...form, author_name: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="fb-email">Email (optional, kept private)</label>
                <input
                  id="fb-email"
                  type="email"
                  placeholder="you@example.org"
                  value={form.author_email}
                  onChange={(e) => setForm({ ...form, author_email: e.target.value })}
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="fb-cat">Area of AidLink</label>
              <select
                id="fb-cat"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                {categories.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="fb-title">
                {form.kind === 'review' ? 'Review headline' : 'Suggestion title'} <span aria-hidden="true">*</span>
              </label>
              <input
                id="fb-title"
                required
                minLength={4}
                maxLength={140}
                placeholder={form.kind === 'review' ? 'e.g., Clear and easy to follow' : 'e.g., Add regional language templates'}
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </div>

            <div className="field">
              <label htmlFor="fb-msg">
                {form.kind === 'review' ? 'Your experience' : 'Describe your suggestion'} <span aria-hidden="true">*</span>
              </label>
              <textarea
                id="fb-msg"
                required
                minLength={10}
                maxLength={1500}
                rows={4}
                placeholder={
                  form.kind === 'review'
                    ? 'What worked well or what could be clearer?'
                    : 'Tell us what feature, guide, or improvement would help citizens most.'
                }
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
              />
            </div>

            <button type="submit" className="btn btn-primary btn-lg" disabled={busy}>
              <Send size={16} aria-hidden="true" />
              {busy ? 'Submitting...' : form.kind === 'review' ? 'Submit Review' : 'Submit Suggestion'}
            </button>
          </form>

          {/* Community Reviews & Suggestions Feed */}
          <div style={{ display: 'grid', gap: 16 }}>
            <div className="dash-panel-head" style={{ marginBottom: 0 }}>
              <h2 className="section__title" style={{ fontSize: '1.35rem' }}>
                Community Feedback
              </h2>
              <div className="auth-mode-tabs" role="tablist" aria-label="Filter community feedback">
                {[
                  { id: 'all', label: `All (${stats.total})` },
                  { id: 'review', label: `Reviews (${stats.reviews_count})` },
                  { id: 'suggestion', label: `Suggestions (${stats.suggestions_count})` },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={filterKind === t.id}
                    className={`auth-mode-tab${filterKind === t.id ? ' is-active' : ''}`}
                    style={{ padding: '5px 11px', fontSize: '0.79rem' }}
                    onClick={() => setFilterKind(t.id)}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {loading ? (
              <p className="field-hint">Loading feedback...</p>
            ) : items.length === 0 ? (
              <div className="empty-state">
                <MessageSquareHeart size={26} aria-hidden="true" />
                <p>No entries here yet. Be the first to share your thoughts!</p>
              </div>
            ) : (
              <div style={{ display: 'grid', gap: 14 }}>
                {items.map((item) => (
                  <article key={item.id} className="card">
                    <div className="card__top">
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                        <span className={`badge ${item.kind === 'review' ? 'badge-info' : 'badge-success'}`}>
                          {item.kind === 'review' ? 'Review' : 'Suggestion'}
                        </span>
                        <span className="badge badge-navy">{item.category}</span>
                        {item.kind === 'review' && item.rating && <StarRow value={item.rating} />}
                      </div>
                      {user?.role === 'admin' && (
                        <button
                          type="button"
                          className="icon-btn"
                          aria-label={`Remove feedback "${item.title}"`}
                          onClick={() => handleDelete(item.id)}
                        >
                          <Trash2 size={14} color="var(--danger)" />
                        </button>
                      )}
                    </div>
                    <h3 className="card__title">{item.title}</h3>
                    <p className="card__body">{item.message}</p>
                    <div className="meta-row">
                      <span>
                        <strong>{item.author_name}</strong>
                        {item.verified_member && (
                          <span className="badge badge-brass" style={{ marginLeft: 6, padding: '1px 7px', fontSize: '0.68rem' }}>
                            Member
                          </span>
                        )}
                      </span>
                      <span>
                        {new Date(item.created_at + (item.created_at.endsWith('Z') ? '' : 'Z')).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
