import { Scale } from 'lucide-react';

export default function Footer({ onNavigate }) {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer__grid">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
              <span className="brand__mark" aria-hidden="true">
                <Scale size={18} />
              </span>
              <span className="serif" style={{ fontSize: '1.35rem', color: '#fff', fontWeight: 700 }}>
                AidLink
              </span>
            </div>
            <p style={{ fontSize: '0.88rem', color: '#c7c1b5', maxWidth: '38ch' }}>
              An accessible legal awareness and legal aid coordination platform helping citizens understand their rights, check free-aid eligibility, draft notices, and connect with clinics and pro-bono counsel.
            </p>
          </div>

          <div>
            <h3>Learn &amp; Prepare</h3>
            <ul>
              <li><button type="button" onClick={() => onNavigate('rights')}>Know Your Rights Library</button></li>
              <li><button type="button" onClick={() => onNavigate('eligibility')}>Free Legal Aid Eligibility</button></li>
              <li><button type="button" onClick={() => onNavigate('templates')}>Document &amp; Notice Builder</button></li>
              <li><button type="button" onClick={() => onNavigate('workshops')}>Workshops &amp; Camps</button></li>
            </ul>
          </div>

          <div>
            <h3>Get Legal Aid</h3>
            <ul>
              <li><button type="button" onClick={() => onNavigate('request')}>Submit Legal Aid Request</button></li>
              <li><button type="button" onClick={() => onNavigate('directory')}>Find Legal Clinics &amp; Counsel</button></li>
              <li><button type="button" onClick={() => onNavigate('cases')}>Track Case Status</button></li>
              <li><button type="button" onClick={() => onNavigate('feedback')}>Reviews &amp; Suggestions</button></li>
            </ul>
          </div>

          <div>
            <h3>Public Helplines (India)</h3>
            <ul style={{ fontSize: '0.86rem', color: '#c7c1b5' }}>
              <li>NALSA Free Legal Aid: <strong style={{ color: '#fff' }}>15100</strong></li>
              <li>Emergency Response: <strong style={{ color: '#fff' }}>112</strong></li>
              <li>Women Helpline: <strong style={{ color: '#fff' }}>181</strong></li>
              <li>Cyber Crime Fraud: <strong style={{ color: '#fff' }}>1930</strong></li>
              <li>Elder Line: <strong style={{ color: '#fff' }}>14567</strong></li>
            </ul>
          </div>
        </div>

        <div className="footer__bottom">
          <span>
            <strong style={{ color: '#fff' }}>Disclaimer:</strong> AidLink provides general legal information and aid coordination based on the Indian legal framework. It does not constitute formal legal advice.
          </span>
          <span>© {new Date().getFullYear()} AidLink Platform</span>
        </div>
      </div>
    </footer>
  );
}
