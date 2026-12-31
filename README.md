# أرقام المهندس (mohandes-stats)

لوحة أرقام تعرض كل منصات المهندس في مكان واحد: يوتيوب، فيسبوك، إنستجرام، تيك توك، بنترست، المدونة والموقع.

A free, installable web app (PWA). Egyptian Arabic, right to left, mobile first. No framework, no CDN, no keys or tokens in the app. It only reads `data.json` from the same folder.

## How the numbers work
- `data.json` follows contract version 1 (checked by `validate.js`).
- A number that is not readable yet is `null` with state `waiting` (shown as "مستني الرقم"). It is never shown as 0. A real 0 shows only when the platform itself said 0.
- Every platform card shows when it was read. Data older than 24 hours is marked old.
- The app reloads `data.json` when opened, when the app comes back to the screen, and every 60 seconds while open. Offline it shows the last saved numbers and says so.
- How fresh the numbers are depends only on when `data.json` was last committed.

## Updating the numbers (automatic)
Two input files, one output:
- `public.json`: read every hour by a free GitHub Action (`.github/workflows/refresh.yml`, `tools/fetch-public.js`) from public pages only, with no login and no key. A source that fails keeps its last values (older read time, never 0).
- `owner.json`: numbers entered by the owner (Facebook, Instagram, Studio, Blogger views, site). Updated by a commit, which also triggers the Action.
- `data.json`: built by `tools/build.js`. A fresh owner value (under 48 hours old) always wins over a public one. A public value fills a gap, or replaces an owner value older than 48 hours when it is newer. The build refuses a file that breaks the contract, a public value outside the allowed list or not marked public, a jump above 3x on a number of 50 or more, and a time going backwards. When it refuses, the last good `data.json` stays and the run shows red.
- The Action may commit only `public.json` and `data.json`. It uses the built-in GitHub token and no stored secret.

By hand: `node tools/build.js` (after editing `owner.json`), and for a raw reach file `node tools/adapt.js raw.json > owner.json`.

## Tests
- `tests/contract-test.js`: contract and adapter (bad modes `CONTRACT_BAD=1..3` must fail).
- `tests/refresh-test.js`: merge rules, guards, reader parsing and the workflow path guard (bad modes `REFRESH_BAD=1..15` must fail).
- `tests/render-test.js`: real render in headless Chrome at 390px (bad modes `RENDER_BAD=1..4` must fail).
- `tests/contrast-test.js`: text 4.5:1 and graphics 3:1 (bad modes `CONTRAST_BAD=1..2` must fail).
- `tests/gap-test.js`: the two-platform gap card (which two, the real difference, the 7-reading change, and every case where it refuses a trend) (bad modes `GAP_BAD=1..6` must fail).
- `tests/gap-browser-test.js`: the same card in real headless Chrome at 390px — two sides, the gap, both reading times, hidden when only one platform has a reading, no closing/opening claim from an old reading, no sideways scroll and no text under 14px (bad modes `GAP_BROWSER_BAD=1..2` must fail).
- `tests/histo-test.js`: the daily gain histogram — which gains land in which bucket, a day with no reading skipped (never a zero), a drop counted apart, and the 14-day minimum before it draws (bad modes `HISTO_BAD=1..6` must fail).
- `tests/timeline-test.js`: the video timeline — each video's first-week gain, a video with too few in-week readings counted as missing data (never zero), the 3-video minimum, and publish order (bad modes `TL_BAD=1..6` must fail).
- `tests/weekday-unread-test.js`: نفس اليوم من الأسبوع اللي فات (المقارنة بتبقى على ٧ أيام بالظبط، واليوم الناقص «مفيش قراءة» مش صفر) وفيديوهات مالهاش قراءة (العدد الكلي، واللي ليه قراءة مش في القايمة، ومفيش أي حساب ربح أو خسارة) (bad modes `WU_BAD=1..3` must fail).
- `tests/vanish-test.js`: الفيديو اللي اختفى من القايمة — the strict rule (missing from the latest two readings and present in an earlier one), one reading only is not a disappearance, a repeated date is one reading, and the order by last seen (bad modes `VN_BAD=1..5` must fail).
- `tests/titlechange-test.js`: العنوان اتغيّر؟ — التغيير الحقيقي بين قراءتين بعنوان، العنوان الفاضي مش تغيير، الفيديو اللي غاب قراءة بيتقارن بآخر عنوان ليه، والأحدث الأول (bad modes `TC_BAD=1..5` must fail).
- `tests/titlehealth-browser-test.js` (يتخطاه الـworkflow زي باقي متصفحات كروم): العنوان اتغيّر؟ + الملف سليم؟ في كروم بعرض 390 — التغيير الحقيقي بعنوانه القديم وتاريخي القراءتين، اليوم المتكرر مسمّى، الحالة النضيفة بتقول «مفيش تغيير» و«الملف سليم»، مفيش سكرول أفقي ولا خط أصغر من 14 وملف القراءات لو وصل شكله مش مطابق الكارت بيقول كده بدل ما يختفي، والعنوان الطويل بيلتف على كذا سطر ومبيتقصّش (bad modes `TH_BAD=1..7` must fail).
- `tests/health-test.js`: الملف سليم؟ — اليوم المتكرر، الترتيب المقلوب، التاريخ في المستقبل، اليوم اللي مالوش أرقام منصات، وقراءة الفيديو اللي مش رقم (bad modes `HL_BAD=1..5` must fail).
- `tests/weekline-test.js`: الأسبوع ده في سطر — the real seven-day window and its two dates, a shorter window named by its real length, one-sided videos and missing counts left out, and the newest video from publish dates (bad modes `WL_BAD=1..5` must fail).
- `tests/wow-test.js`: المنصة دي أحسن من الأسبوع اللي فات — the real week (7 days, or 6 when that is the closest), the 14-point floor, an 8-9 day gap refused as a delta, a missing reading never read as zero, and a fall reported as a negative (bad modes `WOW_BAD=1..4` must fail).
- `tests/vdetail-test.js`: صفحة الفيديو الواحدة — every stored reading of one video, the gain between consecutive ones, the share of the week's gains counting only the videos that grew, one reading with no invented zero, and an unmeasured video waiting (bad modes `VD_BAD=1..4` must fail).
- `tests/cards-browser-test.js`: both cards in real headless Chrome at 390px — the real numbers, the bar order, the early state before enough days or videos, no sideways scroll and no text under 14px (bad modes `CARDS_BAD=1..3` must fail).

## Credits
Font: Noto Kufi Arabic, SIL Open Font License (see `OFL-NotoKufiArabic.txt`).
The two Kufi font files (`4-kufi-regular.woff`, `5-kufi-bold.woff`) are copies of the Noto Kufi Arabic files already used in our work-screen repo. Upstream is https://github.com/notofonts/arabic. The original download link was not recorded.
