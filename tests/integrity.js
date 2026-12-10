// Stage 3 tests: data integrity, mode handling, provenance, freshness and failure visibility.
// All Live and Replay tests use the mock Alpaca in lib.js. They prove the app's handling of provider
// answers and failures; they do not prove how the real Alpaca service answers.
// The tests are split by topic into the integrity-*.js files, each under 300 lines.
const fs = require('fs');
const path = require('path');
const FILES = ['modes', 'fields', 'freshness', 'replay', 'migration', 'float', 'credentials', 'news', 'clock', 'keys', 'empty', 'display'];
module.exports = (test, assert, dir) => {
  test('integrity', 'each Stage 3 test file is under 300 lines', async () => {
    const own = fs.readdirSync(__dirname).filter(f => /^integrity.*\.js$/.test(f));
    const long = own.filter(f => fs.readFileSync(path.join(__dirname, f), 'utf8').split('\n').length > 300);
    assert(own.length >= FILES.length + 2 && !long.length, 'over 300 lines: ' + long);
  });
  FILES.forEach(f => require('./integrity-' + f)(test, assert, dir));
};
