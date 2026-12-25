import { useCallback, useEffect, useState } from 'react';
import { Calendar, CheckCircle2, Clock, MapPin, Users } from 'lucide-react';
import { apiRequest } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function WorkshopsPage({ notify }) {
  const { user } = useAuth();
  const [workshops, setWorkshops] = useState([]);
  const [rsvpTarget, setRsvpTarget] = useState(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    apiRequest('/api/workshops')
      .then((d) => setWorkshops(d.workshops || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    load();
  }, [load, user]);

  const registerDirect = async (ws) => {
    if (!user) {
      setRsvpTarget(ws);
      setName('');
      setEmail('');
      return;
    }
    setBusy(true);
    try {
      const res = await apiRequest(`/api/workshops/${ws.id}/register`, {
        method: 'POST',
        body: JSON.stringify({ attendee_name: user.name, attendee_email: user.email }),
      });
      notify(res.message, 'success');
      load();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const submitGuestRsvp = async (e) => {
    e.preventDefault();
    if (!rsvpTarget) return;
    setBusy(true);
    try {
      const res = await apiRequest(`/api/workshops/${rsvpTarget.id}/register`, {
        method: 'POST',
        body: JSON.stringify({ attendee_name: name, attendee_email: email }),
      });
      notify(res.message, 'success');
      setRsvpTarget(null);
      load();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <section className="page-hero">
        <div className="container">
          <h1 className="page-hero__title">Awareness Workshops &amp; Legal Aid Camps</h1>
          <p className="page-hero__sub">
            Free community webinars and in-person clinics hosted by pro-bono advocates, law clinics, and DLSA volunteers.
          </p>
        </div>
      </section>

      <section className="section">
        <div className="container">
          {rsvpTarget && (
            <form className="card form-stack" style={{ marginBottom: 22, maxWidth: 620 }} onSubmit={submitGuestRsvp}>
              <h2 className="card__title serif">Reserve Seat: {rsvpTarget.title}</h2>
              <div className="form-grid-2">
                <div className="field">
                  <label htmlFor="rsvp-name">Your name</label>
                  <input id="rsvp-name" required value={name} onChange={(e) => setName(e.target.value)} />
                </div>
                <div className="field">
                  <label htmlFor="rsvp-email">Your email</label>
                  <input id="rsvp-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
              </div>
              <div style={{ display: 'flex', gap: 10 }}>
                <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>Confirm RSVP</button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRsvpTarget(null)}>Cancel</button>
              </div>
            </form>
          )}

          <div className="grid grid-2">
            {workshops.map((w) => (
              <article key={w.id} className="card card--interactive">
                <div className="card__top">
                  <span className="badge badge-brass">{w.category}</span>
                  <span className={`badge ${w.mode === 'Online' ? 'badge-info' : w.mode === 'Hybrid' ? 'badge-navy' : 'badge-success'}`}>
                    {w.mode}
                  </span>
                </div>
                <h2 className="card__title">{w.title}</h2>
                <p className="card__body">{w.description}</p>
                <div className="meta-row">
                  <span><Calendar size={14} aria-hidden="true" /> {w.event_date}</span>
                  <span><Clock size={14} aria-hidden="true" /> {w.event_time}</span>
                  <span><MapPin size={14} aria-hidden="true" /> {w.venue}</span>
                </div>
                <div className="meta-row">
                  <span><strong>Host:</strong> {w.host}</span>
                  <span><Users size={14} aria-hidden="true" /> {w.seats_left} of {w.capacity} seats left</span>
                </div>
                <div className="card__footer">
                  {w.is_registered ? (
                    <span className="badge badge-success" style={{ padding: '6px 12px', fontSize: '0.84rem' }}>
                      <CheckCircle2 size={14} aria-hidden="true" />
                      Seat Reserved
                    </span>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={busy || w.seats_left === 0}
                      onClick={() => registerDirect(w)}
                    >
                      {w.seats_left === 0 ? 'Full' : 'Reserve Free Seat'}
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
