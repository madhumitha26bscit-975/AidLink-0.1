import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Globe,
  Mail,
  MapPin,
  Phone,
  X,
} from 'lucide-react';
import { apiRequest } from '../api.js';

const ORG_META = {
  legal_aid_center: { label: 'Legal Aid Center', badge: 'badge-navy' },
  ngo: { label: 'NGO & Trust', badge: 'badge-success' },
  legal_service_org: { label: 'Legal Service Organisation', badge: 'badge-info' },
};

export default function OrganizationDetailDialog({ organizationId, onClose, onRequestReferral, notify }) {
  const dialogRef = useRef(null);
  const [org, setOrg] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (organizationId) {
      if (!dlg.open) dlg.showModal();
      setLoading(true);
      apiRequest(`/api/directory/clinics/${organizationId}`)
        .then((d) => setOrg(d.organization))
        .catch((err) => {
          notify?.(err.message || 'Could not load organisation details.', 'error');
          onClose();
        })
        .finally(() => setLoading(false));
    } else if (dlg.open) {
      dlg.close();
      setOrg(null);
    }
  }, [organizationId]);

  const copyText = async (value, label) => {
    try {
      await navigator.clipboard.writeText(value);
      notify?.(`${label} copied to clipboard.`, 'success');
    } catch {
      notify?.(`Could not copy ${label.toLowerCase()} automatically.`, 'info');
    }
  };

  const meta = ORG_META[org?.org_category] || ORG_META.legal_aid_center;
  const mapsUrl = org
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(org.address)}`
    : '';

  return (
    <dialog
      ref={dialogRef}
      className="dialog-lg"
      aria-labelledby="org-detail-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div className="dialog__header">
        <div style={{ display: 'grid', gap: 6 }}>
          {org && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
              <span className={`badge ${meta.badge}`}>{meta.label}</span>
              <span className="badge badge-brass">{org.type}</span>
              {org.verified && (
                <span className="badge badge-success">
                  <CheckCircle2 size={12} aria-hidden="true" />
                  Verified
                </span>
              )}
            </div>
          )}
          <h1 id="org-detail-title" className="dialog__title">
            {org ? org.name : 'Loading organisation details...'}
          </h1>
        </div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close organisation details">
          <X size={18} />
        </button>
      </div>

      <div className="dialog__body">
        {loading && !org ? (
          <p className="field-hint">Loading full organisation record from SQLite...</p>
        ) : org ? (
          <>
            {/* Contact & Address Details Grid */}
            <div className="org-detail-grid">
              <div className="org-detail-box org-detail-box--wide">
                <div className="org-detail-box__head">
                  <span className="org-detail-box__label">
                    <MapPin size={15} aria-hidden="true" />
                    Full Address
                  </span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className="chip-btn"
                      onClick={() => copyText(org.address, 'Address')}
                    >
                      <Copy size={11} style={{ marginRight: 3, verticalAlign: '-1px' }} aria-hidden="true" />
                      Copy
                    </button>
                    <a
                      className="chip-btn"
                      href={mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ textDecoration: 'none' }}
                    >
                      <ExternalLink size={11} style={{ marginRight: 3, verticalAlign: '-1px' }} aria-hidden="true" />
                      Map
                    </a>
                  </div>
                </div>
                <p className="org-detail-box__value">{org.address}</p>
                <span className="field-hint">{org.city}, {org.state}</span>
              </div>

              <div className="org-detail-box">
                <div className="org-detail-box__head">
                  <span className="org-detail-box__label">
                    <Phone size={15} aria-hidden="true" />
                    Contact Number
                  </span>
                  <button
                    type="button"
                    className="chip-btn"
                    onClick={() => copyText(org.phone, 'Contact number')}
                  >
                    <Copy size={11} style={{ marginRight: 3, verticalAlign: '-1px' }} aria-hidden="true" />
                    Copy
                  </button>
                </div>
                <a className="org-detail-box__link" href={`tel:${org.phone}`}>
                  {org.phone}
                </a>
                <span className="field-hint">Tap to call directly</span>
              </div>

              <div className="org-detail-box">
                <div className="org-detail-box__head">
                  <span className="org-detail-box__label">
                    <Mail size={15} aria-hidden="true" />
                    Email Address
                  </span>
                  {org.email && (
                    <button
                      type="button"
                      className="chip-btn"
                      onClick={() => copyText(org.email, 'Email address')}
                    >
                      <Copy size={11} style={{ marginRight: 3, verticalAlign: '-1px' }} aria-hidden="true" />
                      Copy
                    </button>
                  )}
                </div>
                {org.email ? (
                  <a className="org-detail-box__link" href={`mailto:${org.email}`}>
                    {org.email}
                  </a>
                ) : (
                  <span className="field-hint">Not provided — call contact number</span>
                )}
              </div>

              <div className="org-detail-box">
                <div className="org-detail-box__head">
                  <span className="org-detail-box__label">
                    <Clock size={15} aria-hidden="true" />
                    Working Hours
                  </span>
                </div>
                <p className="org-detail-box__value">{org.hours}</p>
              </div>

              <div className="org-detail-box">
                <div className="org-detail-box__head">
                  <span className="org-detail-box__label">
                    <Globe size={15} aria-hidden="true" />
                    Languages Spoken
                  </span>
                </div>
                <p className="org-detail-box__value">{org.languages?.join(', ') || 'English'}</p>
              </div>
            </div>

            {org.website && (
              <div className="alert alert-info" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
                <span><strong>Official Portal:</strong> {org.website}</span>
                <a
                  href={org.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-secondary btn-sm"
                >
                  Visit Website <ExternalLink size={13} aria-hidden="true" />
                </a>
              </div>
            )}

            {/* Available Services */}
            <section>
              <h2 style={{ fontSize: '1.05rem', marginBottom: 10 }}>Available Legal Services</h2>
              <ul className="org-services-list">
                {org.services?.map((service) => (
                  <li key={service}>
                    <CheckCircle2 size={16} color="var(--success)" style={{ flexShrink: 0 }} aria-hidden="true" />
                    <span>{service}</span>
                  </li>
                ))}
              </ul>
            </section>
          </>
        ) : null}
      </div>

      {org && (
        <div className="dialog__footer">
          <a href={`tel:${org.phone}`} className="btn btn-secondary">
            <Phone size={15} aria-hidden="true" />
            Call Now
          </a>
          {org.email && (
            <a href={`mailto:${org.email}`} className="btn btn-secondary">
              <Mail size={15} aria-hidden="true" />
              Send Email
            </a>
          )}
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              onClose();
              onRequestReferral?.(org);
            }}
          >
            Request Free Referral Here
          </button>
        </div>
      )}
    </dialog>
  );
}
