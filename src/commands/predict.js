// /predict [team] and /tips — predictions on real fixtures
const football = require('../utils/footballApi');
const { predict } = require('../utils/predict');
const fmt = require('../utils/format');
const { sendPrediction } = require('../utils/sender');

async function predictCmd(ctx) {
  const query = (ctx.match?.[1] || '').trim();
  const status = await ctx.reply('🔮 Crunching the numbers...');

  try {
    let fixtures = await football.getUpcomingFixtures(7);

    if (query) {
      const q = query.toLowerCase();
      fixtures = fixtures.filter(f =>
        f.homeTeam.name.toLowerCase().includes(q) ||
        f.awayTeam.name.toLowerCase().includes(q)
      );
    }

    const future = fixtures
      .filter(f => f.timestamp > Date.now() / 1000)
      .slice(0, query ? 3 : 1);

    if (!future.length) {
      return ctx.telegram.editMessageText(ctx.chat.id, status.message_id, null,
        `No upcoming fixtures found${query ? ` for "${query}"` : ''} in the next 7 days.`);
    }

    await ctx.telegram.deleteMessage(ctx.chat.id, status.message_id).catch(() => {});

    for (const f of future) {
      await football.attachLogos(f);
      const pred = await predict(f);
      await sendPrediction(ctx, ctx.chat.id, f, pred, fmt.predictionCard(f, pred));
    }
  } catch (e) {
    ctx.telegram.editMessageText(ctx.chat.id, status.message_id, null, '❌ ' + e.message);
  }
}

async function tips(ctx) {
  const status = await ctx.reply("🎯 Loading today's best tips...");
  try {
    const fixtures = (await football.getUpcomingFixtures(3))
      .filter(f => f.timestamp > Date.now() / 1000)
      .slice(0, 6);

    if (!fixtures.length) {
      return ctx.telegram.editMessageText(ctx.chat.id, status.message_id, null,
        'No upcoming fixtures to tip.');
    }

    const preds = await Promise.all(fixtures.map(f => predict(f)));
    const ranked = preds
      .map((p, i) => ({ ...p, f: fixtures[i] }))
      .sort((a, b) => b.confidence - a.confidence)
      .slice(0, 5);

    let t = '🎯 <b>TOP TIPS OF THE DAY</b> 🎯\n\n';
    ranked.forEach((p, i) => {
      t += `${i + 1}. ${p.emoji} <b>${p.f.homeTeam.name}</b> vs <b>${p.f.awayTeam.name}</b>\n`;
      t += `   → ${p.pick} | Score: <b>${p.score}</b> | ${p.confidence}%\n\n`;
    });
    t += '<i>Tap a match for full analysis 👇</i>';

    const { Markup } = require('telegraf');
    const kbd = Markup.inlineKeyboard(
      ranked.map(p => [Markup.button.callback(
        `🔮 ${p.f.homeTeam.name.slice(0, 14)} v ${p.f.awayTeam.name.slice(0, 14)}`,
        `pred_${p.f.id}`
      )])
    );

    await ctx.telegram.editMessageText(ctx.chat.id, status.message_id, null, t,
      { parse_mode: 'HTML', ...kbd });
  } catch (e) {
    ctx.telegram.editMessageText(ctx.chat.id, status.message_id, null, '❌ ' + e.message);
  }
}

module.exports = { predictCmd, tips };
