// ═══════════════════════════════════════════════════════════
//  Telegram message formatters — API-Football match shape
// ═══════════════════════════════════════════════════════════

const { LEAGUES } = require('./footballApi');

function esc(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
function kickoff(ts) {
  return new Date(ts * 1000).toLocaleString('en-GB', {
    timeZone: process.env.TIMEZONE || 'Africa/Lagos',
    weekday: 'short', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
  });
}
function statusLabel(m) {
  const s = m.status?.short || m.status;
  const map = {
    NS: 'Not started', PST: 'Postponed', CANC: 'Cancelled',
    '1H': '🔴 1st half', HT: '⏸️ Half-time', '2H': '🔴 2nd half',
    ET: '🔴 Extra time', BT: '🔴 Break', P: 'Penalties',
    FT: 'Full-time', AET: 'After ET', PEN: 'Penalties', LIVE: '🔴 Live',
  };
  return (map[s] || s) + (m.minute ? ` ${m.minute}'` : '');
}
function L(m) { return LEAGUES[m.league?.id] || { name: m.league?.name || 'Football', flag: '⚽' }; }

function cap(t, n = 1024) { return t && t.length > n ? t.slice(0, n - 3) + '...' : t; }

function matchCard(m) {
  const league = L(m);
  const live = ['1H','HT','2H','ET','BT','P','LIVE'].includes(m.status?.short);
  const done = ['FT','AET','PEN'].includes(m.status?.short);
  let score = '';
  if (live || done) score = `<b>${m.score.home ?? 0} - ${m.score.away ?? 0}</b>`;
  const text =
`${league.flag} <b>${esc(league.name)}</b>

<b>${esc(m.homeTeam.name)}</b>  ${live || done ? score : 'vs'}  <b>${esc(m.awayTeam.name)}</b>

🕒 ${kickoff(m.timestamp)}
🏟️ ${esc(m.venue?.name || 'TBD')}
📊 ${esc(statusLabel(m))}`;
  return { text: cap(text), m, league };
}

function fixturesList(matches, title = '📅 UPCOMING FIXTURES') {
  let t = `<b>${title}</b>\n\n`;
  matches.slice(0, 25).forEach((m, i) => {
    const league = L(m);
    const live = ['1H','HT','2H','ET','BT','P','LIVE'].includes(m.status?.short);
    t += `${i + 1}. ${league.flag} <b>${esc(m.homeTeam.name)}</b>`;
    if (live) t += `  <b>${m.score.home ?? 0}-${m.score.away ?? 0}</b>  <b>${esc(m.awayTeam.name)}</b>`;
    else t += ` vs <b>${esc(m.awayTeam.name)}</b>`;
    t += `\n   ⏰ ${kickoff(m.timestamp)}`;
    if (live) t += `  🔴 ${m.minute || ''}'`;
    t += '\n';
  });
  return cap(t, 4000);
}

function predictionCard(m, pred) {
  const league = L(m);
  let t =
`${pred.emoji} <b>MATCH PREDICTION</b> ${pred.emoji}
${league.flag} <b>${esc(league.name)}</b>

<b>${esc(m.homeTeam.name)}</b>  vs  <b>${esc(m.awayTeam.name)}</b>
🕒 ${kickoff(m.timestamp)}

━━━━━━━━━━━━━━━━━━
🎯 <b>Pick:</b> <b>${esc(pred.pick)}</b>
📊 <b>Correct Score:</b> <b>${esc(pred.score)}</b>
🔥 <b>Confidence:</b> ${pred.confidence}%
⚽ <b>Over/Under 2.5:</b> ${pred.over25 ? 'Over ✅' : 'Under ✅'}
🥅 <b>BTTS:</b> ${pred.btts ? 'Yes ✅' : 'No ❌'}
📈 <b>xG total:</b> ${pred.expectedGoals}
━━━━━━━━━━━━━━━━━━

📋 <b>Recent Form</b>
  ${esc(m.homeTeam.name)}: ${pred.form.home}
  ${esc(m.awayTeam.name)}: ${pred.form.away}

<b>💡 Analysis</b>`;
  pred.reasons.slice(0, 5).forEach(r => { t += `\n• ${esc(r)}`; });
  if (pred.aiAnalysis) t += `\n\n<b>🧠 Pundit's View</b>\n${esc(pred.aiAnalysis)}`;
  t += '\n\n<i>⚠️ Analytical prediction — not financial advice.</i>';
  return cap(t, 4000);
}

function standingsTable(rows, name, flag) {
  let t = `${flag || '🏆'} <b>${esc(name)} STANDINGS</b>\n\n`;
  t += '<pre>';
  t += '#  Team              P   W  D  L  GF GA  Pts\n';
  t += '─'.repeat(48) + '\n';
  rows.forEach(r => {
    const pos = String(r.rank).padStart(2);
    const n = (r.team.name || '').slice(0, 16).padEnd(16);
    t += `${pos} ${n} ${String(r.played).padStart(2)}  ${String(r.won).padStart(2)} ${String(r.draw).padStart(2)} ${String(r.lost).padStart(2)}  ${String(r.gf).padStart(2)} ${String(r.ga).padStart(2)}  ${String(r.points).padStart(3)}\n`;
  });
  t += '</pre>';
  return cap(t, 4000);
}

function topScorersCard(players, name, flag) {
  let t = `${flag || '⚽'} <b>TOP SCORERS — ${esc(name)}</b>\n\n`;
  players.forEach((p, i) => {
    t += `${i + 1}. <b>${esc(p.name)}</b> (${esc(p.team)}) — <b>${p.goals}</b>⚽${p.assists ? ` ${p.assists}🅰️` : ''}\n`;
  });
  return cap(t, 1024);
}

function injuryCard(inj) {
  return cap(
`<b>🏥 INJURY UPDATE</b>

👤 <b>${esc(inj.player?.name || 'Unknown')}</b>
🏟️ ${esc(inj.team?.name || '')}
🩹 ${esc(inj.player?.reason || 'Injury')}
📅 ${esc(inj.fixture?.date ? new Date(inj.fixture.date).toLocaleDateString() : 'Date TBC')}`, 1024);
}

function newsList(items) {
  let t = `<b>📰 FOOTBALL NEWS ROUND-UP</b>\n${new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}\n\n`;
  items.forEach((n, i) => { t += `${i + 1}. ${esc(n)}\n\n`; });
  return cap(t, 4000);
}

function h2hCard(matches, home, away) {
  let t = `<b>🔄 HEAD TO HEAD</b>\n<b>${esc(home.name)}</b> vs <b>${esc(away.name)}</b>\n\n`;
  if (!matches.length) return t + '<i>No recent meetings found.</i>';
  let hw = 0, aw = 0, dr = 0;
  matches.slice(0, 8).forEach(m => {
    const isHomeSide = m.homeTeam.id === home.id;
    const my = isHomeSide ? m.score.home : m.score.away;
    const op = isHomeSide ? m.score.away : m.score.home;
    if (my > op) hw++; else if (my < op) aw++; else dr++;
    const d = new Date(m.timestamp * 1000).toLocaleDateString('en-GB', { year: 'numeric', month: 'short' });
    t += `${d}  ${esc(m.homeTeam.name)} ${my ?? '-'} - ${op ?? '-'} ${esc(m.awayTeam.name)}\n`;
  });
  t += `\n<b>Record:</b> ${home.name} ${hw}W / ${dr}D / ${aw}L`;
  return cap(t, 1024);
}

function liveEventAlert(m, ev) {
  const league = L(m);
  let icon = '🔴', label = 'UPDATE';
  if (ev.type === 'Goal') { icon = '⚽'; label = 'GOAL!'; }
  else if (ev.type === 'Card') { icon = ev.detail === 'Red Card' ? '🟥' : '🟨'; label = ev.detail?.toUpperCase() || 'CARD'; }
  else if (ev.type === 'subst') { icon = '🔄'; label = 'SUBSTITUTION'; }
  else if (ev.type === 'Var') { icon = '📺'; label = 'VAR'; }
  return cap(
`${icon} <b>${label}</b>
${league.flag} <b>${esc(league.name)}</b>

<b>${esc(m.homeTeam.name)}</b> <b>${m.score.home ?? 0} - ${m.score.away ?? 0}</b> <b>${esc(m.awayTeam.name)}</b>
${ev.player?.name ? `👤 ${esc(ev.player.name)}` : ''}${ev.assist?.name ? ` (${esc(ev.assist.name)})` : ''}  — ${ev.time?.elapsed || m.minute || ''}'`, 1024);
}

module.exports = {
  esc, kickoff, statusLabel,
  matchCard, fixturesList, predictionCard,
  standingsTable, topScorersCard, injuryCard,
  newsList, h2hCard, liveEventAlert, cap,
};
