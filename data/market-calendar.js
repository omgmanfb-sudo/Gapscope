// data/market-calendar.js: Market calendar from Alpaca: regular open and close, holidays and early closes
/* Uses only the supported regular `open` and `close` fields of Alpaca's /v2/calendar, and /v2/clock for
   the current regular-session status and next open and close (loadClock, Live only). The deprecated session_open and
   session_close fields are ignored: Alpaca gives no supported pre-market or after-hours boundaries, so
   extended hours are always labelled "times not confirmed". A calendar failure only changes the
   market-status label; quotes, the stream and scanners keep working. Demo Data has its own made-up session. */
const CAL_HOST='https://paper-api.alpaca.markets';
const cal={st:'idle',err:'',days:{},clock:null,clockErr:'',at:0};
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
}
/* Alpaca clock (Live only): whether the regular session is open now, the clock's own timestamp, and the
   next open and close. Fetched on its own, never from the calendar cache, and refreshed every minute. A
   failed refresh keeps the last answer (its next open and close stay true) and shows the error. */
async function loadClock(g){if(MODE!=='live')return;
  try{const k=await api('/v2/clock',CAL_HOST);const rt=Date.now();if(g!==sessionGen)return;
    const ms=x=>{const v=pms(x);return isNaN(v)?null:v};
    if(typeof k.is_open!=='boolean')throw new Error('Alpaca clock answer had no is_open');
    cal.clock={open:k.is_open,ts:ms(k.timestamp),next_open:ms(k.next_open),next_close:ms(k.next_close),rt};cal.clockErr='';setPart('clock',true,'',g);
  }catch(e){if(g!==sessionGen)return;cal.clockErr=e instanceof TypeError?'Could not reach Alpaca\'s clock':e.message;setPart('clock',false,cal.clockErr,g)}
}
/* Regular session open now by the Alpaca clock: true, false, or null without a clock answer. Between
   refreshes, passing the clock's next open or next close flips the answer. */
function clockOpen(now){const c=cal.clock;if(!c)return null;
  if(c.open)return c.next_close==null||now<c.next_close;
  return c.next_open!=null&&now>=c.next_open&&(c.next_close==null||now<c.next_close)}
/* The trading day and seconds since midnight ET that "now" means in this mode. */
const calNow=()=>MODE==='replay'?{d:replayDate,s:t}:et(Date.now());
/* Regular session state: true open, false closed, null unknown. Live goes by the Alpaca clock, and by the
   calendar's regular hours only when the clock has not answered; Replay goes by the calendar. */
function regularOpen(){if(MODE==='sim')return t>=OPEN&&t<CLOSE;if(MODE==='live'){const k=clockOpen(Date.now());if(k!=null)return k}if(cal.st!=='ok')return null;const n=calNow(),day=cal.days[n.d];return !!day&&n.s>=day.open&&n.s<day.close}
const regularDay=d=>cal.st==='ok'?cal.days[d]||null:undefined;
/* The session values are compared against: today if it is a trading day, else the most recent one. */
function refSession(){const d=calNow().d;if(cal.st!=='ok')return null;if(cal.days[d])return d;return Object.keys(cal.days).filter(x=>x<d).sort().pop()||null}
function prevTradingDay(){const r=refSession();if(!r)return null;return Object.keys(cal.days).filter(x=>x<r).sort().pop()||null}
