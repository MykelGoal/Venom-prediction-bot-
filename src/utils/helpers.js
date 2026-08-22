const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', '..', 'data');

// ── JSON DB helpers ──────────────────────────────────────
function readJSON(file, def = {}) {
  try {
    const p = path.join(DATA_DIR, file);
    if (!fs.existsSync(p)) return def;
    return JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch { return def; }
}

function writeJSON(file, data) {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(path.join(DATA_DIR, file), JSON.stringify(data, null, 2));
}

// ── Time / format ────────────────────────────────────────
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

function formatTime(ts) {
  const d = new Date(ts);
  return d.toLocaleString('en-NG', {
    timeZone: process.env.TIMEZONE || 'Africa/Lagos',
    hour: '2-digit', minute: '2-digit', day: '2-digit', month: 'short', year: 'numeric'
  });
}

function timeUntil(ts) {
  const diff = ts - Date.now();
  if (diff <= 0) return 'Started';
  const h = Math.floor(diff / 3.6e6);
  const m = Math.floor((diff % 3.6e6) / 6e4);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

// ── Emoji helpers ────────────────────────────────────────
function confidenceEmoji(pct) {
  if (pct >= 80) return '🔥';
  if (pct >= 65) return '✅';
  if (pct >= 50) return '⚡';
  return '⚠️';
}

function formEmoji(letter) {
  return { W: '🟢', D: '🟡', L: '🔴' }[letter] || '⚪';
}

// ── Safe caption (Telegram 1024 char limit) ─────────────
function cap(text, max = 1024) {
  if (text && text.length > max) return text.slice(0, max - 3) + '...';
  return text;
}

// ── Random picker ────────────────────────────────────────
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
const shuffle = arr => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

module.exports = { readJSON, writeJSON, sleep, formatTime, timeUntil,
  confidenceEmoji, formEmoji, cap, pick, randInt };
