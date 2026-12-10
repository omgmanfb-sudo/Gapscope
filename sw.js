// Gapscope offline shell. Market data (alpaca.markets) is never cached.
const CACHE='gapscope-v13-3r';
// every file the page loads, in load order: keep this list in step with index.html (a test checks it)
const SHELL=['./','./index.html','./manifest.json','./icon-192.png','./icon-512.png',
  './styles/1-base-layout.css',
  './styles/2-panels-charts.css',
  './styles/3-quote-dialogs.css',
  './styles/4-scanner-settings.css',
  './components/helpers.js',
  './data/storage.js',
  './data/field-meta.js',
  './components/app-state.js',
  './data/demo-market.js',
  './components/stock-helpers.js',
  './components/freshness.js',
  './data/price-ticks.js',
  './components/alerts.js',
  './components/scanner-fields.js',
  './pages/scanners.js',
  './pages/scanner-settings.js',
  './pages/scan-builder.js',
  './components/pine-scripts.js',
  './components/chart-time.js',
  './components/chart-setup.js',
  './components/indicators.js',
  './components/chart-draw.js',
  './components/chart-pointer.js',
  './pages/chart-settings.js',
  './pages/app-settings.js',
  './data/old-trading-data.js',
  './data/backup.js',
  './pages/indicators-dialog.js',
  './pages/chart-header.js',
  './pages/tape.js',
  './components/hotkeys.js',
  './pages/layout.js',
  './app/loop.js',
  './data/alpaca-api.js',
  './data/market-calendar.js',
  './data/company-info.js',
  './pages/quote-panel.js',
  './data/alpaca-live.js',
  './data/replay.js',
  './components/dialogs.js',
  './pages/data-source.js',
  './pages/mode-status.js',
  './pages/script-editor.js',
  './pages/scanner-columns.js',
  './components/popouts.js',
  './pages/alert-settings.js',
  './pages/symbol-search.js',
  './app/start.js'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin)return;
  e.respondWith(fetch(e.request).then(r=>{const c=r.clone();caches.open(CACHE).then(x=>x.put(e.request,c));return r}).catch(()=>caches.match(e.request).then(r=>r||caches.match('./index.html'))));
});
