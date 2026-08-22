// ═══════════════════════════════════════════════════════════
//  HYBRID football data client
//
//  • football-data.org v4  → LIVE/CURRENT season 2026
//    (fixtures, scores, standings, scorers — works for today)
//
//  • API-Football (free)   → seasons 2022–2024, used for:
//    H2H history, injuries, transfers, team search by name,
//    historical form, squad lists.
//
//  • TheSportsDB (free 3)  → team badges, player photos
// ═══════════════════════════════════════════════════════════

const axios = require('axios');
const { readJSON, writeJSON } = require('./helpers');

// ── Credentials ──────────────────────────────────────────
const FD_KEY = process.env.FOOTBALL_DATA_KEY;
const APIF_KEY = process.env.API_FOOTBALL_KEY;
const APIF_HOST = process.env.API_FOOTBALL_HOST || 'v3.football.api-sports.io';
const SDB_KEY = process.env.SPORTSDB_KEY || '3';

// API-Football free plan only covers 2022-2024 — use most recent
const APIF_SEASON = 2024;

// ── HTTP clients ─────────────────────────────────────────
const fd = axios.create({
  baseURL: 'https://api.football-data.org/v4',
  timeout: 20000,
  headers: { 'X-Auth-Token': FD_KEY },
});

const apif = axios.create({
  baseURL: `https://${APIF_HOST}`,
  timeout: 20000,
  headers: APIF_HOST.includes('rapidapi')
    ? { 'X-RapidAPI-Key': APIF_KEY, 'X-RapidAPI-Host': APIF_HOST }
    : { 'x-apisports-key': APIF_KEY },
});

const sdb = axios.create({
  baseURL: `https://www.thesportsdb.com/api/v1/json/${SDB_KEY}`,
  timeout: 15000,
});

// ── Disk cache ───────────────────────────────────────────
const CACHE = 'apicache.json';
const cache = readJSON(CACHE, {});
function cGet(k) { const e = cache[k]; if (e && e.ttl > Date.now()) return e.data; return null; }
function cSet(k, d, ttl) { cache[k] = { data: d, ttl: Date.now() + ttl }; writeJSON(CACHE, cache); }

let lastFD = 0, lastAPIF = 0;
async function throttle(which) {
  const gap = which === 'fd' ? 6500 : 1200; // fd free = 10/min
  const last = which === 'fd' ? lastFD : lastAPIF;
  const wait = gap - (Date.now() - last);
  if (wait > 0) await new Promise(r => setTimeout(r, wait));
  if (which === 'fd') lastFD = Date.now(); else lastAPIF = Date.now();
}

async function fdGet(path, params = {}, ttl = 60000) {
  if (!FD_KEY) throw new Error('FOOTBALL_DATA_KEY missing');
  const k = 'fd:' + path + JSON.stringify(params);
  const hit = cGet(k); if (hit) return hit;
  await throttle('fd');
  const { data } = await fd.get(path, { params });
  cSet(k, data, ttl);
  return data;
}

async function apifGet(path, params = {}, ttl = 60000) {
  if (!APIF_KEY) throw new Error('API_FOOTBALL_KEY missing');
  const k = 'apif:' + path + JSON.stringify(params);
  const hit = cGet(k); if (hit) return hit;
  await throttle('apif');
  const { data } = await apif.get(path, { params });
  if (data.errors && Object.keys(data.errors).length) {
    // free-plan "last not allowed" is non-fatal in some calls
    const msg = JSON.stringify(data.errors);
    if (msg.includes('season')) return { response: [] };
    throw new Error('API-Football: ' + msg);
  }
  cSet(k, data, ttl);
  return data;
}

async function sdbGet(path, params = {}, ttl = 86400000 * 7) {
  const k = 'sdb:' + path + JSON.stringify(params);
  const hit = cGet(k); if (hit) return hit;
  const { data } = await sdb.get(path, { params });
  cSet(k, data, ttl);
  return data;
}

// ── Competition mapping ──────────────────────────────────
const LEAGUES = {
  39:  { name: 'Premier League',  flag: '🏴', fdId: 2021, apifId: 39,  code: 'EPL' },
  140: { name: 'La Liga',         flag: '🇪🇸', fdId: 2014, apifId: 140, code: 'LALIGA' },
  135: { name: 'Serie A',         flag: '🇮🇹', fdId: 2019, apifId: 135, code: 'SERIEA' },
  78:  { name: 'Bundesliga',      flag: '🇩🇪', fdId: 2002, apifId: 78,  code: 'BUND' },
  61:  { name: 'Ligue 1',         flag: '🇫🇷', fdId: 2015, apifId: 61,  code: 'LIGUE1' },
  2:   { name: 'Champions League',flag: '🏆', fdId: 2001, apifId: 2,   code: 'UCL' },
};
const MAIN_IDS = Object.keys(LEAGUES).map(Number);

function leagueByCode(code) {
  const c = String(code || '').toUpperCase().replace(/[^A-Z]/g, '');
  for (const [id, info] of Object.entries(LEAGUES)) {
    if (info.code === c) return { id: Number(id), ...info };
  }
  return { id: 39, ...LEAGUES[39] };
}

// ── Team name → API-Football ID cache ────────────────────
const TEAM_ID_CACHE_FILE = 'teamids.json';
const teamIdCache = readJSON(TEAM_ID_CACHE_FILE, {});

// Strip suffixes football-data uses that API-Football doesn't
function normaliseName(name) {
  return name
    .replace(/\b(AFC|FC|SC|CF|SV|VfL|BV|Bor\.|SpVgg|TSV|1\.|FK|IF|SK)\b/gi, '')
    .replace(/\b(de|of|the)\b/gi, '')
    .replace(/[^a-zA-Z\sÀ-ÿ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function lookupApifTeamId(name) {
  if (teamIdCache[name]) return teamIdCache[name];
  const candidates = [name, normaliseName(name)];
  for (const q of candidates) {
    if (!q) continue;
    const d = await apifGet('/teams', { search: q.slice(0, 30) }, 86400000 * 30);
    const t = d.response?.[0]?.team;
    if (t) {
      teamIdCache[name] = t.id;
      writeJSON(TEAM_ID_CACHE_FILE, teamIdCache);
      return t.id;
    }
  }
  return null;
}

// ── Normalised match shape ───────────────────────────────
function normFD(m) {
  return {
    id: m.id,
    timestamp: new Date(m.utcDate).getTime() / 1000,
    status: { short: m.status, long: m.status, elapsed: m.minute },
    minute: m.minute,
    venue: { name: '' },
    homeTeam: { id: m.homeTeam.id, name: m.homeTeam.name, logo: m.homeTeam.crest || null },
    awayTeam: { id: m.awayTeam.id, name: m.awayTeam.name, logo: m.awayTeam.crest || null },
    score: {
      home: m.score?.fullTime?.home ?? m.score?.halfTime?.home,
      away: m.score?.fullTime?.away ?? m.score?.halfTime?.away,
      halfHome: m.score?.halfTime?.home, halfAway: m.score?.halfTime?.away,
      winner: m.score?.winner === 'HOME_TEAM' ? 'home' : m.score?.winner === 'AWAY_TEAM' ? 'away' : 'draw',
    },
    league: { id: leagueIdFromFD(m.competition.id), name: m.competition.name, logo: m.competition.emblem, season: new Date().getFullYear() },
  };
}

function leagueIdFromFD(fdId) {
  for (const [id, info] of Object.entries(LEAGUES)) {
    if (info.fdId === fdId) return Number(id);
  }
  return 39;
}

// ── Public: current/live fixtures (football-data.org) ────
async function getUpcomingFixtures(days = 3) {
  const from = new Date().toISOString().slice(0, 10);
  const to = new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
  const out = [];
  for (const id of MAIN_IDS) {
    const info = LEAGUES[id];
    try {
      const data = await fdGet(`/competitions/${info.fdId}/matches`, { dateFrom: from, dateTo: to }, 60000);
      (data.matches || []).forEach(m => {
        m.competition = { ...(data.competition || {}), id: info.fdId };
        out.push(normFD(m));
      });
    } catch (e) { console.warn('fixtures', info.name, e.message); }
  }
  return out
    .filter(m => ['TIMED','SCHEDULED','IN_PLAY','PAUSED','LIVE'].includes(m.status.short))
    .sort((a, b) => a.timestamp - b.timestamp);
}

async function getLiveFixtures() {
  const all = [];
  for (const id of MAIN_IDS) {
    const info = LEAGUES[id];
    try {
      const data = await fdGet(`/competitions/${info.fdId}/matches`, { status: 'IN_PLAY,PAUSED,LIVE' }, 15000);
      (data.matches || []).forEach(m => {
        m.competition = { ...(data.competition || {}), id: info.fdId };
        all.push(normFD(m));
      });
    } catch {}
  }
  return all;
}

async function getFinishedToday() {
  const date = new Date().toISOString().slice(0, 10);
  const out = [];
  for (const id of MAIN_IDS) {
    const info = LEAGUES[id];
    try {
      const data = await fdGet(`/competitions/${info.fdId}/matches`, { dateFrom: date, dateTo: date }, 60000);
      (data.matches || []).forEach(m => {
        if (m.status === 'FINISHED') { m.competition = { ...(data.competition || {}), id: info.fdId }; out.push(normFD(m)); }
      });
    } catch {}
  }
  return out;
}

async function getMatch(id) {
  const data = await fdGet(`/matches/${id}`, {}, 15000);
  return normFD(data);
}

// ── Standings & scorers (football-data.org) ──────────────
async function getStandings(leagueId = 39) {
  const info = LEAGUES[leagueId];
  const data = await fdGet(`/competitions/${info.fdId}/standings`, {}, 300000);
  const group = data.standings?.find(s => s.type === 'TOTAL') || data.standings?.[0];
  return (group?.table || []).map(r => ({
    rank: r.position,
    team: { id: r.team.id, name: r.team.name, logo: r.team.crest },
    played: r.playedGames, won: r.won, draw: r.draw, lost: r.lost,
    gf: r.goalsFor, ga: r.goalsAgainst, gd: r.goalDifference,
    points: r.points,
    form: (r.form || '').split(',').map(x => x.trim().charAt(0)).filter(c => 'WDL'.includes(c)).join(','),
  }));
}

async function getTopScorers(leagueId = 39) {
  const info = LEAGUES[leagueId];
  const data = await fdGet(`/competitions/${info.fdId}/scorers?limit=10`, {}, 300000);
  return (data.scorers || []).map(s => ({
    name: s.player.name, team: s.team?.name || '', logo: s.team?.crest || null,
    goals: s.goals || 0, assists: s.assists || 0,
  }));
}

// ── H2H (API-Football, 2022-2024 window) ─────────────────
async function getH2H(homeNameOrId, awayNameOrId) {
  const [hid, aid] = await Promise.all([
    typeof homeNameOrId === 'number' ? homeNameOrId : lookupApifTeamId(homeNameOrId),
    typeof awayNameOrId === 'number' ? awayNameOrId : lookupApifTeamId(awayNameOrId),
  ]);
  if (!hid || !aid) return [];
  const data = await apifGet('/fixtures/headtohead', {
    h2h: `${hid}-${aid}`,
    from: '2022-08-01', to: '2024-06-30',
  }, 600000);
  return (data.response || []).slice(0, 10).map(m => ({
    id: m.fixture.id,
    timestamp: m.fixture.timestamp,
    homeTeam: { id: m.teams.home.id, name: m.teams.home.name, logo: m.teams.home.logo },
    awayTeam: { id: m.teams.away.id, name: m.teams.away.name, logo: m.teams.away.logo },
    score: { home: m.goals.home, away: m.goals.away },
    league: { name: m.league.name, season: m.league.season },
  }));
}

// ── Injuries (API-Football 2024) ─────────────────────────
async function getInjuries(teamName) {
  let teamId;
  if (teamName) teamId = await lookupApifTeamId(teamName);
  const params = { season: APIF_SEASON };
  if (teamId) params.team = teamId;
  const data = await apifGet('/injuries', params, 180000);
  return data.response || [];
}

// ── Transfers (API-Football) ─────────────────────────────
async function getTransfers(teamName) {
  const teamId = await lookupApifTeamId(teamName);
  if (!teamId) return [];
  const data = await apifGet('/transfers', { team: teamId }, 600000);
  return data.response || [];
}

async function searchTeam(name) {
  const data = await apifGet('/teams', { search: name.slice(0, 30) }, 86400000 * 30);
  return (data.response || []).map(r => ({
    team: { id: r.team.id, name: r.team.name, logo: r.team.logo, country: r.team.country },
    venue: r.venue,
  }));
}

// ── News (free RSS) ──────────────────────────────────────
async function getNews(count = 6) {
  const feeds = [
    'https://news.google.com/rss/search?q=football+transfers+injuries&hl=en-NG&gl=NG&ceid=NG:en',
    'https://feeds.bbci.co.uk/sport/football/rss.xml',
  ];
  const items = [];
  for (const url of feeds) {
    try {
      const { data } = await axios.get(url, { timeout: 10000 });
      const titles = data.match(/<title><!\[CDATA\[([^\]]+)]]><\/title>|<title>([^<]+)<\/title>/g) || [];
      titles.slice(1, 12).forEach(t => {
        const clean = t.replace(/<\/?title>/g, '').replace(/<!\[CDATA\[|]]>/g, '').trim();
        if (clean && clean.length > 15) items.push(clean);
      });
    } catch {}
  }
  return [...new Set(items)].slice(0, count);
}

async function getTeamBadge(name) {
  try {
    const d = await sdbGet('/searchteams.php', { t: name });
    return d?.teams?.[0]?.strBadge || d?.teams?.[0]?.strLogo || null;
  } catch { return null; }
}

async function attachLogos(match) {
  if (!match.homeTeam.logo) match.homeTeam.logo = await getTeamBadge(match.homeTeam.name);
  if (!match.awayTeam.logo) match.awayTeam.logo = await getTeamBadge(match.awayTeam.name);
  return match;
}

async function getStatus() {
  const out = { providers: [] };
  if (APIF_KEY) {
    try {
      const d = await apifGet('/status', {}, 30000);
      const r = d.response?.subscription || {};
      out.providers.push(`API-Football: ${r.plan} (${d.response?.requests?.current}/${d.response?.requests?.limit_day} req)`);
    } catch (e) { out.providers.push('API-Football: ' + e.message); }
  }
  out.providers.push('football-data.org: active (10 req/min free)');
  out.providers.push('TheSportsDB: free key 3');
  return out;
}

module.exports = {
  LEAGUES, MAIN_IDS, SEASON: new Date().getFullYear(),
  getUpcomingFixtures, getLiveFixtures, getFinishedToday, getMatch,
  getH2H, getStandings, getTopScorers,
  getInjuries, getTransfers, searchTeam,
  getTeamBadge, attachLogos, getNews, getStatus,
  leagueByCode,
};
