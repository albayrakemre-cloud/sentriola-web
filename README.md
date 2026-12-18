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