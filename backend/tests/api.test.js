import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { createApp } from '../src/app.js';
import { openDatabase } from '../src/db.js';
import { seedDatabase } from '../src/seed.js';

let server;
let baseUrl;
let db;
let tmpDir;
let citizenToken;
let lawyerToken;
let adminToken;
let createdRequestId;
let createdRefCode;

async function api(route, opts = {}) {
  const res = await fetch(`${baseUrl}${route}`, {
    ...opts,
    headers: {
      'Content-Type': 'application/json',
      ...(opts.headers || {}),
    },
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text };
  }
  return { status: res.status, body: json };
}

before(async () => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aidlink-test-'));
  const uploadDir = path.join(tmpDir, 'uploads');
  fs.mkdirSync(uploadDir, { recursive: true });
  db = openDatabase(':memory:');
  seedDatabase(db);

  const testConfig = {
    port: 0,
    nodeEnv: 'test',
    jwtSecret: 'test-secret-key-for-aidlink-api-tests-12345',
    tokenTtlSeconds: 3600,
    allowedOrigins: ['http://localhost:5173'],
    frontendDistDir: path.join(tmpDir, 'no-dist'),
    uploadDir,
    maxUploadBytes: 1024 * 1024,
  };

  const app = createApp(db, testConfig);
  await new Promise((resolve) => {
    server = app.listen(0, () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  if (db) db.close();
  if (tmpDir) fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe('AidLink Full-Stack API & SQLite Integration', () => {
  it('reports healthy server and connected SQLite DB', async () => {
    const res = await api('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'ok');
    assert.equal(res.body.database, 'connected');
  });

  it('registers a new citizen with mobile number and location, rejects invalid phone and duplicate email', async () => {
    const badPhone = await api('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Bad Phone User',
        email: 'badphone@example.org',
        password: 'StrongPassword@1',
        phone: '12345',
        city: 'Kochi',
        require_contact: true,
      }),
    });
    assert.equal(badPhone.status, 400);

    const reg = await api('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Test Citizen',
        email: 'newcitizen@example.org',
        password: 'StrongPassword@1',
        phone: '+91 98765 43210',
        city: 'Kochi',
        state: 'Kerala',
        require_contact: true,
      }),
    });
    assert.equal(reg.status, 201);
    assert.equal(reg.body.user.role, 'citizen');
    assert.equal(reg.body.user.phone, '+91 98765 43210');
    assert.equal(reg.body.user.city, 'Kochi');
    assert.equal(reg.body.user.state, 'Kerala');
    assert.ok(reg.body.token);

    const dup = await api('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Dup Citizen',
        email: 'newcitizen@example.org',
        password: 'StrongPassword@1',
      }),
    });
    assert.equal(dup.status, 409);
  });

  it('logs in seeded citizen, lawyer, and admin accounts', async () => {
    const c = await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'ananya@aidlink.org', password: 'Citizen@123' }),
    });
    assert.equal(c.status, 200);
    citizenToken = c.body.token;

    const l = await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'adv.meera@aidlink.org', password: 'Lawyer@123' }),
    });
    assert.equal(l.status, 200);
    lawyerToken = l.body.token;

    const a = await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'coordinator@aidlink.org', password: 'Admin@123' }),
    });
    assert.equal(a.status, 200);
    adminToken = a.body.token;
  });

  it('searches rights guides and toggles bookmarks in SQLite', async () => {
    const list = await api('/api/guides?q=deposit', {
      headers: { Authorization: `Bearer ${citizenToken}` },
    });
    assert.equal(list.status, 200);
    assert.ok(list.body.guides.length >= 1);
    const guideId = list.body.guides[0].id;

    const unbookmark = await api(`/api/guides/${guideId}/bookmark`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${citizenToken}` },
    });
    assert.equal(unbookmark.status, 200);
    assert.equal(unbookmark.body.bookmarked, false);

    const rebookmark = await api(`/api/guides/${guideId}/bookmark`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${citizenToken}` },
    });
    assert.equal(rebookmark.status, 201);
    assert.equal(rebookmark.body.bookmarked, true);
  });

  it('returns curated helplines, clinics, lawyers, and live stats', async () => {
    const [hl, clinics, lawyers, stats] = await Promise.all([
      api('/api/guides/helplines'),
      api('/api/directory/clinics?city=Bengaluru'),
      api('/api/directory/lawyers?available=1'),
      api('/api/directory/stats'),
    ]);
    assert.equal(hl.status, 200);
    assert.ok(hl.body.helplines.some((h) => h.number === '15100'));
    assert.equal(clinics.status, 200);
    assert.equal(clinics.body.clinics.length, 1);
    assert.equal(lawyers.status, 200);
    assert.ok(lawyers.body.lawyers.length >= 4);
    assert.equal(stats.status, 200);
    assert.ok(stats.body.guides >= 8);
  });

  it('runs rule-based legal issue triage', async () => {
    const triage = await api('/api/triage', {
      method: 'POST',
      body: JSON.stringify({ query: 'I was hit by a UPI fraud scam and money was stolen' }),
    });
    assert.equal(triage.status, 200);
    assert.equal(triage.body.is_urgent, true);
    assert.ok(triage.body.matched_guides.some((g) => g.category === 'Cyber & Online Fraud'));
    assert.ok(triage.body.helplines.some((h) => h.number === '1930'));
  });

  it('evaluates eligibility check and saves to user history', async () => {
    const res = await api('/api/eligibility/check', {
      method: 'POST',
      headers: { Authorization: `Bearer ${citizenToken}` },
      body: JSON.stringify({
        annual_income: 180000,
        category_flags: ['woman_or_child'],
        issue_category: 'Housing & Tenancy',
      }),
    });
    assert.equal(res.status, 201);
    assert.equal(res.body.is_eligible, true);
    assert.ok(res.body.reasons.length >= 2);

    const hist = await api('/api/eligibility/history', {
      headers: { Authorization: `Bearer ${citizenToken}` },
    });
    assert.equal(hist.status, 200);
    assert.ok(hist.body.checks.length >= 1);
  });

  it('submits aid request, looks up anonymously, exchanges messages, and resolves via lawyer', async () => {
    const created = await api('/api/requests', {
      method: 'POST',
      headers: { Authorization: `Bearer ${citizenToken}` },
      body: JSON.stringify({
        applicant_name: 'Ananya Sharma',
        applicant_email: 'ananya@aidlink.org',
        city: 'Bengaluru',
        state: 'Karnataka',
        category: 'Consumer Rights',
        urgency: 'high',
        language: 'English',
        title: 'Defective water purifier refund refused',
        description: 'Purchased a water purifier that stopped working after 5 days. Support closed my ticket twice without refund.',
        eligibility_flag: 'eligible',
      }),
    });
    assert.equal(created.status, 201);
    createdRequestId = created.body.request.id;
    createdRefCode = created.body.request.ref_code;
    assert.match(createdRefCode, /^AID-\d{4}-/);

    const lookup = await api(`/api/requests/lookup?ref=${encodeURIComponent(createdRefCode)}&email=ananya@aidlink.org`);
    assert.equal(lookup.status, 200);
    assert.equal(lookup.body.request.status, 'submitted');

    // Lawyer accepts unassigned request
    const accept = await api(`/api/requests/${createdRequestId}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${lawyerToken}` },
      body: JSON.stringify({ accept: true }),
    });
    assert.equal(accept.status, 200);
    assert.equal(accept.body.request.status, 'assigned');

    // Citizen sends message
    const msg = await api(`/api/requests/${createdRequestId}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${citizenToken}` },
      body: JSON.stringify({ body: 'Attaching my invoice reference INV-9921 soon.' }),
    });
    assert.equal(msg.status, 201);

    // Lawyer marks resolved
    const resolve = await api(`/api/requests/${createdRequestId}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${lawyerToken}` },
      body: JSON.stringify({ status: 'resolved', resolution_note: 'Notice issued and refund processed.' }),
    });
    assert.equal(resolve.status, 200);
    assert.equal(resolve.body.request.status, 'resolved');
  });

  it('renders a document template with submitted values', async () => {
    const list = await api('/api/templates');
    assert.equal(list.status, 200);
    assert.ok(list.body.templates.length >= 5);

    const rendered = await api('/api/templates/landlord-deposit-notice/render', {
      method: 'POST',
      body: JSON.stringify({
        values: {
          date: '25 December 2026',
          tenant_name: 'Ananya Sharma',
          tenant_address: 'Bengaluru',
          landlord_name: 'Mr. Rao',
          property_address: 'Indiranagar Flat 2A',
          vacate_date: '30 Nov 2026',
          deposit_amount: '55,000',
          upi_bank: 'ananya@upi',
        },
      }),
    });
    assert.equal(rendered.status, 200);
    assert.ok(rendered.body.rendered.includes('₹55,000'));
    assert.ok(rendered.body.rendered.includes('Indiranagar Flat 2A'));
  });

  it('registers for a workshop and prevents duplicate RSVP', async () => {
    const wsList = await api('/api/workshops');
    assert.equal(wsList.status, 200);
    const firstId = wsList.body.workshops[0].id;
    const beforeSeats = wsList.body.workshops[0].seats_left;

    const rsvp = await api(`/api/workshops/${firstId}/register`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${citizenToken}` },
      body: JSON.stringify({}),
    });
    assert.equal(rsvp.status, 201);
    assert.equal(rsvp.body.workshop.seats_left, beforeSeats - 1);

    const dup = await api(`/api/workshops/${firstId}/register`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${citizenToken}` },
      body: JSON.stringify({}),
    });
    assert.equal(dup.status, 409);
  });

  it('protects admin routes from non-admins and allows admin guide creation/deletion', async () => {
    const forbidden = await api('/api/admin/overview', {
      headers: { Authorization: `Bearer ${citizenToken}` },
    });
    assert.equal(forbidden.status, 403);

    const overview = await api('/api/admin/overview', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(overview.status, 200);
    assert.ok(overview.body.totals.requests >= 5);

    const createdGuide = await api('/api/admin/guides', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        title: 'Temporary Test Legal Guide',
        category: 'Consumer Rights',
        summary: 'A concise legal guide created during automated integration testing.',
        key_rights: ['Right to transparent pricing'],
        action_steps: ['Save invoice'],
        laws: ['Consumer Protection Act, 2019'],
        helplines: ['1915'],
      }),
    });
    assert.equal(createdGuide.status, 201);

    const del = await api(`/api/admin/guides/${createdGuide.body.guide.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(del.status, 200);
  });

  it('enforces password strength and handles secure forgot/reset password with session revocation', async () => {
    const weak = await api('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Weak Pw User',
        email: 'weak@example.org',
        password: 'password123',
      }),
    });
    assert.equal(weak.status, 400);

    // Log in to obtain an existing session token
    const loginBefore = await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'newcitizen@example.org', password: 'StrongPassword@1' }),
    });
    assert.equal(loginBefore.status, 200);
    const oldToken = loginBefore.body.token;

    // Unknown email returns generic 200 with NO token leaked
    const unknownForgot = await api('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email: 'nonexistent-person@example.org' }),
    });
    assert.equal(unknownForgot.status, 200);
    assert.equal(unknownForgot.body.dev_reset_token, undefined);

    // Known email returns generic 200 + dev preview token in test/dev mode
    const knownForgot = await api('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email: 'newcitizen@example.org' }),
    });
    assert.equal(knownForgot.status, 200);
    assert.ok(knownForgot.body.dev_reset_token);
    const resetToken = knownForgot.body.dev_reset_token;

    // Reset password using single-use token
    const resetRes = await api('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token: resetToken, new_password: 'NewStrong@Password2' }),
    });
    assert.equal(resetRes.status, 200);

    // Reusing the same token must fail
    const reuse = await api('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token: resetToken, new_password: 'Another@Password3' }),
    });
    assert.equal(reuse.status, 400);

    // Old JWT issued before reset must be rejected (token_version incremented)
    const oldSession = await api('/api/auth/me', {
      headers: { Authorization: `Bearer ${oldToken}` },
    });
    assert.equal(oldSession.status, 401);

    // Old password fails, new password succeeds
    const oldLogin = await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'newcitizen@example.org', password: 'StrongPassword@1' }),
    });
    assert.equal(oldLogin.status, 401);

    const newLogin = await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'newcitizen@example.org', password: 'NewStrong@Password2' }),
    });
    assert.equal(newLogin.status, 200);
    assert.ok(newLogin.body.token);
  });

  it('loads personalized user dashboard with legal awareness, services, and important updates', async () => {
    const unauth = await api('/api/dashboard');
    assert.equal(unauth.status, 401);

    const dash = await api('/api/dashboard', {
      headers: { Authorization: `Bearer ${citizenToken}` },
    });
    assert.equal(dash.status, 200);
    assert.equal(dash.body.user.email, 'ananya@aidlink.org');
    assert.ok(dash.body.stats.active_cases >= 1);
    assert.ok(dash.body.legal_awareness.total_guides >= 8);
    assert.ok(dash.body.legal_services.nearby_clinics.length >= 1);
    assert.ok(dash.body.important_updates.announcements.length >= 3);
    assert.ok(dash.body.helplines.length >= 4);
  });

  it('serves simple-language fundamental rights, citizens rights, and essential laws', async () => {
    const res = await api('/api/guides/awareness');
    assert.equal(res.status, 200);
    assert.equal(res.body.fundamental_rights.length, 6);
    assert.equal(res.body.citizens_rights.length, 6);
    assert.equal(res.body.essential_laws.length, 8);

    const search = await api('/api/guides/awareness?q=equality');
    assert.equal(search.status, 200);
    assert.ok(search.body.fundamental_rights.some((t) => t.title.includes('Equality')));
  });

  it('filters legal aid directory by centers, NGOs, and legal service organisations', async () => {
    const all = await api('/api/directory/clinics');
    assert.equal(all.status, 200);
    assert.equal(all.body.category_counts.all, 12);
    assert.equal(all.body.category_counts.legal_aid_center, 4);
    assert.equal(all.body.category_counts.ngo, 4);
    assert.equal(all.body.category_counts.legal_service_org, 4);

    const ngos = await api('/api/directory/clinics?org_category=ngo');
    assert.equal(ngos.status, 200);
    assert.equal(ngos.body.clinics.length, 4);
    assert.ok(ngos.body.clinics.every((c) => c.org_category === 'ngo'));

    const orgs = await api('/api/directory/clinics?org_category=legal_service_org');
    assert.equal(orgs.status, 200);
    assert.ok(orgs.body.clinics.some((c) => c.name.includes('NALSA')));
  });

  it('searches legal aid services by location and service category', async () => {
    const res = await api(
      `/api/directory/search?location=${encodeURIComponent('Mumbai')}&category=${encodeURIComponent('Workplace & Wages')}`
    );
    assert.equal(res.status, 200);
    assert.ok(res.body.organizations.some((c) => c.city === 'Mumbai'));
    assert.ok(res.body.available_locations.includes('Bengaluru'));
    assert.ok(res.body.service_categories.includes('Housing & Tenancy'));

    const stateRes = await api(
      `/api/directory/search?location=${encodeURIComponent('Maharashtra')}&category=${encodeURIComponent('Consumer Rights')}`
    );
    assert.equal(stateRes.status, 200);
    assert.ok(stateRes.body.total >= 1);

    // Fetch full organisation details by ID
    const orgId = stateRes.body.organizations[0].id;
    const detail = await api(`/api/directory/clinics/${orgId}`);
    assert.equal(detail.status, 200);
    assert.ok(detail.body.organization.address);
    assert.ok(detail.body.organization.phone);
    assert.ok(Array.isArray(detail.body.organization.services));
  });

  it('provides full backend CRUD for managing users, legal resources, and assistance requests', async () => {
    // 1. User management: list, update role, delete (and block self-delete)
    const usersList = await api('/api/admin/users?q=newcitizen', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(usersList.status, 200);
    assert.ok(usersList.body.users.length >= 1);
    const targetUserId = usersList.body.users[0].id;

    const promote = await api(`/api/admin/users/${targetUserId}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ role: 'lawyer' }),
    });
    assert.equal(promote.status, 200);
    assert.equal(promote.body.user.role, 'lawyer');

    // 2. Organisation / clinic CRUD
    const newClinic = await api('/api/admin/clinics', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        name: 'Test Civic Helpdesk',
        org_category: 'ngo',
        city: 'Mysuru',
        state: 'Karnataka',
        address: '10 Main Road, Mysuru 570001',
        phone: '0821-2445566',
        services: ['Legal Counseling'],
      }),
    });
    assert.equal(newClinic.status, 201);
    const editClinic = await api(`/api/admin/clinics/${newClinic.body.clinic.id}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ phone: '0821-9998888' }),
    });
    assert.equal(editClinic.status, 200);
    assert.equal(editClinic.body.clinic.phone, '0821-9998888');
    const delClinic = await api(`/api/admin/clinics/${newClinic.body.clinic.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(delClinic.status, 200);

    // 3. Announcements CRUD (create, update, delete)
    const newAnn = await api('/api/admin/announcements', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        title: 'Test Legal Camp Notice',
        priority: 'important',
        summary: 'Weekend free mediation camp for local residents.',
      }),
    });
    assert.equal(newAnn.status, 201);
    const editAnn = await api(`/api/admin/announcements/${newAnn.body.announcement.id}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ priority: 'urgent', title: 'Updated Urgent Camp Notice' }),
    });
    assert.equal(editAnn.status, 200);
    assert.equal(editAnn.body.announcement.priority, 'urgent');
    const delAnn = await api(`/api/admin/announcements/${newAnn.body.announcement.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(delAnn.status, 200);

    // 4. Assistance request search filter
    const filteredReqs = await api('/api/requests?q=deposit', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(filteredReqs.status, 200);
    assert.ok(filteredReqs.body.requests.length >= 1);

    // Clean up test user
    const delUser = await api(`/api/admin/users/${targetUserId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(delUser.status, 200);
  });

  it('reports honest Firebase Firestore status and guards admin sync endpoint', async () => {
    const status = await api('/api/firebase/status');
    assert.equal(status.status, 200);
    assert.equal(typeof status.body.configured, 'boolean');
    assert.equal(status.body.active_primary_db, 'sqlite');

    const unauthSync = await api('/api/firebase/sync', { method: 'POST' });
    assert.equal(unauthSync.status, 401);

    const citizenSync = await api('/api/firebase/sync', {
      method: 'POST',
      headers: { Authorization: `Bearer ${citizenToken}` },
    });
    assert.equal(citizenSync.status, 403);

    // Without live credentials, admin sync returns 503 honestly instead of faking success
    if (!status.body.configured) {
      const adminSync = await api('/api/firebase/sync', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      assert.equal(adminSync.status, 503);
    }
  });

  it('supports secure profile updates, password change with session revocation, export, and account deletion', async () => {
    const reg = await api('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Profile User',
        email: 'profile.user@example.org',
        password: 'Initial@Password1',
        phone: '+91 90000 11111',
        city: 'Jaipur',
        state: 'Rajasthan',
        require_contact: true,
      }),
    });
    assert.equal(reg.status, 201);
    const initialToken = reg.body.token;

    // Update profile (and verify attempt to inject role='admin' is ignored)
    const patch = await api('/api/auth/me', {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${initialToken}` },
      body: JSON.stringify({
        name: 'Profile User Updated',
        city: 'Udaipur',
        phone: '+91 90000 22222',
        role: 'admin',
      }),
    });
    assert.equal(patch.status, 200);
    assert.equal(patch.body.user.name, 'Profile User Updated');
    assert.equal(patch.body.user.city, 'Udaipur');
    assert.equal(patch.body.user.role, 'citizen');

    // Invalid current password rejected
    const badPw = await api('/api/auth/change-password', {
      method: 'POST',
      headers: { Authorization: `Bearer ${initialToken}` },
      body: JSON.stringify({ current_password: 'Wrong@Password1', new_password: 'Updated@Password2' }),
    });
    assert.equal(badPw.status, 401);

    // Valid password change revokes old JWT and issues fresh token
    const goodPw = await api('/api/auth/change-password', {
      method: 'POST',
      headers: { Authorization: `Bearer ${initialToken}` },
      body: JSON.stringify({ current_password: 'Initial@Password1', new_password: 'Updated@Password2' }),
    });
    assert.equal(goodPw.status, 200);
    const freshToken = goodPw.body.token;

    const oldCheck = await api('/api/auth/me', {
      headers: { Authorization: `Bearer ${initialToken}` },
    });
    assert.equal(oldCheck.status, 401);

    // Export data contains safe profile & no password hash
    const exported = await api('/api/auth/export', {
      headers: { Authorization: `Bearer ${freshToken}` },
    });
    assert.equal(exported.status, 200);
    assert.equal(exported.body.profile.email, 'profile.user@example.org');
    assert.equal(exported.body.profile.password_hash, undefined);

    // Delete account requires correct password
    const badDel = await api('/api/auth/me', {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${freshToken}` },
      body: JSON.stringify({ password: 'WrongPassword@1' }),
    });
    assert.equal(badDel.status, 401);

    const goodDel = await api('/api/auth/me', {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${freshToken}` },
      body: JSON.stringify({ password: 'Updated@Password2' }),
    });
    assert.equal(goodDel.status, 200);
  });

  it('tracks application activities and admin audit logs', async () => {
    const unauth = await api('/api/admin/activities');
    assert.equal(unauth.status, 401);

    const citizenDenied = await api('/api/admin/activities', {
      headers: { Authorization: `Bearer ${citizenToken}` },
    });
    assert.equal(citizenDenied.status, 403);

    const all = await api('/api/admin/activities', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(all.status, 200);
    assert.ok(all.body.activities.length >= 5);

    const audits = await api('/api/admin/activities?type=admin', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(audits.status, 200);
    assert.ok(audits.body.activities.length >= 1);
  });

  it('accepts multipart legal assistance request submission with optional evidence file', async () => {
    const fd = new FormData();
    fd.append('applicant_name', 'Multipart Citizen');
    fd.append('applicant_email', 'multipart@example.org');
    fd.append('city', 'Chennai');
    fd.append('state', 'Tamil Nadu');
    fd.append('category', 'Housing & Tenancy');
    fd.append('urgency', 'high');
    fd.append('title', 'Eviction notice without written period');
    fd.append('description', 'Received a sudden verbal eviction threat asking to leave within 2 days despite a valid lease.');
    fd.append('file', new Blob(['Sample rent notice text'], { type: 'text/plain' }), 'notice.txt');

    const res = await fetch(`${baseUrl}/api/requests`, { method: 'POST', body: fd });
    const body = await res.json();
    assert.equal(res.status, 201);
    assert.equal(body.request.attachments.length, 1);
    assert.equal(body.request.attachments[0].original_name, 'notice.txt');
    assert.equal(body.request.status_stage, 'pending');
    assert.equal(body.request.status_stage_label, 'Pending');

    // Verify 3-stage filter counts and filtering for admin
    const stageRes = await api('/api/requests?stage=completed', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(stageRes.status, 200);
    assert.ok(stageRes.body.stage_counts.pending >= 1);
    assert.ok(stageRes.body.stage_counts.completed >= 1);
    assert.ok(stageRes.body.requests.every((r) => r.status_stage === 'completed'));
  });

  it('generates and manages notifications for request updates and new legal awareness', async () => {
    const unauth = await api('/api/notifications');
    assert.equal(unauth.status, 401);

    // Publish a new legal awareness guide as admin -> triggers broadcast notification to citizen
    const g = await api('/api/admin/guides', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        title: 'Digital Privacy Notification Guide',
        category: 'Cyber & Online Fraud',
        summary: 'Practical tips to protect personal data and report leaks promptly.',
        key_rights: ['Right to privacy'],
        action_steps: ['Save evidence'],
        laws: ['IT Act, 2000'],
        helplines: ['1930'],
      }),
    });
    assert.equal(g.status, 201);

    const list = await api('/api/notifications', {
      headers: { Authorization: `Bearer ${citizenToken}` },
    });
    assert.equal(list.status, 200);
    assert.ok(list.body.unread_count >= 1);
    assert.ok(list.body.notifications.some((n) => n.type === 'legal_awareness' && n.title.includes('Digital Privacy')));
    assert.ok(list.body.notifications.some((n) => n.type === 'request_update'));

    // Mark single notification read & then mark all read
    const firstId = list.body.notifications[0].id;
    const markOne = await api(`/api/notifications/${firstId}/read`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${citizenToken}` },
    });
    assert.equal(markOne.status, 200);

    const markAll = await api('/api/notifications/read-all', {
      method: 'POST',
      headers: { Authorization: `Bearer ${citizenToken}` },
    });
    assert.equal(markAll.status, 200);
    assert.equal(markAll.body.unread_count, 0);

    await api(`/api/admin/guides/${g.body.guide.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
  });

  it('submits reviews and suggestions, computes average rating, strips emails, and supports admin delete', async () => {
    const rev = await api('/api/feedback', {
      method: 'POST',
      body: JSON.stringify({
        author_name: 'Maya Iyer',
        author_email: 'maya.private@example.org',
        kind: 'review',
        category: 'Legal Awareness',
        rating: 5,
        title: 'Super helpful rights summaries',
        message: 'Everything is explained clearly with practical everyday examples.',
      }),
    });
    assert.equal(rev.status, 201);
    assert.equal(rev.body.item.author_email, undefined);

    const list = await api('/api/feedback');
    assert.equal(list.status, 200);
    assert.ok(list.body.stats.reviews_count >= 1);
    assert.ok(list.body.stats.average_rating > 0);
    assert.ok(list.body.items.every((i) => i.author_email === undefined));

    const del = await api(`/api/feedback/${rev.body.item.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(del.status, 200);
  });

  it('contains all required explicit database tables with synced data', async () => {
    const tableNames = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
      .all()
      .map((r) => r.name);

    for (const required of ['users', 'administrators', 'legal_resources', 'assistance_requests', 'notifications', 'feedback']) {
      assert.ok(tableNames.includes(required), `Missing required table: ${required}`);
    }

    assert.ok(db.prepare('SELECT COUNT(*) AS c FROM users').get().c >= 6);
    assert.ok(db.prepare('SELECT COUNT(*) AS c FROM administrators').get().c >= 1);
    assert.ok(db.prepare('SELECT COUNT(*) AS c FROM legal_resources').get().c >= 60);
    assert.ok(db.prepare('SELECT COUNT(*) AS c FROM assistance_requests').get().c >= 4);
    assert.ok(db.prepare('SELECT COUNT(*) AS c FROM notifications').get().c >= 3);
    assert.ok(db.prepare('SELECT COUNT(*) AS c FROM feedback').get().c >= 4);
  });

  it('enforces JWT integrity, RBAC isolation, security headers, and input sanitization', async () => {
    // Security headers present
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(healthRes.headers.get('x-powered-by'), null);

    // Forged / tampered JWTs rejected
    const fakeHeader = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
    const fakeBody = Buffer.from(JSON.stringify({ sub: 1, role: 'admin', exp: 9999999999 })).toString('base64url');
    const algNoneRes = await api('/api/admin/overview', {
      headers: { Authorization: `Bearer ${fakeHeader}.${fakeBody}.` },
    });
    assert.equal(algNoneRes.status, 401);

    const tamperedRes = await api('/api/auth/me', {
      headers: { Authorization: `Bearer ${citizenToken}tampered` },
    });
    assert.equal(tamperedRes.status, 401);

    // Citizen cannot read another citizen's private aid request (Ravi's AID-2026-0002)
    const raviReq = db.prepare("SELECT id FROM aid_requests WHERE ref_code = 'AID-2026-0002'").get();
    const crossRead = await api(`/api/requests/${raviReq.id}`, {
      headers: { Authorization: `Bearer ${citizenToken}` },
    });
    assert.equal(crossRead.status, 403);

    // Citizen cannot access admin endpoints
    const citizenAdmin = await api('/api/admin/users', {
      headers: { Authorization: `Bearer ${citizenToken}` },
    });
    assert.equal(citizenAdmin.status, 403);

    // Lawyer cannot access admin endpoints
    const lawyerAdmin = await api('/api/admin/users', {
      headers: { Authorization: `Bearer ${lawyerToken}` },
    });
    assert.equal(lawyerAdmin.status, 403);
  });
});
