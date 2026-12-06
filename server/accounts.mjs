import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import express from 'express';
import { loadTitle } from './catalog.mjs';

const deriveKey = promisify(scrypt);
const sessionCookie = 'streamflix_session';
const sessionAge = 7 * 86400000;
const kidsRatings = new Set(['G', 'PG', 'TV-Y', 'TV-Y7', 'TV-G', 'TV-PG', 'TP', 'A', 'AA']);
const digest = (value) => createHash('sha256').update(value).digest('hex');
const validPin = (pin) => typeof pin === 'string' && /^\d{4}$/.test(pin);

export const cinemaPrices = { individual: 9900, monthly: 24900, annual: 199900 };
const remoteTitle = /^tmdb-(movie|tv)-[1-9]\d{0,9}$/;

export const allowsTitle = (movie, session) => session?.profile !== 'kids' ||
  (!movie.cinemaOnly && !movie.source && kidsRatings.has(movie.rating.trim().toUpperCase()));

async function hashSecret(value) {
  const salt = randomBytes(16).toString('hex');
  const key = await deriveKey(value, salt, 64);
  return `${salt}:${key.toString('hex')}`;
}

async function verifySecret(value, stored) {
  const [salt, hash] = (stored ?? `${'0'.repeat(32)}:${'0'.repeat(128)}`).split(':');
  const key = await deriveKey(value, salt, 64);
  return timingSafeEqual(key, Buffer.from(hash, 'hex')) && Boolean(stored);
}

function attemptLimiter(limit, duration) {
  const attempts = new Map();
  return (key) => {
    const now = Date.now();
    for (const [id, item] of attempts) if (item.expires <= now) attempts.delete(id);
    const item = attempts.get(key) ?? { count: 0, expires: now + duration };
    if (item.count >= limit || (!attempts.has(key) && attempts.size >= 1024)) return false;
    item.count++;
    attempts.set(key, item);
    return true;
  };
}

function cookieOptions(request) {
  return { httpOnly: true, sameSite: 'strict', secure: request.secure || process.env.SESSION_SECURE_COOKIE === 'true', path: '/' };
}

export function sessionMiddleware(db) {
  return async (request, response, next) => {
    response.vary('Cookie');
    const token = request.headers.cookie?.match(/(?:^|;\s*)streamflix_session=([a-f0-9]{64})(?=;|$)/)?.[1];
    if (token) {
      request.sessionHash = digest(token);
      const { rows } = await db.query(`SELECT a.id, a.email, a.pin_hash, s.profile
        FROM app_sessions s JOIN accounts a ON a.id = s.account_id
        WHERE s.token_hash = $1 AND s.expires_at > now()`, [request.sessionHash]);
      request.session = rows[0];
      response.set('Cache-Control', 'no-store');
    }
    next();
  };
}

export async function accountView(db, session) {
  if (!session) return null;
  const [favorites, purchases, membership, external] = await Promise.all([
    db.query('SELECT title_id FROM favorites WHERE account_id = $1 AND profile = $2 ORDER BY created_at, title_id', [session.id, session.profile]),
    session.profile === 'adult' ? db.query('SELECT title_id FROM purchases WHERE account_id = $1', [session.id]) : { rows: [] },
    session.profile === 'adult' ? db.query('SELECT max(expires_at) AS "expiresAt" FROM memberships WHERE account_id = $1 AND expires_at > now()', [session.id]) : { rows: [] },
    session.profile === 'adult' ? db.query('SELECT movie FROM external_favorites WHERE account_id = $1 ORDER BY created_at, title_id', [session.id]) : { rows: [] },
  ]);
  return { id: session.id, email: session.email, profile: session.profile, hasPin: Boolean(session.pin_hash),
    favoriteIds: favorites.rows.map(({ title_id }) => title_id), purchasedIds: purchases.rows.map(({ title_id }) => title_id),
    membershipExpiresAt: membership.rows[0]?.expiresAt ?? null, externalFavorites: external.rows.map(({ movie }) => movie) };
}

function credentials(body) {
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = body?.password;
  if (email.length > 254 || !/^[^\s\x00-\x1f@]+@[^\s\x00-\x1f@]+\.[^\s\x00-\x1f@]+$/.test(email) ||
      typeof password !== 'string' || password.length < 8 || password.length > 128) return null;
  return { email, password };
}

export function accountRouter(db, tmdb) {
  const router = express.Router();
  const allowLogin = attemptLimiter(30, 15 * 60000);
  const allowPin = attemptLimiter(8, 15 * 60000);

  router.use((request, response, next) => {
    response.set('Cache-Control', 'no-store');
    if (request.method !== 'GET' && !request.is('application/json')) {
      return response.status(415).json({ error: 'Envía los datos en formato JSON.' });
    }
    next();
  }, express.json({ limit: '8kb' }));

  async function openSession(account, request, response, status) {
    const token = randomBytes(32).toString('hex');
    await db.query('DELETE FROM app_sessions WHERE expires_at <= now()');
    await db.query('INSERT INTO app_sessions (token_hash, account_id, expires_at) VALUES ($1, $2, $3)',
      [digest(token), account.id, new Date(Date.now() + sessionAge)]);
    response.cookie(sessionCookie, token, { ...cookieOptions(request), maxAge: sessionAge });
    response.status(status).json(await accountView(db, { ...account, profile: 'adult' }));
  }

  router.post('/register', async (request, response) => {
    if (request.session) return response.status(409).json({ error: 'Ya hay una sesión abierta.' });
    if (!allowLogin(request.ip)) return response.status(429).json({ error: 'Demasiados intentos. Espera unos minutos.' });
    const input = credentials(request.body);
    if (!input) return response.status(400).json({ error: 'Usa un correo válido y una contraseña de 8 a 128 caracteres.' });
    const { rows: [account] } = await db.query(`INSERT INTO accounts (email, password_hash) VALUES ($1, $2)
      ON CONFLICT (email) DO NOTHING RETURNING id, email`, [input.email, await hashSecret(input.password)]);
    if (!account) return response.status(409).json({ error: 'Este correo ya está registrado.' });
    await openSession(account, request, response, 201);
  });

  router.post('/login', async (request, response) => {
    if (request.session) return response.status(409).json({ error: 'Ya hay una sesión abierta.' });
    if (!allowLogin(request.ip)) return response.status(429).json({ error: 'Demasiados intentos. Espera unos minutos.' });
    const input = credentials(request.body);
    if (!input) return response.status(401).json({ error: 'Correo o contraseña incorrectos.' });
    const { rows: [account] } = await db.query('SELECT id, email, password_hash, pin_hash FROM accounts WHERE email = $1', [input.email]);
    if (!await verifySecret(input.password, account?.password_hash)) return response.status(401).json({ error: 'Correo o contraseña incorrectos.' });
    await openSession(account, request, response, 200);
  });

  router.use((request, response, next) => {
    if (!request.session) return response.status(401).json({ error: 'Inicia sesión para continuar.' });
    next();
  });

  router.post('/profile', async (request, response) => {
    const { profile, pin } = request.body ?? {};
    const session = request.session;
    if (profile !== 'adult' && profile !== 'kids') return response.status(400).json({ error: 'Perfil inválido.' });
    if (profile === session.profile) return response.json(await accountView(db, session));
    if (profile === 'adult') {
      if (!validPin(pin)) return response.status(400).json({ error: 'Escribe un PIN de 4 dígitos.' });
      if (!allowPin(session.id)) return response.status(429).json({ error: 'Demasiados intentos de PIN. Espera 15 minutos.' });
      if (!await verifySecret(pin, session.pin_hash)) return response.status(403).json({ error: 'PIN incorrecto.' });
    } else if (!session.pin_hash) {
      if (!validPin(pin)) return response.status(400).json({ error: 'Crea un PIN de 4 dígitos para usar Kids.' });
      const { rows: [account] } = await db.query(`UPDATE accounts SET pin_hash = $2
        WHERE id = $1 AND pin_hash IS NULL RETURNING pin_hash`, [session.id, await hashSecret(pin)]);
      if (!account) return response.status(409).json({ error: 'El PIN ya se configuró en otra sesión. Recarga el catálogo.' });
      session.pin_hash = account.pin_hash;
    }
    await db.query('UPDATE app_sessions SET profile = $2 WHERE token_hash = $1', [request.sessionHash, profile]);
    response.json(await accountView(db, { ...session, profile }));
  });

  router.put('/favorites/:id', async (request, response) => {
    const { id } = request.params;
    const { saved } = request.body ?? {};
    const session = request.session;
    if (!/^[a-z0-9-]{1,100}$/.test(id) || typeof saved !== 'boolean') return response.status(400).json({ error: 'Favorito inválido.' });
    if (remoteTitle.test(id)) {
      const { rows: [cinema] } = await db.query("SELECT id FROM titles WHERE section_id = 'cine' AND metadata->>'tmdbId' = $1", [id]);
      if (session.profile !== 'adult' || (saved && cinema)) return response.status(404).json({ error: 'Título no disponible para Mi Lista.' });
      if (saved) {
        const movie = await tmdb.title(id);
        if (!movie) return response.status(404).json({ error: 'Título no disponible para Mi Lista.' });
        delete movie.youtubeTrailer;
        await db.query('INSERT INTO external_favorites (account_id, title_id, movie) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING', [session.id, id, movie]);
      } else await db.query('DELETE FROM external_favorites WHERE account_id = $1 AND title_id = $2', [session.id, id]);
      return response.json(await accountView(db, session));
    }
    const movie = await loadTitle(db, id);
    if (!movie || !allowsTitle(movie, session) || (saved && movie.cinemaOnly)) return response.status(404).json({ error: 'Título no disponible para Mi Lista.' });
    const args = [session.id, session.profile, id];
    if (saved) await db.query('INSERT INTO favorites (account_id, profile, title_id) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING', args);
    else await db.query('DELETE FROM favorites WHERE account_id = $1 AND profile = $2 AND title_id = $3', args);
    response.json(await accountView(db, session));
  });

  router.use((request, response, next) => {
    if (request.session.profile !== 'adult') return response.status(403).json({ error: 'Esta opción requiere el perfil Adulto.' });
    next();
  });

  router.post('/logout', async (request, response) => {
    await db.query('DELETE FROM app_sessions WHERE token_hash = $1', [request.sessionHash]);
    response.clearCookie(sessionCookie, cookieOptions(request));
    response.json(null);
  });

  router.post('/purchases', async (request, response) => {
    const { titleId: id, plan, paymentMethod, requestId } = request.body ?? {};
    const accountId = request.session.id;
    const needsTitle = plan === 'individual' || id !== undefined;
    if (!['individual', 'monthly', 'annual'].includes(plan) || !['credit', 'debit'].includes(paymentMethod) ||
      (needsTitle && (typeof id !== 'string' || !/^[a-z0-9-]{1,100}$/.test(id))) || typeof requestId !== 'string' ||
      !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(requestId)) {
      return response.status(400).json({ error: 'Elige una modalidad y una tarjeta de demostración válidas.' });
    }
    if (plan !== 'individual') {
      const dbClient = await db.connect();
      let status = 200;
      try {
        await dbClient.query('BEGIN');
        await dbClient.query('SELECT id FROM accounts WHERE id = $1 FOR UPDATE', [accountId]);
        const { rows: [existing] } = await dbClient.query('SELECT id FROM memberships WHERE account_id = $1 AND request_id = $2', [accountId, requestId]);
        if (!existing) {
          if (id !== undefined) {
            const { rows: [cinema] } = await dbClient.query("SELECT id FROM titles WHERE id = $1 AND section_id = 'cine'", [id]);
            if (!cinema) { await dbClient.query('ROLLBACK'); return response.status(404).json({ error: 'Título de cine no disponible.' }); }
          }
          await dbClient.query(`INSERT INTO memberships (account_id, request_id, plan, payment_method, amount_cents, expires_at)
            SELECT $1, $2, $3, $4, $5, GREATEST(now(), max(expires_at)) + make_interval(months => $6)
            FROM memberships WHERE account_id = $1`, [accountId, requestId, plan, paymentMethod, cinemaPrices[plan], plan === 'monthly' ? 1 : 12]);
          status = 201;
        }
        await dbClient.query('COMMIT');
      } catch (error) { await dbClient.query('ROLLBACK'); throw error; }
      finally { dbClient.release(); }
      return response.status(status).json(await accountView(db, request.session));
    }
    const { rows: [purchase] } = await db.query(`INSERT INTO purchases (account_id, title_id, amount_cents, payment_method)
      SELECT $1, id, $3, $4 FROM titles WHERE id = $2 AND section_id = 'cine' AND kind = 'movie'
      ON CONFLICT (account_id, title_id) DO NOTHING RETURNING id`, [accountId, id, cinemaPrices.individual, paymentMethod]);
    const alreadyOwned = purchase || (await db.query('SELECT id FROM purchases WHERE account_id = $1 AND title_id = $2', [accountId, id])).rows[0];
    if (!alreadyOwned) return response.status(404).json({ error: 'Este título no está disponible para compra simulada.' });
    response.status(purchase ? 201 : 200).json(await accountView(db, request.session));
  });

  router.get('/purchases', async (request, response) => {
    const { rows } = await db.query(`SELECT 'purchase-' || p.id AS id, t.title, p.amount_cents AS "amountCents", p.created_at AS "createdAt", NULL::timestamptz AS "expiresAt"
      FROM purchases p JOIN titles t ON t.id = p.title_id WHERE p.account_id = $1
      UNION ALL SELECT 'membership-' || id, CASE plan WHEN 'monthly' THEN 'Membresía mensual' ELSE 'Membresía anual' END, amount_cents, created_at, expires_at
      FROM memberships WHERE account_id = $1 ORDER BY "createdAt" DESC, id DESC`, [request.session.id]);
    response.json(rows);
  });

  return router;
}
