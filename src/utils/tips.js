// ═══════════════════════════════════════════════════════════
//  Tip generator — produces clean Eagle-Predict-style posts
//  from REAL upcoming fixtures with model-estimated odds.
// ═══════════════════════════════════════════════════════════

const fb = require('./footballApi');
const { predict } = require('./predict');
const { pick, shuffle } = require('./helpers');

const BOOKIE = process.env.BOOKIE_NAME || '1XBET';

// Convert model confidence → realistic decimal odds
function confidenceToOdds(conf, market) {
  // Base odds inversely related to confidence
  const base = 1.10 + ((100 - conf) / 100) * 2.2;
  let odds = base;
  if (market === 'Over 1.5') odds = Math.max(1.15, base - 0.18);
  if (market === 'Over 2.5') odds = Math.max(1.35, base - 0.05);
  if (market === 'BTTS Yes') odds = Math.max(1.40, base - 0.10);
  if (market === 'X2' || market === '1X') odds = Math.max(1.10, base - 0.30);
  if (market === 'Double Chance') odds = Math.max(1.08, base - 0.32);
  // Round to 2 decimals with slight randomness
  odds += (Math.random() - 0.5) * 0.08;
  return odds.toFixed(2);
}

// Pick a specific market for a match based on its prediction
function chooseMarket(pred, home, away) {
  const markets = [];
  if (pred.confidence >= 65 && pred.pick !== 'Draw') {
    if (pred.pick === home) markets.push('Home win');
    else if (pred.pick === away) markets.push('Away win');
  }
  if (pred.over25) markets.push('Over 2.5');
  markets.push('Over 1.5');
  if (pred.btts) markets.push('BTTS Yes');
  if (pred.pick === 'Draw') markets.push('X2', '1X');
  // Mix it up: lower-confidence picks use safer markets
  if (pred.confidence < 55) markets.unshift('Over 1.5', 'Double Chance');
  return pick(markets);
}

function formatKickoff(timestamp) {
  return new Date(timestamp * 1000).toLocaleTimeString('en-GB', {
    timeZone: process.env.TIMEZONE || 'Africa/Lagos',
    hour: '2-digit', minute: '2-digit', hour12: false,
  }) + ' WAT';
}

function formatDate(timestamp) {
  return new Date(timestamp * 1000).toLocaleDateString('en-GB', {
    timeZone: process.env.TIMEZONE || 'Africa/Lagos',
    day: '2-digit', month: '2-digit', year: 'numeric',
  });
}

function leagueLabel(name) {
  const map = {
    'Premier League': 'Premier League England',
    'Primera Division': 'La Liga Spain',
    'La Liga': 'La Liga Spain',
    'Serie A': 'Serie A Italy',
    'Bundesliga': 'Bundesliga Germany',
    'Ligue 1': 'Ligue 1 France',
    'Champions League': 'UEFA Champions League',
    'Europa League': 'UEFA Europa League',
  };
  return map[name] || name;
}

// Build one tip block for a match
async function buildTip(m, index) {
  const pred = await predict(m, { fast: true });
  const market = chooseMarket(pred, m.homeTeam.name, m.awayTeam.name);
  const odds = confidenceToOdds(pred.confidence, market);

  return {
    index,
    date: formatDate(m.timestamp),
    league: leagueLabel(m.league.name),
    home: m.homeTeam.name,
    away: m.awayTeam.name,
    kickoff: formatKickoff(m.timestamp),
    market,
    odds,
    confidence: pred.confidence,
    pick: pred.pick,
    score: pred.score,
    match: m,
    pred,
  };
}

function formatTip(t) {
  const n = t.index === 1 ? '𝐏𝐫𝐞𝐝𝐢𝐜𝐭𝐢𝐨𝐧 𝐨𝐟 𝐭𝐡𝐞 𝐃𝐚𝐲' : `𝐅𝐨𝐨𝐭𝐛𝐚𝐥𝐥 𝐓𝐢𝐩 ${t.index}`;
  return (
`⚽️ ${n} ⚽️
𝐃𝐚𝐭𝐞: ${t.date}
𝐋𝐞𝐚𝐠𝐮𝐞: ${t.league}
𝐌𝐚𝐭𝐜𝐡: ${t.home.replace(/ FC| AFC/g, '')} - ${t.away.replace(/ FC| AFC/g, '')}
𝐊𝐢𝐜𝐤 𝐨𝐟𝐟: ${t.kickoff}
✅${t.market}
✅Odds @${t.odds} on ${BOOKIE}`
  );
}

/**
 * Build a clean multi-tip post (3–5 picks).
 * @param count number of tips
 */
async function buildTipsPost(count = 5) {
  const upcoming = (await fb.getUpcomingFixtures(2))
    .filter(m => m.timestamp > Date.now() / 1000)
    .sort(() => Math.random() - 0.5)
    .slice(0, Math.max(count * 3, 10));

  // Analyse all (fast mode — no slow H2H), then take the highest-confidence picks
  const analysed = await Promise.all(upcoming.map(m => predict(m, { fast: true }).then(p => ({ m, p }))));
  const best = analysed
    .sort((a, b) => b.p.confidence - a.p.confidence)
    .slice(0, count);

  const tips = [];
  for (let i = 0; i < best.length; i++) {
    const t = await buildTip(best[i].m, i + 1);
    tips.push(t);
  }
  return tips;
}

function formatTipsPost(tips) {
  const blocks = tips.map(formatTip).join('\n\n');
  const totalOdds = tips.reduce((acc, t) => acc * parseFloat(t.odds), 1).toFixed(2);
  const footer = `\n\n🎯 Accumulator odds: @${totalOdds}\n🔥 ${tips.length} sure picks — boom! 💥`;
  return blocks + footer;
}

// Mega-jackpot post — 8-10 picks
async function buildMegaPost(count = 8) {
  const tips = await buildTipsPost(count);
  const totalOdds = tips.reduce((a, t) => a * parseFloat(t.odds), 1).toFixed(2);
  const blocks = tips.map(formatTip).join('\n\n');
  return `💰💰 <b>MEGA ACCUMULATOR</b> 💰💰\n<i>${count} games • Total odds @${totalOdds}</i>\n\n${blocks}\n\n💥 Let's boom this ticket! 💥`;
}

// Single in-depth analysis card for the channel
function formatSingleAnalysis(t) {
  return (
`🔮 <b>DAILY SURE PICK</b> 🔮

📅 <b>${t.date}</b>
🏆 <b>${t.league}</b>
⚽ <b>${t.home.replace(/ FC| AFC/g, '')} vs ${t.away.replace(/ FC| AFC/g, '')}</b>
⏰ Kick-off: <b>${t.kickoff}</b>

━━━━━━━━━━━━━━━
✅ <b>Pick:</b> ${t.market}
📊 Odds: <b>@${t.odds} on ${BOOKIE}</b>
🔥 Confidence: <b>${t.confidence}%</b>
⚽ Predicted score: <b>${t.score}</b>
━━━━━━━━━━━━━━━

💡 <b>Analysis</b>
${t.pred.reasons.slice(0, 3).map(r => '• ' + r).join('\n')}

<i>Stake responsibly. 🔞</i>`
  );
}

module.exports = {
  buildTip, buildTipsPost, formatTip, formatTipsPost,
  buildMegaPost, formatSingleAnalysis,
};
