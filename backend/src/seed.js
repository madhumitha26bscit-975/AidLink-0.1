import { pathToFileURL } from 'node:url';
import { config } from './config.js';
import { openDatabase, runTransaction } from './db.js';
import { hashPassword } from './auth.js';

export function seedAnnouncementsIfEmpty(db) {
  const count = db.prepare('SELECT COUNT(*) AS c FROM announcements').get().c;
  if (count > 0) return;
  const insert = db.prepare(`
    INSERT INTO announcements (title, category, priority, summary, action_label, action_target, published_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  const items = [
    [
      'National Cyber Fraud Golden-Hour Advisory',
      'Cyber & Online Fraud',
      'urgent',
      'If you lose money to a UPI, OTP, or phishing scam, call 1930 immediately or report at cybercrime.gov.in within 1–2 hours to improve chances of freezing the beneficiary account.',
      'Read Cyber Rights Guide',
      'rights',
      '2026-12-24 09:30:00',
    ],
    [
      'Upcoming National Lok Adalat — Free Pre-Litigation Settlement',
      'Legal Aid Update',
      'important',
      'District Legal Services Authorities are accepting eligible tenancy, wage, utility, and consumer dispute matters for fast, no-fee Lok Adalat mediation.',
      'Find Local DLSA Clinic',
      'directory',
      '2026-12-22 11:00:00',
    ],
    [
      'Free Legal Aid Eligibility Reminder (Section 12)',
      'Legal Awareness',
      'info',
      'Women, children, SC/ST citizens, persons with disabilities, industrial workmen, and persons in custody qualify for free legal aid regardless of income limit.',
      'Check Eligibility Now',
      'eligibility',
      '2026-12-20 14:15:00',
    ],
    [
      'New Document Templates Available for Citizens',
      'Portal Update',
      'info',
      'Use AidLink’s updated notice builder to draft Security Deposit Return requests, RTI Section 6(1) applications, Unpaid Salary demands, and POSH complaints.',
      'Open Notice Builder',
      'templates',
      '2026-12-18 10:00:00',
    ],
  ];
  for (const row of items) insert.run(...row);
}

export function seedAwarenessTopicsIfEmpty(db) {
  const count = db.prepare('SELECT COUNT(*) AS c FROM awareness_topics').get().c;
  if (count > 0) return;

  const insert = db.prepare(`
    INSERT INTO awareness_topics (
      slug, group_type, badge_label, title, simple_summary, everyday_example, why_it_matters, key_points_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const topics = [
    // === 1. FUNDAMENTAL RIGHTS (Constitution of India, Part III) ===
    [
      'right-to-equality',
      'fundamental_rights',
      'Articles 14–18',
      'Right to Equality',
      'Every person is equal before the law. The government cannot discriminate against you because of religion, race, caste, sex, or place of birth.',
      'You cannot be denied entry to a public school, hospital, park, or government job purely because of your background or gender.',
      'Protects fairness in opportunities, wages, courts, and everyday public life.',
      [
        'Equal protection of the laws for every citizen and resident (Article 14).',
        'No discrimination by the State in public access or services (Article 15).',
        'Equal opportunity in public employment (Article 16).',
        'Untouchability is strictly abolished and punishable by law (Article 17).',
      ],
    ],
    [
      'right-to-freedom',
      'fundamental_rights',
      'Articles 19–22',
      'Right to Freedom & Life',
      'Guarantees core personal liberties — speaking your mind peacefully, moving and living anywhere in India, working in any lawful job, and living with dignity.',
      'You have the right to privacy, clean drinking water, fair wages, and to be told why you are arrested and consult a lawyer.',
      'Forms the backbone of everyday independence, safety, and protection against unfair arrest.',
      [
        'Freedom of speech, peaceful assembly, association, movement, residence & profession (Article 19).',
        'Protection against unfair punishment or being forced to testify against yourself (Article 20).',
        'Right to life, personal liberty, dignity, and privacy (Article 21) plus free education for ages 6–14 (21A).',
        'Safeguards during arrest: know the grounds, speak to a lawyer, see a Magistrate within 24 hours (Article 22).',
      ],
    ],
    [
      'right-against-exploitation',
      'fundamental_rights',
      'Articles 23–24',
      'Right Against Exploitation',
      'Bans human trafficking, forced unpaid labour, debt bondage, and employing children under 14 in hazardous jobs.',
      'If an employer confiscates your ID, refuses to let you quit, or makes a child work in a factory or mine, it is unconstitutional and illegal.',
      'Protects vulnerable workers, migrants, women, and children from abuse.',
      [
        'Human trafficking and forced labour (begar) are strictly prohibited (Article 23).',
        'Children under 14 cannot be employed in factories, mines, or dangerous occupations (Article 24).',
      ],
    ],
    [
      'right-to-freedom-of-religion',
      'fundamental_rights',
      'Articles 25–28',
      'Right to Freedom of Religion',
      'Every person is free to believe in, follow, and peacefully practise any religion — or no religion — without coercion.',
      'No government school can force students to attend religious instruction against their parents’ wishes.',
      'Keeps India secular and protects peaceful coexistence across all communities.',
      [
        'Freedom of conscience and right to profess, practise, and propagate religion (Article 25).',
        'No person can be forced to pay taxes solely to promote a specific religion (Article 27).',
      ],
    ],
    [
      'cultural-and-educational-rights',
      'fundamental_rights',
      'Articles 29–30',
      'Cultural & Educational Rights',
      'Protects the distinct language, script, and culture of every community and lets minorities establish and run educational institutions.',
      'No citizen can be refused admission to a government-funded college simply because of their language or religion.',
      'Preserves diversity while keeping education open and fair to everyone.',
      [
        'Any section of citizens has the right to conserve its language, script, and culture (Article 29).',
        'Minorities can establish and administer educational institutions of their choice (Article 30).',
      ],
    ],
    [
      'right-to-constitutional-remedies',
      'fundamental_rights',
      'Article 32',
      'Right to Constitutional Remedies',
      'The “heart and soul” of the Constitution: if any Fundamental Right is violated, you can go directly to the Supreme Court (Article 32) or High Court (Article 226) for relief.',
      'If someone is illegally detained, courts can issue a Habeas Corpus order forcing authorities to produce the person immediately.',
      'A right means little without a court that enforces it — Article 32 makes all your other rights real.',
      [
        'Courts can issue 5 types of orders (writs): Habeas Corpus, Mandamus, Prohibition, Quo Warranto, and Certiorari.',
        'You can file Public Interest Litigations (PILs) when a public right affecting many citizens is violated.',
      ],
    ],

    // === 2. CITIZENS' RIGHTS (Everyday Practical Rights) ===
    [
      'citizen-free-legal-aid',
      'citizens_rights',
      'Article 39A',
      'Right to Free Legal Aid',
      'Justice cannot depend on how much money you have. Eligible citizens can get a free lawyer, court-fee waivers, and mediation help from the government.',
      'A tenant, woman, student, worker, or senior citizen facing a legal crisis can dial 15100 to connect with a free District Legal Services Authority advocate.',
      'Removes the cost barrier so everyone can defend their rights fairly.',
      [
        'Covers advice, notice drafting, free advocate representation, and Lok Adalat mediation.',
        'Women, children, SC/ST, persons with disability, industrial workmen, and people in custody qualify regardless of income.',
      ],
    ],
    [
      'citizen-rti-right',
      'citizens_rights',
      'Transparency',
      'Right to Information (RTI)',
      'Every citizen has the right to ask government offices for official records, pending file updates, and how public money is spent — without giving a reason.',
      'If your pension, ration card, or road repair is stuck for months, you can file a ₹10 RTI asking for the official status and action taken.',
      'Holds public offices accountable and helps solve stalled civic paperwork.',
      [
        'Public Information Officers must reply within 30 days (48 hours for life or liberty matters).',
        'Standard fee is ₹10 for central offices and completely free for Below Poverty Line (BPL) families.',
      ],
    ],
    [
      'citizen-arrest-safeguards',
      'citizens_rights',
      'Safety',
      'Rights During Police Questioning & Arrest',
      'Being stopped or questioned does not take away your human dignity. Police must follow strict constitutional and Supreme Court rules.',
      'Officers must wear name tags, prepare an arrest memo signed by a witness, and let you inform a trusted family member immediately.',
      'Prevents illegal detention, coercion, and unfair treatment in custody.',
      [
        'You have the right to a free copy of the First Information Report (FIR).',
        'Never sign blank sheets or forced confessions; request legal counsel before giving formal statements.',
        'Women are generally protected from arrest after sunset and before sunrise.',
      ],
    ],
    [
      'citizen-consumer-protections',
      'citizens_rights',
      'Marketplace',
      'Your 6 Core Consumer Rights',
      'When you buy goods or pay for services — online or offline — the law guarantees safety, honest information, fair choice, and refunds for defects.',
      'If a company ships a broken appliance or refuses a promised refund, you can complain free on 1915 or online via e-Jagriti without hiring a lawyer.',
      'Protects your hard-earned money against scams, hidden charges, and poor service.',
      [
        'Right to Safety, Right to be Informed, Right to Choose, Right to be Heard, Right to Redressal, and Right to Consumer Education.',
        'Complaints can be filed within 2 years of the issue from the city where you live or work.',
      ],
    ],
    [
      'citizen-workplace-dignity',
      'citizens_rights',
      'Workplace',
      'Right to Fair Wages & Safe Workplace',
      'Every worker is entitled to timely salary for work completed, safe working conditions, and protection from sexual harassment or unfair coercion.',
      'Even if you resign or are laid off, your employer cannot legally refuse to pay wages earned for days already worked.',
      'Ensures financial fairness and dignity at every office, shop, or factory.',
      [
        'Right to receive written appointment terms, payslips, and lawful final settlement.',
        'Every organization with 10+ staff must maintain an Internal Committee under the POSH Act, 2013.',
      ],
    ],
    [
      'citizen-digital-privacy',
      'citizens_rights',
      'Digital',
      'Right to Privacy & Online Safety',
      'Your personal data, phone chats, photographs, and bank accounts are legally protected from theft, impersonation, and non-consensual sharing.',
      'If someone steals money via UPI phishing or blackmails you online, calling 1930 quickly can help freeze the fraudulent bank account.',
      'Keeps citizens safer in an era of digital banking and social media.',
      [
        'Privacy is a Fundamental Right under Article 21 (Supreme Court, Puttaswamy judgment).',
        'Banks limit customer liability when unauthorized digital transactions are reported promptly.',
      ],
    ],

    // === 3. ESSENTIAL LAWS EXPLAINED SIMPLY ===
    [
      'law-consumer-protection-2019',
      'essential_laws',
      'Act of 2019',
      'Consumer Protection Act, 2019',
      'Protects buyers of physical products, e-commerce orders, banking, insurance, and hospital services against defects, fake ads, and unfair billing.',
      'You buy a laptop online that arrives dead and the seller blocks your refund — this law lets you demand a full refund plus compensation.',
      'Lets everyday people resolve disputes online cheaply, often without needing a lawyer.',
      [
        'Covers online shopping and e-commerce platforms directly (E-Commerce Rules, 2020).',
        'Creates District, State, and National Consumer Commissions plus mediation cells.',
        'Helpline: 1915 (National Consumer Helpline).',
      ],
    ],
    [
      'law-rti-act-2005',
      'essential_laws',
      'Act of 2005',
      'Right to Information (RTI) Act, 2005',
      'Empowers citizens to request files, approvals, contracts, and status reports from almost any government department or funded body.',
      'A student whose scholarship is delayed uses a short written RTI to find out which office is holding the approval.',
      'Turns silence into a legal deadline — officials face penalties for ignoring RTI requests.',
      [
        '30-day response window (48 hours if life or liberty is involved).',
        'First Appeal and Information Commission Second Appeal if no answer is given.',
      ],
    ],
    [
      'law-domestic-violence-2005',
      'essential_laws',
      'Act of 2005',
      'Domestic Violence Act, 2005',
      'Protects women from physical, emotional, verbal, sexual, and economic abuse inside a home — including the right not to be thrown out.',
      'If a spouse threatens to lock a woman out or cuts off money for basic groceries and children’s fees, she can get a fast Magistrate protection order.',
      'Offers civil safety relief quickly — protection, housing, and monetary support.',
      [
        'Protects wives, mothers, sisters, daughters, and women in shared domestic relationships.',
        'Emergency support: 181 (Women Helpline) & 112 (Emergency).',
      ],
    ],
    [
      'law-it-act-2000',
      'essential_laws',
      'Act of 2000',
      'Information Technology (IT) Act, 2000',
      'Criminalizes online fraud, hacking, OTP/phishing scams, identity impersonation, and sharing private images without consent.',
      'If someone creates a fake profile using your photos to ask your friends for money, it is a punishable offence under Sections 66C & 66D.',
      'Gives police and cyber cells legal power to freeze accounts and track offenders.',
      [
        'Report financial cyber fraud immediately at 1930 or cybercrime.gov.in.',
        'Keep screenshots, bank UTR numbers, URLs, and SMS alerts as evidence.',
      ],
    ],
    [
      'law-legal-services-1987',
      'essential_laws',
      'Act of 1987',
      'Legal Services Authorities Act, 1987',
      'The law that creates NALSA, State Legal Services Authorities (SLSA), District Legal Services Authorities (DLSA), and Lok Adalats.',
      'A low-income worker who cannot afford lawyer fees receives a trained DLSA panel advocate completely free.',
      'Establishes free legal aid and fast, no-fee Lok Adalat settlement across India.',
      [
        'Section 12 defines who automatically qualifies for free legal representation.',
        'Lok Adalat awards are final and carry zero court fees.',
      ],
    ],
    [
      'law-senior-citizens-2007',
      'essential_laws',
      'Act of 2007',
      'Senior Citizens Maintenance Act, 2007',
      'Allows parents and senior citizens (60+) who cannot support themselves to claim fast, simple maintenance from adult children or legal heirs.',
      'If elderly parents transfer their house on a promise of care and are then neglected, the tribunal can even cancel the transfer.',
      'Protects dignity, medical care, and shelter for older family members.',
      [
        'Claims are heard by a Sub-Divisional Magistrate Tribunal — no advocate required.',
        'Call Elder Line 14567 for free guidance and abuse intervention.',
      ],
    ],
    [
      'law-tenancy-rent-protection',
      'essential_laws',
      'Housing Laws',
      'Tenancy & Rent Protection Laws',
      'State Rent Control Acts, Transfer of Property Act (Sec 106), and Model Tenancy Act principles protect tenants and landlords with written agreements and fair notice.',
      'A landlord cannot cut your water/electricity or change the lock overnight to force you out without proper legal notice.',
      'Makes renting safer, clearer, and reduces deposit disputes.',
      [
        'Always sign a written rental agreement and keep digital rent transfer proofs.',
        'Take dated move-in and move-out photos to protect your security deposit.',
      ],
    ],
    [
      'law-wages-and-posh',
      'essential_laws',
      'Workplace Laws',
      'Code on Wages & POSH Act, 2013',
      'Wage laws guarantee full, timely salary payments, while the POSH Act guarantees a confidential complaint process against workplace sexual harassment.',
      'An employee owed two months of salary can approach the Labour Commissioner to recover dues lawfully.',
      'Establishes basic fairness, safety, and accountability at every workplace.',
      [
        'Applies across formal and many informal workplaces.',
        'Confidential POSH complaints go to the Internal Committee (IC) or Local Committee (LC).',
      ],
    ],
  ];

  for (const t of topics) {
    insert.run(t[0], t[1], t[2], t[3], t[4], t[5], t[6], JSON.stringify(t[7]));
  }
}

export function seedDirectoryOrganizations(db) {
  // Classify any existing rows accurately
  db.prepare(
    `UPDATE legal_clinics SET org_category = 'legal_service_org'
     WHERE LOWER(type) LIKE '%dlsa%' OR LOWER(type) LIKE '%slsa%' OR LOWER(type) LIKE '%nalsa%' OR LOWER(type) LIKE '%authority%'`
  ).run();
  db.prepare(
    `UPDATE legal_clinics SET org_category = 'ngo'
     WHERE LOWER(type) LIKE '%ngo%' OR LOWER(name) LIKE '%society%' OR LOWER(name) LIKE '%trust%' OR LOWER(name) LIKE '%hub%'`
  ).run();
  db.prepare(
    `UPDATE legal_clinics SET org_category = 'legal_aid_center'
     WHERE LOWER(type) LIKE '%clinic%' OR LOWER(type) LIKE '%center%' OR LOWER(type) LIKE '%centre%'`
  ).run();

  const additional = [
    [
      'NALSA — National Legal Services Authority',
      'Statutory Authority',
      'legal_service_org',
      'New Delhi',
      'Delhi',
      'B Block, Ground Floor, Additional Building Complex, Supreme Court of India, New Delhi 110001',
      '15100',
      'nalsa-dla@aidlink.example',
      'https://nalsa.gov.in',
      'Mon–Fri, 9:30 AM – 6:00 PM (Helpline 24×7)',
      ['National Free Legal Aid', 'Lok Adalat Oversight', 'Victim Compensation Schemes', 'Policy & Awareness'],
      ['English', 'Hindi', 'All Regional Languages via 15100'],
      1,
    ],
    [
      'Lucknow State Legal Services Authority (UPSLSA)',
      'Government SLSA',
      'legal_service_org',
      'Lucknow',
      'Uttar Pradesh',
      'Jawahar Bhawan, 3rd Floor, Ashok Marg, Lucknow 226001',
      '0522-2287972',
      'slsa.lucknow@aidlink.example',
      '',
      'Mon–Sat, 10:00 AM – 5:00 PM',
      ['Free Advocates', 'Family Mediation', 'Rural Legal Camps', 'Jail Visiting Clinics'],
      ['Hindi', 'Urdu', 'English'],
      1,
    ],
    [
      'Kochi Coastal Legal Aid Center',
      'Legal Aid Center',
      'legal_aid_center',
      'Kochi',
      'Kerala',
      'High Court Road, Ernakulam, Kochi 682031',
      '0484-2391145',
      'kochi.center@aidlink.example',
      '',
      'Mon–Fri, 10:00 AM – 5:00 PM',
      ['Housing & Coastal Rights', 'Labour Wage Claims', 'Free Notice Drafting', 'Senior Citizen Aid'],
      ['Malayalam', 'English', 'Tamil'],
      1,
    ],
    [
      'Ahmedabad Jan Seva Legal Aid Center',
      'University Legal Aid Center',
      'legal_aid_center',
      'Ahmedabad',
      'Gujarat',
      'Navrangpura Law Campus, University Road, Ahmedabad 380009',
      '079-26304422',
      'ahmedabad.center@aidlink.example',
      '',
      'Tue–Sat, 10:30 AM – 4:30 PM',
      ['RTI Application Help', 'Consumer Complaints', 'First-Time Legal Triage', 'Paralegal Clinics'],
      ['Gujarati', 'Hindi', 'English'],
      1,
    ],
    [
      'Mumbai Awaaz Women & Worker Legal Trust',
      'NGO Legal Trust',
      'ngo',
      'Mumbai',
      'Maharashtra',
      '14 Dadar West Plaza, Near Shivaji Park, Mumbai 400028',
      '022-24301190',
      'awaaz.mumbai@aidlink.example',
      '',
      'Mon–Sat, 10:00 AM – 6:30 PM',
      ['Domestic Violence Support', 'POSH Guidance', 'Unpaid Wage Recovery', 'Emergency Shelter Referrals'],
      ['Marathi', 'Hindi', 'English', 'Gujarati'],
      1,
    ],
    [
      'Jaipur Gramin Nyaya NGO',
      'NGO Legal Aid',
      'ngo',
      'Jaipur',
      'Rajasthan',
      'C-Scheme, Ashok Nagar, Jaipur 302001',
      '0141-2378844',
      'gramin.jaipur@aidlink.example',
      '',
      'Mon–Fri, 9:30 AM – 5:30 PM',
      ['Rural Rights Awareness', 'Pension & Ration RTI', 'Land Dispute Mediation', 'Child Protection'],
      ['Hindi', 'Rajasthani', 'English'],
      1,
    ],
  ];

  const existsStmt = db.prepare('SELECT id FROM legal_clinics WHERE name = ?');
  const insertStmt = db.prepare(`
    INSERT INTO legal_clinics (
      name, type, org_category, city, state, address, phone, email, website, hours, services_json, languages_json, verified
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const row of additional) {
    if (!existsStmt.get(row[0])) {
      insertStmt.run(
        row[0], row[1], row[2], row[3], row[4], row[5], row[6], row[7], row[8], row[9],
        JSON.stringify(row[10]), JSON.stringify(row[11]), row[12]
      );
    }
  }
}

export function seedNotificationsIfEmpty(db) {
  const count = db.prepare('SELECT COUNT(*) AS c FROM notifications').get().c;
  if (count > 0) return;
  const ananya = db.prepare("SELECT id FROM users WHERE email = 'ananya@aidlink.org'").get();
  if (!ananya) return;

  const insert = db.prepare(`
    INSERT INTO notifications (user_id, type, title, body, target_page, target_id, is_read)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insert.run(
    ananya.id,
    'request_update',
    'Request AID-2026-0001 is In Progress',
    'Adv. Meera Krishnan reviewed your security deposit notice and posted guidance in your case thread.',
    'cases',
    '1',
    0
  );
  insert.run(
    ananya.id,
    'legal_awareness',
    'New Legal Awareness: Cyber Fraud Golden-Hour Advisory',
    'Call 1930 immediately during online/UPI fraud to freeze beneficiary accounts. Check our Cyber Rights guide.',
    'rights',
    'cyber-fraud-and-upi-scams',
    0
  );
  insert.run(
    ananya.id,
    'request_update',
    'Request AID-2026-0003 marked Completed',
    'Your consumer laptop refund dispute has been resolved via National Consumer Helpline 1915.',
    'cases',
    '3',
    1
  );
}

export function seedFeedbackIfEmpty(db) {
  const count = db.prepare('SELECT COUNT(*) AS c FROM feedback').get().c;
  if (count > 0) return;
  const ananya = db.prepare("SELECT id FROM users WHERE email = 'ananya@aidlink.org'").get();
  const insert = db.prepare(`
    INSERT INTO feedback (user_id, author_name, author_email, kind, category, rating, title, message, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insert.run(
    ananya ? ananya.id : null,
    'Ananya Sharma',
    'ananya@aidlink.org',
    'review',
    'Notice Builder',
    5,
    'The deposit return template saved me hours',
    'The plain-language tenant guide and ready-made security deposit notice helped me respond calmly and formally to my landlord.',
    '2026-12-23 14:20:00'
  );
  insert.run(
    null,
    'Karthik Sundaram',
    '',
    'review',
    'Legal Awareness',
    5,
    'Fundamental Rights explained without confusing jargon',
    'Very clear examples for Articles 14 to 32. It is easy enough for students and senior citizens to read comfortably.',
    '2026-12-21 09:10:00'
  );
  insert.run(
    null,
    'Shruti Deshmukh',
    '',
    'review',
    'Legal Aid Directory',
    4,
    'Quickly found local clinic phone and hours',
    'Searching by state and category helped me locate a verified NGO in Maharashtra within seconds.',
    '2026-12-19 16:45:00'
  );
  insert.run(
    null,
    'Imran Shaikh',
    '',
    'suggestion',
    'Dashboard & Navigation',
    null,
    'Add Hindi and Tamil versions of notice templates',
    'Having downloadable templates in regional languages alongside English would help even more families in smaller towns.',
    '2026-12-18 11:30:00'
  );
}

export function syncCoreDomainTables(db) {
  // 1. Sync administrators table from users with role='admin'
  const admins = db.prepare("SELECT id, city, state FROM users WHERE role = 'admin'").all();
  const insertAdmin = db.prepare(`
    INSERT OR IGNORE INTO administrators (user_id, admin_code, department, access_level, assigned_region, is_active)
    VALUES (?, ?, 'Legal Aid Coordination', 'super_admin', ?, 1)
  `);
  for (const a of admins) {
    const region = [a.city, a.state].filter(Boolean).join(', ') || 'Pan-India';
    insertAdmin.run(a.id, `ADM-${String(a.id).padStart(4, '0')}`, region);
  }

  // 2. Sync unified legal_resources catalog table
  const upsertRes = db.prepare(`
    INSERT INTO legal_resources (resource_key, resource_type, title, category, summary, source_table, source_id, is_active)
    VALUES (?, ?, ?, ?, ?, ?, ?, 1)
    ON CONFLICT(resource_key) DO UPDATE SET
      title = excluded.title,
      category = excluded.category,
      summary = excluded.summary,
      updated_at = datetime('now')
  `);

  for (const g of db.prepare('SELECT id, title, category, summary FROM rights_guides').all()) {
    upsertRes.run(`guide:${g.id}`, 'guide', g.title, g.category, g.summary, 'rights_guides', g.id);
  }
  for (const t of db.prepare('SELECT id, title, group_type, simple_summary FROM awareness_topics').all()) {
    upsertRes.run(`awareness:${t.id}`, 'awareness_topic', t.title, t.group_type, t.simple_summary, 'awareness_topics', t.id);
  }
  for (const c of db.prepare('SELECT id, name, org_category, city, state, address FROM legal_clinics').all()) {
    upsertRes.run(`clinic:${c.id}`, c.org_category || 'legal_aid_center', c.name, `${c.city}, ${c.state}`, c.address, 'legal_clinics', c.id);
  }
  for (const l of db.prepare('SELECT id, name, specialty, bio FROM lawyers').all()) {
    upsertRes.run(`lawyer:${l.id}`, 'lawyer', l.name, l.specialty, l.bio, 'lawyers', l.id);
  }
  for (const tpl of db.prepare('SELECT id, title, category, description FROM document_templates').all()) {
    upsertRes.run(`template:${tpl.id}`, 'template', tpl.title, tpl.category, tpl.description, 'document_templates', tpl.id);
  }
  for (const w of db.prepare('SELECT id, title, category, description FROM workshops').all()) {
    upsertRes.run(`workshop:${w.id}`, 'workshop', w.title, w.category, w.description, 'workshops', w.id);
  }
  for (const h of db.prepare('SELECT id, name, number, category, description FROM helplines').all()) {
    upsertRes.run(`helpline:${h.id}`, 'helpline', `${h.name} (${h.number})`, h.category, h.description, 'helplines', h.id);
  }
  for (const an of db.prepare('SELECT id, title, category, summary FROM announcements').all()) {
    upsertRes.run(`announcement:${an.id}`, 'announcement', an.title, an.category, an.summary, 'announcements', an.id);
  }

  // 3. Sync assistance_requests table from aid_requests
  const upsertReq = db.prepare(`
    INSERT INTO assistance_requests (
      ref_code, user_id, applicant_name, applicant_email, applicant_phone, city, state,
      category, urgency, title, description, status, tracking_stage,
      assigned_lawyer_id, preferred_clinic_id, resolution_note, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(ref_code) DO UPDATE SET
      status = excluded.status,
      tracking_stage = excluded.tracking_stage,
      assigned_lawyer_id = excluded.assigned_lawyer_id,
      resolution_note = excluded.resolution_note,
      updated_at = excluded.updated_at
  `);

  for (const r of db.prepare('SELECT * FROM aid_requests').all()) {
    const stage = ['resolved', 'closed'].includes(r.status)
      ? 'completed'
      : ['assigned', 'in_progress'].includes(r.status)
        ? 'in_progress'
        : 'pending';
    upsertReq.run(
      r.ref_code, r.user_id, r.applicant_name, r.applicant_email, r.applicant_phone || '',
      r.city, r.state, r.category, r.urgency, r.title, r.description, r.status, stage,
      r.assigned_lawyer_id, r.preferred_clinic_id, r.resolution_note || '', r.created_at, r.updated_at
    );
  }
}

export function seedDatabase(db) {
  seedAnnouncementsIfEmpty(db);
  seedAwarenessTopicsIfEmpty(db);
  const existingUsers = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;
  const existingGuides = db.prepare('SELECT COUNT(*) AS count FROM rights_guides').get().count;
  if (existingUsers > 0 && existingGuides > 0) {
    seedDirectoryOrganizations(db);
    seedNotificationsIfEmpty(db);
    seedFeedbackIfEmpty(db);
    syncCoreDomainTables(db);
    return { skipped: true };
  }

  return runTransaction(db, () => {
    // 1. Users (Demo accounts clearly documented for testing)
    const insertUser = db.prepare(`
      INSERT OR IGNORE INTO users (name, email, password_hash, password_salt, role, phone, city, state, preferred_language)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const seedUsers = [
      ['Ananya Sharma', 'ananya@aidlink.org', 'Citizen@123', 'citizen', '+91 98201 44102', 'Bengaluru', 'Karnataka', 'English'],
      ['Ravi Verma', 'ravi@aidlink.org', 'Citizen@123', 'citizen', '+91 98110 33219', 'New Delhi', 'Delhi', 'Hindi'],
      ['Adv. Meera Krishnan', 'adv.meera@aidlink.org', 'Lawyer@123', 'lawyer', '+91 94440 21809', 'Chennai', 'Tamil Nadu', 'Tamil'],
      ['Adv. Rohan Kulkarni', 'adv.rohan@aidlink.org', 'Lawyer@123', 'lawyer', '+91 98220 55411', 'Pune', 'Maharashtra', 'Marathi'],
      ['Adv. Farah Siddiqui', 'adv.farah@aidlink.org', 'Lawyer@123', 'lawyer', '+91 99100 67321', 'New Delhi', 'Delhi', 'Hindi'],
      ['Kavita Nair', 'coordinator@aidlink.org', 'Admin@123', 'admin', '+91 80 2233 4455', 'Bengaluru', 'Karnataka', 'English'],
    ];

    for (const [name, email, pw, role, phone, city, state, lang] of seedUsers) {
      const { hash, salt } = hashPassword(pw);
      insertUser.run(name, email, hash, salt, role, phone, city, state, lang);
    }

    const meeraUser = db.prepare('SELECT id FROM users WHERE email = ?').get('adv.meera@aidlink.org');
    const rohanUser = db.prepare('SELECT id FROM users WHERE email = ?').get('adv.rohan@aidlink.org');
    const farahUser = db.prepare('SELECT id FROM users WHERE email = ?').get('adv.farah@aidlink.org');
    const ananyaUser = db.prepare('SELECT id FROM users WHERE email = ?').get('ananya@aidlink.org');
    const raviUser = db.prepare('SELECT id FROM users WHERE email = ?').get('ravi@aidlink.org');

    // 2. Helplines (Real public India reference numbers)
    const insertHelpline = db.prepare(`
      INSERT OR IGNORE INTO helplines (name, number, category, availability, region, description)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    const helplines = [
      ['NALSA Free Legal Aid Helpline', '15100', 'Free Legal Aid', '24×7 (Toll-Free)', 'Pan-India', 'National Legal Services Authority helpline connecting eligible citizens with District Legal Services Authorities (DLSA).'],
      ['National Emergency Response', '112', 'Emergency Safety', '24×7 (Toll-Free)', 'Pan-India', 'Unified emergency helpline for police, fire, ambulance, and immediate danger.'],
      ['Women Helpline', '181', 'Family & Domestic Safety', '24×7 (Toll-Free)', 'Pan-India', 'Emergency and non-emergency support for women facing domestic violence, harassment, or distress.'],
      ['National Cyber Crime Helpline', '1930', 'Cyber & Online Fraud', '24×7 (Toll-Free)', 'Pan-India', 'Report online financial fraud, UPI scams, or identity theft immediately to freeze fraudulent transfers.'],
      ['Childline India', '1098', 'Child Protection', '24×7 (Toll-Free)', 'Pan-India', 'Confidential emergency helpline for children in need of care, protection, or rescue.'],
      ['National Consumer Helpline', '1915', 'Consumer Rights', '8 AM – 8 PM', 'Pan-India', 'File pre-litigation complaints about defective goods, service failures, e-commerce refunds, and unfair trade.'],
      ['Elder Line (Senior Citizens)', '14567', 'Senior Citizens & Disability', '8 AM – 8 PM', 'Pan-India', 'Free guidance, pension queries, legal awareness, and abuse intervention for senior citizens.'],
      ['Tele-MANAS Mental Health Support', '14416', 'Support & Counselling', '24×7 (Toll-Free)', 'Pan-India', 'Confidential mental health and crisis counselling during severe legal or personal distress.'],
    ];
    for (const h of helplines) insertHelpline.run(...h);

    // 3. Know Your Rights Guides (8 comprehensive guides)
    const insertGuide = db.prepare(`
      INSERT OR IGNORE INTO rights_guides (
        slug, title, category, summary, key_rights_json, action_steps_json,
        documents_json, laws_json, helplines_json, keywords, read_minutes, is_featured
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const guides = [
      [
        'tenant-security-deposit-and-eviction',
        'Tenant Rights: Security Deposits & Illegal Eviction',
        'Housing & Tenancy',
        'What to do when a landlord refuses to return your security deposit, cuts essential utilities, or tries to evict you without proper legal notice.',
        [
          'A landlord cannot forcibly evict a tenant, lock them out, or disconnect electricity/water without due legal process.',
          'Tenants are entitled to a written notice period as agreed in the rental contract or applicable state tenancy law.',
          'Security deposits must be refunded after deducting only documented, actual damages beyond normal wear and tear.',
          'You have the right to receipts for rent paid and an itemized statement of any deposit deductions.',
        ],
        [
          'Document the property condition with timestamped photos and videos before vacating.',
          'Send a polite written request via email or registered post asking for the refund within 7–14 days.',
          'Preserve rent receipts, bank transfer records, chat messages, and your signed rental agreement.',
          'If ignored, send a formal legal notice (use AidLink’s Landlord Deposit Notice template).',
          'Approach the local Rent Authority, Civil Court, or free District Legal Services Authority (DLSA) if unresolved.',
        ],
        ['Signed Rental / Leave & License Agreement', 'Bank transfer screenshots or rent receipts', 'Handover photos/videos of the premises', 'Written notice emails/WhatsApp messages'],
        ['Model Tenancy Act, 2021 (state-adopted frameworks)', 'Transfer of Property Act, 1882 (Section 106 & 108)', 'Relevant State Rent Control Acts'],
        ['15100', '112'],
        'rent landlord deposit eviction flat house lock electricity water notice tenant lease',
        5,
        1,
      ],
      [
        'unpaid-wages-and-workplace-rights',
        'Unpaid Wages, Termination & Workplace Rights',
        'Workplace & Wages',
        'Understand your legal protections if an employer delays or withholds salary, denies notice pay, or forces unfair resignation.',
        [
          'Every employee is entitled to timely payment of agreed wages for work already performed.',
          'Employers cannot withhold final settlement wages arbitrarily without a documented lawful deduction.',
          'Written contracts or appointment letters govern notice periods and termination terms.',
          'Eligible industrial workmen can access free legal aid regardless of income bracket.',
        ],
        [
          'Download payslips, attendance logs, work emails, and your appointment letter before access ends.',
          'Send a formal written demand to HR and management stating the exact unpaid amount and bank details.',
          'Wait 7–15 days for a written reply before escalating.',
          'File a complaint before the State Labour Commissioner (or Samadhan portal for central sphere establishments).',
          'Consult a pro-bono labour lawyer if termination involves statutory dues, gratuity, or PF.',
        ],
        ['Offer / Appointment Letter', 'Salary slips & bank statements', 'Resignation / Termination emails', 'PF/UAN & Form 16 records'],
        ['Payment of Wages Act, 1936 / Code on Wages, 2019', 'Industrial Disputes Act, 1947', 'State Shops & Establishments Acts', 'POSH Act, 2013'],
        ['15100', '181'],
        'salary wages unpaid employer hr termination firing layoff gratuity pf notice workplace harassment posh',
        6,
        1,
      ],
      [
        'domestic-violence-protection-rights',
        'Protection Against Domestic Violence & Emergency Relief',
        'Family & Domestic Safety',
        'Immediate safety options, protection orders, right to shared household residence, and free legal aid under Indian law.',
        [
          'Physical, emotional, verbal, sexual, and economic abuse within a domestic relationship are legally recognized grounds for protection.',
          'Women have the right to reside in the shared household and cannot be unlawfully thrown out.',
          'Magistrates can grant emergency protection orders, residence orders, monetary relief, and temporary custody.',
          'All women and children are automatically eligible for free legal aid under Section 12 of the Legal Services Authorities Act.',
        ],
        [
          'If in immediate danger, move to a safe place and dial 112 (Emergency) or 181 (Women Helpline).',
          'Seek medical care and request a Medico-Legal Certificate (MLC) if injured.',
          'Contact the nearest Protection Officer, One Stop Centre (Sakhi), or District Legal Services Authority (15100).',
          'Keep copies of ID proofs, marriage proof, bank details, and records of incidents in a safe place or with a trusted contact.',
          'Request a Domestic Incident Report (DIR) to initiate fast-track protection proceedings.',
        ],
        ['Identity proof (Aadhaar/Voter ID/PAN)', 'Medical reports or injury photos (if any)', 'Copies of abusive messages or prior police complaints', 'Proof of marriage/shared residence (helpful, not mandatory to seek safety)'],
        ['Protection of Women from Domestic Violence Act, 2005', 'Legal Services Authorities Act, 1987 (Section 12)', 'Bharatiya Nyaya Sanhita (cruelty provisions)'],
        ['112', '181', '15100', '1098'],
        'domestic violence abuse husband wife family safety protection order alimony maintenance custody women dowry',
        6,
        1,
      ],
      [
        'arrest-police-and-bail-rights',
        'Rights During Police Stop, Detention & Arrest',
        'Arrest, Police & Bail',
        'Essential constitutional safeguards if you or a family member is stopped, questioned, detained, or arrested by police.',
        [
          'Right to know the grounds of arrest immediately (Article 22(1) of the Constitution).',
          'Right to consult and be defended by a lawyer of your choice — or receive free legal aid if eligible.',
          'Arresting officers must wear clear name tags, prepare an arrest memo signed by a witness, and inform a nominated family member/friend.',
          'Every arrested person must be produced before a Magistrate within 24 hours (excluding travel time).',
          'Women generally cannot be arrested after sunset and before sunrise except in exceptional circumstances with a Magistrate’s prior permission.',
        ],
        [
          'Stay calm, cooperate safely, and note officer names, badge numbers, and the police station name.',
          'Ask clearly whether you are free to leave or under arrest, and request the written arrest memo.',
          'Immediately inform a trusted family member or lawyer with your exact location.',
          'Do not sign blank papers or coerced confessions; statements can be given with legal counsel present.',
          'Contact 15100 or the DLSA Legal Aid Defense Counsel Office for free representation at the remand hearing.',
        ],
        ['Arrest Memo copy', 'Copy of FIR (you have a right to a free copy)', 'Medical examination memo', 'ID proofs of family surety for bail'],
        ['Constitution of India (Articles 20, 21, 22 & 39A)', 'Bharatiya Nagarik Suraksha Sanhita (BNSS) arrest safeguards', 'D.K. Basu Guidelines (Supreme Court)'],
        ['112', '15100'],
        'police arrest bail fir detention jail station interrogation custody handcuff lawyer warrant rights',
        5,
        1,
      ],
      [
        'consumer-complaints-and-refunds',
        'Consumer Rights: Defective Goods & Refund Disputes',
        'Consumer Rights',
        'How to demand refunds, replacements, or compensation for defective products, delayed services, or unfair billing.',
        [
          'Six core consumer rights: Safety, Information, Choice, Right to be Heard, Redressal, and Consumer Education.',
          'You can file a consumer complaint online via the e-Daakhil / e-Jagriti portal from where you reside or work.',
          'No lawyer is mandatory to file before District, State, or National Consumer Commissions.',
          'Small disputes are resolved faster through pre-litigation mediation and National Consumer Helpline (1915).',
        ],
        [
          'Collect the invoice, warranty card, order confirmation, and photos/videos of the defect.',
          'Send a written grievance email to the seller/manufacturer’s Grievance Officer requesting resolution.',
          'Register a complaint on the National Consumer Helpline (1915 / consumerhelpline.gov.in).',
          'If unresolved, send a formal Consumer Demand Notice (see AidLink Templates).',
          'File a formal case at the District Consumer Disputes Redressal Commission within 2 years of the issue.',
        ],
        ['Tax invoice / payment receipt', 'Warranty card or terms of service', 'Defect photos & delivery proof', 'Customer support emails / ticket IDs'],
        ['Consumer Protection Act, 2019', 'E-Commerce Rules, 2020'],
        ['1915', '15100'],
        'consumer refund product defective scam warranty ecommerce billing hospital insurance airline complaint',
        4,
        0,
      ],
      [
        'cyber-fraud-and-upi-scams',
        'Cyber Crime, UPI Fraud & Identity Theft',
        'Cyber & Online Fraud',
        'The critical first-hour steps to freeze stolen funds and report phishing, UPI scams, loan-app harassment, or social media impersonation.',
        [
          'Reporting financial fraud promptly (golden window: first 1–2 hours) significantly improves chances of freezing the beneficiary account.',
          'Banks have limited-liability rules for unauthorized electronic transactions reported swiftly.',
          'Sharing intimate images without consent, impersonation, and online extortion are serious cognizable offences.',
        ],
        [
          'Call 1930 immediately or submit a report at cybercrime.gov.in.',
          'Notify your bank’s fraud desk to block the compromised card/UPI/account and obtain a complaint reference number.',
          'Do NOT delete chats, screenshots, SMS alerts, transaction IDs (UTR), or scammer phone numbers/links.',
          'Change passwords and enable 2-factor authentication on email, banking, and social accounts.',
          'If harassed by illegal instant loan apps, document threat messages and report both to 1930 and your local Cyber Cell.',
        ],
        ['Bank statement showing UTR / Transaction ID', 'Screenshots of scam SMS, WhatsApp, or emails', 'Suspicious URLs, UPI IDs, and phone numbers', 'Complaint acknowledgement from 1930 / bank'],
        ['Information Technology Act, 2000 (Sections 66C, 66D, 66E)', 'RBI Customer Protection Circulars on Unauthorized Electronic Banking'],
        ['1930', '112', '181'],
        'cyber fraud upi scam online bank phishing otp hack impersonation blackmail loan app money stolen',
        4,
        1,
      ],
      [
        'right-to-information-rti',
        'Using RTI to Get Government Records & Answers',
        'RTI & Civic Governance',
        'A plain-language guide to filing a Right to Information (RTI) application to track stalled pensions, certificates, road works, or public spending.',
        [
          'Any Indian citizen can request information held by public authorities — no reason needs to be stated.',
          'Public Information Officers (PIOs) must normally reply within 30 days (48 hours if life or liberty is involved).',
          'Standard application fee is ₹10 for central bodies (waived completely for Below Poverty Line citizens).',
        ],
        [
          'Identify the exact public authority (municipality, department, school, university, or ministry).',
          'Write concise, specific questions asking for existing records or file notings rather than opinions.',
          'Attach the ₹10 fee (postal order, court fee stamp, or online portal payment) or BPL certificate copy.',
          'Send via Registered/Speed Post or rtionline.gov.in and keep the acknowledgement safely.',
          'If no reply arrives within 30 days, file a First Appeal within the next 30 days.',
        ],
        ['Typed or handwritten RTI application', '₹10 Postal Order / Payment receipt (or BPL card)', 'Postal acknowledgement slip'],
        ['Right to Information Act, 2005'],
        ['15100'],
        'rti government information pension ration card passport municipality road records transparency appeal',
        4,
        0,
      ],
      [
        'senior-citizens-and-disability-rights',
        'Rights of Senior Citizens & Persons with Disabilities',
        'Senior Citizens & Disability',
        'Legal safeguards covering maintenance from children, protection of property, accessibility, and equal opportunity.',
        [
          'Senior citizens unable to maintain themselves can seek quick, low-cost maintenance orders from a Maintenance Tribunal.',
          'Property transfers made conditionally on care may be declared void if children refuse basic amenities.',
          'Persons with Disabilities have legal rights to reasonable accommodation, non-discrimination, and free legal aid.',
        ],
        [
          'Call Elder Line (14567) for free immediate guidance on maintenance, pension, or elder abuse.',
          'Document medical expenses, income status, and any instances of neglect or coercion.',
          'Apply before the Sub-Divisional Magistrate’s Maintenance Tribunal (no advocate required).',
          'Contact DLSA (15100) for free assistance—persons with disabilities are automatically eligible.',
        ],
        ['Age proof / Senior Citizen Card or UDID Disability Card', 'Income & pension statements', 'Medical bills & property deed copies (if applicable)'],
        ['Maintenance and Welfare of Parents and Senior Citizens Act, 2007', 'Rights of Persons with Disabilities Act, 2016'],
        ['14567', '15100'],
        'senior citizen elderly parents maintenance pension disability udid accessibility neglect property',
        5,
        0,
      ],
    ];

    for (const g of guides) {
      insertGuide.run(
        g[0], g[1], g[2], g[3],
        JSON.stringify(g[4]), JSON.stringify(g[5]), JSON.stringify(g[6]),
        JSON.stringify(g[7]), JSON.stringify(g[8]), g[9], g[10], g[11]
      );
    }

    // 4. Legal Clinics
    const insertClinic = db.prepare(`
      INSERT INTO legal_clinics (name, type, city, state, address, phone, email, hours, services_json, languages_json, verified)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const clinics = [
      [
        'District Legal Services Authority — Bengaluru Urban',
        'Government DLSA',
        'Bengaluru',
        'Karnataka',
        'Nyaya Degula, 1st Floor, H. Siddaiah Road, Bengaluru 560027',
        '080-22111875',
        'dlsa.bengaluru@aidlink.example',
        'Mon–Sat, 10:00 AM – 5:30 PM',
        ['Free Legal Representation', 'Lok Adalat Mediation', 'Victim Compensation', 'Bail Defense Counsel'],
        ['English', 'Kannada', 'Hindi', 'Tamil'],
        1,
      ],
      [
        'Delhi State Legal Services Authority Helpdesk',
        'Government SLSA',
        'New Delhi',
        'Delhi',
        'Central Office, Rouse Avenue Court Complex, New Delhi 110002',
        '15100',
        'helpdesk.delhi@aidlink.example',
        'Mon–Sat, 9:30 AM – 5:00 PM',
        ['Free Advocates', 'Domestic Violence Help', 'Prison Legal Clinic', 'Child Rights Cell'],
        ['Hindi', 'English', 'Punjabi', 'Urdu'],
        1,
      ],
      [
        'Chennai Civic Legal Aid Centre',
        'Community Clinic',
        'Chennai',
        'Tamil Nadu',
        '24 Luz Church Road, Mylapore, Chennai 600004',
        '044-24991234',
        'chennai.clinic@aidlink.example',
        'Mon–Fri, 10:00 AM – 6:00 PM',
        ['Tenancy Mediation', 'Wage Claims', 'Senior Citizen Support', 'RTI Drafting'],
        ['Tamil', 'English', 'Telugu'],
        1,
      ],
      [
        'Pune Nyaya Sahayak Legal Aid Clinic',
        'University Law Clinic',
        'Pune',
        'Maharashtra',
        'Fergusson College Road, Shivajinagar, Pune 411004',
        '020-25654410',
        'pune.clinic@aidlink.example',
        'Tue–Sat, 11:00 AM – 4:30 PM',
        ['Consumer Notice Drafting', 'RTI Workshops', 'First-Time Legal Triage', 'Women Rights Support'],
        ['Marathi', 'Hindi', 'English'],
        1,
      ],
      [
        'Kolkata Jan Adhikar Legal Aid Society',
        'NGO Legal Aid',
        'Kolkata',
        'West Bengal',
        '18 Park Street, 2nd Floor, Kolkata 700016',
        '033-22291108',
        'kolkata.clinic@aidlink.example',
        'Mon–Fri, 10:30 AM – 5:30 PM',
        ['Migrant Worker Rights', 'Domestic Violence Advocacy', 'Documentation Clinics', 'Cyber Fraud Triage'],
        ['Bengali', 'Hindi', 'English'],
        1,
      ],
      [
        'Hyderabad Equality & Justice Hub',
        'NGO Legal Aid',
        'Hyderabad',
        'Telangana',
        'Road No. 3, Banjara Hills, Hyderabad 500034',
        '040-23350987',
        'hyderabad.clinic@aidlink.example',
        'Mon–Sat, 9:30 AM – 5:30 PM',
        ['Workplace Rights', 'Disability Rights', 'Housing Disputes', 'Pro-Bono Referrals'],
        ['Telugu', 'Urdu', 'English', 'Hindi'],
        1,
      ],
    ];
    for (const c of clinics) {
      insertClinic.run(c[0], c[1], c[2], c[3], c[4], c[5], c[6], c[7], JSON.stringify(c[8]), JSON.stringify(c[9]), c[10]);
    }

    const blrClinic = db.prepare("SELECT id FROM legal_clinics WHERE city = 'Bengaluru'").get();
    const delhiClinic = db.prepare("SELECT id FROM legal_clinics WHERE city = 'New Delhi'").get();
    const chennaiClinic = db.prepare("SELECT id FROM legal_clinics WHERE city = 'Chennai'").get();

    // 5. Pro-bono Lawyers (Sample seeded directory)
    const insertLawyer = db.prepare(`
      INSERT INTO lawyers (user_id, name, bar_id, specialty, city, state, experience_years, languages_json, bio, pro_bono_available, cases_helped, verified)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const lawyers = [
      [
        meeraUser.id,
        'Adv. Meera Krishnan',
        'TN/1842/2014',
        'Housing & Tenancy',
        'Chennai',
        'Tamil Nadu',
        12,
        ['Tamil', 'English', 'Malayalam'],
        'Specializes in residential tenancy disputes, illegal evictions, senior citizen maintenance, and Lok Adalat mediation.',
        1,
        142,
        1,
      ],
      [
        rohanUser.id,
        'Adv. Rohan Kulkarni',
        'MH/3204/2016',
        'Workplace & Wages',
        'Pune',
        'Maharashtra',
        10,
        ['Marathi', 'Hindi', 'English'],
        'Focuses on unpaid salary recovery, wrongful termination, Shops & Establishments compliance, and labour tribunal representation.',
        1,
        98,
        1,
      ],
      [
        farahUser.id,
        'Adv. Farah Siddiqui',
        'DL/2109/2012',
        'Family & Domestic Safety',
        'New Delhi',
        'Delhi',
        14,
        ['Hindi', 'Urdu', 'English'],
        'Dedicated to domestic violence protection orders, women’s housing rights, maintenance claims, and trauma-informed legal aid.',
        1,
        215,
        1,
      ],
      [
        null,
        'Adv. Vikramaditya Rao',
        'KA/4421/2018',
        'Cyber & Online Fraud',
        'Bengaluru',
        'Karnataka',
        8,
        ['English', 'Kannada', 'Hindi'],
        'Assists citizens with UPI fraud escalation, bank ombudsman complaints, online impersonation, and IT Act remedies.',
        1,
        74,
        1,
      ],
      [
        null,
        'Adv. Debashish Roy',
        'WB/1190/2011',
        'Arrest, Police & Bail',
        'Kolkata',
        'West Bengal',
        15,
        ['Bengali', 'Hindi', 'English'],
        'Panel defense counsel helping families with urgent remand hearings, bail applications, and FIR rights.',
        1,
        189,
        1,
      ],
      [
        null,
        'Adv. Lakshmi Narayanan',
        'TS/2875/2017',
        'Consumer Rights',
        'Hyderabad',
        'Telangana',
        9,
        ['Telugu', 'English', 'Hindi'],
        'Helps consumers draft strong notices and pursue refund or defective-product claims before District Commissions.',
        1,
        112,
        1,
      ],
    ];
    for (const l of lawyers) {
      insertLawyer.run(l[0], l[1], l[2], l[3], l[4], l[5], l[6], JSON.stringify(l[7]), l[8], l[9], l[10], l[11]);
    }

    const meeraLawyer = db.prepare("SELECT id FROM lawyers WHERE name = 'Adv. Meera Krishnan'").get();
    const farahLawyer = db.prepare("SELECT id FROM lawyers WHERE name = 'Adv. Farah Siddiqui'").get();

    // 6. Document Templates
    const insertTemplate = db.prepare(`
      INSERT OR IGNORE INTO document_templates (slug, title, category, description, fields_json, body_template)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    const templates = [
      [
        'landlord-deposit-notice',
        'Security Deposit Return Request',
        'Housing & Tenancy',
        'Formal written notice asking a landlord to refund your rental security deposit with an itemized statement if any deductions are claimed.',
        [
          { key: 'date', label: 'Date', placeholder: '25 December 2026', required: true },
          { key: 'tenant_name', label: 'Your Full Name', placeholder: 'Ananya Sharma', required: true },
          { key: 'tenant_address', label: 'Your Current Address / Email', placeholder: 'Bengaluru — ananya@example.com', required: true },
          { key: 'landlord_name', label: 'Landlord Name', placeholder: 'Mr. Suresh Rao', required: true },
          { key: 'property_address', label: 'Rented Property Address', placeholder: 'Flat 3B, Indiranagar, Bengaluru', required: true },
          { key: 'vacate_date', label: 'Move-out Date', placeholder: '30 November 2026', required: true },
          { key: 'deposit_amount', label: 'Deposit Amount (₹)', placeholder: '60,000', required: true },
          { key: 'upi_bank', label: 'Bank Account / UPI Details', placeholder: 'UPI: ananya@bank (or A/C & IFSC)', required: true },
        ],
        `Date: {{date}}

To,
{{landlord_name}}
Property: {{property_address}}

Subject: Formal Request for Refund of Rental Security Deposit of ₹{{deposit_amount}}

Dear {{landlord_name}},

I, {{tenant_name}}, vacated the premises located at {{property_address}} on {{vacate_date}} after handing over the keys in good condition (subject to normal wear and tear).

As per our rental agreement, a refundable security deposit of ₹{{deposit_amount}} was paid to you. Kindly transfer the full refundable deposit amount within 10 (ten) days of receiving this notice to:

{{upi_bank}}

If you propose any deductions, please share a written itemized statement along with supporting bills or photographs within the same period. Failure to settle this matter amicably may compel me to seek appropriate legal remedies before the competent Rent Authority / Civil Court.

Sincerely,
{{tenant_name}}
{{tenant_address}}`,
      ],
      [
        'rti-application-draft',
        'RTI Application Draft (Section 6(1))',
        'RTI & Civic Governance',
        'Ready-to-submit Right to Information application addressed to a Public Information Officer under the RTI Act, 2005.',
        [
          { key: 'date', label: 'Date', placeholder: '25 December 2026', required: true },
          { key: 'department', label: 'Public Authority / Department Name', placeholder: 'Municipal Corporation / Pension Office', required: true },
          { key: 'city_state', label: 'City & State', placeholder: 'Bengaluru, Karnataka', required: true },
          { key: 'applicant_name', label: 'Applicant Full Name', placeholder: 'Ravi Verma', required: true },
          { key: 'applicant_address', label: 'Full Postal Address', placeholder: 'House 12, Sector 4, New Delhi 110001', required: true },
          { key: 'questions', label: 'Specific Information Requested (numbered)', placeholder: '1. Copy of action taken report on application no. ...', required: true },
          { key: 'fee_mode', label: 'Fee Payment Detail (₹10 / BPL exempt)', placeholder: 'Indian Postal Order No. 123456 for ₹10', required: true },
        ],
        `APPLICATION UNDER SECTION 6(1) OF THE RIGHT TO INFORMATION ACT, 2005

Date: {{date}}

To,
The Public Information Officer (PIO),
{{department}},
{{city_state}}

Subject: Request for information under the RTI Act, 2005

Sir / Madam,

I am a citizen of India and kindly request the following information held by your office:

{{questions}}

Application Fee Details: {{fee_mode}}.
I request that the information be furnished in English / regional official language within the statutory period of 30 days at the postal address below.

Yours faithfully,
{{applicant_name}}
Address: {{applicant_address}}`,
      ],
      [
        'unpaid-wages-demand',
        'Unpaid Salary / Full & Final Settlement Demand',
        'Workplace & Wages',
        'Polite yet firm written notice to HR/management requesting clearance of pending salary, notice pay, or settlement dues.',
        [
          { key: 'date', label: 'Date', placeholder: '25 December 2026', required: true },
          { key: 'employee_name', label: 'Your Full Name', placeholder: 'Riya Patel', required: true },
          { key: 'employee_id', label: 'Employee ID / Designation', placeholder: 'EMP-204 / Associate', required: true },
          { key: 'company_name', label: 'Company Name', placeholder: 'ABC Services Pvt. Ltd.', required: true },
          { key: 'period', label: 'Unpaid Salary Period', placeholder: 'October – November 2026', required: true },
          { key: 'amount_due', label: 'Total Pending Amount (₹)', placeholder: '45,000', required: true },
          { key: 'contact_info', label: 'Phone & Email', placeholder: '+91 98xxx xxxxx | riya@example.com', required: true },
        ],
        `Date: {{date}}

To,
The HR Manager / Director,
{{company_name}}

Subject: Formal Request for Release of Pending Salary Dues — ₹{{amount_due}}

Dear Sir / Madam,

I, {{employee_name}} ({{employee_id}}), write to formally request the release of my pending salary / full and final settlement dues for the period {{period}}, amounting to ₹{{amount_due}}.

Despite completing my work obligations and multiple polite follow-ups, the above payment remains unpaid. Kindly credit the pending dues to my salary bank account on record within 10 (ten) working days and send a written payment confirmation.

Should the dues remain unsettled, I reserve the right to raise a formal claim before the jurisdictional Labour Commissioner under applicable wage payment laws.

Sincerely,
{{employee_name}}
{{contact_info}}`,
      ],
      [
        'consumer-refund-notice',
        'Consumer Grievance / Refund Demand Notice',
        'Consumer Rights',
        'Written pre-litigation notice to a seller, e-commerce platform, or service provider before approaching the Consumer Commission.',
        [
          { key: 'date', label: 'Date', placeholder: '25 December 2026', required: true },
          { key: 'buyer_name', label: 'Your Full Name', placeholder: 'Arjun Menon', required: true },
          { key: 'seller_name', label: 'Seller / Company Name', placeholder: 'XYZ Electronics Ltd.', required: true },
          { key: 'order_ref', label: 'Order / Invoice Number & Date', placeholder: 'INV-88412 dated 04 Nov 2026', required: true },
          { key: 'amount', label: 'Paid Amount (₹)', placeholder: '18,999', required: true },
          { key: 'issue_summary', label: 'Defect / Deficiency Details', placeholder: 'Product arrived dead on delivery and replacement request closed without reason.', required: true },
        ],
        `Date: {{date}}

To,
The Grievance Officer / Manager,
{{seller_name}}

Subject: Notice Under Consumer Protection Act, 2019 — Order {{order_ref}}

Dear Sir / Madam,

I, {{buyer_name}}, purchased goods/services vide invoice/order reference {{order_ref}} for ₹{{amount}}.

Issue Summary:
{{issue_summary}}

Under the Consumer Protection Act, 2019, this amounts to a defect in goods / deficiency in service. Please process a full refund of ₹{{amount}} (or provide a working replacement) within 15 (fifteen) days of this notice.

Failing resolution, I will be constrained to file a formal complaint on the National Consumer Helpline (1915) and before the District Consumer Disputes Redressal Commission without further notice.

Regards,
{{buyer_name}}`,
      ],
      [
        'posh-complaint-draft',
        'Workplace Sexual Harassment (POSH) Written Complaint',
        'Workplace & Wages',
        'Structured complaint addressed to the Internal Committee (IC) under the POSH Act, 2013 with clear confidentiality note.',
        [
          { key: 'date', label: 'Date', placeholder: '25 December 2026', required: true },
          { key: 'complainant_name', label: 'Your Name & Department', placeholder: 'Confidential / Department', required: true },
          { key: 'org_name', label: 'Organization Name', placeholder: 'Company / Institution Name', required: true },
          { key: 'respondent', label: 'Respondent Name & Role', placeholder: 'Name & designation of the person', required: true },
          { key: 'incident_dates', label: 'Date(s) & Location(s)', placeholder: '12 Dec 2026, Office floor 3', required: true },
          { key: 'description', label: 'Factual Account of Incident(s)', placeholder: 'Describe clearly what happened, when, and any witnesses.', required: true },
        ],
        `CONFIDENTIAL — TO BE OPENED BY INTERNAL COMMITTEE ONLY

Date: {{date}}

To,
The Presiding Officer,
Internal Committee (POSH),
{{org_name}}

Subject: Written Complaint under the Sexual Harassment of Women at Workplace (Prevention, Prohibition and Redressal) Act, 2013

Respected Presiding Officer,

I, {{complainant_name}}, hereby submit this written complaint regarding workplace sexual harassment.

1. Respondent: {{respondent}}
2. Date(s) and Location(s): {{incident_dates}}
3. Summary of Incident(s):
{{description}}

I request that the Internal Committee treat this complaint with strict confidentiality under Section 16 of the Act, provide a written acknowledgement, consider interim protective relief if necessary, and conduct a fair, time-bound inquiry.

Sincerely,
{{complainant_name}}`,
      ],
    ];
    for (const t of templates) {
      insertTemplate.run(t[0], t[1], t[2], t[3], JSON.stringify(t[4]), t[5]);
    }

    // 7. Workshops & Legal Aid Camps
    const insertWorkshop = db.prepare(`
      INSERT INTO workshops (title, category, mode, venue, city, event_date, event_time, host, capacity, registered_count, description)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const workshops = [
      [
        'Tenant Rights & Deposit Recovery Clinic',
        'Housing & Tenancy',
        'Online',
        'Live Zoom Webinar (link emailed on RSVP)',
        'Online',
        '2027-01-12',
        '6:30 PM IST',
        'Adv. Meera Krishnan',
        120,
        42,
        'Practical walkthrough on drafting rental handover checklists, sending deposit notices, and handling sudden eviction threats.',
      ],
      [
        'Know Your Rights at Work: Wages, Notice & POSH',
        'Workplace & Wages',
        'Hybrid',
        'Community Hall, Indiranagar & Online Stream',
        'Bengaluru',
        '2027-01-18',
        '11:00 AM IST',
        'Adv. Rohan Kulkarni',
        80,
        35,
        'Interactive legal awareness session covering salary delays, appointment letters, termination rules, and safe reporting under POSH.',
      ],
      [
        'UPI Fraud & First-Hour Cyber Action Camp',
        'Cyber & Online Fraud',
        'Online',
        'AidLink Live Session',
        'Online',
        '2027-01-24',
        '5:00 PM IST',
        'Adv. Vikramaditya Rao',
        200,
        96,
        'Step-by-step live demo on filing complaints on 1930 / cybercrime.gov.in and protecting senior family members from phone scams.',
      ],
      [
        'Free Women’s Legal Aid & Safety Camp',
        'Family & Domestic Safety',
        'In-Person',
        'Rouse Avenue Community Centre',
        'New Delhi',
        '2027-02-02',
        '10:00 AM IST',
        'Adv. Farah Siddiqui & DLSA Volunteers',
        60,
        28,
        'One-on-one confidential consultations, DIR drafting guidance, and free legal aid eligibility registration on site.',
      ],
      [
        'RTI Writing Workshop for Citizens & Students',
        'RTI & Civic Governance',
        'In-Person',
        'Law Clinic Room 2, Shivajinagar',
        'Pune',
        '2027-02-09',
        '3:00 PM IST',
        'Pune Nyaya Sahayak Legal Aid Clinic',
        50,
        19,
        'Bring your civic issue and leave with a properly formatted RTI application ready to post the same afternoon.',
      ],
    ];
    for (const w of workshops) insertWorkshop.run(...w);

    // 8. Seeded Aid Requests & Messages so Citizen, Lawyer, and Admin dashboards feel alive
    const insertRequest = db.prepare(`
      INSERT OR IGNORE INTO aid_requests (
        ref_code, user_id, applicant_name, applicant_email, applicant_phone,
        city, state, category, urgency, language, title, description,
        eligibility_flag, assigned_lawyer_id, preferred_clinic_id, status, resolution_note
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    insertRequest.run(
      'AID-2026-0001',
      ananyaUser.id,
      'Ananya Sharma',
      'ananya@aidlink.org',
      '+91 98201 44102',
      'Bengaluru',
      'Karnataka',
      'Housing & Tenancy',
      'high',
      'English',
      'Security deposit of ₹55,000 withheld after vacating flat',
      'I vacated my rented flat on 30 Nov 2026 with a clean handover and photos. My former landlord is refusing to refund ₹55,000 citing vague painting costs without sharing any receipts.',
      'eligible',
      meeraLawyer.id,
      blrClinic.id,
      'in_progress',
      'Draft demand notice reviewed; awaiting landlord reply within 10 days.'
    );

    insertRequest.run(
      'AID-2026-0002',
      raviUser.id,
      'Ravi Verma',
      'ravi@aidlink.org',
      '+91 98110 33219',
      'New Delhi',
      'Delhi',
      'Workplace & Wages',
      'normal',
      'Hindi',
      'Two months unpaid salary after company downsizing',
      'Worked as a warehouse supervisor until October. Two months of salary plus leave encashment (~₹48,000) remain unpaid after verbal termination.',
      'eligible',
      null,
      delhiClinic.id,
      'under_review',
      ''
    );

    insertRequest.run(
      'AID-2026-0003',
      ananyaUser.id,
      'Ananya Sharma',
      'ananya@aidlink.org',
      '+91 98201 44102',
      'Chennai',
      'Tamil Nadu',
      'Consumer Rights',
      'normal',
      'Tamil',
      'Laptop refund delayed over 45 days despite approved return',
      'Returned a defective laptop under warranty; pickup confirmed but vendor portal keeps marking the refund pending.',
      'not_checked',
      meeraLawyer.id,
      chennaiClinic.id,
      'resolved',
      'Escalated via National Consumer Helpline 1915 and formal notice; refund credited.'
    );

    insertRequest.run(
      'AID-2026-0004',
      null,
      'Priya Nair',
      'priya.demo@example.org',
      '+91 97111 88201',
      'New Delhi',
      'Delhi',
      'Family & Domestic Safety',
      'urgent',
      'English',
      'Urgent guidance needed on protection order and shared home',
      'Facing threats of forced lockout from marital home along with financial harassment. Need confidential consultation on protection order steps.',
      'eligible',
      farahLawyer.id,
      delhiClinic.id,
      'assigned',
      ''
    );

    const req1 = db.prepare("SELECT id FROM aid_requests WHERE ref_code = 'AID-2026-0001'").get();
    const req2 = db.prepare("SELECT id FROM aid_requests WHERE ref_code = 'AID-2026-0002'").get();
    const req4 = db.prepare("SELECT id FROM aid_requests WHERE ref_code = 'AID-2026-0004'").get();

    const insertMsg = db.prepare(`
      INSERT INTO case_messages (request_id, sender_id, sender_name, sender_role, body)
      VALUES (?, ?, ?, ?, ?)
    `);

    insertMsg.run(
      req1.id,
      ananyaUser.id,
      'Ananya Sharma',
      'citizen',
      'Hello, I have kept my rental agreement, handover photos, and UPI payment proofs ready.'
    );
    insertMsg.run(
      req1.id,
      meeraUser.id,
      'Adv. Meera Krishnan',
      'lawyer',
      'Thank you, Ananya. I have reviewed your summary. Please send the formal deposit return notice by registered post and email, and upload the tracking slip here once sent.'
    );
    insertMsg.run(
      req2.id,
      raviUser.id,
      'Ravi Verma',
      'citizen',
      'I have my attendance WhatsApp screenshots and previous bank credits ready for review.'
    );
    insertMsg.run(
      req4.id,
      farahUser.id,
      'Adv. Farah Siddiqui',
      'lawyer',
      'Your request is marked urgent and kept strictly confidential. Please keep 181/112 handy if you feel unsafe at any moment. I can guide you on filing a Domestic Incident Report.'
    );

    // 9. One bookmark for Ananya
    const firstGuide = db.prepare("SELECT id FROM rights_guides WHERE slug = 'tenant-security-deposit-and-eviction'").get();
    if (firstGuide) {
      db.prepare('INSERT OR IGNORE INTO bookmarks (user_id, guide_id) VALUES (?, ?)').run(ananyaUser.id, firstGuide.id);
    }

    // Ensure all 12 directory organizations, starter notifications, feedback & core domain tables are synced
    seedDirectoryOrganizations(db);
    seedNotificationsIfEmpty(db);
    seedFeedbackIfEmpty(db);
    syncCoreDomainTables(db);

    return { skipped: false };
  });
}

// Allow running directly via `npm run seed`
const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isDirectRun) {
  const db = openDatabase(config.dbPath);
  const res = seedDatabase(db);
  console.log(res.skipped ? 'Database already seeded — skipping.' : `Seeded AidLink SQLite DB at ${config.dbPath}`);
  db.close();
}
