// /start, /help — welcome
const { Markup } = require('telegraf');

function start(ctx) {
  const name = ctx.from.first_name || 'there';
  const isOwner = String(ctx.from.id) === String(process.env.OWNER_ID);
  const main =
`👋 <b>Hello ${name}!</b>

Welcome to <b>VENOM PREDICT</b> ⚽🔥
Your 24/7 football prediction, live score & transfer news companion.

<b>What I can do:</b>
🔮 Predict upcoming matches with stats & AI analysis
📺 Post live scores, goals & red cards in real time
📰 Send breaking news, transfers & injury updates
🏆 Show league tables, top scorers & fixtures
📊 Provide H2H, form & betting tips

Tap a button below to explore 👇`;

  const kbd = Markup.inlineKeyboard([
    [Markup.button.callback('🔮 Predictions', 'menu_predicts')],
    [Markup.button.callback('📺 Live Now', 'menu_live'),
     Markup.button.callback('📅 Fixtures', 'menu_fixtures')],
    [Markup.button.callback('🏆 Tables', 'menu_tables'),
     Markup.button.callback('📰 News', 'menu_news')],
    [Markup.button.callback('📖 All Commands', 'menu_help')],
  ]);

  return ctx.reply(main, { parse_mode: 'HTML', ...kbd });
}

function help(ctx) {
  const t =
`<b>📖 VENOM PREDICT — COMMANDS</b>

🔮 <b>Predictions</b>
/predict [team] — predict a match involving a team
/tips — top tips of the day

📺 <b>Live</b>
/live — current live scores
/next [league] — next fixtures

🏆 <b>Tables & Stats</b>
/table [league] — league standings
/scorers [league] — top scorers
/h2h [team1] vs [team2] — head to head

📰 <b>News</b>
/news — latest football news
/injuries [team] — injury updates
/transfers [team] — transfer news

📊 <b>Track Record</b>
/record [today|week|month] — honest win/loss record

⚙️ <b>Owner</b>
/autopost on/off — toggle 24/7 auto posts
/settle — resolve pending tips now
/status — bot & API status
/broadcast — send message to all chats

<b>🔒 Every tip is tracked. Wins and losses — nothing deleted.</b>`;
  return ctx.reply(t, { parse_mode: 'HTML' });
}

module.exports = { start, help };
