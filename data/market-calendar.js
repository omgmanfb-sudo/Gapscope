// data/market-calendar.js: Market calendar from Alpaca: regular open and close, holidays and early closes
/* Uses only the supported regular `open` and `close` fields of Alpaca's /v2/calendar, and /v2/clock for
   the current regular-session status and next open and close. The deprecated session_open and
   session_close fields are ignored: Alpaca gives no supported pre-market or after-hours boundaries, so
   extended hours are always labelled "times not confirmed". A calendar failure only changes the
   market-status label; quotes, the stream and scanners keep working. Demo Data has its own made-up session. */
const CAL_HOST='https://paper-api.alpaca.markets';
const cal={st:'idle',err:'',days:{},clock:null,at:0};
const hm=x=>{const m=String(x||'').match(/^(\d{1,2}):?(\d{2})/);return m?(+m[1])*3600+(+m[2])*60:null};
const isoDay=ms=>new Date(ms).toISOString().slice(0,10);
async function loadCalendar(g,aroundDay){
  const c0=store.get('cal',null),key=aroundDay+'|'+localDate();
  if(c0&&c0.key===key&&c0.days){cal.days=c0.days;cal.st='ok';cal.at=c0.at;setPart('calendar',true,'',g);return}
  const base=Date.parse(aroundDay+'T12:00:00Z');
  try{const r=await api(`/v2/calendar?start=${isoDay(base-20*864e5)}&end=${isoDay(base+10*864e5)}`,CAL_HOST);
    if(g!==sessionGen)return;
    if(!Array.isArray(r)||!r.length)throw new Error('Alpaca calendar was empty');
    const days={};r.forEach(d=>{const o=hm(d.open),c=hm(d.close);if(d.date&&o!=null&&c!=null)days[d.date]={open:o,close:c}});
    cal.days=days;cal.st='ok';cal.err='';cal.at=Date.now();store.set('cal',{key,days,at:cal.at});setPart('calendar',true,'',g);
  }catch(e){if(g!==sessionGen)return;cal.st='error';cal.err=e instanceof TypeError?'Could not reach Alpaca\'s calendar':e.message;setPart('calendar',false,cal.err,g)}
  if(MODE==='live')try{const k=await api('/v2/clock',CAL_HOST);if(g===sessionGen)cal.clock={open:!!k.is_open,next_open:k.next_open,next_close:k.next_close,at:Date.now()}}catch(e){}
}
/* The trading day and seconds since midnight ET that "now" means in this mode. */
const calNow=()=>MODE==='replay'?{d:replayDate,s:t}:et(Date.now());
/* Regular session state: true open, false closed, null unknown (calendar unavailable). */
function regularOpen(){if(MODE==='sim')return t>=OPEN&&t<CLOSE;if(cal.st!=='ok')return null;const n=calNow(),day=cal.days[n.d];return !!day&&n.s>=day.open&&n.s<day.close}
const regularDay=d=>cal.st==='ok'?cal.days[d]||null:undefined;
/* The session values are compared against: today if it is a trading day, else the most recent one. */
function refSession(){const d=calNow().d;if(cal.st!=='ok')return null;if(cal.days[d])return d;return Object.keys(cal.days).filter(x=>x<d).sort().pop()||null}
function prevTradingDay(){const r=refSession();if(!r)return null;return Object.keys(cal.days).filter(x=>x<r).sort().pop()||null}
