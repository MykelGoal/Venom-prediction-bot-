// ═══════════════════════════════════════════════════════════
//  Live injury news — scrapes current injuries from free
//  football RSS feeds (BBC, Sky Sports, Google News).
//  Returns actual current injury reports, not 2024 data.
// ═══════════════════════════════════════════════════════════

const axios = require('axios');

const FEEDS = [
  'https://news.google.com/rss/search?q=football+injury+out+weeks&hl=en-NG&gl=NG&ceid=NG:en',
  'https://news.google.com/rss/search?q=premier+league+injury&hl=en-NG&gl=NG&ceid=NG:en',
  'https://news.google.com/rss/search?q=la+liga+injury&hl=en-NG&gl=NG&ceid=NG:en',
  'https://news.google.com/rss/search?q=serie+a+injury+indisponibile&hl=en-NG&gl=NG&ceid=NG:en',
];

async function fetchFeed(url) {
  try {
    const { data } = await axios.get(url, { timeout: 10000 });
    const items = [];
    const itemRegex = /<item>([\s\S]*?)<\/item>/g;
    let m;
    while ((m = itemRegex.exec(data)) !== null) {
      const block = m[1];
      const title = block.match(/<title>(?:<!\[CDATA\[)?([^<\]]+)(?:\]\]>)?<\/title>/)?.[1];
      const desc = block.match(/<description>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/description>/)?.[1] || '';
      const pub = block.match(/<pubDate>([^<]+)<\/pubDate>/)?.[1];
      if (title) items.push({ title: clean(title), desc: clean(desc), pub });
    }
    return items;
  } catch { return []; }
}

function clean(s) {
  return String(s).replace(/<[^>]+>/g, '').replace(/&[a-z]+;/g, ' ').replace(/\s+/g, ' ').trim();
}

function isInjuryRelated(text) {
  const t = text.toLowerCase();
  // Must mention a football competition or generic football term
  const football = /premier league|la liga|serie a|bundesliga|ligue 1|champions league|europa|epl|arsenal|chelsea|liverpool|man(?:chester)? (?:united|city)|spurs|tottenham|barcelona|real madrid|atletico|bayern|dortmund|psg|juventus|inter|milan|napoli|football|soccer/;
  if (!football.test(t)) return false;
  // Exclude other sports / noise
  if (/nfl|fantasy|baseball|basketball|nba|nhl|mma|boxing|ufc|tennis|golf|cricket|f1|nascar|racing/i.test(t)) return false;
  return /injur|out for|sideline|doubt|hamstring|knee|ankle|muscle|groin|calf|achilles|miss|fractur|surgery|recover/i.test(t);
}

async function getLatestInjuries(limit = 5) {
  const all = [];
  for (const url of FEEDS) {
    const items = await fetchFeed(url);
    all.push(...items);
  }
  return all
    .filter(i => isInjuryRelated(i.title + ' ' + i.desc))
    .slice(0, limit);
}

function formatInjuryPost(item) {
  return `🏥 <b>INJURY NEWS</b>\n\n📰 ${item.title}\n<i>${item.pub ? new Date(item.pub).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : ''}</i>`;
}

function formatInjuriesDigest(items) {
  let t = `<b>🏥 INJURY ROUND-UP</b>\n<i>${new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</i>\n\n`;
  items.forEach((it, i) => {
    t += `${i + 1}. ${it.title}\n\n`;
  });
  return t;
}

module.exports = { getLatestInjuries, formatInjuryPost, formatInjuriesDigest };
