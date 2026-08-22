// Inline button callbacks
const fb = require('../utils/footballApi');
const { predict } = require('../utils/predict');
const fmt = require('../utils/format');
const { sendPrediction } = require('../utils/sender');
const { readJSON, writeJSON } = require('../utils/helpers');

function register(bot) {
  bot.action('menu_predicts', async (ctx) => {
    await ctx.answerCbQuery('🔮 Loading predictions...');
    const fixtures = (await fb.getUpcomingFixtures(3))
      .filter(f => f.timestamp > Date.now() / 1000)
      .slice(0, 8);
    if (!fixtures.length) return ctx.reply('No upcoming fixtures.');
    const { Markup } = require('telegraf');
    const kbd = Markup.inlineKeyboard(
      fixtures.map(f => [Markup.button.callback(
        `🔮 ${f.homeTeam.name} v ${f.awayTeam.name}`,
        `pred_${f.id}`
      )])
    );
    ctx.reply('🔮 <b>Choose a match to predict:</b>', { parse_mode: 'HTML', ...kbd });
  });

  bot.action('menu_live', async (ctx) => {
    await ctx.answerCbQuery('📺 Loading live...');
    const lives = await fb.getLiveFixtures();
    if (!lives.length) return ctx.reply('No live matches right now.');
    for (const m of lives.slice(0, 8)) {
      const { text } = fmt.matchCard(m);
      await ctx.reply(text, { parse_mode: 'HTML' });
    }
  });

  bot.action('menu_fixtures', async (ctx) => {
    await ctx.answerCbQuery('📅 Loading fixtures...');
    const matches = await fb.getUpcomingFixtures(3);
    await ctx.reply(fmt.fixturesList(matches), { parse_mode: 'HTML' });
  });

  bot.action('menu_tables', async (ctx) => {
    await ctx.answerCbQuery();
    const { Markup } = require('telegraf');
    const kbd = Markup.inlineKeyboard([
      [Markup.button.callback('🏴 EPL', 'tbl_39'),
       Markup.button.callback('🇪🇸 La Liga', 'tbl_140')],
      [Markup.button.callback('🇮🇹 Serie A', 'tbl_135'),
       Markup.button.callback('🇩🇪 Bundesliga', 'tbl_78')],
      [Markup.button.callback('🇫🇷 Ligue 1', 'tbl_61'),
       Markup.button.callback('🏆 UCL', 'tbl_2')],
    ]);
    ctx.reply('🏆 <b>Choose a league:</b>', { parse_mode: 'HTML', ...kbd });
  });

  bot.action('menu_news', async (ctx) => {
    await ctx.answerCbQuery('📰 Loading news...');
    const items = await fb.getNews(8);
    if (items.length) await ctx.reply(fmt.newsList(items), { parse_mode: 'HTML' });
    else ctx.reply('No news right now.');
  });

  bot.action('menu_help', (ctx) => {
    ctx.answerCbQuery();
    ctx.reply(
      `<b>📖 Commands</b>
/live — live scores
/next — upcoming fixtures
/predict [team] — match prediction
/tips — best tips today
/table [epl|laliga|seriea|bund|ligue1|ucl]
/scorers [league]
/h2h Team vs Team
/news — latest headlines
/injuries [team] — injury report
/transfers [team] — transfer news
/record [today|week|month] — transparent win/loss record
/autopost on|off (owner)
/settle (owner) — resolve pending tips now
/status (owner)

<b>Every tip is tracked honestly</b> — wins and losses. We never delete picks. That's the difference.`,
      { parse_mode: 'HTML' });
  });

  bot.action(/^tbl_(\d+)$/, async (ctx) => {
    const id = parseInt(ctx.match[1], 10);
    await ctx.answerCbQuery();
    const rows = await fb.getStandings(id);
    const L = fb.LEAGUES[id];
    ctx.reply(fmt.standingsTable(rows, L.name, L.flag), { parse_mode: 'HTML' });
  });

  bot.action(/^pred_(\d+)$/, async (ctx) => {
    const id = parseInt(ctx.match[1], 10);
    await ctx.answerCbQuery('🔮 Analyzing...');
    try {
      const m = await fb.getMatch(id);
      const pred = await predict(m);
      await sendPrediction(ctx, ctx.chat.id, m, pred, fmt.predictionCard(m, pred));
    } catch (e) {
      ctx.reply('❌ ' + e.message);
    }
  });

  bot.action(/^vote_(up|down)_(\d+)$/, async (ctx) => {
    const id = ctx.match[2];
    const votes = readJSON('votes.json', {});
    votes[id] = votes[id] || { up: 0, down: 0 };
    votes[id][ctx.match[1]]++;
    writeJSON('votes.json', votes);
    await ctx.answerCbQuery(`Thanks! 👍 ${votes[id].up}  👎 ${votes[id].down}`);
  });

  // ── Manual result marking (owner only) ─────────────────
  bot.action(/^result_(tip_[a-zA-Z0-9]+)_(won|lost|void)$/, async (ctx) => {
    if (String(ctx.from.id) !== String(process.env.OWNER_ID)) {
      return ctx.answerCbQuery('Only the owner can mark results.', { show_alert: true });
    }
    const tracker = require('../utils/tracker');
    const tip = tracker.allTips().find(t => t.id === ctx.match[1]);
    if (!tip) return ctx.answerCbQuery('Tip not found.', { show_alert: true });
    const status = ctx.match[2];
    tracker.updateTip(tip.id, { status, result: status, settledAt: Date.now() });
    await ctx.answerCbQuery(`Marked as ${status.toUpperCase()}`);
    try {
      await ctx.editMessageReplyMarkup({ inline_keyboard: [] });
    } catch {}
  });
}

module.exports = { register };
