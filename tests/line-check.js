// Checks that a refactor moved code without changing it.
// Usage: node tests/line-check.js <old index.html> <new folder>
// Collects every CSS and JavaScript line of the old single-file app and of the new
// split app, and reports any line that is missing, added or present a different
// number of times. File header comments added by the split are ignored.
const fs = require('fs'), path = require('path');
const [oldFile, newDir] = process.argv.slice(2);

function parts(html, dir) {
  const css = [], js = [];
  for (const m of html.matchAll(/<style>\n([\s\S]*?)\n<\/style>/g)) css.push(...m[1].split('\n'));
  for (const m of html.matchAll(/<script>\n([\s\S]*?)\n<\/script>/g)) js.push(...m[1].split('\n'));
  if (dir) {
    for (const m of html.matchAll(/<link rel="stylesheet" href="([^":]+)">/g)) css.push(...fs.readFileSync(path.join(dir, m[1]), 'utf8').replace(/\n$/, '').split('\n').slice(1));
    for (const m of html.matchAll(/<script src="([^"]+)"><\/script>/g)) js.push(...fs.readFileSync(path.join(dir, m[1]), 'utf8').replace(/\n$/, '').split('\n').slice(1));
  }
  return { css, js: js.filter(l => !/^\/\/ ---- [a-z]+\/[\w-]+\.js: /.test(l)) };
}
const count = a => a.reduce((m, l) => m.set(l, (m.get(l) || 0) + 1), new Map());
function diff(a, b) {
  const A = count(a), B = count(b), out = [];
  for (const [l, n] of A) if ((B.get(l) || 0) !== n) out.push(['only before', n - (B.get(l) || 0), l]);
  for (const [l, n] of B) if ((A.get(l) || 0) < n) out.push(['only after', n - (A.get(l) || 0), l]);
  return out;
}
const before = parts(fs.readFileSync(oldFile, 'utf8')), after = parts(fs.readFileSync(path.join(newDir, 'index.html'), 'utf8'), newDir);
let n = 0;
for (const k of ['css', 'js']) {
  const d = diff(before[k], after[k]);
  console.log(k.toUpperCase() + ': ' + before[k].length + ' lines before, ' + after[k].length + ' after, ' + d.length + ' differing');
  d.forEach(([w, c, l]) => { n++; console.log('  ' + w + (c > 1 ? ' x' + c : '') + ': ' + (l.length > 160 ? l.slice(0, 160) + '…' : l)) });
}
process.exit(n ? 1 : 0);
