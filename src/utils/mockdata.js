// ── Mock football database (used when no API key is set) ─
// Replace with real API calls when keys are added in .env

const TEAMS = {
  'Arsenal':       { logo: 'https://resources.premierleague.com/premierleague/badges/50/t3.png',  league: 'EPL',   color: '#EF0107' },
  'Man City':      { logo: 'https://resources.premierleague.com/premierleague/badges/50/t43.png', league: 'EPL',   color: '#6CABDD' },
  'Liverpool':     { logo: 'https://resources.premierleague.com/premierleague/badges/50/t14.png', league: 'EPL',   color: '#C8102E' },
  'Chelsea':       { logo: 'https://resources.premierleague.com/premierleague/badges/50/t8.png',  league: 'EPL',   color: '#034694' },
  'Man United':    { logo: 'https://resources.premierleague.com/premierleague/badges/50/t1.png',  league: 'EPL',   color: '#DA291C' },
  'Tottenham':     { logo: 'https://resources.premierleague.com/premierleague/badges/50/t6.png',  league: 'EPL',   color: '#132257' },
  'Newcastle':     { logo: 'https://resources.premierleague.com/premierleague/badges/50/t4.png',  league: 'EPL',   color: '#241F20' },
  'Aston Villa':   { logo: 'https://resources.premierleague.com/premierleague/badges/50/t7.png',  league: 'EPL',   color: '#95BFE5' },
  'Real Madrid':   { logo: 'https://resources.premierleague.com/premierleague/badges/50/t52.png', league: 'La Liga', color: '#FEBE10' },
  'Barcelona':     { logo: 'https://resources.premierleague.com/premierleague/badges/50/t57.png', league: 'La Liga', color: '#A50044' },
  'Atletico':      { logo: 'https://resources.premierleague.com/premierleague/badges/50/t53.png', league: 'La Liga', color: '#CB3524' },
  'Inter':         { logo: 'https://resources.premierleague.com/premierleague/badges/50/t73.png', league: 'Serie A', color: '#010E80' },
  'Juventus':      { logo: 'https://resources.premierleague.com/premierleague/badges/50/t76.png', league: 'Serie A', color: '#000000' },
  'AC Milan':      { logo: 'https://resources.premierleague.com/premierleague/badges/50/t80.png', league: 'Serie A', color: '#FB090B' },
  'Bayern Munich': { logo: 'https://resources.premierleague.com/premierleague/badges/50/t95.png', league: 'Bundesliga', color: '#DC052D' },
  'Dortmund':      { logo: 'https://resources.premierleague.com/premierleague/badges/50/t96.png', league: 'Bundesliga', color: '#FDE100' },
  'Leverkusen':    { logo: 'https://resources.premierleague.com/premierleague/badges/50/t90.png', league: 'Bundesliga', color: '#E32219' },
  'PSG':           { logo: 'https://resources.premierleague.com/premierleague/badges/50/t109.png', league: 'Ligue 1', color: '#004170' },
  'Marseille':     { logo: 'https://resources.premierleague.com/premierleague/badges/50/t114.png', league: 'Ligue 1', color: '#2FAEE0' },
};

const LEAGUES = [
  { name: 'Premier League',  flag: '🏴', code: 'EPL' },
  { name: 'La Liga',         flag: '🇪🇸', code: 'La Liga' },
  { name: 'Serie A',         flag: '🇮🇹', code: 'Serie A' },
  { name: 'Bundesliga',      flag: '🇩🇪', code: 'Bundesliga' },
  { name: 'Ligue 1',         flag: '🇫🇷', code: 'Ligue 1' },
  { name: 'Champions League',flag: '🏆', code: 'UCL' },
];

const NEWS_TEMPLATES = [
  '🔥 BREAKING: {player} is set to miss the next {n} matches due to a hamstring injury picked up in training.',
  '📰 TRANSFER: {club} are reportedly preparing a €{amount}M bid for {player} this January window.',
  '⚡ RECOVERY BOOST: {player} has returned to full training ahead of schedule and could feature this weekend.',
  '🏥 INJURY UPDATE: {player} is a major doubt for {club}\'s upcoming clash after picking up a knock.',
  '💰 DEAL CLOSE: {player} is on the verge of signing a new {n}-year contract extension at {club}.',
  '👀 INTEREST: Three top clubs are monitoring {player}\'s situation at {club} with his contract running down.',
  '🎯 TARGET: {club} have identified {player} as their primary striker target for the summer transfer window.',
  '📋 TEAM NEWS: {player} returns to the starting XI for {club} after serving a one-match suspension.',
  '⚖️ BAN: {player} will serve a {n}-match suspension following his red card at the weekend.',
  '🤝 AGREED: Personal terms have been agreed between {player} and {club} — medical scheduled.',
];

const PLAYERS = {
  'Arsenal': ['Saka', 'Ødegaard', 'Saliba', 'Rice', 'Havertz'],
  'Man City': ['Haaland', 'De Bruyne', 'Foden', 'Rodri', 'Dias'],
  'Liverpool': ['Salah', 'Van Dijk', 'Alexander-Arnold', 'Mac Allister', 'Núñez'],
  'Chelsea': ['Palmer', 'Fernández', 'Jackson', 'Caicedo', 'Colwill'],
  'Man United': ['Bruno Fernandes', 'Rashford', 'Mainoo', 'Martínez', 'Højlund'],
  'Tottenham': ['Son', 'Maddison', 'Romero', 'Kulusevski', 'Solanke'],
  'Real Madrid': ['Vinícius Jr', 'Bellingham', 'Mbappé', 'Rodrygo', 'Valverde'],
  'Barcelona': ['Yamal', 'Lewandowski', 'Pedri', 'Gavi', 'De Jong'],
  'Bayern Munich': ['Kane', 'Musiala', 'Kimmich', 'Sané', 'Davies'],
  'PSG': ['Dembélé', 'Vitinha', 'Hakimi', 'Marquinhos', 'Barcola'],
  'Inter': ['Lautaro', 'Barella', 'Bastoni', 'Çalhanoğlu', 'Thuram'],
  'Juventus': ['Vlahović', 'Chiesa', 'Yildiz', 'Bremer', 'Locatelli'],
  'Dortmund': ['Reyna', 'Brandt', 'Hummels', 'Adeyemi', 'Schlotterbeck'],
  'Leverkusen': ['Wirtz', 'Xhaka', 'Boniface', 'Grimaldo', 'Tah'],
};

function randomFixture() {
  const names = Object.keys(TEAMS);
  const home = names[Math.floor(Math.random() * names.length)];
  let away;
  do { away = names[Math.floor(Math.random() * names.length)]; } while (away === home);
  const league = TEAMS[home].league || 'EPL';
  const ko = Date.now() + (Math.random() * 6 + 0.5) * 3600000;
  return { home, away, league, kickoff: ko };
}

function generateFixtures(count = 8) {
  const seen = new Set();
  const list = [];
  while (list.length < count) {
    const f = randomFixture();
    const key = f.home + f.away;
    if (!seen.has(key)) { seen.add(key); list.push(f); }
  }
  return list;
}

function randomNews() {
  const template = NEWS_TEMPLATES[Math.floor(Math.random() * NEWS_TEMPLATES.length)];
  const clubs = Object.keys(PLAYERS);
  const club = clubs[Math.floor(Math.random() * clubs.length)];
  const player = PLAYERS[club][Math.floor(Math.random() * PLAYERS[club].length)];
  return template
    .replace(/{player}/g, player)
    .replace(/{club}/g, club)
    .replace(/{n}/g, String(Math.floor(Math.random() * 6) + 1))
    .replace(/{amount}/g, String(Math.floor(Math.random() * 80) + 20));
}

module.exports = { TEAMS, LEAGUES, NEWS_TEMPLATES, PLAYERS,
  randomFixture, generateFixtures, randomNews };
