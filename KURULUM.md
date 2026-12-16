# Aile Sohbet v2 — SMS ile giriş kurulumu

Akış: Kullanıcı numarasını yazar → Netlify fonksiyonu kod üretir → senin Android telefonundaki
**SMS Gateway for Android** uygulaması SİM kartından SMS atar → kullanıcı kodu girer → Firebase girişi açılır.

## 1) Android telefon
1. GitHub'dan `capcom6/android-sms-gateway` → Releases → APK'yı kur.
2. Uygulamada **Cloud Server** modunu aç. Ekranda **kullanıcı adı ve şifre** görünür, not al.
3. Pil optimizasyonunu bu uygulama için kapat, telefon hep internete bağlı kalsın.
   (Telefon kapalı/çevrimdışıysa kimse giriş yapamaz.)

## 2) Firebase
1. Proje ayarları → Hizmet hesapları → **Yeni özel anahtar oluştur** (JSON iner, kimseyle paylaşma).
2. Firestore → Kurallar → `firestore.rules` içeriğini yapıştır → Yayınla.
   (Bunu yapmazsan herkes tüm sohbetleri okuyabilir.)

## 3) Netlify
Sürükle-bırak deploy fonksiyonları çalıştırmaz. Şu ikisinden biri gerekir:
- Klasörü GitHub'a at, Netlify'da "Import from Git", **veya**
- `npm i -g netlify-cli && netlify login && netlify deploy --prod` (bu klasörde).

Site ayarları → Environment variables:
| Ad | Değer |
|---|---|
| `FIREBASE_SERVICE_ACCOUNT` | indirdiğin JSON'un tamamı |
| `SMSGATE_USER` / `SMSGATE_PASS` | 1. adımdaki bilgiler |
| `OTP_SECRET` | rastgele uzun bir metin |
| `SMS_DAILY_MAX` | (isteğe bağlı) günlük SMS sınırı, varsayılan 100 |

## 4) Test
Uygulamayı aç, numaranı yaz, "Kod gönder". SMS gelmezse Netlify → Functions → otp → loglara bak.

## Güvenlik notları
- Firebase tarayıcı yapılandırmasındaki `apiKey` ayarlanana kadar giriş çalışmaz. SMS Gateway şifresi ve servis hesabı **asla** `public/` içine girmemeli.
- Görüşmeler şu anda yalnızca STUN kullanır. Önceden kullanılan TURN kimlik bilgilerini yenile ve TURN gerekiyorsa kısa ömürlü kimlik bilgilerini sunucu üzerinden sağla.
- Eski e-posta/şifre hesapları artık çalışmaz (kimlik artık telefon numarası).
