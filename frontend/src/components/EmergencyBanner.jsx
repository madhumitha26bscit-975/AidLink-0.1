import { PhoneCall, ShieldAlert } from 'lucide-react';

export default function EmergencyBanner() {
  return (
    <div className="emergency-bar" role="region" aria-label="Emergency and free legal aid helplines">
      <div className="container emergency-bar__inner">
        <span className="emergency-bar__label">
          <ShieldAlert size={14} aria-hidden="true" />
          Need immediate help?
        </span>
        <div className="emergency-pills">
          <a className="emergency-pill" href="tel:15100">
            <PhoneCall size={12} aria-hidden="true" />
            NALSA Legal Aid: <strong>15100</strong>
          </a>
          <a className="emergency-pill" href="tel:112">
            Emergency: <strong>112</strong>
          </a>
          <a className="emergency-pill" href="tel:181">
            Women: <strong>181</strong>
          </a>
          <a className="emergency-pill" href="tel:1930">
            Cyber Fraud: <strong>1930</strong>
          </a>
          <a className="emergency-pill" href="tel:1915">
            Consumer: <strong>1915</strong>
          </a>
        </div>
      </div>
    </div>
  );
}
