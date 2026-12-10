// data/storage.js: Browser storage, saved-data version and migrations, API-key filter
const store={get(k,d){try{const v=localStorage.getItem('gs_'+k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem('gs_'+k,JSON.stringify(v))}catch(e){}}};
/* Saved-data version and migrations. Each step upgrades browser storage by one version and runs once,
   oldest first, before anything reads it. Steps never touch API keys. Version 1 is the v12 layout. */
const SCHEMA=1,MIGRATIONS=[];
const isSecretKey=k=>/key|secret|tok|^(gs_)?asec$/i.test(k);
function migrate(){let v=store.get('schema',null);if(v==null)v=1;
  for(const m of MIGRATIONS){if(m.to<=v)continue;try{m.run();v=m.to;store.set('schema',v)}catch(e){console.warn('Gapscope: saved-data upgrade to version '+m.to+' stopped',e);break}}
  if(store.get('schema',null)==null)store.set('schema',Math.max(v,SCHEMA))}
migrate();
const localDate=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};

