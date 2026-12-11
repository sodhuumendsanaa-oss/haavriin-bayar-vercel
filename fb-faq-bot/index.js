// Facebook Page FAQ bot (Messenger). No AI, no paid services.
require("dotenv").config();
const express = require("express");
const crypto = require("crypto");
const { FAQS, TEXT, MENU_WORDS, GREETING_WORDS, HUMAN_WORDS, THANKS_WORDS = [] } = require("./faq");

const {
  PAGE_ACCESS_TOKEN,
  VERIFY_TOKEN,
  APP_SECRET,
  PORT = 3000,
  GRAPH_VERSION = "v25.0",
  HUMAN_PAUSE_HOURS = "12",
} = process.env;
const GRAPH_BASE = process.env.GRAPH_BASE || "https://graph.facebook.com";

if (!PAGE_ACCESS_TOKEN || !VERIFY_TOKEN) {
  console.error("Missing PAGE_ACCESS_TOKEN or VERIFY_TOKEN. See .env.example");
  process.exit(1);
}

const app = express();
app.use(express.json({ verify: (req, _res, buf) => (req.rawBody = buf) }));

// ---------- Webhook ----------

app.get("/", (_req, res) => res.send("FAQ bot is running ✅"));

// Facebook calls this once to verify your webhook URL
app.get("/webhook", (req, res) => {
  if (req.query["hub.mode"] === "subscribe" && req.query["hub.verify_token"] === VERIFY_TOKEN) {
    console.log("Webhook verified");
    return res.status(200).send(req.query["hub.challenge"]);
  }
  res.sendStatus(403);
});

// Facebook sends every message / button tap here
app.post("/webhook", (req, res) => {
  if (!validSignature(req)) {
    console.warn("Rejected request with bad signature");
    return res.sendStatus(403);
  }
  res.sendStatus(200); // answer Facebook fast, then do the work
  if (req.body.object !== "page") return;
  for (const entry of req.body.entry || []) {
    for (const event of entry.messaging || []) {
      handleEvent(event).catch((err) => console.error("Error handling event:", err));
    }
  }
});

function validSignature(req) {
  if (!APP_SECRET) return true; // skip check if no secret is set (not recommended)
  const sig = req.get("x-hub-signature-256") || "";
  const expected =
    "sha256=" + crypto.createHmac("sha256", APP_SECRET).update(req.rawBody || "").digest("hex");
  return sig.length === expected.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
}

// ---------- Bot logic ----------

// People who asked for a human: the bot stays quiet for them until this time
const paused = new Map();
// When we last greeted each person (greet again after 24 hours)
const lastSeen = new Map();
const GREET_AGAIN_MS = 24 * 3600 * 1000;

async function handleEvent(event) {
  const psid = event.sender && event.sender.id;
  if (!psid || (event.message && event.message.is_echo)) return;

  let action =
    (event.postback && event.postback.payload) ||
    (event.message && event.message.quick_reply && event.message.quick_reply.payload) ||
    null;
  const text = event.message && event.message.text;
  if (!action && text) action = matchText(text);
  if (!action && !text && !event.postback) action = "UNKNOWN"; // stickers, photos, etc.

  // Bot is paused for this person (staff is handling the chat)
  if ((paused.get(psid) || 0) > Date.now()) {
    if (action !== "MENU") return;
    paused.delete(psid);
  }

  // First message (or first in 24h): always say hello + welcome
  const now = Date.now();
  const isNew = !lastSeen.has(psid) || now - lastSeen.get(psid) > GREET_AGAIN_MS;
  lastSeen.set(psid, now);

  if (action === "HUMAN") {
    paused.set(psid, now + Number(HUMAN_PAUSE_HOURS) * 3600 * 1000);
    return sendText(psid, TEXT.humanReply);
  }
  const faq = FAQS.find((f) => f.id === action);
  if (faq) {
    if (isNew) await sendText(psid, TEXT.hello);
    await sendText(psid, faq.answer);
    return sendMenu(psid, TEXT.more, false);
  }
  if (action === "GET_STARTED" || action === "GREETING" || isNew) {
    return sendMenu(psid, `${TEXT.hello}\n\n${TEXT.menuIntro}`);
  }
  if (action === "MENU") return sendMenu(psid, TEXT.menuIntro);
  if (action === "THANKS") return sendText(psid, TEXT.thanks);
  return sendMenu(psid, `${TEXT.notUnderstood}\n${TEXT.menuIntro}`);
}

function normalize(s) {
  return s.toLowerCase().replace(/[.,!?;:()"'“”]/g, " ").replace(/\s+/g, " ").trim();
}

function matchText(raw) {
  const t = normalize(raw);
  if (/^\d+$/.test(t)) {
    const n = Number(t);
    if (n === 0) return "HUMAN";
    return FAQS[n - 1] ? FAQS[n - 1].id : null;
  }
  if (MENU_WORDS.some((w) => t === w || t.startsWith(w + " "))) return "MENU";
  if (HUMAN_WORDS.some((w) => t.includes(w))) return "HUMAN";
  // Pick the FAQ whose matching keyword is the longest (most specific)
  let best = null;
  for (const f of FAQS) {
    for (const k of f.keywords) {
      const nk = normalize(k);
      if (nk && t.includes(nk) && (!best || nk.length > best.len)) best = { id: f.id, len: nk.length };
    }
  }
  if (best) return best.id;
  if (THANKS_WORDS.some((w) => t.includes(w))) return "THANKS";
  if (GREETING_WORDS.some((w) => t.includes(w))) return "GREETING";
  return null;
}

// ---------- Sending ----------

function quickReplies() {
  return [
    ...FAQS.map((f, i) => ({ content_type: "text", title: `${i + 1}. ${f.label}`.slice(0, 20), payload: f.id })),
    { content_type: "text", title: `0. ${TEXT.humanButton}`.slice(0, 20), payload: "HUMAN" },
  ].slice(0, 13); // Messenger allows max 13 quick replies
}

function sendMenu(psid, intro, withList = true) {
  let text = intro;
  if (withList) {
    text +=
      "\n\n" +
      FAQS.map((f, i) => `${i + 1} – ${f.label}`).join("\n") +
      `\n0 – 👤 ${TEXT.humanLabel}`;
  }
  return callSendAPI({ recipient: { id: psid }, message: { text, quick_replies: quickReplies() } });
}

function sendText(psid, text) {
  return callSendAPI({ recipient: { id: psid }, message: { text } });
}

async function callSendAPI(body) {
  const url = `${GRAPH_BASE}/${GRAPH_VERSION}/me/messages?access_token=${PAGE_ACCESS_TOKEN}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) console.error("Send API error:", res.status, await res.text());
}

app.listen(PORT, () => {
  console.log(`FAQ bot listening on port ${PORT}`);
  // Set the welcome text, starter buttons and menu automatically on start
  if (process.env.SETUP_PROFILE !== "false" && require.main === module) {
    require("./setup-profile")
      .setupProfile()
      .catch((err) => console.error("Profile setup error:", err.message));
  }
});

module.exports = { matchText };
