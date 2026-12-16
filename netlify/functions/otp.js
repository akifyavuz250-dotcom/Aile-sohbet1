// SMS doğrulama: kod üretir, Android telefondaki SMS Gateway ile gönderir, doğrulanınca Firebase giriş jetonu verir.
const crypto = require("crypto");
const admin = require("firebase-admin");
if (!admin.apps.length) admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
const db = admin.firestore();
const J = (s, o) => ({ statusCode: s, headers: { "Content-Type": "application/json" }, body: JSON.stringify(o) });
const norm = s => { let d = String(s || "").replace(/\D/g, ""); if (d.startsWith("00")) d = d.slice(2); else if (d.startsWith("0")) d = "90" + d.slice(1); else if (d.length === 10 && d[0] === "5") d = "90" + d; return /^\d{11,15}$/.test(d) ? d : null; };
const hash = (p, c) => crypto.createHmac("sha256", process.env.OTP_SECRET).update(p + ":" + c).digest("hex");
const DAILY_MAX = +process.env.SMS_DAILY_MAX || 100;

async function sms(phone, text) {
  const auth = "Basic " + Buffer.from(process.env.SMSGATE_USER + ":" + process.env.SMSGATE_PASS).toString("base64");
  const body = JSON.stringify({ phoneNumbers: ["+" + phone], textMessage: { text } });
  const base = process.env.SMSGATE_URL || "https://api.sms-gate.app/3rdparty/v1";
  for (const path of ["/message", "/messages"]) {   // dokümanlar iki yazımı da gösteriyor
    const r = await fetch(base + path, { method: "POST", headers: { Authorization: auth, "Content-Type": "application/json" }, body });
    if (r.status !== 404) return r.ok;
  }
  return false;
}

exports.handler = async ev => {
  if (ev.httpMethod !== "POST") return J(405, { error: "POST gerekli" });
  let b; try { b = JSON.parse(ev.body || "{}"); } catch { return J(400, { error: "Geçersiz istek" }); }
  const phone = norm(b.phone); if (!phone) return J(400, { error: "Geçersiz numara" });
  const allow = String(process.env.FAMILY_PHONES || "").split(",").map(norm).filter(Boolean);
  if (allow.length && !allow.includes(phone)) return J(403, { error: "Bu numara aile listesinde yok." });
  const a = ev.queryStringParameters && ev.queryStringParameters.a, ref = db.doc("otp/" + phone);

  if (a === "send") {
    const m = db.doc("otp/_day_" + new Date().toISOString().slice(0, 10));
    const [s, ms] = await Promise.all([ref.get(), m.get()]);
    if (s.exists && Date.now() - s.data().at < 60000) return J(429, { error: "Yeni kod için 60 saniye bekleyin." });
    if (ms.exists && ms.data().n >= DAILY_MAX) return J(429, { error: "Günlük SMS sınırına ulaşıldı." });
    const code = String(crypto.randomInt(100000, 1000000));
    await ref.set({ h: hash(phone, code), at: Date.now(), exp: Date.now() + 300000, tries: 0 });
    await m.set({ n: admin.firestore.FieldValue.increment(1) }, { merge: true });
    if (!await sms(phone, "Aile Sohbet doğrulama kodunuz: " + code + ". Kimseyle paylaşmayın.")) {
      await ref.delete();
      return J(502, { error: "SMS gönderilemedi. Telefondaki SMS Gateway açık ve internete bağlı mı?" });
    }
    return J(200, { ok: true });
  }

  if (a === "verify") {
    const s = await ref.get(), d = s.data();
    if (!s.exists || Date.now() > d.exp || d.tries >= 5) return J(400, { error: "Kod geçersiz veya süresi dolmuş. Yeni kod isteyin." });
    if (!crypto.timingSafeEqual(Buffer.from(hash(phone, String(b.code || ""))), Buffer.from(d.h))) { await ref.update({ tries: d.tries + 1 }); return J(400, { error: "Kod yanlış." }); }
    await ref.delete();
    return J(200, { token: await admin.auth().createCustomToken(phone, { phone: "+" + phone }) });
  }
  return J(400, { error: "Bilinmeyen işlem" });
};
