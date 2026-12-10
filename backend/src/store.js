import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { hashPassword } from './auth.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, '../data');
const DB_PATH = path.join(DATA_DIR, 'db.json');

function createSeedData() {
  const demoUserId = 'usr_demo_aura';
  return {
    users: [
      {
        id: demoUserId,
        name: 'Aarav Sen',
        email: 'runner@shareaura.app',
        passwordHash: hashPassword('aura1234'),
        auraGradient: 'indigo-cyan',
        createdAt: '2026-12-01T06:30:00.000Z',
      },
    ],
    runs: [
      {
        id: 'run_seed_01',
        userId: demoUserId,
        title: 'Morning Twilight Loop',
        distanceMeters: 4820,
        durationSeconds: 1485,
        avgPaceSecPerKm: 308,
        calories: 342,
        mapStyle: 'dark',
        auraTheme: 'indigo-cyan',
        coordinates: [
          [77.5904, 12.9762],
          [77.5921, 12.9779],
          [77.5948, 12.9788],
          [77.5973, 12.9776],
          [77.5982, 12.9749],
          [77.5961, 12.9728],
          [77.5929, 12.9735],
          [77.5904, 12.9762],
        ],
        createdAt: '2026-12-09T06:15:00.000Z',
      },
    ],
  };
}

function ensureDb() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_PATH)) {
    fs.writeFileSync(DB_PATH, JSON.stringify(createSeedData(), null, 2), 'utf8');
  }
}

export function readDb() {
  ensureDb();
  const raw = fs.readFileSync(DB_PATH, 'utf8');
  return JSON.parse(raw);
}

export function writeDb(data) {
  ensureDb();
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), 'utf8');
}

export function createId(prefix) {
  return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
}
