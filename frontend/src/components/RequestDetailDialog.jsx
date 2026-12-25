import { useEffect, useRef, useState } from 'react';
import { Download, Paperclip, Send, Upload, X } from 'lucide-react';
import { apiRequest, downloadAttachment } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { StatusBadge, UrgencyBadge } from './StatusBadge.jsx';

const TIMELINE_ORDER = ['submitted', 'under_review', 'assigned', 'in_progress', 'resolved'];

export default function RequestDetailDialog({ requestId, lawyers = [], onClose, onUpdated, notify }) {
  const { user } = useAuth();
  const dialogRef = useRef(null);
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(false);
  const [messageBody, setMessageBody] = useState('');
  const [resolutionNote, setResolutionNote] = useState('');
  const [statusChoice, setStatusChoice] = useState('');
  const [lawyerChoice, setLawyerChoice] = useState('');
  const [busy, setBusy] = useState(false);

  const load = async () => {
    if (!requestId) return;
    setLoading(true);
    try {
      const data = await apiRequest(`/api/requests/${requestId}`);
      setDetail(data.request);
      setStatusChoice(data.request.status);
      setResolutionNote(data.request.resolution_note || '');
      setLawyerChoice(data.request.assigned_lawyer_id ? String(data.request.assigned_lawyer_id) : '');
    } catch (err) {
      notify(err.message || 'Could not load case details.', 'error');
      onClose();
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (requestId) {
      if (!dlg.open) dlg.showModal();
      load();
    } else if (dlg.open) {
      dlg.close();
      setDetail(null);
    }
  }, [requestId]);

  const sendMessage = async (e) => {
    e.preventDefault();
    if (!messageBody.trim()) return;
    setBusy(true);
    try {
      await apiRequest(`/api/requests/${requestId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ body: messageBody }),
      });
      setMessageBody('');
      await load();
      onUpdated?.();
      notify('Message posted to case thread.', 'success');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateCase = async (extra = {}) => {
    setBusy(true);
    try {
      const payload = {
        ...extra,
      };
      if (Object.keys(extra).length === 0) {
        payload.status = statusChoice;
        payload.resolution_note = resolutionNote;
        if (user?.role === 'admin') {
          payload.assigned_lawyer_id = lawyerChoice || null;
        }
      }
      const res = await apiRequest(`/api/requests/${requestId}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      setDetail(res.request);
      setStatusChoice(res.request.status);
      setLawyerChoice(res.request.assigned_lawyer_id ? String(res.request.assigned_lawyer_id) : '');
      onUpdated?.();
      notify('Case updated.', 'success');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    setBusy(true);
    try {
      await apiRequest(`/api/requests/${requestId}/attachments`, {
        method: 'POST',
        body: fd,
      });
      await load();
      notify(`Uploaded ${file.name}`, 'success');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const currentIdx = detail ? TIMELINE_ORDER.indexOf(detail.status) : -1;

  return (
    <dialog
      ref={dialogRef}
      className="dialog-lg"
      aria-labelledby="case-detail-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div className="dialog__header">
        <div style={{ display: 'grid', gap: 6 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            {detail && (
              <>
                <span className="badge badge-navy" style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {detail.ref_code}
                </span>
                <StatusBadge status={detail.status} />
                <UrgencyBadge urgency={detail.urgency} />
              </>
            )}
          </div>
          <h1 id="case-detail-title" className="dialog__title">
            {detail ? detail.title : 'Loading case...'}
          </h1>
        </div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close case details">
          <X size={18} />
        </button>
      </div>

      <div className="dialog__body">
        {loading && !detail ? (
          <p className="field-hint">Fetching case record from database...</p>
        ) : detail ? (
          <>
            <div className="timeline" aria-label="Case progress">
              {TIMELINE_ORDER.map((step, i) => {
                const isDone = currentIdx > i || detail.status === 'resolved';
                const isCurrent = detail.status === step && detail.status !== 'resolved';
                return (
                  <span
                    key={step}
                    className={`timeline-step${isDone ? ' is-done' : ''}${isCurrent ? ' is-current' : ''}`}
                  >
                    {step.replace('_', ' ')}
                  </span>
                );
              })}
              {detail.status === 'closed' && <span className="timeline-step is-current">closed</span>}
            </div>

            <div className="form-grid-2" style={{ background: 'var(--surface-muted)', padding: 14, borderRadius: 'var(--radius-sm)', border: '1px solid var(--line)', fontSize: '0.88rem' }}>
              <div>
                <strong>Applicant:</strong> {detail.applicant_name}<br />
                <strong>Email:</strong> {detail.applicant_email}<br />
                {detail.applicant_phone && <><strong>Phone:</strong> {detail.applicant_phone}<br /></>}
                <strong>Location:</strong> {detail.city}, {detail.state}
              </div>
              <div>
                <strong>Category:</strong> {detail.category}<br />
                <strong>Language:</strong> {detail.language}<br />
                <strong>Assigned Counsel:</strong> {detail.assigned_lawyer ? `${detail.assigned_lawyer.name} (${detail.assigned_lawyer.city})` : 'Pending assignment'}<br />
                {detail.preferred_clinic && <><strong>Preferred Clinic:</strong> {detail.preferred_clinic.name}</>}
              </div>
            </div>

            <div>
              <h2 style={{ fontSize: '1rem', marginBottom: 6 }}>Issue Summary</h2>
              <p style={{ color: 'var(--ink-secondary)', whiteSpace: 'pre-wrap' }}>{detail.description}</p>
            </div>

            {detail.resolution_note && (
              <div className="alert alert-success">
                <span><strong>Coordinator / Counsel Note:</strong> {detail.resolution_note}</span>
              </div>
            )}

            {/* Lawyer quick accept OR Admin/Lawyer status controls */}
            {user?.role === 'lawyer' && !detail.assigned_lawyer_id && (
              <div className="alert alert-warning" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
                <span>This open request does not have counsel assigned yet.</span>
                <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => handleUpdateCase({ accept: true })}>
                  Accept Pro-Bono Case
                </button>
              </div>
            )}

            {(user?.role === 'admin' || user?.role === 'lawyer') && (
              <fieldset>
                <legend>Case Management Controls</legend>
                <div className="form-grid-2">
                  <div className="field">
                    <label htmlFor="case-status-select">Status</label>
                    <select id="case-status-select" value={statusChoice} onChange={(e) => setStatusChoice(e.target.value)}>
                      <option value="submitted">Submitted</option>
                      <option value="under_review">Under Review</option>
                      <option value="assigned">Assigned</option>
                      <option value="in_progress">In Progress</option>
                      <option value="resolved">Resolved</option>
                      <option value="closed">Closed</option>
                    </select>
                  </div>
                  {user?.role === 'admin' && (
                    <div className="field">
                      <label htmlFor="case-lawyer-select">Assign Pro-Bono Lawyer</label>
                      <select id="case-lawyer-select" value={lawyerChoice} onChange={(e) => setLawyerChoice(e.target.value)}>
                        <option value="">Unassigned</option>
                        {lawyers.map((l) => (
                          <option key={l.id} value={String(l.id)}>
                            {l.name} — {l.specialty} ({l.city})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
                <div className="field" style={{ marginTop: 10 }}>
                  <label htmlFor="case-resolution-note">Resolution / Coordinator Note</label>
                  <textarea
                    id="case-resolution-note"
                    rows={2}
                    value={resolutionNote}
                    onChange={(e) => setResolutionNote(e.target.value)}
                    placeholder="Record guidance summary, next hearing step, or resolution details..."
                  />
                </div>
                <div style={{ marginTop: 10, display: 'flex', justifyContent: 'flex-end' }}>
                  <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => handleUpdateCase()}>
                    Save Case Update
                  </button>
                </div>
              </fieldset>
            )}

            {/* Attachments */}
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
                <h2 style={{ fontSize: '1rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Paperclip size={16} aria-hidden="true" />
                  Supporting Documents ({detail.attachments?.length || 0})
                </h2>
                <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
                  <Upload size={14} aria-hidden="true" />
                  Upload Evidence
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.webp,.txt"
                    className="visually-hidden"
                    onChange={handleFileUpload}
                    disabled={busy}
                  />
                </label>
              </div>
              {detail.attachments?.length > 0 ? (
                <div style={{ display: 'grid', gap: 6 }}>
                  {detail.attachments.map((att) => (
                    <div
                      key={att.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                        padding: '8px 12px',
                        background: 'var(--surface-muted)',
                        borderRadius: 'var(--radius-xs)',
                        border: '1px solid var(--line)',
                        fontSize: '0.86rem',
                      }}
                    >
                      <span>{att.original_name} ({Math.max(1, Math.round(att.size_bytes / 1024))} KB)</span>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() =>
                          downloadAttachment(detail.id, att.id, att.original_name).catch((err) => notify(err.message, 'error'))
                        }
                      >
                        <Download size={14} aria-hidden="true" />
                        Download
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="field-hint">No files attached yet. Accepted: PDF, PNG, JPG, WEBP, TXT (up to 5 MB).</p>
              )}
            </div>

            {/* Messages */}
            <div>
              <h2 style={{ fontSize: '1rem', marginBottom: 8 }}>Case Conversation</h2>
              <div className="thread">
                {detail.messages?.map((m) => (
                  <div
                    key={m.id}
                    className={`msg${m.sender_role === 'lawyer' || m.sender_role === 'admin' ? ' msg--lawyer' : ''}${m.sender_role === 'system' ? ' msg--system' : ''}`}
                  >
                    <div className="msg__meta">
                      <strong>{m.sender_name} ({m.sender_role})</strong>
                      <span>{new Date(m.created_at + (m.created_at.endsWith('Z') ? '' : 'Z')).toLocaleString()}</span>
                    </div>
                    <div>{m.body}</div>
                  </div>
                ))}
              </div>
              <form onSubmit={sendMessage} style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                <label htmlFor="case-msg-input" className="visually-hidden">Write a message</label>
                <input
                  id="case-msg-input"
                  type="text"
                  placeholder="Write an update or question..."
                  value={messageBody}
                  onChange={(e) => setMessageBody(e.target.value)}
                  style={{ flex: 1, minHeight: 42, padding: '8px 12px', border: '1px solid var(--line-strong)', borderRadius: 'var(--radius-xs)' }}
                />
                <button type="submit" className="btn btn-primary" disabled={busy || !messageBody.trim()}>
                  <Send size={15} aria-hidden="true" />
                  Send
                </button>
              </form>
            </div>
          </>
        ) : null}
      </div>

      {detail && user?.role === 'citizen' && detail.status !== 'closed' && detail.status !== 'resolved' && (
        <div className="dialog__footer">
          <button
            type="button"
            className="btn btn-danger btn-sm"
            disabled={busy}
            onClick={() => handleUpdateCase({ status: 'closed' })}
          >
            Withdraw / Close Request
          </button>
        </div>
      )}
    </dialog>
  );
}
