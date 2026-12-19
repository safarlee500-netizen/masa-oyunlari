# Masa oyunları

Azərbaycan masa oyunları bir tətbiqdə: Nərd, Tavla, Domino 101, Domino Telefon, Durak, Okey, 101 Okey.
İndi **Nərd** (Azərbaycan nərdi, uzun) və **Domino 101** işləyir: kompüterə qarşı və dostla onlayn (otaq linki ilə). Qalanları «Tezliklə».

Tətbiq telefonda brauzerdə linklə açılır, hesab tələb olunmur.

## Bir dəfəlik quraşdırma (telefondan)

1. **Reponu açıq (public) et.** GitHub Pages pulsuz planda yalnız açıq repolarda işləyir.
   Repo → Settings → General → ən aşağıda «Danger Zone» → «Change visibility» → Public.
2. **GitHub Pages-i yandır.** Repo → Settings → Pages → «Source»: *Deploy from a branch* →
   Branch: `main`, qovluq: `/ (root)` → Save. 1–2 dəqiqədən sonra tətbiq bu ünvanda açılır:
   `https://<istifadəçi-adın>.github.io/masa-oyunlari/`
3. **Firebase məlumatlarını yaz.** Repoda `firebase-config.js` faylını aç → ✏ (Edit) →
   Firebase konsolundakı «Config» dəyərlərini dırnaqların arasına köçür → «Commit changes».
4. **Bazanın qaydalarını qoy.** Firebase konsolu → Realtime Database → «Rules» → oradakı hər şeyi sil,
   `database.rules.json` faylının içini yapışdır → «Publish».

Bundan sonra «Dostla onlayn oyna» düyməsi otaq yaradır, linki WhatsApp-da dostuna göndərirsən.

## Fayllar

- `index.html`, `css/style.css` – ekranlar
- `js/nerd-engine.js` – nərd qaydaları və kompüter rəqib
- `js/app.js` – menyu, oyun ekranı, idarəetmə
- `domino.html`, `css/domino.css`, `js/domino.js` – Domino 101 ekranı
- `js/domino-engine.js` – Domino 101 qaydaları və kompüter rəqib
- `js/domino-layout.js` – masadakı daşların ilan kimi düzülüşü
- `js/online.js` – onlayn otaqlar (Firebase Realtime Database), Nərd və Domino eyni `rooms/` yolunu işlədir
- `firebase-config.js` – Firebase məlumatları (sən doldurursan)
- `database.rules.json` – bazanın təhlükəsizlik qaydaları (yalnız `rooms/` otaqları)
- `assets/` – təsdiqlənmiş şəkillər (daş və zərlərin boz fonu şəffaf edilib)
