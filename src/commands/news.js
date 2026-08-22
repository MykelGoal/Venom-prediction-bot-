// /news, /injuries [team], /transfers [team]
const fb = require('../utils/footballApi');
const fmt = require('../utils/format');

async function news(ctx) {
  const s = await ctx.reply('📰 Fetching latest football news...');
  try {
    const items = await fb.getNews(10);
    if (!items.length) {
      return ctx.telegram.editMessageText(ctx.chat.id, s.message_id, null,
        'No news items right now. Try again later.');
    }
    await ctx.telegram.editMessageText(ctx.chat.id, s.message_id, null,
      fmt.newsList(items), { parse_mode: 'HTML' });
  } catch (e) {
    ctx.telegram.editMessageText(ctx.chat.id, s.message_id, null, '❌ ' + e.message);
  }
}

async function injuries(ctx) {
  const q = (ctx.match?.[1] || '').trim();
  const s = await ctx.reply('🏥 Loading injury report...');
  try {
    let teamId;
    if (q) {
      const res = await fb.searchTeam(q);
      if (!res.length) {
        return ctx.telegram.editMessageText(ctx.chat.id, s.message_id, null,
          `Team "${q}" not found.`);
      }
      teamId = res[0].team.id;
    }
    const list = await fb.getInjuries(teamId);
    if (!list.length) {
      return ctx.telegram.editMessageText(ctx.chat.id, s.message_id, null,
        'No injury reports found.');
    }
    await ctx.telegram.deleteMessage(ctx.chat.id, s.message_id).catch(() => {});
    for (const inj of list.slice(0, 10)) {
      await ctx.reply(fmt.injuryCard(inj), { parse_mode: 'HTML' });
      await new Promise(r => setTimeout(r, 300));
    }
  } catch (e) {
    ctx.telegram.editMessageText(ctx.chat.id, s.message_id, null, '❌ ' + e.message);
  }
}

async function transfers(ctx) {
  const q = (ctx.match?.[1] || '').trim();
  if (!q) return ctx.reply('Usage: /transfers <team name>  e.g. /transfers Arsenal');
  const s = await ctx.reply('💰 Loading transfers...');
  try {
    const res = await fb.searchTeam(q);
    if (!res.length) {
      return ctx.telegram.editMessageText(ctx.chat.id, s.message_id, null,
        `Team "${q}" not found.`);
    }
    const list = await fb.getTransfers(res[0].team.id);
    if (!list.length) {
      return ctx.telegram.editMessageText(ctx.chat.id, s.message_id, null,
        'No transfers found.');
    }
    let t = `💰 <b>${res[0].team.name.toUpperCase()} — LATEST TRANSFERS</b>\n\n`;
    list.slice(0, 12).forEach(p => {
      const latest = p.transfers?.[0];
      if (!latest) return;
      const direction = latest.type === 'in' ? '✅ IN' : '❌ OUT';
      t += `👤 <b>${p.player?.name}</b>\n   ${direction}: ${latest.teams.out?.name || '?'} → ${latest.teams.in?.name || '?'}\n   ${latest.date}\n\n`;
    });
    await ctx.telegram.editMessageText(ctx.chat.id, s.message_id, null, t,
      { parse_mode: 'HTML' });
  } catch (e) {
    ctx.telegram.editMessageText(ctx.chat.id, s.message_id, null, '❌ ' + e.message);
  }
}

module.exports = { news, injuries, transfers };
