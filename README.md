# Sentriola Web
GitHub repository: https://github.com/albayrakemre-cloud/sentriola-web


A small web app that checks links and SMS messages for phishing and also has a password generator. This is my final project for the Web Programming course.

## What it does

- **URL Checker**: gives a link a risk score (Safe, Suspicious or Dangerous) and shows the reasons.
- **SMS Checker**: does the same for a text message.
- **Password Generator**: makes random passwords in the browser. They are never sent to the server or saved.
- **History**: logged in users can see and delete their old checks.
- **AI second opinion** (optional): the "Ask the AI" button asks Google Gemini and History shows the higher score of the rules and the AI.
- Dark and light theme.

## How the score works

The rules give points (for example +20 for no HTTPS, +30 for an IP address, +20 for urgent words in an SMS). The points are added up to a maximum of 100. 0-29 is Safe, 30-59 is Suspicious and 60-100 is Dangerous.

## Tech

- Client: React, Vite, React Router
- Server: Node.js and Express
- Database: SQLite (the built-in `node:sqlite`)
- Passwords are saved only as scrypt hashes.

## Project structure

```text
sentriola-web/
├── package.json            Root scripts (install:all, dev, test)
├── README.md
├── .gitignore
├── client/                 Frontend (React + Vite)
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js      Dev server and /api proxy to the backend
│   └── src/
│       ├── main.jsx        App entry point
│       ├── App.jsx         Routes and shared layout
│       ├── api.js          All calls to the backend
│       ├── index.css       Styles and dark/light theme colors
│       ├── pages/          Home, UrlChecker, SmsChecker, PasswordGenerator,
│       │                   Login, History, NotFound
│       ├── components/     Navbar, ResultCard, AiOpinion, HistoryItem,
│       │                   RiskBadge, StrengthMeter, ThemeToggle, ProtectedRoute
│       ├── context/        AuthContext, ThemeContext
│       ├── hooks/          useLocalStorage
│       └── utils/          password.js (password generator logic)
└── server/                 Backend (Node.js + Express)
    ├── package.json
    ├── index.js            Starts the server
    ├── app.js              Express app and all API routes
    ├── analyzer.js         Rule-based scoring for links and SMS
    ├── auth.js             Register, login, sessions, password hashing
    ├── db.js               SQLite setup and tables
    ├── scans.js            Scan history and score combining
    ├── gemini.js           Google Gemini client (AI second opinion)
    ├── rateLimit.js        Request limiter
    └── *.test.js           Automated tests (analyzer, auth, gemini, rateLimit, scans)
```

The SQLite database file is created automatically in `server/data/` the first time the server starts.

## Run it

You need Node.js 22.13 or newer.

```
npm run install:all
npm run dev
```

Open http://localhost:5173 (the server runs on port 3001).

For the AI button, create a file `server/.env` and add `GEMINI_API_KEY=your_key`. You can also add `GEMINI_MODEL=gemini-flash-lite-latest`; if you leave it out, a default model is used. Without a key the app works, only the AI button is off. The `.env` file is not uploaded to GitHub.

## Tests

```
cd server
npm test
```

## Notes

- The server limits requests so one user cannot send too many (login tries, sign-ups, AI calls).
- It is a school project: it has no HTTPS and the login token is kept in localStorage.