// Runs automatically every time the bot starts (or manually: npm run setup).
// Sets the welcome text, the starter question buttons (ice breakers)
// and the menu inside Messenger.
require("dotenv").config();
const { FAQS, TEXT } = require("./faq");

const { PAGE_ACCESS_TOKEN, GRAPH_VERSION = "v25.0" } = process.env;
const GRAPH_BASE = process.env.GRAPH_BASE || "https://graph.facebook.com";

// Ice breakers: max 4 → first 3 FAQs + "all questions"
const iceBreakers = [
  ...FAQS.slice(0, 3).map((f) => ({ question: f.question, payload: f.id })),
  { question: TEXT.menuButton, payload: "MENU" },
];

const profile = {
  get_started: { payload: "GET_STARTED" },
  greeting: [{ locale: "default", text: TEXT.greeting.slice(0, 160) }],
  ice_breakers: [{ call_to_actions: iceBreakers, locale: "default" }],
  persistent_menu: [
    {
      locale: "default",
      composer_input_disabled: false,
      call_to_actions: [
        { type: "postback", title: TEXT.menuButton, payload: "MENU" },
        { type: "postback", title: TEXT.humanLabel, payload: "HUMAN" },
      ],
    },
  ],
};

async function setupProfile() {
  if (!PAGE_ACCESS_TOKEN) throw new Error("Missing PAGE_ACCESS_TOKEN");
  const url = `${GRAPH_BASE}/${GRAPH_VERSION}/me/messenger_profile?access_token=${PAGE_ACCESS_TOKEN}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(profile),
  });
  const out = await res.text();
  if (!res.ok) throw new Error(`Messenger profile update failed: ${res.status} ${out}`);
  console.log("✅ Messenger profile updated (welcome text, buttons, menu)");
}

module.exports = { setupProfile };

// Run directly: npm run setup
if (require.main === module) {
  setupProfile().catch((err) => {
    console.error("❌", err.message);
    process.exit(1);
  });
}
