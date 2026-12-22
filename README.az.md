<p align="center">
  <img src="assets/icons/icon-192.png" width="76" alt="WM_CHECKLIST">
</p>
<h1 align="center">WM_CHECKLIST</h1>
<p align="center">Oflayn çeklist, alış-veriş izləyicisi, kreditlər və abunələr</p>
<p align="center">
  <a href="README.md">English</a> ·
  <a href="README.ru.md">Русский</a> ·
  <a href="README.az.md">Azərbaycanca</a>
</p>
<p align="center">
  <a href="https://whtmst.github.io/checklist/"><strong>Canlı demo</strong></a> ·
  <a href="https://github.com/whtmst/checklist/issues">Xəta bildir</a> ·
  <a href="https://github.com/whtmst/checklist/discussions">İdeyalar</a>
</p>

Masaüstü və mobil üçün adaptiv oflayn çeklist, alış-veriş izləyicisi və taksit, kredit və abunələrin uçotu (**PWA**) - təmiz **HTML / CSS / JS** üzərində, server, yığıcı, reklam və xarici izləyicilər olmadan.

## Demo

**Demo (GitHub Pages):** https://whtmst.github.io/checklist/

> **Məxfilik:** repozitoriyada yalnız təmiz interfeys var. Bütün siyahılarınız, qiymətləriniz, qeydləriniz, kreditləriniz və abunələriniz brauzerinizin `localStorage`-ında saxlanılır, bulud sinxronizasiyası aktiv olduqda isə birbaşa seçdiyiniz servisin şəxsi hesabına göndərilir.

---

## İmkanlar

- **Tablar, kateqoriyalar və vahid «Hamısı» görünüşü**: alışları layihələr üzrə qruplaşdırın, bütün məzmunun ümumi siyahısına keçin - qlobal çeşidləmə, filtrlər, tablar arasında köçürmə/kopyalama və kreditləri ikiqat saymayan iki kartlı xülasə zolağı (ay üzrə sərbəst pul və siyahı tərəqqisi).
- **Kreditlər, taksitlər (0% taksit), Ninja və güzəşt müddəti**: aylıq yükün, artıq ödənişin, kart limitinin, ödəniş qrafikinin və ödənilməli dəqiq qalığın hesablanması. İlk ödəniş növbəti aya düşdükdə, isteğe bağlı ilk ödəniş tarixi qrafiki müəyyən edir. Ninja üçün müddətlər üzrə dərəcələr (3/6/12/18/22 ay) tənzimlənir, öz kredit növləriniz dəstəklənir, ödənilmiş kreditlər ayrıca «Ödənilmiş» filtri ilə göstərilir.
- **Abunələr və «Maliyyə»**: aylıq və illik ekvivalent, KPI-lar, aktivlər filtri, gecikmə nişanı və zibil qutusu vasitəsilə silmə ilə daimi abunələrin (ay, il) ayrıca uçotu. Yuxarıdaki «Maliyyə» düyməsi kreditlər, abunələr, aylıq ümumi yekun, gəlir yükü sətri və gəlirin redaktəsini göstərir, lazımi pəncərəyə keçir. Oradan da kompakt analitika açılır: kateqoriya və tablar üzrə xərclər, abunələr, nağd və kredit - bu ay, keçən ay və ya bütün vaxt üçün.
- **Özünüzə uyğunlaşdırma**: valyuta presetləri və öz simvolunuz, mağaza və abunələrin idarəsi (adlandırma, gizlətmə, silmə), daxili kredit növlərinin gizlədilməsi və öz növlərinizin yaradılması, kart limiti və aylıq gəlir, tərəqqi zolağı və aşma vurğusu ilə kateqoriya büdcələri, həmçinin dilə uyğun, cihazda dəyişdirilə bilən rəqəm, pul, tarix və vaxt formatları.
- **Sürətli axtarış (Spotlight `Ctrl+K` / `/`)**: filtr çipləri ilə (`Alınmayıb`, `Alınıb`, `Kreditdə`, `Nağd`) bütün tablarda ani axtarış.
- **Çoxbuludlu sinxronizasiya (bir aktiv provayder seçimi)**:
  - **Local** - yalnız brauzerdə + `.json` əl ilə eksport/import (import zamanı **Əvəz et / Birləşdir / Ləğv et** soruşulur) və axıllı backup xatırlatması (`Off` / 7 / 14 / 30 gün, standart 14).
  - **GitHub Secret Gist** - 10 MB-dək (`raw_url` fallback), `ETag 304` ilə fon yoxlaması, fotolar URL ilə.
  - **GitLab Private Snippets** - ən çoxu **50 MB**, nativ CORS, fotolar URL ilə.
  - **Dropbox (App Folder)** - **2 GB pulsuz**, OAuth 2.0 PKCE ilə **bir kliklə giriş** və daimi `refresh_token`, üstəgəl cihazdan **birbaşa foto yükləmə** (hər məhsula 3-ə qədər). Öz nüsxələriniz üçün ayarlarda ayrıca **«Öz App Key»** bölməsi var.
- **Təhlükəsiz foto yükləmə (Dropbox + WebP)**: göndərməzdən əvvəl hər şəkil brauzerin nativ dekoderi ilə dekodlanır, təmiz `<canvas>` üzərində yenidən çəkilir (maks. `1280px`, `WebP` sıxılma) - bu ölçünü 5-15 dəfə azaldır, bütün EXIF/GPS metadatasını silir və faylı zərərsizləşdirir. Foto aydın silindikdə, eləcə də zibil qutusu birdəfəlik təmizləndikdə Dropbox-dakı fayllar və boş qovluqlar avtomatik silinir; o vaxta qədər silinmiş kartların, kateqoriyaların və tabların fotoları zibil qutusunda saxlanılır.
- **Tamamlanmış məzmun arxivi**: alınanları kartdaki bir düymə ilə və ya arxiv pəncərəsindən hamısını birdən arxivləşdirin - məzmun iş siyahılarından gizlədilir, amma tabını, kateqoriyasını, kreditini və qrafikini saxlayır, bir kliklə bərpa olunur. Arxiv pəncərəsində yekunlar görünür: say, nağd məbləğ və kreditdəki məzmunun sayı.
- **Zibil qutusu və silmənin geri qaytarılması**: silinən məzmun, kateqoriyalar, tablar və kreditlər əvvəlcə zibil qutusuna düşür - hər varlıq ayrıca qeyddir, bildirişdən və ya zibil qutusu pəncərəsindən bir kliklə bərpa olunur (kateqoriya və tab öz qabığı ilə qayıdır, məzmunu zibil qutusunda qalır və ayrıca bərpa olunur), müddət üzrə avtomatik təmizləmə (7-365 gün, standart 30), Dropbox fotoları yalnız birdəfəlik təmizləmədə silinir.
- **Oflayn rejim (PWA), sürətli əməliyyatlar və link qəbulu**: tətbiq internet olmadan işləyir, əlaqə bərpa olunanda müxtəlif cihazların dəyişikliklərini təkrar olmadan birləşdirir; ikona uzun basıldıqda `New item` və `Search` görünür, sistemin «Paylaş» menyusundan gələn link isə mənbə başlıq ötürübsə, URL və başlıq doldurulmuş formu açır.
- **Paylaşılan siyahı - yalnız oxumaq üçün link**: alətlər panelindən cari tabdan seçilmiş kateqoriya və mövqeləri link kimi göndərin (məlumat `#fragment` içindədir, server onu görmür) və ya `.json` faylı kimi. İstəyə bağlı 8+ simvollu parol məzmunu AES-GCM ilə şifrələyir. Qəbul edən ön izləmə görür, hədəf tabı seçir və müəllif kimi və ya mövcud kateqoriyaya idxal edir. Ötürülür: adlar, qiymətlər, qeydlər, mağazalar, prioritetlər, işarələr və hər mövqe üçün ən çoxu bir https foto. İtirilir: kreditlər, arxiv, alış tarixi, Dropbox fotoları, ayarlar və tətbiqin qalan hissəsi. Linki olan hər kəs siyahını görəcək - parolu ayrıca göndərin.
- **3 interfeys dili (`RU` / `EN` / `AZ`), avto mövzu (`auto` / işıqlı / tünd) və siyahı və ya kartın PDF çapı**: dil və mövzu hər cihazda bir-birindən asılı olmayaraq lokal saxlanılır. İlk açılışda qısa onborinq turu göstərilir.

---

## Ekran görüntüləri

<p align="center">
  <img src="assets/screenshots/01-main-desktop.png" alt="Masaüstündə əsas ekran və xülasə kartları" width="100%">
</p>
<p align="center">
  <img src="assets/screenshots/02-main-mobile.png" alt="Telefonda əsas ekran" width="300">
  <img src="assets/screenshots/03-finance.png" alt="«Maliyyə» popoveri" width="420">
</p>
<p align="center">
  <img src="assets/screenshots/04-credits.png" alt="Kreditlər pəncərəsi" width="420">
  <img src="assets/screenshots/05-subscriptions.png" alt="Abunələr pəncərəsi" width="420">
</p>
<p align="center">
  <img src="assets/screenshots/06-settings-sync-mobile.png" alt="Telefonda sinxronizasiya ayarları" width="300">
</p>

---

## Sinxronizasiya

Eyni anda bir bulud provayderi aktiv olur: Local, GitHub Secret Gist, GitLab Private Snippets və ya Dropbox App Folder. Məlumatlar `localStorage`-da saxlanır və provayder qoşulduqda sizin öz hesabınıza göndərilir.

| Provayder | Pulsuz limit | Nə dəstəkləyir |
| --- | --- | --- |
| Local | yalnız brauzer | `.json` əl ilə eksport/import (import zamanı Əvəz et / Birləşdir / Ləğv et soruşulur), axıllı backup xatırlatması (`Off` / 7 / 14 / 30 gün, standart 14) |
| GitHub Secret Gist | 10 MB-dək | `raw_url` fallback, `ETag 304` ilə fon yoxlaması, fotolar URL ilə |
| GitLab Private Snippets | **50 MB**-dək | nativ CORS, fotolar URL ilə |
| Dropbox App Folder | **2 GB** pulsuz | OAuth 2.0 PKCE ilə bir kliklə giriş və daimi `refresh_token`, cihazdan birbaşa foto yükləmə (hər məhsula 3-ə qədər) |

Tokenlər və OAuth məlumatları brauzeri tərk etmir, yalnız seçdiyiniz provayderin API-sinə sorğular istisnadır.

`localStorage`-ın brauzer tərəfindən təyin olunan ölçü limiti var. O dolduqda tətbiq yaddaşdan işləməyə davam edir və «saxlanıldı» təsdiqi yerinə yaddaş xəbərdarlığı göstərir: hər yazı `js/storage.js` faylındaki `persist()` funksiyasından keçir və o, xətaları interfeysə bildirir.

---

## Öz Dropbox App Key-in qoşulması (öz nüsxələriniz üçün)

Əsas **WM_CHECKLIST** tətbiqində Dropbox girişi artıq qurulub və bir kliklə işləyir. Saytınızı öz domeninizdə yerləşdirirsinizsə:

1. [Dropbox App Console](https://www.dropbox.com/developers/apps) açın → **Create app** → **Scoped access** → **App folder**.
2. **Permissions** tabında işarələyin:
   - `account_info.read`
   - `files.metadata.read`
   - `files.content.read`
   - `files.content.write`
   və **Submit** düyməsini basın.
3. **Settings** tabında **Redirect URIs** sahəsinə URL-inizi əlavə edin və PKCE üçün **Allow public clients** seçimini aktivləşdirin.
4. **App key**-i `js/config.js` faylındaki `DROPBOX_APP_KEY`-ə köçürün (və ya tətbiqdə **Ayarlar → Sinxronizasiya → Dropbox → Öz App Key** bölməsinə daxil edin).

---

## Layihə strukturu

```text
├── index.html          # Əsas tətbiq (PWA)
├── privacy.html        # Məxfilik siyasəti (birbaşa linklər / OAuth)
├── terms.html          # İstifadə şərtləri
├── DONATE.md           # Könüllü dəstək üçün rekvizitlər
├── LICENSE             # Layihə lisenziyası (source-available)
├── AGENTS.md           # AI agentləri üçün qaydalar və kontekst
├── llms.txt            # AI agentləri üçün qısa tətbiq təsviri
├── manifest.json       # PWA manifesti
├── sw.js               # Service Worker (oflayn keş)
├── .gitignore          # İqnor edilən fayllar
├── css/
│   ├── tokens.css      # Palitra, şriftlər və mövzular (dark / light)
│   └── styles.css      # İnterfeys stilləri
├── js/
│   ├── i18n.js         # Lokalizasiya yükləyicisi (locales/*.json)
│   ├── config.js       # Konfiqurasiya, kredit hesablamaları və XSS sanitizasiyası
│   ├── storage.js      # Lokal yaddaş və avtomatik birləşdirmə alqoritmi
│   ├── sync.js         # Çoxprovayderli sinxronizasiya (GitHub / GitLab / Dropbox)
│   ├── share.js        # Paylaşılan siyahı linkləri: snapshot, sıxılma, AES-GCM
│   ├── photos.js       # Müştəri tərəfdə WebP sıxılma, EXIF təmizliyi və Dropbox qovluqlarının təmizliyi
│   ├── render.js       # İnterfeys renderinqi
│   └── app.js          # Tətbiq məntiqi və hadisə işləyiciləri
├── locales/
│   ├── ru.json         # Rus lokalizasiyası
│   ├── en.json         # İngilis lokalizasiyası
│   └── az.json         # Azərbaycan lokalizasiyası
├── rules/              # Agentlər üçün inkişaf qaydaları
├── docs/
│   └── superpowers/    # İdeyalar, spesifikasiyalar və planlar
├── scripts/
│   └── verify.mjs      # JSON və lokalizasiya uyğunluğunun yoxlanması
├── tests/              # node --test vahid testləri
└── assets/
    ├── fonts/          # Lokal Finlandica şrifti
    ├── icons/          # PWA ikonkaları (192×192, 512×512)
    └── screenshots/    # README ekran görüntüləri

.github/
├── FUNDING.yml         # GitHub-da sponsorluq düyməsi
└── workflows/
    └── ci.yml          # CI: testlər və yoxlamalar
```

---

## Lisenziya

Layihə **source-available** şərtləri ilə yayımlanır ([LICENSE](LICENSE)). OSI tərifinə görə açıq mənbəli proqram lisenziyası deyil.

- Tətbiqdən şəxsi, qeyri-kommersiya məqsədləri üçün pulsuz istifadə edə bilərsiniz.
- Kodu şəxsi qeyri-kommersiya istifadəsi üçün dəyişə bilərsiniz.
- Dəyişdirilmiş versiyaları yayımlaya, paylaya və ya ötürə bilməzsiniz.
- İdeyalar, buq hesabatları və pull request-lər orijinal repozitoriyada alqışlanır. Müəllif tərəfindən qəbul edilən dəyişikliklər layihənin bir hissəsi olur.

---

## Əlaqə və dəstək

- İdeya təklif et: [GitHub Discussions](https://github.com/whtmst/checklist/discussions)
- Xəta bildir: [GitHub Issues](https://github.com/whtmst/checklist/issues)
- Layihəni dəstəklə (tamamilə könüllü): [DONATE.md](DONATE.md)

© 2026 [Mikhail Palagin (Wht Mst)](https://whtmst.github.io/)
