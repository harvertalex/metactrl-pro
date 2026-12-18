# MetaCtrl PRO — Контекст проекта

## Что это

JS bookmarklet для Facebook Ads Manager — автоматизация правил паузирования/включения кампаний, column presets, аналитика, inspector. Генерирует FB API v23.0 autorules через adrules_library.

**Статус:** Production  
**Live (primary):** https://harvertalex.github.io/metactrl-pro/  
**Live (backup):** http://94.130.220.232/metactrl/

---

## Где живёт проект

| Место | Адрес | Назначение |
|-------|-------|-----------|
| **GitHub** | https://github.com/harvertalex/metactrl-pro | Source of truth, git history |
| **GitHub Pages** | https://harvertalex.github.io/metactrl-pro/ | Primary хостинг (HTTPS, CDN) |
| **Локально** | `c:/Users/vert/claude-workspace/code/metactrl-pro/` | Разработка |
| **Сервер backup** | `http://94.130.220.232/metactrl/` | Fallback, CAPI Server 1 |

**Remote:** `https://github.com/harvertalex/metactrl-pro.git`  
**Branch:** `main` — GitHub Pages деплоит автоматически при каждом пуше

---

## Сервер (backup)

| Параметр | Значение |
|----------|----------|
| **IP** | `94.130.220.232` (CAPI Server 1) |
| **SSH ключ** | `~/.ssh/capi-server1` |
| **Web root** | `/var/www/html/metactrl/` |
| **URL mapping** | Apache default DocumentRoot `/var/www/html/` → URL `/metactrl/` |
| **Web server** | Apache2 (общий с CAPI Panel — НЕ трогать VirtualHost) |

```bash
ssh -i ~/.ssh/capi-server1 root@94.130.220.232
ssh -i ~/.ssh/capi-server1 root@94.130.220.232 "ls -lah /var/www/html/metactrl/"
ssh -i ~/.ssh/capi-server1 root@94.130.220.232 "tail -f /var/log/apache2/error.log"
```

⚠️ **На сервере живёт CAPI Panel** — `deploy.ts` НЕ должен трогать Apache config/VirtualHost/PHP install, только заливать `install-page.html` + `index.html` в `/var/www/html/metactrl/`.

---

## Рабочий процесс разработки → деплой

### 1. Изменения в коде (bookmarklet.js)

```bash
# Отредактировать код
code/metactrl-pro/bookmarklet.js

# Тестировать локально в браузере через index.html
```

### 2. Регенерация Base64 (обязательно перед деплоем)

Bookmarklet работает как B64-кодированная строка. B64 живёт в **одном файле** — `install-page.html`. ⚠️ `index.html` теперь = **hub-витрина** (карточки на 3 инструмента), B64 в нём нет — не писать туда.

```bash
cd code/metactrl-pro && node -e "
const fs = require('fs');
const code = fs.readFileSync('bookmarklet.js', 'utf8');
const b64 = Buffer.from(code, 'utf8').toString('base64');
const tag = \"var B64 = '\" + b64 + \"'\";
['install-page.html'].forEach(f => {
  fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(/var B64 = '[^']*'/, tag), 'utf8');
});
console.log('B64 updated, length:', b64.length);
"
```

**MetaLaunch PRO** — отдельный бакмарклет (`launcher.js` → `install-launcher.html`), регенится и версионируется ОДНИМ скриптом:

```bash
cd code/metactrl-pro && node regen-launcher.mjs
```

**MetaWatch PRO** — вотчдог-бакмарклет (`watchdog.js` → `install-watch.html`), та же схема:

```bash
cd code/metactrl-pro && node regen-watch.mjs
```

Source of truth версии = баннер в шапке `watchdog.js` (`MetaWatch PRO vX.Y.Z — Bookmarklet`); drift-чек по `const VERSION`. Бампать версию в двух местах `watchdog.js` — шапка + константа.

Source of truth версии = баннер в шапке `launcher.js` (`MetaLaunch PRO vX.Y.Z — Bookmarklet`). Скрипт: (1) регенит B64, (2) стемпит эту версию во все вывески `install-launcher.html` (badge + footer), (3) sanity-чек на дрейф с in-panel заголовком (`>FB LAUNCHER // vX.Y.Z<`). **Версию бампаешь ТОЛЬКО в двух местах `launcher.js` — шапка + заголовок — остальное синхронится само.** `deploy.bat regen` дёргает и MetaCtrl, и этот скрипт.

### 3. Пуш на GitHub → GitHub Pages (primary)

```bash
cd code/metactrl-pro
git add bookmarklet.js install-page.html index.html
git commit -m "Update bookmarklet: [описание]"
git push
# GitHub Pages задеплоит за 1-2 минуты автоматически
```

### 4. Опционально: обновить backup сервер

```bash
cd code/metactrl-pro && bun deploy.ts
```

### 5. Проверка

```bash
curl -s -o /dev/null -w "%{http_code}" https://harvertalex.github.io/metactrl-pro/
# 200 = OK
```

---

## Структура проекта

```
code/metactrl-pro/
├── CLAUDE.md                  ← этот файл (контекст проекта)
├── index.html                 ← HUB-витрина (карточки на 3 инструмента, без B64)
├── bookmarklet.js             ← MetaCtrl PRO — основной код (3100+ строк)
├── install-page.html          ← MetaCtrl PRO — страница установки (содержит B64)
├── loader.html                ← MetaCtrl PRO — auto-update loader (не на хабе, untracked)
├── launcher.js                ← MetaLaunch PRO — код
├── install-launcher.html      ← MetaLaunch PRO — страница установки (содержит B64)
├── regen-launcher.mjs         ← MetaLaunch PRO — регенератор B64 + version-stamp
├── watchdog.js                ← MetaWatch PRO — вотчдог: сценарии OBSERVE/ARMED, тик, журнал, TG
├── install-watch.html         ← MetaWatch PRO — страница установки (содержит B64)
├── regen-watch.mjs            ← MetaWatch PRO — регенератор B64 + version-stamp
├── switchboard.js             ← FB Switchboard — код (статусы + пауза/старт по кампаниям/адсетам/объявлениям)
├── install-switchboard.html   ← FB Switchboard — страница установки (содержит B64)
├── regen-switchboard.mjs      ← FB Switchboard — регенератор B64 + version-stamp
├── creative-uploader/         ← Creative Uploader — отдельный инструмент (заливка + JSON-хеши)
│   ├── index.html             ←   страница установки (содержит B64)
│   ├── bookmarklet.js         ←   код
│   └── build.js               ←   сборка index.html из bookmarklet.js
├── deploy.ts                  ← Деплой на CAPI Server 1: hub + все страницы + creative-uploader/
├── deploy-check.ts            ← Проверка SSH доступа и структуры сервера
└── README.md                  ← документация для пользователей
```

**Страницы (одинаковы на GitHub Pages и backup):**

| URL | Что |
|-----|-----|
| `/` (`index.html`) | Hub — витрина инструментов |
| `/install-page.html` | MetaCtrl PRO (установка) |
| `/install-launcher.html` | MetaLaunch PRO (установка) |
| `/install-watch.html` | MetaWatch PRO (установка) |
| `/install-switchboard.html` | FB Switchboard (установка) |
| `/creative-uploader/` | Creative Uploader (установка) |

---

## FB API Ограничения (ВАЖНО!)

### Заблокированные поля на ADSET/AD уровне (FB API error #CBO)

Эти поля работают только на CAMPAIGN level:

- `cost_per_link_click`
- `cost_per_lead_fb`
- `cost_per_purchase_fb`
- `cost_per_complete_registration_fb`
- `website_purchase_roas`
- `ctr`
- `frequency`

**Если используешь эти поля на ADSET/AD**, правила будут пропущены с логом `⚠️ skip`.

### Разрешённые поля на всех уровнях

- `spent` (спенд)
- `link_click` (счётчик кликов)
- `impressions` (показы)
- `offsite_conversion.fb_pixel_*` (conversions)
- `name` (имя сущности)
- `time_preset` (TODAY, LAST_7D и т.д.)

---

## Rate Limiting (FB API)

При создании правил API может отвергнуть запрос с ошибкой `code: 17` ("User request limit").

**Конфиг в bookmarklet.js:**

```javascript
CONFIG.RATE_MS = 3000;              // пауза между каждым rule POST (3 сек)
CONFIG.ACCOUNT_PAUSE_MS = 8000;     // пауза между аккаунтами (8 сек)
CONFIG.BACKOFF_BASE_MS = 20000;     // экспоненциальный backoff (20 сек)
CONFIG.MAX_RETRIES = 5;             // макс 5 попыток перед сдачей
```

Если кажется что правила создаются слишком медленно, можно снизить RATE_MS, но риск превышить лимит выше.

---

## Правила генератора (runGenerator)

**Все правила в bookmarklet.js ~строки 1100–1586.**

### PAUSE правила (отключение)

Используют свободные поля (spent, link_click, impressions):

- **TurnOff Without Clicks** — 0 кликов + спенд ≥ maxCPC × 2
- **TurnOff Expensive CPC** — CPC > max + спенд ≥ maxCPC × 2
- **TurnOff Without Leads** — 3+ клика + спенд ≥ maxLeadCost × 1.5
- **TurnOff Expensive Leads** — CPL > max + спенд ≥ maxLeadCost × 1.5
- **TurnOff Without Registrations** — 3+ клика + 2+ лида + спенд ≥ maxCPARegistration × 1.5
- **TurnOff Expensive Registrations** — CPA > max (2+ рег)
- **TurnOff Without Purchases** — спенд ≥ maxDepositCost, 0 purchases
- **TurnOff Expensive Purchases** — CPP > max + ROAS < min + спенд проверен
- **CTR Guard** — низкий CTR + спенд (CAMPAIGN only)
- **Frequency Burn** — частота > max + спенд (CAMPAIGN only)
- **Impressions Guard** — много имп + 0 conversions
- **Daily Budget Exhaustion** — спенд исчерпал дневной бюджет

### UNPAUSE правила (включение)

- **TurnOn If Clicks Present** — клики есть + CPC ok + спенд ≥ maxCPC × 2
- **TurnOn If Leads Present** — лид есть + CPL ok (CAMPAIGN only)
- **TurnOn If Registrations Present** — рег есть + CPA ok (CAMPAIGN only)
- **TurnOn If Purchases Present** — purchase есть + CPP ok (CAMPAIGN only)
- **TurnOn If Cheap Lead/Registration/Purchase** — цена ниже на recoveryMult % (CAMPAIGN only)

### Schedule правила

- **TurnOn/Off by Name at Time** — включить/отключить по названию в конкретное время
- **ROAS: Boost/Cut budget if...** — изменить бюджет если ROAS выше/ниже

---

## 🎯 Targeting — ограничения уровня кабинета (с 21.10.2026, v25.14)

Вкладка после «🔎 Accounts». Пишет `act_X/account_controls` (AdAccountBusinessConstraints): мин. возраст,
гео, исключённые гео, исключённые плейсменты — FB применяет их ко **всем** кампаниям каба, включая запущенные.
Идея из [FBTargetingManager](https://github.com/dvygolov/FBTargetingManager) (Yellow Web, `UNLICENSED` —
код не брали, реализация своя: `mountTargeting` + хелперы `tg*` в `bookmarklet.js`).

| Что | Как устроено |
|---|---|
| Чтение | `me/adaccounts` → Batch API по 50 кабов `GET act_X/account_controls` (без `fields` — так отдаёт всё, вкл. недокументированный `is_age_restriction_enabled`). Ленивое: сеть только при первом открытии вкладки |
| Запись | Batch по 50 `POST act_X/account_controls`: текущее состояние + правки формы (нетронутое уходит как было). Тело: `audience_controls`, `placement_controls`, `is_age_restriction_enabled`, `is_gender_exclusion_enabled` |
| Batch упал | `S.noBatch` → дальше поштучно через `API.get/post` |
| Гео | страна `US`, регион — числовой key FB (`533` или `CA:533` = Онтарио). Исключение гео: добавить / заменить / снять |
| Плейсменты | AN, AN-R, AN-IS (`audience_network_instream_video` — есть в доке FB, нет у FBTM), MP, RHC. Справка FB местами пишет `facebook_rhc` — читаем как алиас |
| Защиты | каб с непрочитанным состоянием не пишется (запись вслепую затёрла бы его ограничения — у FBTM эта дыра есть); `confirm()` со сводкой; после записи перечитывает и сверяет — «FB ответил ok, но не поставил X» уходит в журнал и статус «⚠ частично» |

POST создаёт новый объект ограничений целиком (update/delete на ноде FB нет), поэтому «снять» = отправить
состояние без поля. Как FB ведёт себя на снятии исключённых гео — проверено только на заглушке; сверка после
записи покажет, если не снялось.

Тест: `bun code/metactrl-pro/_visual-test/test-targeting.ts` — заглушка Graph с памятью (`harness-targeting.html`):
5 кабов, каб без доступа, каб где FB «теряет» исключение гео, отключённый каб; 14 проверок + скрины `tgt-*.png`.

**Первая вкладка при открытии панели — 🔎 Accounts** (с v25.14; была Autorules) — `boot()` → `ui.setTab('insp')`.

## Оформление — тема TradingView (с 06.09.2026)

MetaCtrl PRO (v25.1) и MetaLaunch PRO (v0.28.0) больше не держат собственную
палитру. Цвета приходят из общего источника `code/shared/theme/theme.ts` — того
же, что красит лабу ARIA и деки-стратегии. Прежний cyberpunk-HUD снят целиком:
glow-тени, dot-grid на фоне, скан-линии журнала, corner-brackets, uppercase с
разрядкой, бирюзовая база `#04141a`.

**Где живёт словарь.** Букмарклет — самодостаточный B64-blob, `import` в нём не
работает, поэтому токены **вшиты строкой** в блок стилей панели:

| Инструмент | Блоки со словарём |
|---|---|
| MetaLaunch | `launcher.js` → `injectStyles()` (один блок) |
| MetaCtrl | `bookmarklet.js` → `#ar-styles` (панель) **и** `#fbi-style` (Inspector) — ДВА места |

**Как поменять цвет** (правка руками в букмарклете разъедется с лабой):

```bash
# 1. правишь DARK/LIGHT/VERTICALS в code/shared/theme/theme.ts
bun code/shared/theme/theme-cli.ts emit          # соберёт dist/tv-bookmarklet.js
# 2. копируешь TV_TOKENS_BODY оттуда в блоки стилей (у MetaCtrl — в оба)
node regen-launcher.mjs                          # MetaLaunch
# MetaCtrl — регенерация B64 в install-page.html (см. раздел выше)
```

Правила в CSS цвета **не хардкодят** — только `var(--*)`. Если добавляешь стиль
с сырым hex, ты выключаешь связь с темой: бери токен.

**Старые имена оставлены алиасами** (`--surf`, `--card`, `--bdr`, `--txt`,
`--muted`, `--acc`, `--cyan`): на них завязаны inline-стили в разметке, и
вырезать их значит править сотню мест ради чистоты словаря.

**Визуальная приёмка обязательна** — правка на сотни мест вслепую не проверяема:

```bash
bun code/metactrl-pro/_visual-test/shot.ts           # MetaCtrl → panel-top/bottom.png
bun code/metactrl-pro/_visual-test/shot-launcher.ts  # MetaLaunch → launcher-top/bottom.png
```

Оба рендерят панель в headless Chrome без FB (stub-токен, заглушённый fetch),
печатают раскладку и JS-ошибки. Скрин ловит то, чего в коде не видно: так
всплыли залитая красным карточка обязательного поля, белые `input[type=number]`
и оставшиеся HUD-надписи.

⚠️ `watchdog.js` (MetaWatch) и `switchboard.js` **на тему не переведены** — они
всё ещё в HUD-языке и выбиваются из остальных двух.

## Примечания по кодированию

- **Язык:** JavaScript (ES6+)
- **Стиль:** Компактный, без излишних комментариев
- **Переиспользование:** ssh-client модуль для деплоя
- **Тестирование:** Локально в браузере через install-page.html перед деплоем

---

## Чек-лист перед деплоем

- [ ] Отредактирован bookmarklet.js
- [ ] Регенерирован B64 в install-page.html (`node -e "..."`)
- [ ] Локально тестирована новая версия
- [ ] Запущен `bun deploy.ts`
- [ ] Проверена доступность http://94.130.220.232/metactrl/install-page.html
- [ ] Проверена доступность https://harvertalex.github.io/metactrl-pro/

---

## Полезные команды

```bash
# Деплой + проверка
cd code/metactrl-pro && bun deploy.ts && echo "✅ Deploy complete"

# Регенерация B64 + деплой (один шаг)
cd code/metactrl-pro && \
  node -e "const fs = require('fs'); const code = fs.readFileSync('bookmarklet.js', 'utf8'); const b64 = Buffer.from(code, 'utf8').toString('base64'); const html = fs.readFileSync('install-page.html', 'utf8'); fs.writeFileSync('install-page.html', html.replace(/var B64 = '[^']*'/, \"var B64 = '\" + b64 + \"'\"), 'utf8'); console.log('B64 updated');" && \
  bun deploy.ts

# Проверка что файлы на сервере
ssh -i ~/.ssh/capi-server1 root@94.130.220.232 "ls -lah /var/www/html/metactrl/"

# Размер B64 в текущей версии
grep -o "var B64 = '[^']*'" code/metactrl-pro/install-page.html | wc -c
```

---

## История версий

| Версия | Дата | Что изменилось |
|--------|------|----------------|
| 1.0 | 2026-04-08 | Первичный деплой на tessa-bot. Авторулы, column presets, analytics, inspector. B64: 220552 |
| | | Улучшены правила на клики: спенд × 2. Улучшены правила на лиды/регистрации: спенд × 1.5 |
| 25.14 | 2026-10-21 | Вкладка 🎯 Targeting (account_controls по многим кабам через Batch); панель открывается на 🔎 Accounts |
| 25.15 | 2026-10-21 | MetaCtrl: Graph v23.0 → v25.0 (Marketing API v23 истекла 09.06, v24 — 06.10; FB и так исполнял наши вызовы на живой версии) |
| 25.17 | 2026-12-16 | MetaCtrl: Ops → 🔗 BM Link — пакетная привязка кабов к БМ (`business/objects/add/connections`, только на business.facebook.com). Тест `_visual-test/test-bm-link.ts`; на живом БМ не проверено |
| 25.18 | 2026-12-16 | MetaCtrl: Ops → 💳 Add Card — `useBillingAddCreditCardMutation` через `token_proxy.php`, один каб за раз; карта только в памяти; `doc_id` берётся из модулей страницы, иначе зашитый 2022 г. Тест `_visual-test/test-add-card.ts`; на живом кабе не проверено |
| 25.19 | 2026-12-16 | MetaCtrl: в Ops → BM Link и Add Card кабы выбираются из выпадающего списка (`/me/adaccounts`, поиск; в BM Link галочки). Поле ID осталось. Без `__accessToken` все инструменты Ops берут токен из bootloader; перерисовка вкладки держит фокус. Тест `_visual-test/test-account-picker.ts` |
| 25.20 | 2026-12-18 | MetaCtrl: правки по разбору для статьи базы знаний CRM. Overview — спенд/баланс/кап по валютам (раньше $+€+₴ одной цифрой), полоса капа на валюту. Зомби — любая конверсия (лид/рег/покупка, web+app), окно = последние N дней через `insights.time_range` (у lifetime `date_stop` = сегодня, старая проверка в живом FB не срабатывала), суммы в валюте каба, `confirm()` на Pause All. Manager — `confirm()` перед «Delete existing rules before import». Одна кнопка «🎰 Gambl» (+3 и −7 были одинаковые: часы — по поясу каба). Подсказки CPM Guard и ROAS сверены с кодом. Стенд: `tmp/holymoly/kb-metactrl-2026-12-18/shoot.ts zcheck` / `icheck` |
| ML 0.32.0 | 2026-10-21 | MetaLaunch: Graph v26.0; ABO шлёт `is_adset_budget_sharing_enabled=false` (без него с v24 — ошибка 100/4834011, проверено validate_only на v23–v26); исправлены ключи штатов US (были сдвинуты на +3/+4); антидубль на любом потерянном ответе; деньги в минорных единицах валюты каба; статусы видео — Batch вместо `?ids=`; IG-поиск и PBIA-фолбэк без гонок и без привязки к языку FB |
| 25.16 | 2026-11-12 | MetaCtrl: 🔑 блок «CAPI token — Events Manager» во вкладке Pixel Manager (single + bulk) и прямо на странице Events Manager без Ads-токена: достаёт сессионный токен `EAA…ZDZD` из HTML страницы пикселя (приём Yellow Web, t.me/yellow_web/3762), маска, Copy / Copy all, Check (debug_token + чтение пикселя без cookies); токен не хранится и не логируется. Фикс: Bulk mode падал с ReferenceError ACC_STATUS. Тест: `bun code/metactrl-pro/_visual-test/test-emtoken.ts` (заглушка FB — живой выдачи токена не проверяли) |
| ML 0.33.0 | 2026-11-18 | MetaLaunch: 🌐 залив по языкам (Multi-Language Ads) — шаг 6.1: одно объявление на адсет, на язык своё видео + title + body (выпадашки язык/видео), один `default`; ссылка/кнопка/URL-теги общие. Креатив = `asset_feed_spec` + `optimization_type: LANGUAGE`, метки `adlabels`, правило `asset_customization_rules` на язык (`customization_spec.locales`). Список языков живьём из `/search?type=adlocale&locale=en_US` (92 шт., ключи не хардкодим: Portuguese (Brazil)=16, Portugal=31, All=1005). Проверено `validate_only`: ✓ видео на язык / одно видео на 2 языка / без title / 5 языков / «All»; ✗ без `is_default` (100/2490266), ✗ якорь `video_data` в `object_story_spec` (100/1443048). Только видео. Тест: `_visual-test/test-launch-lang.ts` (34 проверки), снимок `shot-lang.ts` |
| ML 0.33.1 | 2026-11-18 | MetaLaunch: таблица языков (6.1) сохраняется в пресеты (ручные и авто): режим, имя объявления, язык, title, body, default, video ID + `videoName` (имя файла). Загрузка пресета возвращает таблицу и включает режим; пресет без языков режим ВЫКЛЮЧАЕТ (иначе языки прошлого пресета уйдут в обычный залив). Загрузки видео при загрузке пресета сбрасываются → после новой загрузки строки сами берут свежий ID по имени файла; ID, вставленные руками, не трогаются. В списке пресетов метка 🌐. Тест: `_visual-test/test-launch-lang-preset.ts` (27 проверок) |
| ML 0.34.0 | 2026-11-18 | MetaLaunch: (1) Instagram — галка «FB-only» действует ТОЛЬКО при убранном Instagram в плейсментах (page_id без личности + Instagram в плейсментах = `#100/1772103` «выберите аккаунт Instagram или Страницу Facebook», залив падал на каждом объявлении); в пресетах галка больше не хранится и не восстанавливается; 1772103 распознаётся по subcode → каб останавливается без пустых адсетов, в ленте — что делать (роль ADVERTISER на странице / IG ID в шаге 3 / убрать Instagram из плейсментов). (2) «Ads per ad set — copies»: каждый креатив × N в адсет (1 видео × 5 = 1-1-5), имена `-1…-N`, копии делят один креатив, макс. 50 в адсете, в пресетах; только ads-mode. (3) Ссылка на язык: поле в каждой строке 6.1 (пусто = общая, токены работают), языки на одной ссылке делят запись `link_urls`; `link` в JSON креативов. Тест: `_visual-test/test-launch-v34.ts` (33 проверки, стенд с 1772103); `link_urls` с несколькими записями на живом API НЕ проверялся (токена баера нет) |
| ML 0.35.0 | 2026-11-18 | MetaLaunch: первый залив на новой странице/кабе, где IG взять неоткуда (нет роли на странице, нет истории). FB отвечает 1772103 на создание объявления → лаунчер сам переводит адсет на плейсменты Facebook (`POST /<adset>` targeting: Instagram снят, остальное как было; авто-плейсменты → facebook+audience_network+messenger), повторяет объявление, следующие адсеты кабa рождаются без Instagram — залив проходит. В конце окно «📷 Instagram не прикреплён — поставь руками» (по кабам: что случилось, почему «первый залив с этой страницей на кабе», что делать: Placements → включить Instagram; Identity → «Use Facebook Page» → Publish; следующий залив возьмёт IG из истории каба). Окно — `state.igModal`, внутри панели (render() не стирает), «Скопировать». Галка «Нет IG и FB отказал → залить на плейсменты Facebook» в шаге 3, по умолчанию ВКЛ; снята — стоп каба как в 0.34. Тест: `test-launch-v34.ts` 46 проверок; отказ FB в стенде моделируется на создании объявления в адсете с Instagram (на живом API поведение при `use_page_actor_override` и сам патч адсета не проверялись) |

> ⚠️ **Корневой `GET /?ids=` у FB падает на ВСЕХ версиях с 27.10.2026** (Graph v26 changelog). В букмарклетах его больше нет — несколько объектов читать только через Batch API.

## Связано

- [[project_fb_oauth_server]] — fb-oauth — OAuth-сервер для делегированного доступа партнёров к FB Marketing API. Development Mode app, до 25 testers. Деплой на Tessa.
- [[agents-registry]] — Реестр проектов и структура репозитория
