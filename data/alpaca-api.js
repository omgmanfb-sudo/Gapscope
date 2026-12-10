// data/alpaca-api.js: Alpaca requests, market clock and connection status
/* ---------- Alpaca live data ---------- */
/* Provider keys in use this session: Alpaca (key, secret), Finnhub (fh), Alpha Vantage (av). They start from
   saved keys; keys the user chose not to remember live only here, until the page closes. */
const live={key:store.get('akey',''),secret:store.get('asec',''),fh:store.get('fhkey',''),av:store.get('avkey',''),feed:store.get('afeed','iex'),ws:null,authed:false,subs:new Set(),timers:[],stop:false};
/* Use these provider keys, and save or forget them by the Remember choice. Only called after a passed
   Alpaca check (Live, Replay) or for Demo Data, never before. k: any of key, secret, fh, av. With Remember
   off, nothing new is saved and the saved copies of those keys are cleared. */
function useKeys(k,remember){const S={key:'akey',secret:'asec',fh:'fhkey',av:'avkey'};
  Object.keys(k).forEach(n=>{live[n]=k[n];store.set(S[n],remember?k[n]:'')})}
const etFmt=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'});
function et(ms){const o={};etFmt.formatToParts(new Date(ms)).forEach(p=>o[p.type]=p.value);return{d:o.year+'-'+o.month+'-'+o.day,s:(+o.hour%24)*3600+(+o.minute)*60+(+o.second)}}
const pms=x=>Date.parse(String(x).replace(/(\.\d{3})\d+/,'$1'));
/* Connection status, kept apart from the mode. state: idle | connecting | connected | partial | error | waiting | loading | ready.
   parts: movers, actives, quotes, stream, news, calendar (Live) or bars, news, calendar (Replay), each {ok, msg, at}.
   A failure here never changes MODE and never brings in Demo Data. */
const conn={state:'idle',msg:'',at:0,parts:{}};
function resetConn(){conn.state='idle';conn.msg='';conn.parts={};conn.at=Date.now();renderConn()}
function setConn(state,msg){conn.state=state;conn.msg=msg||'';conn.at=Date.now();renderConn()}
function setPart(k,ok,msg,g){if(g!=null&&g!==sessionGen)return;conn.parts[k]={ok,msg:msg||'',at:Date.now()};
  if(MODE==='live'&&conn.state!=='waiting'){const P=conn.parts,bad=Object.keys(P).filter(x=>!P[x].ok);
    conn.state=P.quotes&&!P.quotes.ok?'error':!P.quotes?'connecting':bad.length?'partial':'connected';
    conn.msg=conn.state==='error'?P.quotes.msg:bad.map(x=>PART_NAMES[x]+' unavailable'+(P[x].msg?' ('+P[x].msg+')':'')).join(' · ')}
  conn.at=Date.now();renderConn()}
const PART_NAMES={movers:'Top movers',actives:'Most active',quotes:'Quotes',stream:'Live stream',news:'News',calendar:'Market calendar',clock:'Market clock',bars:'Replay bars'};
/* Kept for older callers: a status message that does not change the mode. */
function setStatus(m,bad){setConn(bad?'error':conn.state==='idle'?'connected':conn.state,m)}
/* creds is optional: {key, secret} to check new keys before they replace the ones in use. */
async function api(path,host,creds){const c=creds||live;
  const r=await fetch((host||'https://data.alpaca.markets')+path,{headers:{'APCA-API-KEY-ID':c.key,'APCA-API-SECRET-KEY':c.secret}});
  if(!r.ok){let m='';try{m=(await r.json()).message||''}catch(e){}throw new Error('Alpaca '+r.status+(m?': '+m:''))}
  return r.json();
}
