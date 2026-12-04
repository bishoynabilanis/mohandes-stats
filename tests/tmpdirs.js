'use strict';
/* Chrome profile folders for the tests. Every folder made here is removed when the run ends (normal exit, process.exit, Ctrl-C or kill), so repeated runs do not fill the disk (each leaked folder is 50-200 MB). */
var fs = require('fs'), made = [];
function sweep() { made.forEach(function (d) { try { fs.rmSync(d, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 }); } catch (e) { /* already gone */ } }); made = []; }
process.on('exit', sweep);
['SIGINT', 'SIGTERM'].forEach(function (s) { process.on(s, function () { sweep(); process.exit(1); }); });
module.exports = { mk: function (prefix) { var d = fs.mkdtempSync(prefix); made.push(d); return d; }, sweep: sweep };
