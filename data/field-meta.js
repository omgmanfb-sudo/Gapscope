// data/field-meta.js: Field records: every tracked value with its source, timestamps and status, written together
/* Each tracked value on a stock (or on a symbol's profile or news holder) has a record in obj.m[field]:
   v   copy of the value it describes (null when unavailable)
   src <provider> or cache:<provider>; providers: alpaca-iex, alpaca-sip, finnhub, alphavantage, demo, unknown
   pt  provider data timestamp in ms (trade, quote or bar time; in Replay the historical bar time), or null
   rt  actual wall-clock retrieval time in ms, in every mode, or null when not known
   st  pending | ok | error | unsupported | missing, with why (short reason) when not ok
   err last failed refresh {msg, at}, kept apart from the value; cleared by the next good write
   via 'stream' or 'snapshot' for live prices, so freshness knows which rule applies
   setF and failF are the only functions that write tracked values. Both refuse a write from an older
   session (a reply that arrives after the user switched mode), and a write with no session at all. */
const TRACKED=['px','prev','open','hi','lo','vol','avg','lq','float','halt'];
const HELD=['profile','news'];
let sessionGen=0;
function newSession(){return ++sessionGen}
const blankRec=()=>({v:null,src:'unknown',pt:null,rt:null,st:'pending',why:'',err:null,via:''});
function recOf(o,f){const m=o.m||(o.m={});return m[f]||(m[f]=blankRec())}
function setF(o,f,v,meta,g){
  if(g==null||g!==sessionGen||!o)return false;
  const r=recOf(o,f),x=meta||{};
  o[f]=v;r.v=v;r.src=x.src||r.src;r.pt=x.pt==null?null:x.pt;r.rt=x.rt===undefined?Date.now():x.rt;
  r.st=x.st||(v==null?'missing':'ok');r.why=x.why||'';r.via=x.via||'';r.err=null;
  return true}
function failF(o,f,error,g){
  if(g==null||g!==sessionGen||!o)return false;
  const r=recOf(o,f),msg=String(error&&error.message||error||'error');
  r.err={msg,at:Date.now()};
  if(r.st!=='ok'){o[f]=null;r.v=null;r.st='error';r.why=msg}
  return true}
/* Mark a value the provider does not offer at all (halts on Alpaca). */
const unsupF=(o,f,why,src,g)=>setF(o,f,null,{src,st:'unsupported',why,rt:null},g);
const recF=(o,f)=>(o&&o.m&&o.m[f])||null;
function fieldOk(o,f){const r=recF(o,f);return !!r&&r.st==='ok'&&r.v===o[f]}
/* Set up every tracked field of a new stock as pending, through setF, so a record always exists and
   even the first write is checked against the session. Returns null if the session has moved on. */
function initFields(s,g){s.m={};return TRACKED.every(f=>setF(s,f,null,{src:'unknown',st:'pending',rt:null},g))?s:null}
