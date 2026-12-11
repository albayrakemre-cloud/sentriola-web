import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { openDb } from './db.js';
import { createGemini } from './gemini.js';

const PORT = process.env.PORT || 3001;

const db = openDb(fileURLToPath(new URL('./data/sentriola.db', import.meta.url)));

const model = process.env.GEMINI_MODEL || 'gemini-flash-latest';
const gemini = createGemini({ apiKey: process.env.GEMINI_API_KEY, model });

createApp({ db, gemini }).listen(PORT, () => {
  console.log(`Sentriola API running on http://localhost:${PORT}`);
  console.log(
    gemini
      ? `AI analysis enabled (model: ${model})`
      : 'AI analysis disabled (put GEMINI_API_KEY in server/.env to enable it)'
  );
});