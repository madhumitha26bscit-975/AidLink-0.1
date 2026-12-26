import { useState } from 'react';
import { AlertTriangle, ArrowRight, Compass, PhoneCall, Search } from 'lucide-react';
import { apiRequest } from '../api.js';

const SAMPLES = [
  'Landlord refuses to return deposit',
  'Two months unpaid salary',
  'UPI scam stolen money',
  'Police arrest bail rights',
  'Defective product refund',
];

export default function TriageAssistant({ onOpenGuide, onRequestAid }) {
  const [query, setQuery] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const runTriage = async (text) => {
    const q = (text ?? query).trim();
    if (q.length < 3) {
      setError('Please enter a short description of your legal issue.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const data = await apiRequest('/api/triage', {
        method: 'POST',
        body: JSON.stringify({ query: q }),
      });
      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <aside className="triage-card" aria-labelledby="triage-heading">
      <div className="triage-card__header">
        <span className="triage-card__icon" aria-hidden="true">
          <Compass size={21} />
        </span>
        <div>
          <h2 id="triage-heading" className="triage-card__title">
            Quick Rights Finder
          </h2>
          <p className="field-hint">Instant match from AidLink’s legal database</p>
        </div>
      </div>
      <p className="triage-card__sub">
        Describe what happened in plain words to match relevant guides, helplines, and aid options.
      </p>

      <search>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runTriage();
          }}
        >
          <label htmlFor="triage-input" className="visually-hidden">
            Describe your legal issue
          </label>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              id="triage-input"
              type="search"
              placeholder="e.g. landlord withheld my deposit"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              style={{
                flex: 1,
                minHeight: 46,
                padding: '10px 12px',
                borderRadius: 'var(--radius-xs)',
                border: '1px solid var(--line-strong)',
                background: '#fff',
              }}
            />
            <button type="submit" className="btn btn-primary" disabled={loading}>
              <Search size={16} aria-hidden="true" />
              {loading ? '...' : 'Find'}
            </button>
          </div>
        </form>
      </search>

      <div className="triage-chips" aria-label="Example searches">
        {SAMPLES.map((sample) => (
          <button
            key={sample}
            type="button"
            className="chip-btn"
            onClick={() => {
              setQuery(sample);
              runTriage(sample);
            }}
          >
            {sample}
          </button>
        ))}
      </div>

      {error && <div className="alert alert-danger" role="alert">{error}</div>}

      {result && (
        <div className="triage-results" role="region" aria-live="polite" aria-label="Matching legal guidance">
          {result.is_urgent && (
            <div className="alert alert-danger" style={{ fontSize: '0.84rem' }}>
              <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
              <span>
                This may be urgent. If you face immediate danger or active fraud, call{' '}
                <strong>112</strong> / <strong>1930</strong> / <strong>181</strong> right away.
              </span>
            </div>
          )}

          {result.matched_guides.length > 0 ? (
            result.matched_guides.map((g) => (
              <div key={g.id} className="triage-hit">
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
                  <span className="badge badge-brass">{g.category}</span>
                  <span style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>{g.relevance}% match</span>
                </div>
                <strong style={{ color: 'var(--navy)', fontSize: '0.94rem' }}>{g.title}</strong>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 2 }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => onOpenGuide(g.slug)}
                  >
                    Read Guide
                  </button>
                  <button
                    type="button"
                    className="btn btn-accent btn-sm"
                    onClick={() => onRequestAid(g.category, `Help with: ${result.query.slice(0, 80)}`)}
                  >
                    Get Aid <ArrowRight size={13} aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))
          ) : (
            <div className="alert alert-info" style={{ fontSize: '0.86rem' }}>
              {result.note}
            </div>
          )}

          {result.helplines?.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', fontSize: '0.8rem' }}>
              <span style={{ color: 'var(--ink-muted)', fontWeight: 600 }}>Helplines:</span>
              {result.helplines.map((h) => (
                <a key={h.number} href={`tel:${h.number}`} className="badge badge-danger" style={{ textDecoration: 'none' }}>
                  <PhoneCall size={11} aria-hidden="true" />
                  {h.name.split(' ')[0]}: {h.number}
                </a>
              ))}
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
