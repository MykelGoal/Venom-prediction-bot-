// Live, next, table, scorers, h2h
const fb = require('../utils/footballApi');
const fmt = require('../utils/format');

async function live(ctx) {
  const s = await ctx.reply('🔴 Checking live matches...');
  try {
    const matches = await fb.getLiveFixtures();
    if (!matches.length) {
      return ctx.telegram.editMessageText(ctx.chat.id, s.message_id, null,
        'No live matches right now. ⚽\nTry /next for upcoming fixtures.');
    }
    await ctx.telegram.deleteMessage(ctx.chat.id, s.message_id).catch(() => {});
    for (const m of matches.slice(0, 10)) {
      const { text } = fmt.matchCard(m);
      await ctx.reply(text, { parse_mode: 'HTML' });
    }
  } catch (e) {
    ctx.telegram.editMessageText(ctx.chat.id, s.message_id, null, '❌ ' + e.message);
  }
}

async function next(ctx) {
  const s = await ctx.reply('📅 Loading fixtures...');
  try {
    const matches = await fb.getUpcomingFixtures(3);
    if (!matches.length) {
      return ctx.telegram.editMessageText(ctx.chat.id, s.message_id, null,
        'No upcoming fixtures found.');
    }
    await ctx.telegram.editMessageText(ctx.chat.id, s.message_id, null,
      fmt.fixturesList(matches, '📅 UPCOMING FIXTURES (3 DAYS)'), { parse_mode: 'HTML' });
  } catch (e) {
    ctx.telegram.editMessageText(ctx.chat.id, s.message_id, null, '❌ ' + e.message);
  }
}

async function table(ctx) {
  const code = (ctx.match?.[1] || ctx.message?.text || '').toUpperCase();
  const L = resolveLeague(code);
  const s = await ctx.reply(`🏆 Loading ${L.info.name} table...`);
  try {
    const rows = await fb.getStandings(L.id);
    await ctx.telegram.editMessageText(ctx.chat.id, s.message_id, null,
      fmt.standingsTable(rows, L.info.name, L.info.flag), { parse_mode: 'HTML' });
  } catch (e) {
    ctx.telegram.editMessageText(ctx.chat.id, s.message_id, null, '❌ ' + e.message);
  }
}

async function scorers(ctx) {
  const code = (ctx.match?.[1] || ctx.message?.text || '').toUpperCase();
  const L = resolveLeague(code);
  const s = await ctx.reply(`⚽ Loading ${L.info.name} scorers...`);
  try {
    const players = await fb.getTopScorers(L.id);
    await ctx.telegram.editMessageText(ctx.chat.id, s.message_id, null,
      fmt.topScorersCard(players, L.info.name, L.info.flag), { parse_mode: 'HTML' });
  } catch (e) {
    ctx.telegram.editMessageText(ctx.chat.id, s.message_id, null, '❌ ' + e.message);
  }
}

async function h2h(ctx) {
  const q = (ctx.match?.[1] || '').trim();
  if (!q || !/vs/i.test(q)) return ctx.reply('Usage: /h2h Arsenal vs Chelsea');
  const s = await ctx.reply('🔄 Searching matches...');
  try {
    const [hName, aName] = q.split(/\s+vs\s+/i).map(x => x.trim());
    const [hRes, aRes] = await Promise.all([fb.searchTeam(hName), fb.searchTeam(aName)]);
    if (!hRes.length || !aRes.length) {
      return ctx.telegram.editMessageText(ctx.chat.id, s.message_id, null,
        'One or both teams not found. Check spelling.');
    }
    const matches = await fb.getH2H(hRes[0].team.id, aRes[0].team.id, 10);
    await ctx.telegram.editMessageText(ctx.chat.id, s.message_id, null,
      fmt.h2hCard(matches, hRes[0].team, aRes[0].team), { parse_mode: 'HTML' });
  } catch (e) {
    ctx.telegram.editMessageText(ctx.chat.id, s.message_id, null, '❌ ' + e.message);
  }
}

function resolveLeague(code) {
  const c = String(code || '').toUpperCase().replace(/[^A-Z]/g, '');
  const map = {
    EPL: 39, PL: 39,
    LALIGA: 140, LIGA: 140, PD: 140,
    SERIEA: 135, SA: 135,
    BUND: 78, BUNDESLIGA: 78, BL1: 78,
    LIGUE1: 61, LIGUE: 61, FL1: 61,
    UCL: 2, CL: 2,
    UEL: 3, EL: 3,
  };
  const id = map[c] || 39;
  return { id, info: fb.LEAGUES[id] };
}

module.exports = { live, next, table, scorers, h2h, resolveLeague };
