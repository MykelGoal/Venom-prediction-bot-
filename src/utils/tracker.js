// ═══════════════════════════════════════════════════════════
//  Tip tracker — records every posted tip, then resolves results
//  Builds the transparent win/loss record the channel needs
//  for trust. Never deletes losses.
// ═══════════════════════════════════════════════════════════

const path = require('path');
const fs = require('fs');
const { readJSON, writeJSON } = require('./helpers');

const TIPS_FILE = 'tracked_tips.json';
const STATS_FILE = 'tracker_stats.json';

// ── Tip storage ──────────────────────────────────────────

/**
 * Record a tip we are about to post.
 * @param {object} t a built tip from tips.js
 * @param {string} channel chat id where posted
 * @param {number} telegramMessageId message id in channel (for editing later)
 */
function recordTip(t, channel, telegramMessageId = null) {
  const all = readJSON(TIPS_FILE, []);
  all.push({
    id: `tip-${Date.now()}-${Math.floor(Math.random() * 9999)}`,
    matchId: t.match?.id,
    date: t.date,
    league: t.league,
    home: t.home,
    away: t.away,
    kickoff: t.kickoff,
    kickoffTs: t.match?.timestamp || 0,
    market: t.market,
    pick: t.pick,
    predictedScore: t.score,
    odds: parseFloat(t.odds),
    confidence: t.confidence,
    channel,
    telegramMessageId,
    status: 'pending',   // pending | won | lost | void | half-win | half-loss
    result: null,
    settledAt: null,
    postedAt: Date.now(),
  });
  writeJSON(TIPS_FILE, all);
  return all[all.length - 1];
}

function allTips() { return readJSON(TIPS_FILE, []); }

function updateTip(id, patch) {
  const all = readJSON(TIPS_FILE, []);
  const i = all.findIndex(t => t.id === id);
  if (i >= 0) { all[i] = { ...all[i], ...patch }; writeJSON(TIPS_FILE, all); }
  return all[i];
}

function setMessageId(id, telegramMessageId) {
  return updateTip(id, { telegramMessageId });
}

// ── Result resolution ────────────────────────────────────

/**
 * Given a finished match, decide whether a tip won/lost.
 * @param {object} tip stored tip
 * @param {object} match normalised match (with score.home/away)
 */
function settle(tip, match) {
  const h = match.score.home;
  const a = match.score.away;
  if (h == null || a == null) return { status: 'void', result: 'Score unavailable' };

  const total = h + a;
  const btts = h > 0 && a > 0;
  const homeWin = h > a;
  const awayWin = a > h;
  const draw = h === a;

  const market = (tip.market || '').toLowerCase().trim();
  let won = false;

  if (market.includes('home win')) won = homeWin;
  else if (market.includes('away win')) won = awayWin;
  else if (market === 'x2' || market === 'double chance away') won = awayWin || draw;
  else if (market === '1x' || market === 'double chance home') won = homeWin || draw;
  else if (market === 'double chance') won = !homeWin && !awayWin ? false : true;
  else if (market.includes('over 2.5')) won = total >= 3;
  else if (market.includes('over 1.5')) won = total >= 2;
  else if (market.startsWith('btts') || market.includes('both teams')) won = btts;
  else if (market.includes('draw')) won = draw;
  else {
    // Fallback: compare pick to actual result
    if (tip.pick === tip.home) won = homeWin;
    else if (tip.pick === tip.away) won = awayWin;
    else if (/draw/i.test(tip.pick)) won = draw;
  }

  return {
    status: won ? 'won' : 'lost',
    result: `${h}-${a}  (${won ? 'WON ✅' : 'LOST ❌'})`,
  };
}

// ── Stats ────────────────────────────────────────────────

function computeStats(filter = {}) {
  let tips = allTips();
  if (filter.since) tips = tips.filter(t => t.postedAt >= filter.since);
  if (filter.league) tips = tips.filter(t => t.league === filter.league);

  const settled = tips.filter(t => t.status !== 'pending');
  const won = settled.filter(t => t.status === 'won');
  const lost = settled.filter(t => t.status === 'lost');
  const voids = settled.filter(t => t.status === 'void');
  const pending = tips.filter(t => t.status === 'pending');

  const stake = 1; // 1 unit per tip
  const profit = settled.reduce((sum, t) => {
    if (t.status === 'won') return sum + (t.odds - 1) * stake;
    if (t.status === 'lost') return sum - stake;
    return sum;
  }, 0);

  return {
    total: tips.length,
    settled: settled.length,
    pending: pending.length,
    won: won.length,
    lost: lost.length,
    voids: voids.length,
    strikeRate: settled.length ? Math.round((won.length / settled.length) * 100) : 0,
    profit: +profit.toFixed(2),
    avgOdds: settled.length
      ? +(settled.reduce((s, t) => s + t.odds, 0) / settled.length).toFixed(2)
      : 0,
  };
}

function weeklyStats() {
  const since = Date.now() - 7 * 86400000;
  return computeStats({ since });
}
function dailyStats() {
  const since = new Date();
  since.setHours(0, 0, 0, 0);
  return computeStats({ since: since.getTime() });
}
function monthlyStats() {
  const since = Date.now() - 30 * 86400000;
  return computeStats({ since });
}

module.exports = {
  recordTip, allTips, updateTip, setMessageId, settle,
  computeStats, weeklyStats, dailyStats, monthlyStats,
};
