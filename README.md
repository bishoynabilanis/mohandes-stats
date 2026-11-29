# أرقام المهندس (mohandes-stats)

لوحة أرقام تعرض كل منصات المهندس في مكان واحد: يوتيوب، فيسبوك، إنستجرام، تيك توك، بنترست، المدونة والموقع.

A free, installable web app (PWA). Egyptian Arabic, right to left, mobile first. No framework, no CDN, no keys or tokens in the app. It only reads `data.json` from the same folder.

## How the numbers work
- `data.json` follows contract version 1 (checked by `validate.js`).
- A number that is not readable yet is `null` with state `waiting` (shown as "مستني الرقم"). It is never shown as 0. A real 0 shows only when the platform itself said 0.
- Every platform card shows when it was read. Data older than 24 hours is marked old.
- The app reloads `data.json` when opened, when the app comes back to the screen, and every 60 seconds while open. Offline it shows the last saved numbers and says so.
- How fresh the numbers are depends only on when `data.json` was last committed.

## Updating the numbers
```
node tools/adapt.js raw.json > data.json
node tests/contract-test.js && node tests/render-test.js && node tests/contrast-test.js
```
`raw.json` is the reach file `{updatedAt, metrics[], youtubeVideos[]}`. The adapter maps it to the contract and refuses a file that breaks it.

## Tests
- `tests/contract-test.js`: contract and adapter (bad modes `CONTRACT_BAD=1..3` must fail).
- `tests/render-test.js`: real render in headless Chrome at 390px (bad modes `RENDER_BAD=1..4` must fail).
- `tests/contrast-test.js`: text 4.5:1 and graphics 3:1 (bad modes `CONTRAST_BAD=1..2` must fail).

## Credits
Font: Noto Kufi Arabic, SIL Open Font License (see `OFL-NotoKufiArabic.txt`).
The two Kufi font files (`4-kufi-regular.woff`, `5-kufi-bold.woff`) are copies of the Noto Kufi Arabic files already used in our work-screen repo. Upstream is https://github.com/notofonts/arabic. The original download link was not recorded.
