import { useEffect, useMemo, useState } from 'react';
import { Copy, Download, FileText, Printer } from 'lucide-react';
import { apiRequest } from '../api.js';

export default function TemplatesPage({ notify }) {
  const [templates, setTemplates] = useState([]);
  const [selectedSlug, setSelectedSlug] = useState('');
  const [values, setValues] = useState({});
  const [rendered, setRendered] = useState('');

  useEffect(() => {
    apiRequest('/api/templates')
      .then((d) => {
        const list = d.templates || [];
        setTemplates(list);
        if (list.length > 0) {
          setSelectedSlug(list[0].slug);
        }
      })
      .catch(() => {});
  }, []);

  const current = useMemo(
    () => templates.find((t) => t.slug === selectedSlug) || null,
    [templates, selectedSlug]
  );

  // Instant live preview computed cleanly on client using template structure
  useEffect(() => {
    if (!current) return;
    let text = current.body_template;
    for (const f of current.fields || []) {
      const val = (values[f.key] || '').trim() || `[${f.label}]`;
      text = text.replaceAll(`{{${f.key}}}`, val);
    }
    setRendered(text);
  }, [current, values]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(rendered);
      notify('Document copied to clipboard.', 'success');
    } catch {
      notify('Could not copy automatically — please select and copy the text.', 'error');
    }
  };

  const handleDownload = () => {
    const blob = new Blob([rendered], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${current?.slug || 'aidlink-notice'}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    notify('Draft downloaded as .txt file.', 'success');
  };

  const handleVerifyRender = async (e) => {
    e.preventDefault();
    if (!current) return;
    try {
      const res = await apiRequest(`/api/templates/${current.slug}/render`, {
        method: 'POST',
        body: JSON.stringify({ values }),
      });
      setRendered(res.rendered);
      notify('Draft generated and verified by AidLink server.', 'success');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  return (
    <>
      <section className="page-hero no-print">
        <div className="container">
          <h1 className="page-hero__title">Document &amp; Notice Builder</h1>
          <p className="page-hero__sub">
            Choose a ready-to-use legal awareness template, fill in your details, and copy, download, or print your draft immediately.
          </p>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="no-print" style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 22 }}>
            {templates.map((t) => (
              <button
                key={t.slug}
                type="button"
                className={`btn btn-sm ${t.slug === selectedSlug ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => {
                  setSelectedSlug(t.slug);
                  setValues({});
                }}
              >
                <FileText size={14} aria-hidden="true" />
                {t.title}
              </button>
            ))}
          </div>

          {current && (
            <div className="grid grid-2" style={{ alignItems: 'start' }}>
              <form className="card form-stack no-print" onSubmit={handleVerifyRender}>
                <div>
                  <span className="badge badge-brass" style={{ marginBottom: 6 }}>{current.category}</span>
                  <h2 className="card__title serif" style={{ fontSize: '1.3rem' }}>{current.title}</h2>
                  <p className="card__body" style={{ marginTop: 4 }}>{current.description}</p>
                </div>

                {current.fields?.map((f) => (
                  <div key={f.key} className="field">
                    <label htmlFor={`tpl-${f.key}`}>{f.label}</label>
                    {f.key === 'questions' || f.key === 'description' || f.key === 'issue_summary' ? (
                      <textarea
                        id={`tpl-${f.key}`}
                        rows={3}
                        placeholder={f.placeholder}
                        value={values[f.key] || ''}
                        onChange={(e) => setValues({ ...values, [f.key]: e.target.value })}
                      />
                    ) : (
                      <input
                        id={`tpl-${f.key}`}
                        type="text"
                        placeholder={f.placeholder}
                        value={values[f.key] || ''}
                        onChange={(e) => setValues({ ...values, [f.key]: e.target.value })}
                      />
                    )}
                  </div>
                ))}

                <button type="submit" className="btn btn-primary">
                  Finalize Draft
                </button>
              </form>

              <div className="card" style={{ gap: 12 }}>
                <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <h2 className="card__title serif" style={{ fontSize: '1.2rem' }}>Live Preview</h2>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={handleCopy}>
                      <Copy size={14} aria-hidden="true" /> Copy
                    </button>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={handleDownload}>
                      <Download size={14} aria-hidden="true" /> .txt
                    </button>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => window.print()}>
                      <Printer size={14} aria-hidden="true" /> Print
                    </button>
                  </div>
                </div>
                <div className="doc-preview" aria-label="Generated legal document preview">
                  {rendered}
                </div>
                <p className="field-hint no-print">
                  Always review names, amounts, dates, and laws before sending. For formal court filings, consult a qualified advocate or DLSA (15100).
                </p>
              </div>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
