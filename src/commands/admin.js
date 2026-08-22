// Owner-only commands
const { readJSON, writeJSON } = require('../utils/helpers');
const football = require('../utils/footballApi');

function isOwner(id) {
  return String(id) === String(process.env.OWNER_ID);
}

async function autopost(ctx) {
  if (!isOwner(ctx.from.id)) return ctx.reply('⛔ Owner only.');
  const arg = (ctx.match?.[1] || '').toLowerCase();
  const cfg = readJSON('config.json', { autopost: true });
  if (arg === 'on') cfg.autopost = true;
  else if (arg === 'off') cfg.autopost = false;
  else return ctx.reply(`Usage: /autopost on|off\nCurrent: ${cfg.autopost ? 'ON ✅' : 'OFF ❌'}`);
  writeJSON('config.json', cfg);
  return ctx.reply(`✅ Auto-post is now <b>${cfg.autopost ? 'ON' : 'OFF'}</b>`, { parse_mode: 'HTML' });
}

async function status(ctx) {
  if (!isOwner(ctx.from.id)) return ctx.reply('⛔ Owner only.');
  const cfg = readJSON('config.json', { autopost: true });
  let apiStatus;
  try {
    const s = await football.getStatus();
    const plan = s.subscription?.plan || 'free';
    const used = s.requests?.current ?? '?';
    const limit = s.requests?.limit_day ?? '?';
    const active = s.subscription?.active ? '✅ active' : '❌ inactive';
    apiStatus = `API-Football ${active} — ${plan} plan, ${used}/${limit} req today`;
  } catch (e) { apiStatus = '❌ ' + e.message; }

  const t =
`🤖 <b>VENOM PREDICT STATUS</b>

🔄 Auto-post: ${cfg.autopost ? 'ON ✅' : 'OFF ❌'}
📡 API: ${apiStatus}
📢 Channel: <code>${process.env.AUTO_POST_CHAT || 'not set'}</code>
⏱ Interval: ${process.env.AUTO_POST_INTERVAL || 15} min
🧠 AI: ${process.env.AI_PROVIDER || 'none'}
🕐 Uptime: ${Math.round(process.uptime())}s`;
  return ctx.reply(t, { parse_mode: 'HTML' });
}

async function broadcast(ctx) {
  if (!isOwner(ctx.from.id)) return ctx.reply('⛔ Owner only.');
  const reply = ctx.message.reply_to_message;
  if (!reply) return ctx.reply('Reply to a message with /broadcast to send it to all chats.');
  const chats = readJSON('chats.json', []);
  let sent = 0, failed = 0;
  for (const id of chats) {
    try {
      await ctx.telegram.copyMessage(id, ctx.chat.id, reply.message_id);
      sent++;
    } catch { failed++; }
  }
  return ctx.reply(`📢 Broadcast complete: ${sent} sent, ${failed} failed.`);
}

module.exports = { autopost, status, broadcast, isOwner };
