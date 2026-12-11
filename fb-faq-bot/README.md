# ЯМОХ – Хаврын баяр: Facebook Messenger FAQ bot

A free Messenger chatbot for the ЯМОХ Хаврын баяр Facebook Page. Every reply is in Mongolian. When someone opens the chat or sends their first message, the bot says "Сайн байна уу! … тавтай морил!" and shows a numbered FAQ list. They send a number (or tap a button, or type a word like "тасалбар") and get the answer instantly. No AI, no monthly fees.

**What it does**
- First message from anyone (again after 24h): welcome + numbered FAQ list
- Starter buttons when a chat opens (first 3 FAQs + "📋 Бүх асуулт")
- Quick-reply buttons under every answer
- Typed numbers (`1`, `2`, `3`…) and keywords in Cyrillic or Latin (`тасалбар`, `tasalbar`, `хэзээ`, `hezee`…)
- `0` or "админ": the bot hands the chat to an admin and stays quiet for 12 hours (the user types "цэс" to bring it back)
- A menu inside Messenger (≡) with "📋 Бүх асуулт" and "Админтай холбогдох"

---

## Step 1. Edit your FAQ

Open **`faq.js`** and replace every `[ ... ]` placeholder with real information (date, venue, tickets, program, how to join, how to get there, contact). You can add, remove or reorder FAQs (up to 12); the numbers update automatically. Keep `label` under about 16 characters so the numbered button fits. The welcome and other bot messages are in the `TEXT` section of the same file.

## Step 2. Create the Meta app

1. Go to **developers.facebook.com** → My Apps → **Create App**.
2. Choose the use case **"Engage with customers on Messenger from Meta"** (Messenger).
3. In the app go to **Messenger API settings**:
   - Under **Generate access tokens**, connect your Page and click **Generate**. Copy the token: this is `PAGE_ACCESS_TOKEN`.
4. Go to **App settings → Basic** and copy the **App secret**: this is `APP_SECRET`.
5. Make up a secret word, such as `mongol_bot_2026`: this is `VERIFY_TOKEN`.

## Step 3. Put the bot online (free): Render.com

1. Create a free **GitHub** account and upload this folder as a new repository. Do **not** upload a `.env` file.
2. Go to **render.com** → sign in with GitHub → **New → Web Service** → choose your repo.
   - Build command: `npm install`
   - Start command: `npm start`
   - Instance type: **Free**
3. Under **Environment**, add `PAGE_ACCESS_TOKEN`, `VERIFY_TOKEN` and `APP_SECRET`.
4. Deploy. You get a URL like `https://your-bot.onrender.com`. Open it: you should see "FAQ bot is running ✅".

> The Render free tier "sleeps" after 15 minutes without traffic, so the first reply after a quiet time can take about 30–60 seconds. To avoid that, use a free uptime pinger (e.g. UptimeRobot) to open your URL every 10 minutes, or use a paid plan.

## Step 4. Connect the webhook

In your Meta app → **Messenger API settings → Configure webhooks**:
- Callback URL: `https://your-bot.onrender.com/webhook`
- Verify token: your `VERIFY_TOKEN`
- Click **Verify and save**
- Under your Page, click **Add subscriptions** and tick **messages** and **messaging_postbacks**

## Step 5. Buttons and welcome text (automatic)

You don't need to do anything here. Every time the bot starts on Render, it sets the welcome text, the starter buttons and the ≡ menu in Messenger by itself. In the Render **Logs** you should see `✅ Messenger profile updated`. After you change `faq.js`, upload it to GitHub again: Render redeploys and the buttons update.

## Step 6. Test

While the app is in **Development mode**, the bot only answers people who have a role on the app (you, plus testers you add under **App roles**). Open your Page in Messenger on your phone and start a chat. You should see the question buttons.

## Step 7. Go live for everyone

1. In the app, complete **App settings → Basic**: privacy policy URL, app icon and category. A free privacy policy page is fine.
2. Go to **App Review → Permissions and features** and request **Advanced Access** for **pages_messaging**. Explain that it's an FAQ bot for your own Page and include a short screen recording of the bot working.
3. You may be asked to complete **Business verification**.
4. Once it's approved, switch the app to **Live**.

Review usually takes a few days to two weeks.

---

## Rules to know
- The bot can reply freely for **24 hours** after a user's last message. It never messages people on its own, so this bot stays within the rules.
- After someone types `0` or taps "👤 Админ", the bot stays quiet in that chat for 12 hours so you can reply yourself from the Page inbox. For anyone else, the bot keeps answering. The pause resets if the bot restarts.

## Test on your own PC first (optional)
```
npm install
npm start
```
Then use **ngrok** (`ngrok http 3000`) and use its https URL in Step 4.

## Files
| File | What it is |
|---|---|
| `faq.js` | **Your questions, answers and messages. Edit this.** |
| `index.js` | The bot (webhook + reply logic) |
| `setup-profile.js` | Sets the buttons, welcome text and menu in Messenger |
| `.env.example` | Template for your secret keys |
