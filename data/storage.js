// data/storage.js: Browser storage, saved-data version and migrations, API-key filter
const store={get(k,d){try{const v=localStorage.getItem('gs_'+k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem('gs_'+k,JSON.stringify(v))}catch(e){}}};
/* Saved-data version and migrations. Each step upgrades browser storage by one version and runs once,
   oldest first, before anything reads it. Steps never touch API keys. Version 1 is the v12 layout. */
/* Version 2 (v13 Stage 3) adds provenance to cached data without inventing any. Float entries were only
   ever saved straight after an Alpha Vantage reply, so [value, savedTime] becomes {v, src:'alphavantage',
   rt:savedTime}. Profiles mixed Finnhub and Alpha Vantage fields without recording which, so they get
   src 'cache:unknown' and rt null; their saved time (at) is kept as it is. Values, zeros included, are
   never changed. */
const SCHEMA=2,MIGRATIONS=[{to:2,run(){
  const f=store.get('flt',null);if(f&&typeof f==='object'){const o={};for(const k in f){const e=f[k];o[k]=Array.isArray(e)?{v:e[0],src:'alphavantage',rt:typeof e[1]==='number'?e[1]:null}:e}store.set('flt',o)}
  const p=store.get('prof',null);if(p&&typeof p==='object'){for(const k in p){const e=p[k];if(e&&typeof e==='object'&&!('src' in e)){e.src='cache:unknown';e.rt=null}}store.set('prof',p)}}}];
const isSecretKey=k=>/key|secret|tok|^(gs_)?asec$/i.test(k);
function migrate(){let v=store.get('schema',null);if(v==null)v=1;
  for(const m of MIGRATIONS){if(m.to<=v)continue;try{m.run();v=m.to;store.set('schema',v)}catch(e){console.warn('Gapscope: saved-data upgrade to version '+m.to+' stopped',e);break}}
  if(store.get('schema',null)==null)store.set('schema',Math.max(v,SCHEMA))}
migrate();
const localDate=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};

