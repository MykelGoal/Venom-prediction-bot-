// ═══════════════════════════════════════════════════════════
//  24/7 AUTO-POST — clean Eagle Predict–style tip feed
//  Every tip is tracked; results auto-settled for transparency.
// ═══════════════════════════════════════════════════════════

const cron = require('node-cron');
const fb = require('../utils/footballApi');
const { predict } = require('../utils/predict');
const tips = require('../utils/tips');
const tracker = require('../utils/tracker');
const injuries = require('../utils/injuries');
const fmt = require('../utils/format');
const { readJSON, writeJSON, pick, randInt } = require('../utils/helpers');
const { Markup } = require('telegraf');

let bot = null;
let inProgress = false;
let rotation = 0;
let lastLiveScore = {};

// Rotation schedule — posts feel like a real tip channel
const ROTATION = [
  'dailytips',    // 3-5 clean tips (tracked)
  'live',         // live score update
  'singlepick',   // one in-depth analysis (tracked)
  'injury',       // injury news
  'table',        // standings
  'dailytips',
  'news',         // transfer/news round-up
  'scorers',      // top scorers
  'fixtures',     // upcoming matches
  'trivia',
  'singlepick',
  'live',
  'settle',       // resolve pending tips + post result card
];

async function channel() { return process.env.AUTO_POST_CHAT; }

async function send(text, opts = {}) {
  const chat = await channel();
  if (!chat || !bot) return null;
  try {
    const m = await bot.telegram.sendMessage(chat, text, {
      parse_mode: 'HTML', disable_web_page_preview: true, ...opts,
    });
    return m;
  } catch (e) {
    console.error('[autopost] send failed:', e.message);
    return null;
  }
}

function resultButtons(tip) {
  return Markup.inlineKeyboard([[
    Markup.button.callback('✅ Won', `result_${tip.id}_won`),
    Markup.button.callback('❌ Lost', `result_${tip.id}_lost`),
    Markup.button.callback('↩️ Void', `result_${tip.id}_void`),
  ]]);
}

// ── Job: daily multi-tip post (each tip is tracked separately) ─
async function postDailyTips() {
  const count = randInt(3, 5);
  const list = await tips.buildTipsPost(count);
  const chat = await channel();
  if (!chat) return;

  // Post a header card with the combined accumulator
  const totalOdds = list.reduce((a, t) => a * t.odds, 1).toFixed(2);
  const header =
`🔥 <b>TODAY'S ${list.length} TIPS — ACCUMULATOR @${totalOdds}</b> 🔥
<i>Each pick is tracked honestly. Results update after full-time.</i>`;
  await send(header);

  // Post each tip individually, record it, attach result buttons
  for (const t of list) {
    const rec = tracker.recordTip(t, chat);
    const msg = await send(tips.formatTip(t), resultButtons(rec));
    if (msg) tracker.setMessageId(rec.id, msg.message_id);
    await new Promise(r => setTimeout(r, 700));
  }
}

// ── Job: single sure pick with analysis (tracked) ────────
async function postSinglePick() {
  const fixtures = (await fb.getUpcomingFixtures(2))
    .filter(f => f.timestamp > Date.now() / 1000);
  if (!fixtures.length) return;
  const t = await tips.buildTip(pick(fixtures), 1);
  const chat = await channel();
  const rec = tracker.recordTip(t, chat);
  const msg = await send(tips.formatSingleAnalysis(t), resultButtons(rec));
  if (msg) tracker.setMessageId(rec.id, msg.message_id);
}

// ── Job: mega accumulator ────────────────────────────────
async function postMega() {
  const list = await tips.buildTipsPost(randInt(7, 9));
  const totalOdds = list.reduce((a, t) => a * t.odds, 1).toFixed(2);
  const chat = await channel();
  for (const t of list) {
    const rec = tracker.recordTip(t, chat);
    const msg = await send(tips.formatTip(t), resultButtons(rec));
    if (msg) tracker.setMessageId(rec.id, msg.message_id);
    await new Promise(r => setTimeout(r, 500));
  }
  await send(`💰 <b>MEGA TICKET — ${list.length} legs @${totalOdds}</b> 💰\n<i>Every leg tracked. We show losses too.</i>`);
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

// ── Job: injury news ─────────────────────────────────────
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

// ── Job: settle pending tips + post stats ────────────────
async function postSettle() {
  const pending = tracker.allTips().filter(t =>
    t.status === 'pending' && t.kickoffTs && (t.kickoffTs * 1000 < Date.now() + 3600000)
  );
  if (!pending.length) return;

  // Fetch finished matches for the relevant dates
  const dates = new Set(pending.map(t => t.date.split('/').reverse().join('-')));
  let results = [];
  for (const d of dates) {
    try {
      const data = await require('axios').get('https://api.football-data.org/v4/matches', {
        params: { dateFrom: d, dateTo: d },
        headers: { 'X-Auth-Token': process.env.FOOTBALL_DATA_KEY },
        timeout: 15000,
      });
      results.push(...(data.data.matches || []));
    } catch (e) { console.error('settle fetch', d, e.message); }
  }

  let won = 0, lost = 0;
  for (const t of pending) {
    // Find matching result by team names
    const m = results.find(r => {
      const hn = (r.homeTeam?.name || '').toLowerCase();
      const an = (r.awayTeam?.name || '').toLowerCase();
      return (hn.includes(t.home.toLowerCase().replace(/ fc| afc/g, '').trim()) ||
              an.includes(t.home.toLowerCase().replace(/ fc| afc/g, '').trim())) &&
             (hn.includes(t.away.toLowerCase().replace(/ fc| afc/g, '').trim()) ||
              an.includes(t.away.toLowerCase().replace(/ fc| afc/g, '').trim()));
    });
    if (!m || m.status !== 'FINISHED') continue;

    const norm = {
      score: {
        home: m.score?.fullTime?.home,
        away: m.score?.fullTime?.away,
      },
    };
    const { status, result } = tracker.settle(t, norm);
    tracker.updateTip(t.id, { status, result, settledAt: Date.now() });
    if (status === 'won') won++; else if (status === 'lost') lost++;

    // Edit the original message to append result (if possible)
    if (t.telegramMessageId && bot) {
      const stamp = status === 'won' ? '\n\n✅ <b>WON</b>' : status === 'lost' ? '\n\n❌ <b>LOST</b>' : '';
      bot.telegram.editMessageReplyMarkup(t.channel, t.telegramMessageId, null, { inline_keyboard: [] })
        .catch(() => {});
    }
  }

  if (won || lost) {
    const s = tracker.dailyStats();
    await send(
`📊 <b>RESULTS UPDATE</b>
Settled: ${won + lost} tips
✅ Won: ${won}   ❌ Lost: ${lost}

📈 <b>TODAY'S RECORD</b>
Strike rate: <b>${s.strikeRate}%</b>
Profit: <b>${s.profit >= 0 ? '+' : ''}${s.profit} units</b>

<i>Losses are shown. We don't delete picks — that's the difference.</i>`
    );
  }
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
  trivia: postTrivia, settle: postSettle,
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
  // Settle results more often — every 30 min
  cron.schedule('*/30 * * * *', postSettle, { timezone: process.env.TIMEZONE || 'Africa/Lagos' });
  console.log(`[autopost] every ${minutes} min`);
  setTimeout(tick, 20000);
}

module.exports = { start, tick, runSettle: postSettle };
