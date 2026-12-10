// data/alpaca-api.js: Alpaca requests, market clock and connection status
/* ---------- Alpaca live data ---------- */
const live={key:store.get('akey',''),secret:store.get('asec',''),feed:store.get('afeed','iex'),ws:null,authed:false,subs:new Set(),timers:[],stop:false};
const etFmt=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'});
function et(ms){const o={};etFmt.formatToParts(new Date(ms)).forEach(p=>o[p.type]=p.value);return{d:o.year+'-'+o.month+'-'+o.day,s:(+o.hour%24)*3600+(+o.minute)*60+(+o.second)}}
const pms=x=>Date.parse(String(x).replace(/(\.\d{3})\d+/,'$1'));
function setStatus(m,bad){const b=$('#dsrc');b.textContent=m;b.classList.toggle('bad',!!bad)}
async function api(path,host){
  const r=await fetch((host||'https://data.alpaca.markets')+path,{headers:{'APCA-API-KEY-ID':live.key,'APCA-API-SECRET-KEY':live.secret}});
  if(!r.ok){let m='';try{m=(await r.json()).message||''}catch(e){}throw new Error('Alpaca '+r.status+(m?': '+m:''))}
  return r.json();
}
const fltCache=store.get('flt',{});
