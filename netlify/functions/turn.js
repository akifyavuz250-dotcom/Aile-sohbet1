// Giriş yapmış kullanıcılara kısa ömürlü TURN bilgisi verir. TURN anahtarı tarayıcıya hiç girmez.
// Netlify ortam değişkeni: METERED_TURN_URL = https://<uygulama>.metered.live/api/v1/turn/credentials?apiKey=<ANAHTAR>
const admin = require("firebase-admin");
if (!admin.apps.length) admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
const R = (s, b) => ({ statusCode: s, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }, body: JSON.stringify(b) });

exports.handler = async ev => {
  const m = /^Bearer (.+)$/.exec((ev.headers && (ev.headers.authorization || ev.headers.Authorization)) || "");
  if (!m) return R(401, []);
  try { await admin.auth().verifyIdToken(m[1]); } catch { return R(401, []); }
  const url = process.env.METERED_TURN_URL;
  if (!url) return R(200, []);
  try {
    const j = await (await fetch(url)).json();
    return R(200, Array.isArray(j) ? j : []);
  } catch { return R(200, []); }
};
