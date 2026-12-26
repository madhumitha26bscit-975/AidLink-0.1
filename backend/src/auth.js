import crypto from 'node:crypto';

const SCRYPT_PARAMS = { N: 16384, r: 8, p: 1 };
const DUMMY_SALT = '00000000000000000000000000000000';
const DUMMY_HASH = crypto.scryptSync('dummy-timing-guard', DUMMY_SALT, 64, SCRYPT_PARAMS).toString('hex');

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64, SCRYPT_PARAMS).toString('hex');
  return { hash, salt };
}

export function verifyPassword(password, storedHash, storedSalt) {
  if (!password) return false;
  const salt = storedSalt || DUMMY_SALT;
  const targetHex = storedHash || DUMMY_HASH;
  const derived = crypto.scryptSync(password, salt, 64, SCRYPT_PARAMS);
  const expected = Buffer.from(targetHex, 'hex');
  if (derived.length !== expected.length) return false;
  const match = crypto.timingSafeEqual(derived, expected);
  return Boolean(storedHash && storedSalt && match);
}

function base64UrlEncode(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(input) {
  const padLen = (4 - (input.length % 4)) % 4;
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat(padLen);
  return Buffer.from(padded, 'base64').toString('utf8');
}

export function signToken(payload, secret, ttlSeconds = 604800) {
  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = base64UrlEncode(
    JSON.stringify({
      ...payload,
      iat: now,
      exp: now + ttlSeconds,
    })
  );
  const data = `${header}.${body}`;
  const sig = crypto
    .createHmac('sha256', secret)
    .update(data)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
  return `${data}.${sig}`;
}

export function verifyToken(token, secret) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, body, sig] = parts;
  const data = `${header}.${body}`;
  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(data)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

  try {
    const parsedHeader = JSON.parse(base64UrlDecode(header));
    if (parsedHeader?.alg !== 'HS256' || parsedHeader?.typ !== 'JWT') return null;

    const decoded = JSON.parse(base64UrlDecode(body));
    const now = Math.floor(Date.now() / 1000);
    if (typeof decoded.exp !== 'number' || decoded.exp < now) return null;
    if (typeof decoded.iat === 'number' && decoded.iat > now + 60) return null;
    return decoded;
  } catch {
    return null;
  }
}

export function extractBearerToken(req) {
  const auth = req.headers.authorization;
  if (auth && auth.startsWith('Bearer ')) {
    return auth.slice(7).trim();
  }
  return null;
}

export function makeAuthMiddleware(db, secret) {
  function resolveUser(req) {
    const token = extractBearerToken(req);
    if (!token) return null;
    const payload = verifyToken(token, secret);
    if (!payload?.sub) return null;
    const user = db
      .prepare(
        'SELECT id, name, email, role, phone, city, state, preferred_language, token_version, created_at FROM users WHERE id = ?'
      )
      .get(Number(payload.sub));
    if (!user) return null;
    // Reject tokens issued prior to a password reset or role change
    const payloadVer = Number(payload.tv ?? 0);
    if (payloadVer !== Number(user.token_version ?? 0)) return null;
    if (payload.role && payload.role !== user.role) return null;
    return user;
  }

  function optionalAuth(req, _res, next) {
    req.user = resolveUser(req);
    next();
  }

  function requireAuth(req, res, next) {
    const user = resolveUser(req);
    if (!user) {
      return res.status(401).json({ error: 'Authentication required. Please sign in.' });
    }
    req.user = user;
    next();
  }

  function requireRole(...roles) {
    return (req, res, next) => {
      const user = resolveUser(req);
      if (!user) {
        return res.status(401).json({ error: 'Authentication required. Please sign in.' });
      }
      if (!roles.includes(user.role)) {
        return res.status(403).json({ error: 'You do not have permission to perform this action.' });
      }
      req.user = user;
      next();
    };
  }

  return { optionalAuth, requireAuth, requireRole };
}
