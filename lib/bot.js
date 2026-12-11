// Bot logic. You don't need to edit this file: questions and answers are in faq.js
const crypto = require("crypto");
const { FAQS, TEXT, MENU_WORDS, GREETING_WORDS, HUMAN_WORDS, THANKS_WORDS } = require("../faq");

const GRAPH_VERSION = process.env.GRAPH_VERSION || "v25.0";
const GRAPH_BASE = process.env.GRAPH_BASE || "https://graph.facebook.com";
const HUMAN_PAUSE_HOURS = Number(process.env.HUMAN_PAUSE_HOURS || 12);
const GREET_AGAIN_MS = 24 * 3600 * 1000;

// Kept in memory while the server is warm (best effort on Vercel)
const paused = new Map();
const lastSeen = new Map();

function validSignature(raw, header) {
  const secret = process.env.APP_SECRET;
  if (!secret) return true;
  const expected = "sha256=" + crypto.createHmac("sha256", secret).update(raw).digest("hex");
  return expected.length === header.length && crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(header));
}

async function handleEvent(event) {
  const psid = event.sender && event.sender.id;
  if (!psid || (event.message && event.message.is_echo)) return;

  let action =
    (event.postback && event.postback.payload) ||
    (event.message && event.message.quick_reply && event.message.quick_reply.payload) ||
    null;
  const text = event.message && event.message.text;
  if (!action && text) action = matchText(text);
  if (!action && !text && !event.postback) action = "UNKNOWN";

  const now = Date.now();
  if ((paused.get(psid) || 0) > now) {
    if (action !== "MENU") return;
    paused.delete(psid);
  }
  const isNew = !lastSeen.has(psid) || now - lastSeen.get(psid) > GREET_AGAIN_MS;
  lastSeen.set(psid, now);

  if (action === "HUMAN") {
    paused.set(psid, now + HUMAN_PAUSE_HOURS * 3600 * 1000);
    return sendText(psid, TEXT.humanReply);
  }
  const faq = FAQS.find((f) => f.id === action);
  if (faq) {
    if (isNew) await sendText(psid, TEXT.hello);
    await sendText(psid, faq.answer);
    return sendMenu(psid, TEXT.more, false);
  }
  if (action === "GET_STARTED" || action === "GREETING" || isNew) return sendMenu(psid, `${TEXT.hello}\n\n${TEXT.menuIntro}`);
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

function quickReplies() {
  return [
    ...FAQS.map((f, i) => ({ content_type: "text", title: `${i + 1}. ${f.label}`.slice(0, 20), payload: f.id })),
    { content_type: "text", title: `0. ${TEXT.humanButton}`.slice(0, 20), payload: "HUMAN" },
  ].slice(0, 13);
}

function sendMenu(psid, intro, withList = true) {
  let text = intro;
  if (withList) text += "\n\n" + FAQS.map((f, i) => `${i + 1} – ${f.label}`).join("\n") + `\n0 – 👤 ${TEXT.humanLabel}`;
  return callGraph("me/messages", { recipient: { id: psid }, message: { text, quick_replies: quickReplies() } });
}

function sendText(psid, text) {
  return callGraph("me/messages", { recipient: { id: psid }, message: { text } });
}

async function callGraph(path, body) {
  const res = await fetch(`${GRAPH_BASE}/${GRAPH_VERSION}/${path}?access_token=${process.env.PAGE_ACCESS_TOKEN}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) console.error("Graph API error:", res.status, text);
  return { ok: res.ok, text };
}

function setupProfile() {
  const iceBreakers = [
    ...FAQS.slice(0, 3).map((f) => ({ question: f.question, payload: f.id })),
    { question: TEXT.menuButton, payload: "MENU" },
  ];
  return callGraph("me/messenger_profile", {
    get_started: { payload: "GET_STARTED" },
    greeting: [{ locale: "default", text: TEXT.greeting.slice(0, 160) }],
    ice_breakers: [{ call_to_actions: iceBreakers, locale: "default" }],
    persistent_menu: [{
      locale: "default",
      composer_input_disabled: false,
      call_to_actions: [
        { type: "postback", title: TEXT.menuButton, payload: "MENU" },
        { type: "postback", title: TEXT.humanLabel, payload: "HUMAN" },
      ],
    }],
  });
}
module.exports = { handleEvent, matchText, validSignature, setupProfile };
