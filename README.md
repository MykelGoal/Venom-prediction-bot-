# ⚽ VENOM PREDICT BOT

A 24/7 Telegram football prediction & live-update bot. Works in **groups and channels**.
When made admin, it automatically posts live scores, predictions, news, injuries,
tables, top scorers, transfers and more — all from **real football data**.

---

## 🚀 Features

### 🔮 Predictions
- `/predict [team]` — AI/stat-based match prediction with reasoning
- `/tips` — top 5 most confident tips of the day
- Predicted score, Over/Under 2.5, BTTS, xG, form, H2H

### 📺 Live
- `/live` — all live matches with scores
- Auto-posts goal, red card & VAR alerts
- Live match stats (possession, shots, corners)

### 📅 Fixtures & Tables
- `/next` — fixtures for the next 3 days
- `/table [league]` — league standings (EPL, La Liga, Serie A, Bundesliga, Ligue 1)
- `/scorers [league]` — top scorers

### 📰 News & Transfers
- `/news` — daily round-up
- `/injuries [team]` — full injury reports
- `/transfers [team]` — latest transfer activity

### 🤖 24/7 Auto-Post
Rotates every 15 minutes through:
predictions → live updates → news → tables → scorers → fixtures → trivia → injuries.
No fake data — everything comes from the live API.

### 🖼️ Rich Cards
Every match comes with team logos, league badges and formatted HTML.

---

## 🔑 API Keys You Need

| Service | Why | Free tier | Sign up |
|---------|-----|-----------|---------|
| **Telegram Bot** | The bot itself | Free | [@BotFather](https://t.me/BotFather) |
| **API-Football** | All football data | **100 req/day free** | [api-football.com](https://www.api-football.com/) |
| TheSportsDB | Extra images | Free key `3` | [thesportsdb.com](https://www.thesportsdb.com/) |
| AI (optional) | Written analysis | Free tiers on Groq/Gemini | [groq.com](https://groq.com) |

> ⚠️ Without an API-Football key, the bot can't pull real data. The free plan
> (100 requests/day) is enough at the default 15-minute interval.

---

## ⚙️ Setup

1. **Clone / copy the project**, then:
   ```bash
   cd venom-predict-bot
   npm install
   ```

2. **Create your `.env`** from the example:
   ```bash
   cp .env.example .env
   ```

3. **Fill in `.env`**:
   - `BOT_TOKEN` — from @BotFather
   - `OWNER_ID` — your numeric Telegram ID (from @userinfobot)
   - `AUTO_POST_CHAT` — your channel username, e.g. `@VenomPredictChannel`
   - `API_FOOTBALL_KEY` — your free API-Football key

4. **Add the bot to your channel/group as admin** with "Post Messages" permission.

5. **Run**:
   ```bash
   npm start
   ```

---

## 📋 Commands

```
/start        Welcome message + inline menu
/help         Full command list
/predict [team]  Predict a match (e.g. /predict Arsenal)
/tips         Best tips of the day
/live         Live scores now
/next         Upcoming fixtures
/table [league]  Standings (epl|laliga|seriea|bundesliga|ligue1)
/scorers [league] Top scorers
/injuries [team]  Injury report
/transfers [team] Transfer news
/news         Football round-up
/autopost on|off  (owner) Toggle 24/7 posts
/status       (owner) Bot & API status
/broadcast    (owner) Reply-to-message broadcast
```

---

## 🧠 AI Predictions (Optional)

The stats model runs without any AI. To get natural-language pundit analysis,
set in `.env`:

```
AI_PROVIDER=groq
AI_API_KEY=your_groq_key
AI_MODEL=llama-3.1-8b-instant
```

Groq is free and fast. OpenAI and Gemini are also supported.

---

## ☁️ Hosting 24/7

The bot includes a keep-alive HTTP server on port 3000 so it works on:
- **Render** (free web service)
- **Railway**
- **Koyeb**
- **VPS** (any Linux box with Node 18+)

Just push to GitHub and connect. Set the env vars in the dashboard.

---

## 📁 Project Structure

```
venom-predict-bot/
├── src/
│   ├── bot.js                 # Entry point
│   ├── commands/              # Slash/command handlers
│   │   ├── basic.js
│   │   ├── matches.js
│   │   ├── predict.js
│   │   ├── news.js
│   │   └── admin.js
│   ├── jobs/
│   │   └── autopost.js        # 24/7 posting scheduler
│   ├── handlers/
│   │   └── callbacks.js       # Inline button actions
│   └── utils/
│       ├── footballApi.js     # Real API-Football client
│       ├── predict.js         # Prediction model + AI
│       ├── format.js          # Telegram HTML cards
│       ├── sender.js          # Photo + caption sender
│       ├── helpers.js
│       └── mockdata.js        # (unused with real API)
├── data/                      # Persistent JSON state
├── .env.example
├── package.json
└── README.md
```

---

## ⚠️ Important Notes

- This bot provides **analytical predictions**, not betting advice.
- Football data refresh rates depend on API-Football's free tier.
- You can increase `/AUTO_POST_INTERVAL` to stay within the 100/day free quota.
- If using RapidAPI for API-Football, change `API_FOOTBALL_HOST` to
  `api-football-v1.p.rapidapi.com` and use your RapidAPI key.

---

Made for real football channels. Enjoy the season! ⚽🔥
