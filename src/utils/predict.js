// ═══════════════════════════════════════════════════════════
//  Prediction engine — uses real API-Football data
//  Combines: form, H2H, standings strength, goals averages,
//  and season-long squad strength (for early-season ties).
// ═══════════════════════════════════════════════════════════

const axios = require('axios');
const fb = require('./footballApi');
const { confidenceEmoji } = require('./helpers');

async function predict(match, opts = {}) {
  const home = match.homeTeam;
  const away = match.awayTeam;
  const leagueId = match.league.id;
  const fast = opts.fast === true;

  // ── Pull real data ─────────────────────────────────────
  // Fast mode (for batch tips) skips the slow H2H lookup
  const tasks = [fb.getStandings(leagueId).catch(() => [])];
  if (!fast) tasks.push(fb.getH2H(home.name, away.name).catch(() => []));
  else tasks.push(Promise.resolve([]));
  const [standings, h2h] = await Promise.all(tasks);

  const homeRow = standings.find(r => r.team.id === home.id);
  const awayRow = standings.find(r => r.team.id === away.id);

  // ── Scoring model ──────────────────────────────────────
  let homePts = 0, awayPts = 0;
  const reasons = [];

  // 1) Table position + form
  if (homeRow && awayRow) {
    const total = Math.max(standings.length, 1);
    homePts += ((total - homeRow.rank + 1) / total) * 1.2;
    awayPts += ((total - awayRow.rank + 1) / total) * 1.2;

    if (homeRow.rank < awayRow.rank) {
      reasons.push(`${home.name} sit higher in the table (#${homeRow.rank} vs #${awayRow.rank})`);
    } else if (awayRow.rank < homeRow.rank) {
      reasons.push(`${away.name} sit higher in the table (#${awayRow.rank} vs #${homeRow.rank})`);
    }

    const hf = formScore(homeRow.form);
    const af = formScore(awayRow.form);
    homePts += hf; awayPts += af;
    if (hf > af + 0.05) reasons.push(`${home.name} in better recent form (${formStr(homeRow.form)})`);
    else if (af > hf + 0.05) reasons.push(`${away.name} in better recent form (${formStr(awayRow.form)})`);
  }

  // 2) Home advantage (modest — shouldn't override squad quality)
  homePts += 0.3;

  // 3) Squad strength tier (season-long baseline)
  const hTier = STRENGTH[home.name] ?? 0.45;
  const aTier = STRENGTH[away.name] ?? 0.45;
  homePts += hTier; awayPts += aTier;
  if (Math.abs(hTier - aTier) > 0.12) {
    reasons.push(`Squad quality edge: ${hTier > aTier ? home.name : away.name} rated higher`);
  }

  // 4) H2H
  if (h2h.length) {
    let hw = 0, aw = 0, dr = 0;
    h2h.slice(0, 10).forEach(m => {
      const isHomeSide = m.homeTeam.id === home.id;
      const my = isHomeSide ? m.score.home : m.score.away;
      const op = isHomeSide ? m.score.away : m.score.home;
      if (my == null || op == null) return;
      if (my > op) hw++;
      else if (my < op) aw++;
      else dr++;
    });
    homePts += hw * 0.35;
    awayPts += aw * 0.35;
    if (hw > aw) reasons.push(`H2H favours ${home.name} (${hw}W-${dr}D-${aw}L last ${hw+aw+dr})`);
    else if (aw > hw) reasons.push(`H2H favours ${away.name} (${aw}W vs ${hw})`);
    else if (dr) reasons.push(`H2H: ${dr} draws in recent meetings`);
  }

  // ── Goal expectations ──────────────────────────────────
  let xG = 2.5;
  if (homeRow && awayRow && homeRow.played > 0) {
    const hAtk = homeRow.gf / homeRow.played;
    const hDef = homeRow.ga / homeRow.played;
    const aAtk = awayRow.gf / awayRow.played;
    const aDef = awayRow.ga / awayRow.played;
    xG = (hAtk + aDef + aAtk + hDef) / 2;
    xG = Math.max(1.4, Math.min(4.5, xG));
  } else {
    // Estimate from squad tiers
    xG = 1.8 + (hTier + aTier) * 1.4;
  }
  const over25 = xG >= 2.55;
  const btts = xG >= 2.7 || (hTier > 0.55 && aTier > 0.55);
  if (over25) reasons.push(`Expected goals ${xG.toFixed(2)} — Over 2.5 likely`);
  else reasons.push(`Expected goals ${xG.toFixed(2)} — Under 2.5 tipped`);
  if (btts) reasons.push('Both teams likely to score');

  // ── Decision ───────────────────────────────────────────
  let pick, conf;
  const diff = homePts - awayPts;
  if (Math.abs(diff) < 0.45) {
    pick = 'Draw';
    conf = 40 + Math.round(Math.random() * 12);
  } else if (diff > 0) {
    pick = home.name;
    conf = 55 + Math.round(Math.min(35, diff * 8));
  } else {
    pick = away.name;
    conf = 55 + Math.round(Math.min(35, -diff * 8));
  }
  conf = Math.min(conf, 90);

  // Score
  let hg = clamp(Math.round(xG * 0.55 + Math.random() * 0.5 - 0.1), 0, 5);
  let ag = clamp(Math.round(xG * 0.45 + Math.random() * 0.5 - 0.2), 0, 4);
  if (pick === 'Draw') hg = ag = Math.max(hg, ag, 1);
  else if (pick === home.name && hg <= ag) hg = ag + 1;
  else if (pick === away.name && ag <= hg) ag = hg + 1;
  const score = `${hg}-${ag}`;

  const tips = [
    { label: 'Result',   value: pick === 'Draw' ? 'Draw / Double Chance' : `${pick} Win` },
    { label: 'Score',    value: score },
    { label: 'O/U 2.5',  value: over25 ? 'Over 2.5' : 'Under 2.5' },
    { label: 'BTTS',     value: btts ? 'Yes' : 'No' },
    { label: 'Stake',    value: conf >= 70 ? 'High 🔥' : conf >= 55 ? 'Medium ⚡' : 'Low ⚠️' },
  ];

  // Optional AI
  let ai = null;
  if (process.env.AI_PROVIDER && process.env.AI_PROVIDER !== 'none' && process.env.AI_API_KEY) {
    ai = await aiAnalyze({ home, away, pick, score, reasons, conf });
  }

  return {
    pick, confidence: conf, score, over25, btts,
    expectedGoals: xG.toFixed(2),
    tips, reasons, aiAnalysis: ai,
    form: {
      home: homeRow?.form ? formStr(homeRow.form) : 'N/A (early season)',
      away: awayRow?.form ? formStr(awayRow.form) : 'N/A (early season)',
    },
    emoji: confidenceEmoji(conf),
  };
}

function formScore(f) {
  if (!f) return 0.5;
  const arr = f.split(',').map(s => s.trim().charAt(0).toUpperCase()).filter(c => 'WDL'.includes(c));
  if (!arr.length) return 0.5;
  return arr.reduce((s, r) => s + ({ W: 3, D: 1, L: 0 }[r]), 0) / (arr.length * 3);
}
function formStr(f) {
  if (!f) return 'N/A';
  return f.split(',').map(s => {
    const r = s.trim().charAt(0).toUpperCase();
    return { W: '🟢W', D: '🟡D', L: '🔴L' }[r] || '⚪';
  }).join('');
}
function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }

const STRENGTH = {
  // Elite (0.9+)
  'Manchester City': 0.95, 'Real Madrid': 1.0, 'Barcelona': 0.92,
  'Inter': 0.9, 'Bayern Munich': 0.92, 'Paris Saint Germain': 0.9,
  'Arsenal': 0.88, 'Liverpool': 0.88,
  // Top-half (0.65–0.85)
  'Chelsea': 0.78, 'Tottenham': 0.72, 'Aston Villa': 0.74,
  'Newcastle': 0.74, 'Manchester United': 0.7,
  'Atletico Madrid': 0.82, 'Real Sociedad': 0.62, 'Sevilla': 0.6,
  'Real Betis': 0.6, 'Villarreal': 0.62, 'Athletic Club': 0.64,
  'Juventus': 0.78, 'AC Milan': 0.78, 'Napoli': 0.8, 'Roma': 0.66,
  'Lazio': 0.68, 'Atalanta': 0.72, 'Fiorentina': 0.58,
  'Borussia Dortmund': 0.78, 'Bayer Leverkusen': 0.88,
  'RB Leipzig': 0.74, 'Eintracht Frankfurt': 0.6, 'Stuttgart': 0.64,
  'Marseille': 0.66, 'Monaco': 0.64, 'Lille': 0.6, 'Lyon': 0.58,
  // Mid-table
  'Brighton': 0.6, 'Fulham': 0.55, 'West Ham': 0.55, 'Crystal Palace': 0.52,
  'Nottingham Forest': 0.54, 'Brentford': 0.52, 'Everton': 0.5, 'Bournemouth': 0.55,
  'Wolverhampton Wanderers': 0.48, 'Leicester': 0.45, 'Southampton': 0.42,
};

async function aiAnalyze(ctx) {
  const prompt = `You're a sharp football pundit. In 3-4 punchy sentences, analyse this match and state your pick confidently.
Home: ${ctx.home.name} | Away: ${ctx.away.name}
Model: ${ctx.pick}, score ${ctx.score}, confidence ${ctx.conf}%
Factors: ${ctx.reasons.join('; ')}
No disclaimers, no "gamble responsibly".`;
  try {
    if (process.env.AI_PROVIDER === 'groq') {
      const r = await axios.post('https://api.groq.com/openai/v1/chat/completions',
        { model: process.env.AI_MODEL || 'llama-3.1-8b-instant',
          messages: [{ role: 'user', content: prompt }], max_tokens: 250, temperature: 0.7 },
        { headers: { Authorization: `Bearer ${process.env.AI_API_KEY}` } });
      return r.data.choices[0].message.content.trim();
    }
    if (process.env.AI_PROVIDER === 'openai') {
      const r = await axios.post('https://api.openai.com/v1/chat/completions',
        { model: process.env.AI_MODEL || 'gpt-4o-mini',
          messages: [{ role: 'user', content: prompt }], max_tokens: 250, temperature: 0.7 },
        { headers: { Authorization: `Bearer ${process.env.AI_API_KEY}` } });
      return r.data.choices[0].message.content.trim();
    }
    if (process.env.AI_PROVIDER === 'gemini') {
      const r = await axios.post(
        `https://generativelanguage.googleapis.com/v1beta/models/${process.env.AI_MODEL || 'gemini-1.5-flash'}:generateContent?key=${process.env.AI_API_KEY}`,
        { contents: [{ parts: [{ text: prompt }] }] });
      return r.data.candidates[0].content.parts[0].text.trim();
    }
  } catch { return null; }
  return null;
}

module.exports = { predict };
