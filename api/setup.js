const { setupProfile } = require("../lib/bot");

// Open once: https://<your-project>.vercel.app/api/setup?key=<VERIFY_TOKEN>
module.exports = async (req, res) => {
  res.setHeader("Content-Type", "text/plain; charset=utf-8");
  const key = new URL(req.url, "http://x").searchParams.get("key");
  if (!process.env.VERIFY_TOKEN || key !== process.env.VERIFY_TOKEN) {
    res.statusCode = 403;
    return res.end("Wrong key (check VERIFY_TOKEN in Vercel settings)");
  }
  if (!process.env.PAGE_ACCESS_TOKEN) {
    res.statusCode = 500;
    return res.end("PAGE_ACCESS_TOKEN is missing in Vercel settings");
  }
  const r = await setupProfile();
  res.statusCode = r.ok ? 200 : 500;
  res.end(r.ok ? "✅ Messenger profile updated (welcome text, buttons, menu)" : "❌ " + r.text);
};
