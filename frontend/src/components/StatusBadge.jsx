const STATUS_MAP = {
  submitted: { label: 'Submitted', cls: 'badge-navy' },
  under_review: { label: 'Under Review', cls: 'badge-warning' },
  assigned: { label: 'Assigned', cls: 'badge-info' },
  in_progress: { label: 'In Progress', cls: 'badge-brass' },
  resolved: { label: 'Resolved', cls: 'badge-success' },
  closed: { label: 'Closed', cls: 'badge-navy' },
};

const URGENCY_MAP = {
  urgent: { label: 'Urgent', cls: 'badge-danger' },
  high: { label: 'High Priority', cls: 'badge-warning' },
  normal: { label: 'Normal', cls: 'badge-navy' },
};

export function StatusBadge({ status }) {
  const info = STATUS_MAP[status] || { label: status, cls: 'badge-navy' };
  return <span className={`badge ${info.cls}`}>{info.label}</span>;
}

export function UrgencyBadge({ urgency }) {
  const info = URGENCY_MAP[urgency] || { label: urgency, cls: 'badge-navy' };
  return <span className={`badge ${info.cls}`}>{info.label}</span>;
}
