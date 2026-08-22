// Smart sender — posts with team logo photo when available
const { Markup } = require('telegraf');

async function sendMatch(bot, chatId, m, caption, extra = {}) {
  const photo = m.homeTeam?.logo || m.awayTeam?.logo || m.league?.logo;
  const opts = { parse_mode: 'HTML', caption, ...extra };
  try {
    if (photo && /^https?:\/\//.test(photo)) {
      await bot.telegram.sendPhoto(chatId, photo, opts);
      return;
    }
  } catch { /* fall through */ }
  await bot.telegram.sendMessage(chatId, caption, { parse_mode: 'HTML', ...extra });
}

async function sendPrediction(bot, chatId, m, pred, caption, extraKb) {
  const rows = [
    [
      Markup.button.url(`🛡️ ${m.homeTeam.name}`, `https://www.google.com/search?q=${encodeURIComponent(m.homeTeam.name + ' football')}`),
      Markup.button.url(`🛡️ ${m.awayTeam.name}`, `https://www.google.com/search?q=${encodeURIComponent(m.awayTeam.name + ' football')}`),
    ],
    [Markup.button.callback('🔁 Re-analyse', `pred_${m.id}`)],
  ];
  if (extraKb?.reply_markup?.inline_keyboard) {
    rows.push(...extraKb.reply_markup.inline_keyboard);
  }
  const kb = Markup.inlineKeyboard(rows);
  await sendMatch(bot, chatId, m, caption, kb);
}

module.exports = { sendMatch, sendPrediction };
