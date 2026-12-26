import { CheckCircle2, Clock, Loader } from 'lucide-react';

const STATUS_TO_STAGE = {
  submitted: { stage: 'pending', label: 'Pending', detail: 'Submitted', cls: 'badge-warning', Icon: Clock },
  under_review: { stage: 'pending', label: 'Pending', detail: 'Under Review', cls: 'badge-warning', Icon: Clock },
  assigned: { stage: 'in_progress', label: 'In Progress', detail: 'Counsel Assigned', cls: 'badge-info', Icon: Loader },
  in_progress: { stage: 'in_progress', label: 'In Progress', detail: 'In Progress', cls: 'badge-info', Icon: Loader },
  resolved: { stage: 'completed', label: 'Completed', detail: 'Resolved', cls: 'badge-success', Icon: CheckCircle2 },
  closed: { stage: 'completed', label: 'Completed', detail: 'Closed', cls: 'badge-success', Icon: CheckCircle2 },
};

const URGENCY_MAP = {
  urgent: { label: 'Urgent', cls: 'badge-danger' },
  high: { label: 'High Priority', cls: 'badge-warning' },
  normal: { label: 'Normal', cls: 'badge-navy' },
};

export function getStatusStage(status) {
  return STATUS_TO_STAGE[status] || STATUS_TO_STAGE.submitted;
}

export function StatusBadge({ status, showDetail = false }) {
  const info = getStatusStage(status);
  const { Icon } = info;
  return (
    <span className={`badge ${info.cls}`} title={`Status: ${info.label} (${info.detail})`}>
      <Icon size={12} aria-hidden="true" />
      {info.label}
      {showDetail && info.detail !== info.label ? ` · ${info.detail}` : ''}
    </span>
  );
}

export function StageTracker({ status }) {
  const info = getStatusStage(status);
  const stages = [
    { key: 'pending', label: 'Pending', sub: 'Received & under review' },
    { key: 'in_progress', label: 'In Progress', sub: 'Counsel assigned & active' },
    { key: 'completed', label: 'Completed', sub: 'Resolved or closed' },
  ];
  const activeIdx = stages.findIndex((s) => s.key === info.stage);

  return (
    <div className="stage-tracker" role="list" aria-label="Request progress">
      {stages.map((s, idx) => {
        const isDone = idx < activeIdx || (idx === activeIdx && info.stage === 'completed');
        const isCurrent = idx === activeIdx && info.stage !== 'completed';
        return (
          <div
            key={s.key}
            role="listitem"
            className={`stage-step${isDone ? ' is-done' : ''}${isCurrent ? ' is-current' : ''}`}
          >
            <span className="stage-step__dot" aria-hidden="true">
              {isDone ? <CheckCircle2 size={14} /> : idx + 1}
            </span>
            <div>
              <strong className="stage-step__label">{s.label}</strong>
              <span className="stage-step__sub">{s.sub}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function UrgencyBadge({ urgency }) {
  const info = URGENCY_MAP[urgency] || { label: urgency, cls: 'badge-navy' };
  return <span className={`badge ${info.cls}`}>{info.label}</span>;
}
