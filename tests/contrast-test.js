/* Colour contrast test (text 4.5:1, graphics 3:1). Run: node tests/contrast-test.js   (CONTRAST_BAD=1 must FAIL) */
'use strict';
var fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), fails = 0, n = 0;
var css = fs.readFileSync(path.join(root, 'style.css'), 'utf8'), app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
if (process.env.CONTRAST_BAD === '1') { css = css.replace('--mut: #a9b8d0', '--mut: #5a6b85'); }
if (process.env.CONTRAST_BAD === '2') { css = css.replace('--wait: #fbbf24', '--wait: #7a5a10'); }
function chk(c, m) { n++; if (!c) { fails++; console.log('FAIL: ' + m); } }
var v = {}; css.replace(/--([a-z0-9]+):\s*(#[0-9a-fA-F]{6})/g, function (m, k, c) { v[k] = c; return m; });
function lum(h) { var c = [1, 3, 5].map(function (i) { var x = parseInt(h.substr(i, 2), 16) / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }
function ratio(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
['card', 'card2', 'bg'].forEach(function (bg) {
  ['ink', 'mut', 'ok', 'wait', 'off', 'old', 'cyan'].forEach(function (fg) { var r = ratio(v[fg], v[bg]); chk(r >= 4.5, 'text --' + fg + ' on --' + bg + ' is ' + r.toFixed(2) + ' (needs 4.5)'); });
});
var acc = {}; (/ACCENT = \{([^}]*)\}/.exec(app) || ['', ''])[1].replace(/(\w+): '(#[0-9a-fA-F]{6})'/g, function (m, k, c) { acc[k] = c; return m; });
chk(Object.keys(acc).length === 8, 'eight platform accents found');
Object.keys(acc).forEach(function (k) { var r = ratio('#07101f', acc[k]); chk(r >= 4.5, 'monogram text on ' + k + ' accent is ' + r.toFixed(2)); var g = ratio(acc[k], v.card); chk(g >= 3, 'accent bar ' + k + ' against card is ' + g.toFixed(2) + ' (graphic needs 3)'); });
chk(ratio('#ff8a50', v.card) >= 3 && ratio(v.orange, '#0a1427') >= 3, 'bar fill against its track is 3:1 or better');
chk(ratio(v.cyan, '#0a1427') >= 3, 'goal bar fill against its track is 3:1 or better');
console.log(fails ? 'contrast-test FAIL ' + fails + ' of ' + n : 'contrast-test PASS ' + n + ' checks'); process.exit(fails ? 1 : 0);
