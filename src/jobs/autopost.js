// ═══════════════════════════════════════════════════════════
//  24/7 AUTO-POST — clean Eagle Predict–style tip feed
// ═══════════════════════════════════════════════════════════

const cron = require('node-cron');
const fb = require('../utils/footballApi');
const { predict } = require('../utils/predict');
const tips = require('../utils/tips');
const injuries = require('../utils/injuries');
const fmt = require('../utils/format');
const { readJSON, writeJSON, pick, randInt } = require('../utils/helpers');

let bot = null;
let inProgress = false;
let rotation = 0;
let lastLiveScore = {};

// Rotation schedule — posts feel like a real tip channel
const ROTATION = [
  'dailytips',    // 3-5 clean tips
  'live',         // live score update
  'singlepick',   // one in-depth analysis
  'injury',       // injury news
  'table',        // standings
  'dailytips',
  'news',         // transfer/news round-up
  'scorers',      // top scorers
  'fixtures',     // upcoming matches
  'trivia',
  'singlepick',
  'live',
];

async function channel() { return process.env.AUTO_POST_CHAT; }

async function send(text, opts = {}) {
  const chat = await channel();
  if (!chat || !bot) return;
  try { await bot.telegram.sendMessage(chat, text, { parse_mode: 'HTML', ...opts, disable_web_page_preview: true }); }
  catch (e) { console.error('[autopost] send failed:', e.message); }
}

// ── Job: daily multi-tip post ────────────────────────────
async function postDailyTips() {
  const count = randInt(3, 5);
  const list = await tips.buildTipsPost(count);
  const text = tips.formatTipsPost(list);
  await send(text);
}

// ── Job: single sure pick with analysis ──────────────────
async function postSinglePick() {
  const fixtures = (await fb.getUpcomingFixtures(2))
    .filter(f => f.timestamp > Date.now() / 1000);
  if (!fixtures.length) return;
  const t = await tips.buildTip(pick(fixtures), 1);
  await send(tips.formatSingleAnalysis(t));
}

// ── Job: mega accumulator ────────────────────────────────
async function postMega() {
  const text = await tips.buildMegaPost(randInt(7, 9));
  await send(text);
}

// ── Job: live updates ────────────────────────────────────
async function postLive() {
  const lives = await fb.getLiveFixtures();
  if (!lives.length) return;
  for (const m of lives.slice(0, 5)) {
    const { text } = fmt.matchCard(m);
    await send(text);
    const prev = lastLiveScore[m.id];
    if (prev && (prev.home !== m.score.home || prev.away !== m.score.away)) {
      await send(`⚽ <b>GOAL!</b>\n<b>${m.homeTeam.name}</b> ${m.score.home} - ${m.score.away} <b>${m.awayTeam.name}</b>  (${m.minute || ''}')`);
    }
    lastLiveScore[m.id] = { home: m.score.home, away: m.score.away };
    await new Promise(r => setTimeout(r, 500));
  }
}

// ── Job: injury news (CURRENT, not 2024) ─────────────────
async function postInjury() {
  const items = await injuries.getLatestInjuries(5);
  if (items.length) await send(injuries.formatInjuriesDigest(items));
}

// ── Job: news round-up ───────────────────────────────────
async function postNews() {
  const items = await fb.getNews(6);
  if (items.length) await send(fmt.newsList(items));
}

// ── Job: table ───────────────────────────────────────────
async function postTable() {
  const id = pick([39, 140, 135, 78, 61]);
  const rows = await fb.getStandings(id);
  const L = fb.LEAGUES[id];
  await send(fmt.standingsTable(rows, L.name, L.flag));
}

// ── Job: scorers ─────────────────────────────────────────
async function postScorers() {
  const id = pick([39, 140, 135, 78, 61]);
  const players = await fb.getTopScorers(id);
  const L = fb.LEAGUES[id];
  await send(fmt.topScorersCard(players, L.name, L.flag));
}

// ── Job: fixtures list ───────────────────────────────────
async function postFixtures() {
  const matches = await fb.getUpcomingFixtures(2);
  if (matches.length) await send(fmt.fixturesList(matches, '📅 UPCOMING FIXTURES'));
}

const TRIVIA = [
  '🤓 <b>Did you know?</b> The fastest World Cup goal was scored after just 11 seconds by Hakan Şükür in 2002.',
  '🤓 <b>Did you know?</b> Pelé remains the only player to win three World Cups.',
  '🤓 <b>Did you know?</b> Cristiano Ronaldo is the all-time top scorer in men\'s international football.',
  '🤓 <b>Did you know?</b> The first World Cup in 1930 was won by hosts Uruguay.',
  '🤓 <b>Did you know?</b> Lionel Messi has won a record 8 Ballon d\'Or awards.',
  '🤓 <b>Did you know?</b> Sir Alex Ferguson managed Manchester United for 26 and a half years.',
  '🤓 <b>Did you know?</b> Messi scored 91 goals in the 2012 calendar year — a record.',
  '🤓 <b>Did you know?</b> The European Championship has been played every 4 years since 1960.',
  '🤓 <b>Did you know?</b> The Champions League anthem was composed by Tony Britten in 1992.',
  '🤓 <b>Did you know?</b> A standard football pitch is approximately 1.7 acres.',
];
async function postTrivia() { await send(pick(TRIVIA)); }

const JOBS = {
  dailytips: postDailyTips, singlepick: postSinglePick, mega: postMega,
  live: postLive, injury: postInjury, news: postNews,
  table: postTable, scorers: postScorers, fixtures: postFixtures,
  trivia: postTrivia,
};

async function tick() {
  if (inProgress) return;
  inProgress = true;
  const cfg = readJSON('config.json', { autopost: true });
  if (!cfg.autopost) { inProgress = false; return; }
  const job = ROTATION[rotation % ROTATION.length];
  rotation++;
  console.log(`[autopost] ${job}`);
  try {
    await JOBS[job]();
    writeJSON('state.json', { lastJob: job, lastRun: Date.now() });
  } catch (e) {
    console.error(`[autopost] ${job} failed:`, e.message);
  }
  inProgress = false;
}

function start(botInstance) {
  bot = botInstance;
  const minutes = Math.max(5, parseInt(process.env.AUTO_POST_INTERVAL || '15', 10));
  cron.schedule(`*/${minutes} * * * *`, tick, { timezone: process.env.TIMEZONE || 'Africa/Lagos' });
  console.log(`[autopost] every ${minutes} min`);
  // First run 20 seconds after startup
  setTimeout(tick, 20000);
}

module.exports = { start, tick };
