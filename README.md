# ЯМОХ – Хаврын баяр: Messenger FAQ bot (Vercel)

- `faq.js`: questions, answers and bot messages. **Edit only this file.**
- `api/webhook.js`: Facebook sends messages here (`/api/webhook`)
- `api/setup.js`: open `/api/setup?key=YOUR_VERIFY_TOKEN` once to set the welcome text, buttons and menu
- `lib/bot.js`: bot logic

Environment variables (Vercel → Project → Settings → Environment Variables):
`PAGE_ACCESS_TOKEN`, `APP_SECRET`, `VERIFY_TOKEN`

After you edit `faq.js` on GitHub, Vercel redeploys automatically. Open `/api/setup?key=...` again if you changed the first 3 questions.
