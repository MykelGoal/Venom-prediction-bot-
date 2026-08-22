// ═══════════════════════════════════════════════════════════
//  VENOM PREDICT BOT — Entry point
// ═══════════════════════════════════════════════════════════

require('dotenv').config();
const { Telegraf } = require('telegraf');
const express = require('express');
const { readJSON, writeJSON } = require('./utils/helpers');

if (!process.env.BOT_TOKEN) {
  console.error('❌ BOT_TOKEN missing. Edit .env with your bot token from @BotFather.');
  process.exit(1);
}

const bot = new Telegraf(process.env.BOT_TOKEN);

// Track every chat the bot joins
bot.use((ctx, next) => {
  if (ctx.chat) {
    const chats = readJSON('chats.json', []);
    if (!chats.includes(ctx.chat.id)) {
      chats.push(ctx.chat.id);
      writeJSON('chats.json', chats);
    }
  }
  return next();
});

// Commands
const { start, help } = require('./commands/basic');
const { live, next, table, scorers, h2h } = require('./commands/matches');
const { predictCmd, tips } = require('./commands/predict');
const { news } = require('./commands/news');
const { autopost, status, broadcast, record, settleNow } = require('./commands/admin');

bot.start(start);
bot.help(help);
bot.command('live', live);
bot.command('next', next);
bot.command('table', table);
bot.command('scorers', scorers);
bot.command('h2h', h2h);
bot.command('predict', predictCmd);
bot.command('tips', tips);
bot.command('news', news);
bot.command('autopost', autopost);
bot.command('status', status);
bot.command('broadcast', broadcast);
bot.command('record', record);
bot.command('settle', settleNow);
bot.command('results', record); // alias

// Inline callbacks
require('./handlers/callbacks').register(bot);

// Welcome when added to a group/channel
bot.on('my_chat_member', (ctx) => {
  const s = ctx.myChatMember?.new_chat_member?.status;
  if (s === 'administrator' || s === 'member') {
    const title = ctx.chat.title || 'this chat';
    ctx.reply(
      `✅ <b>VENOM PREDICT is live in ${title}!</b>\n\n` +
      `I'll post predictions, live scores, news & updates 24/7.\n\n` +
      `Try /predict, /tips, /live or use the menu below.`,
      { parse_mode: 'HTML' }
    );
    const chats = readJSON('chats.json', []);
    if (!chats.includes(ctx.chat.id)) { chats.push(ctx.chat.id); writeJSON('chats.json', chats); }
  }
});

// Keep-alive HTTP server
const app = express();
app.get('/', (_, res) => res.send('🤖 VENOM PREDICT is running.'));
app.listen(process.env.PORT || 3030, () => console.log('[health] ok'));

// Start 24/7 auto-posting
require('./jobs/autopost').start(bot);

bot.launch({ dropPendingUpdates: true })
  .then(() => console.log('🤖 VENOM PREDICT BOT is online!'))
  .catch(err => { console.error('Launch failed:', err); process.exit(1); });

process.once('SIGINT', () => bot.stop('SIGINT'));
process.once('SIGTERM', () => bot.stop('SIGTERM'));
