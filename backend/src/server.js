import express from 'express';
import cors from 'cors';
import { hashPassword, signToken, verifyPassword, verifyToken } from './auth.js';
import { createId, readDb, writeDb } from './store.js';
import {
  CELL_DEG,
  cellsInBounds,
  claimForRun,
  ensureTerritory,
  leaderboard,
  territoryStats,
} from './territory.js';

const app = express();
const PORT = Number(process.env.PORT) || 4000;
const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN || 'http://localhost:3000';

const LOCAL_NETWORK_ORIGIN_REGEX =
  /^https?:\/\/(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+)(:\d+)?$/;

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || origin === FRONTEND_ORIGIN || LOCAL_NETWORK_ORIGIN_REGEX.test(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));

function sanitizeUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    auraGradient: user.auraGradient || 'indigo-cyan',
    createdAt: user.createdAt,
  };
}

function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const payload = verifyToken(token);
  if (!payload) {
    return res.status(401).json({ error: 'Unauthorized. Please sign in again.' });
  }

  const db = readDb();
  const user = db.users.find((u) => u.id === payload.sub);
  if (!user) {
    return res.status(401).json({ error: 'Account not found.' });
  }

  req.user = user;
  next();
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'aura-run-backend', timestamp: new Date().toISOString() });
});

app.post('/api/auth/register', (req, res) => {
  const { name, email, password } = req.body || {};
  const trimmedName = String(name || '').trim();
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const rawPassword = String(password || '');

  if (!trimmedName || trimmedName.length < 2) {
    return res.status(400).json({ error: 'Name must be at least 2 characters.' });
  }
  if (!normalizedEmail || !normalizedEmail.includes('@')) {
    return res.status(400).json({ error: 'Please provide a valid email address.' });
  }
  if (rawPassword.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  }

  const db = readDb();
  if (db.users.some((u) => u.email === normalizedEmail)) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }

  const newUser = {
    id: createId('usr'),
    name: trimmedName,
    email: normalizedEmail,
    passwordHash: hashPassword(rawPassword),
    auraGradient: 'indigo-cyan',
    createdAt: new Date().toISOString(),
  };

  db.users.push(newUser);
  writeDb(db);

  const token = signToken(newUser);
  return res.status(201).json({ token, user: sanitizeUser(newUser) });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const rawPassword = String(password || '');

  if (!normalizedEmail || !rawPassword) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  const db = readDb();
  const user = db.users.find((u) => u.email === normalizedEmail);
  if (!user || !verifyPassword(rawPassword, user.passwordHash)) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  const token = signToken(user);
  return res.json({ token, user: sanitizeUser(user) });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  return res.json({ user: sanitizeUser(req.user) });
});

app.get('/api/runs', requireAuth, (req, res) => {
  const db = readDb();
  const runs = db.runs
    .filter((run) => run.userId === req.user.id)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  return res.json({ runs });
});

app.post('/api/runs', requireAuth, (req, res) => {
  const {
    title,
    distanceMeters,
    durationSeconds,
    avgPaceSecPerKm,
    calories,
    mapStyle,
    auraTheme,
    coordinates,
  } = req.body || {};

  const safeDuration = Number(durationSeconds);
  const safeDistance = Number(distanceMeters);

  if (!Number.isFinite(safeDuration) || safeDuration <= 0) {
    return res.status(400).json({ error: 'Run duration must be greater than zero.' });
  }
  if (!Number.isFinite(safeDistance) || safeDistance < 0) {
    return res.status(400).json({ error: 'Run distance must be non-negative.' });
  }

  const validCoords = Array.isArray(coordinates)
    ? coordinates.filter(
        (pt) =>
          Array.isArray(pt) &&
          pt.length >= 2 &&
          Number.isFinite(Number(pt[0])) &&
          Number.isFinite(Number(pt[1]))
      )
    : [];

  const newRun = {
    id: createId('run'),
    userId: req.user.id,
    title: String(title || 'Aura Run Session').trim().slice(0, 80),
    distanceMeters: Math.round(safeDistance),
    durationSeconds: Math.round(safeDuration),
    avgPaceSecPerKm: Number.isFinite(Number(avgPaceSecPerKm)) ? Math.round(Number(avgPaceSecPerKm)) : 0,
    calories: Number.isFinite(Number(calories)) ? Math.round(Number(calories)) : 0,
    mapStyle: String(mapStyle || 'dark'),
    auraTheme: String(auraTheme || 'indigo-cyan'),
    coordinates: validCoords,
    createdAt: new Date().toISOString(),
  };

  const db = readDb();
  ensureTerritory(db);
  db.runs.push(newRun);
  const summary = claimForRun(db, newRun);
  writeDb(db);

  const mine = territoryStats(db).get(req.user.id) || { count: 0, areaM2: 0 };
  return res.status(201).json({
    run: newRun,
    territory: { ...summary, totalTiles: mine.count, totalAreaM2: Math.round(mine.areaM2) },
  });
});

// ---- Territory ----------------------------------------------------------------

app.get('/api/territory', requireAuth, (req, res) => {
  const b = {
    minLng: Number(req.query.minLng),
    minLat: Number(req.query.minLat),
    maxLng: Number(req.query.maxLng),
    maxLat: Number(req.query.maxLat),
  };
  if (Object.values(b).some((v) => !Number.isFinite(v)) || b.minLng > b.maxLng || b.minLat > b.maxLat) {
    return res.status(400).json({ error: 'minLng, minLat, maxLng and maxLat are required.' });
  }
  // Keep the query bounded (about 25 km across)
  if (b.maxLng - b.minLng > 0.25 || b.maxLat - b.minLat > 0.25) {
    return res.json({ cellSize: CELL_DEG, owners: [], cells: [], truncated: false, tooWide: true });
  }
  const db = readDb();
  if (!db.territory) {
    ensureTerritory(db);
    writeDb(db);
  }
  return res.json(cellsInBounds(db, b, req.user.id));
});

app.get('/api/territory/leaderboard', requireAuth, (req, res) => {
  const db = readDb();
  if (!db.territory) {
    ensureTerritory(db);
    writeDb(db);
  }
  return res.json(leaderboard(db, req.user.id));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Aura Run Express API listening on http://0.0.0.0:${PORT}`);
});
