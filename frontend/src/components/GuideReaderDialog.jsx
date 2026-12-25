import { useEffect, useRef } from 'react';
import { Bookmark, BookOpen, CheckCircle2, FileText, PhoneCall, Scale, X } from 'lucide-react';

export default function GuideReaderDialog({ guide, onClose, onToggleBookmark, onRequestAid }) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (guide && !dlg.open) dlg.showModal();
    if (!guide && dlg.open) dlg.close();
  }, [guide]);

  return (
    <dialog
      ref={dialogRef}
      className="dialog-lg"
      aria-labelledby="guide-dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      {guide && (
        <>
          <div className="dialog__header">
            <div style={{ display: 'grid', gap: 6 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                <span className="badge badge-brass">{guide.category}</span>
                <span className="badge badge-navy">
                  <BookOpen size={12} aria-hidden="true" />
                  {guide.read_minutes} min read
                </span>
              </div>
              <h1 id="guide-dialog-title" className="dialog__title">
                {guide.title}
              </h1>
            </div>
            <button type="button" className="icon-btn" onClick={onClose} aria-label="Close guide reader">
              <X size={18} />
            </button>
          </div>

          <div className="dialog__body">
            <p style={{ fontSize: '1.02rem', color: 'var(--ink-secondary)' }}>{guide.summary}</p>

            <section>
              <h2 style={{ fontSize: '1.1rem', marginBottom: 10, display: 'flex', alignItems: 'center', gap: 8 }}>
                <CheckCircle2 size={18} color="var(--success)" aria-hidden="true" />
                Your Key Rights
              </h2>
              <ul className="clean-list">
                {guide.key_rights?.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </section>

            <section>
              <h2 style={{ fontSize: '1.1rem', marginBottom: 10 }}>Step-by-Step Action Plan</h2>
              <ol className="clean-list">
                {guide.action_steps?.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
            </section>

            <div className="form-grid-2">
              <section style={{ background: 'var(--surface-muted)', padding: 14, borderRadius: 'var(--radius-sm)', border: '1px solid var(--line)' }}>
                <h2 style={{ fontSize: '0.98rem', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <FileText size={16} aria-hidden="true" />
                  Documents to Gather
                </h2>
                <ul className="clean-list" style={{ fontSize: '0.88rem' }}>
                  {guide.documents?.map((doc, i) => (
                    <li key={i}>{doc}</li>
                  ))}
                </ul>
              </section>

              <section style={{ background: 'var(--surface-muted)', padding: 14, borderRadius: 'var(--radius-sm)', border: '1px solid var(--line)' }}>
                <h2 style={{ fontSize: '0.98rem', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Scale size={16} aria-hidden="true" />
                  Relevant Laws &amp; Helplines
                </h2>
                <ul className="clean-list" style={{ fontSize: '0.88rem', marginBottom: 10 }}>
                  {guide.laws?.map((law, i) => (
                    <li key={i}>{law}</li>
                  ))}
                </ul>
                {guide.helplines?.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {guide.helplines.map((num) => (
                      <a key={num} className="badge badge-danger" href={`tel:${num}`} style={{ textDecoration: 'none' }}>
                        <PhoneCall size={11} aria-hidden="true" />
                        {num}
                      </a>
                    ))}
                  </div>
                )}
              </section>
            </div>

            <div className="alert alert-info" style={{ fontSize: '0.84rem' }}>
              <span>
                <strong>Informational Note:</strong> This guide summarizes general provisions under Indian law for citizen awareness and is not a substitute for tailored advice from a qualified advocate.
              </span>
            </div>
          </div>

          <div className="dialog__footer">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => onToggleBookmark(guide)}
            >
              <Bookmark size={16} fill={guide.is_bookmarked ? 'currentColor' : 'none'} aria-hidden="true" />
              {guide.is_bookmarked ? 'Saved' : 'Save Guide'}
            </button>
            <button
              type="button"
              className="btn btn-accent"
              onClick={() => {
                onClose();
                onRequestAid(guide.category, `Help regarding: ${guide.title}`);
              }}
            >
              Request Legal Aid for This Issue
            </button>
          </div>
        </>
      )}
    </dialog>
  );
}
