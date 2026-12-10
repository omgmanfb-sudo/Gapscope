// data/alpaca-live.js: Live data: polling, websocket, live stocks
/* Every tracked value is written through setF with its source, provider time and retrieval time, and a
   failed refresh goes through failF, which keeps the last good value. Both refuse writes from an older
   session, so a slow reply cannot land in Replay or Demo Data after the user switches. */
const LIVE_F=['px','vol','open','hi','lo','lq'];
const lsrc=()=>'alpaca-'+live.feed;
function liveStock(sym){let s=bySym(sym);if(s)return s;const g=sessionGen;
  s=initFields({sym,name:sym,newsDone:false,bars:[],prints:[],pv:0,hodAt:0,lastAlert:-999,daily:[],hist:[],live:true,orig:{}},g);if(!s)return null;
  unsupF(s,'halt','Halt data is not in Alpaca\'s feed',lsrc(),g);applyCachedFloat(s,g);S.push(s);return s}
const mx=(a,b)=>a==null?b:Math.max(a,b),mn=(a,b)=>a==null?b:Math.min(a,b);
function applySnap(s,sn,g){
  const lt=sn.latestTrade,db=sn.dailyBar,pd=sn.prevDailyBar,q=sn.latestQuote,src=lsrc(),rt=Date.now(),streamed=live.subs.has(s.sym);
  if(pd&&pd.c){const P={src,pt:pd.t?pms(pd.t):null,rt};setF(s,'prev',pd.c,P,g);setF(s,'avg',(pd.v||0)/1e6,P,g)}
  else{if(!fieldOk(s,'prev'))setF(s,'prev',null,{src,st:'missing',why:'Alpaca sent no previous close',rt},g);if(!fieldOk(s,'avg'))setF(s,'avg',null,{src,st:'missing',why:'Alpaca sent no previous day volume',rt},g)}
  if(q&&q.bp&&q.ap&&!streamed)setF(s,'lq',{bp:q.bp,ap:q.ap,bs:q.bs,as:q.as},{src,pt:q.t?pms(q.t):null,rt,via:'snapshot'},g);
  else if(!q&&!fieldOk(s,'lq'))setF(s,'lq',null,{src,st:'missing',why:'No quote from Alpaca',rt},g);
  const T={src,pt:lt&&lt.t?pms(lt.t):null,rt,via:'snapshot'};
  if(lt&&lt.p&&!streamed)setF(s,'px',lt.p,T,g);
  // daily-bar values carry the daily bar's own timestamp (null if Alpaca sends none), never the latest trade's
  if(db){const D={src,pt:db.t?pms(db.t):null,rt,via:'snapshot'},oldHi=s.hi;
    if(!streamed||s.open==null)setF(s,'open',db.o,D,g);if(!streamed||s.vol==null)setF(s,'vol',Math.max(db.v||0,streamed?s.vol||0:0),D,g);
    if(!streamed||s.lo==null||db.l<s.lo)setF(s,'lo',mn(s.lo,db.l),D,g);
    if(!streamed||s.hi==null||db.h>s.hi){setF(s,'hi',mx(s.hi,db.h),D,g);if(s.hi>(oldHi||0)&&s.seen&&oldHi&&s.prev&&s.hi/s.prev-1>=0.1&&t-s.hodAt>45){s.hodAt=t;hodHit(s)}}}
  if(s.px){s.hist.push([t,s.px]);if(s.hist.length>80)s.hist.shift()}
  s.seen=true;
}
const WATCH=['SPY','QQQ','TSLA','NVDA','AMD','AAPL','PLTR','SOFI','MARA','RIOT','RIVN','LCID','NIO','F','INTC','SNAP','HOOD','GME','AMC','SMCI'];
function liveErr(e,where){const m=e instanceof TypeError?'Could not reach Alpaca (network blocked or offline)':e.message;if(live.lastErr!==m){live.lastErr=m;alerts.unshift({t,sym:'',msg:where+': '+m,kind:'halt'});dirty.alerts=true}return m}
/* Top movers and most-active are the scan universe. If both fail, the fixed fallback symbols are loaded
   for charts only: they are labelled, and scanners never rank them. Looked-up symbols and the selected
   stock are loaded too, also outside the scan universe. */
async function pollScan(){const g=sessionGen;
  const got={movers:new Set(),actives:new Set()};
  try{const mv=await api('/v1beta1/screener/stocks/movers?top=50');if(g!==sessionGen)return;(mv.gainers||[]).forEach(x=>got.movers.add(x.symbol));(mv.losers||[]).slice(0,10).forEach(x=>got.movers.add(x.symbol));setPart('movers',true,'',g)}catch(e){setPart('movers',false,liveErr(e,'Top movers'),g)}
  try{const ma=await api('/v1beta1/screener/stocks/most-actives?by=volume&top=50');if(g!==sessionGen)return;(ma.most_actives||[]).forEach(x=>got.actives.add(x.symbol));setPart('actives',true,'',g)}catch(e){setPart('actives',false,liveErr(e,'Most active'),g)}
  if(g!==sessionGen)return;
  const scanOk=conn.parts.movers.ok||conn.parts.actives.ok,why={};
  const add=(x,k)=>{if(/^[A-Z.]{1,6}$/.test(x))(why[x]=why[x]||{})[k]=true};
  got.movers.forEach(x=>add(x,'movers'));got.actives.forEach(x=>add(x,'actives'));
  if(!scanOk)WATCH.forEach(x=>add(x,'fallback'));
  (store.get('watch',[])||[]).forEach(x=>add(x,'lookup'));if(sel)add(sel,'selected');
  S.forEach(s=>{s.orig=Object.assign({},why[s.sym]||{},{lookup:s.orig&&s.orig.lookup||(why[s.sym]||{}).lookup,selected:s.sym===sel})});
  const list=Object.keys(why);live.fallback=!scanOk;
  try{
    for(let i=0;i<list.length;i+=60){const r=await api('/v2/stocks/snapshots?feed='+live.feed+'&symbols='+list.slice(i,i+60).join(','));if(g!==sessionGen)return;const sn=r.snapshots||r;
      for(const k in sn){if(sn[k]&&typeof sn[k]==='object'){const s=liveStock(k);s.orig=Object.assign(s.orig||{},why[k]||{});applySnap(s,sn[k],g)}}}
    if(booting)S.filter(x=>usableAll(x)&&chgU(x)>=0.1&&x.px>=2&&x.px<=20).sort((a,b)=>chgU(b)-chgU(a)).forEach(x=>hodRows.push({t,sym:x.sym,px:x.hi||x.px,vol:x.vol,fl:x.float,rv:rvol(x),ch:chg(x)}));
    booting=false;live.ok=true;setPart('quotes',true,'',g);
    if(!sel){const best=S.filter(s=>scanUniverse(s)&&s.px>=2&&s.px<=20&&chg(s)!=null).sort((a,b)=>chg(b)-chg(a))[0]||S.find(scanUniverse)||S[0];if(best)select(best.sym)}
    dirty.scan=true;
  }catch(e){if(g!==sessionGen)return;live.ok=false;const m=liveErr(e,'Quotes');setPart('quotes',false,m,g);S.forEach(s=>LIVE_F.concat(['prev','avg']).forEach(f=>failF(s,f,m,g)))}
}
/* Catalysts: today's latest Alpaca headline per stock, kept as a headline record in the tracked field cat
   (provider alpaca, publisher as Alpaca names it, publication time, and the time the reply arrived). A
   stock with no headline today is recorded as missing; a failed poll keeps the headlines already found. */
async function pollNews(){const g=sessionGen;
  try{const syms=S.map(s=>s.sym).slice(0,100).join(',');if(!syms)return;
    const r=await api('/v1beta1/news?limit=50&sort=desc&symbols='+syms);const rt=Date.now();if(g!==sessionGen)return;const today=et(rt).d;
    (r.news||[]).forEach(n=>{const pt=pms(n.created_at),e=et(pt);if(e.d!==today)return;(n.symbols||[]).forEach(k=>{const s=bySym(k);if(!s||(s.cat&&s.cat.t>=e.s))return;const fresh=!s.cat;
      setF(s,'cat',mkHead({h:n.headline,provider:'alpaca',publisher:n.source,pt,rt,t:e.s,url:n.url}),{src:'alpaca',pt,rt},g);s.newsDone=true;
      if(fresh&&live.newsSeen&&scanUniverse(s))addAlert(s,'news: '+n.headline,'news')})});
    S.forEach(s=>{if(!s.cat)setF(s,'cat',null,{src:'alpaca',st:'missing',why:'No headline today from Alpaca',rt},g)});
    live.newsSeen=true;dirty.scan=dirty.chart=true;setPart('news',true,'',g);
  }catch(e){if(g!==sessionGen)return;const m=e instanceof TypeError?'Could not reach Alpaca news':e.message;setPart('news',false,m,g);S.forEach(s=>failF(s,'cat',m,g))}
}
async function seedSec(sym){const s=bySym(sym);if(!s||!s.live||s.secLoading)return;if(live.subs&&live.subs.has(sym)&&s.secAt&&Date.now()-s.secAt<36e5)return;s.secLoading=true;dirty.chart=true;
  try{const now=Date.now(),e0=et(now),startMs=now-Math.min(90*60,Math.max(60,e0.s-14400))*1000;let tok='',trades=[],pages=0;
    do{const r=await api(`/v2/stocks/${sym}/trades?feed=${live.feed}&limit=10000&start=${new Date(startMs).toISOString()}${tok?'&page_token='+tok:''}`);trades=trades.concat(r.trades||[]);tok=r.next_page_token||'';pages++}while(tok&&pages<4);
    const today=e0.d,out=[],mv={};s.bars.forEach(b=>{if(b.t>=0)mv[b.t]=b.vw});
    for(const x of trades){const e=et(pms(x.t));if(e.d!==today)continue;const k=e.s-e.s%5;let b=out[out.length-1];if(!b||b.t!==k){b={t:k,o:x.p,h:x.p,l:x.p,c:x.p,v:0};out.push(b)}b.h=Math.max(b.h,x.p);b.l=Math.min(b.l,x.p);b.c=x.p;b.v+=x.s;b.vw=mv[k-k%60]||b.vw||x.p}
    const lastT=out.length?out[out.length-1].t:-1,keep=(s.b5||[]).filter(b=>b.t>lastT);s.b5=out.concat(keep);s.secAt=Date.now()}
  catch(e){toast(e instanceof TypeError?'Live data blocked in this viewer':'Could not load recent trades: '+e.message)}
  s.secLoading=false;dirty.chart=true}
async function loadLive(sym){const g=sessionGen;
  const s=liveStock(sym);if(s.loading)return;s.loading=true;
  try{
    const r=await api('/v2/stocks/'+sym+'/bars?timeframe=1Min&limit=10000&sort=asc&feed='+live.feed+'&start='+new Date(Date.now()-8*864e5).toISOString());
    if(g!==sessionGen)return;
    const today=et(Date.now()).d,bars=(r.bars||[]).map(b=>({e:et(pms(b.t)),b}));
    if(bars.length){let pv=0,v=0,cd='';const tb=[];
      s.bars=bars.map(({e,b})=>{if(e.d!==cd){cd=e.d;pv=0;v=0}pv+=(b.vw||b.c)*b.v;v+=b.v;const k=Math.round((Date.parse(today)-Date.parse(e.d))/864e5);const o={t:e.s-e.s%60-k*86400,o:b.o,h:b.h,l:b.l,c:b.c,v:b.v,vw:pv/Math.max(1,v)};if(k===0)tb.push(o);return o});
      const lb=bars[bars.length-1].b,B={src:lsrc(),pt:pms(lb.t),via:'bars'};
      if(tb.length){s.pv=pv;s.bvol=v;setF(s,'hi',mx(s.hi,Math.max(...tb.map(b=>b.h))),B,g);setF(s,'lo',mn(s.lo,Math.min(...tb.map(b=>b.l))),B,g)}const last=s.bars[s.bars.length-1];if(!s.px)setF(s,'px',last.c,B,g)}
    const d=await api('/v2/stocks/'+sym+'/bars?timeframe=1Day&limit=1000&sort=asc&feed='+live.feed+'&start='+new Date(Date.now()-420*864e5).toISOString());
    if(g!==sessionGen)return;
    s.daily=(d.bars||[]).map((b,i)=>({t:i,o:b.o,h:b.h,l:b.l,c:b.c,v:b.v}));s.dailyLive=true;
    s.barsErr='';s.barsAt=Date.now();
    if(s.name===sym){for(const h of ['https://paper-api.alpaca.markets','https://api.alpaca.markets']){try{const a=await api('/v2/assets/'+sym,h);if(a&&a.name){s.name=a.name;break}}catch(e){}}}
  }catch(e){const m=e instanceof TypeError?'Live data blocked in this viewer':e.message;toast(m);if(g===sessionGen)s.barsErr=m}
  s.loading=false;dirty.chart=dirty.scan=true;
}
function onTrade(m,g){
  const s=bySym(m.S);if(!s)return;const e=et(pms(m.t)),p=m.p,z=m.s||0,q=s.lq;
  s.prints.push([e.s,p,z,q?(p>=q.ap?1:p<=q.bp?-1:0):0]);if(s.prints.length>200)s.prints.splice(0,80);
  const T={src:lsrc(),pt:pms(m.t),via:'stream'};
  setF(s,'px',p,T,g);setF(s,'vol',(s.vol||0)+z,T,g);s.pv+=p*z;s.bvol=(s.bvol||0)+z;pushS(s,e.s,p,z);
  const mn0=e.s-e.s%60;let b=s.bars[s.bars.length-1];
  if(!b||mn0>b.t){b={t:mn0,o:p,h:p,l:p,c:p,v:0};s.bars.push(b)}
  if(mn0===b.t){b.h=Math.max(b.h,p);b.l=Math.min(b.l,p);b.c=p;b.v+=z;b.vw=s.pv/Math.max(1,s.bvol)}
  const oldHi=s.hi;if(s.hi==null||p>s.hi){setF(s,'hi',p,T,g);if(oldHi&&s.prev&&p/s.prev-1>=0.1&&t-s.hodAt>45){s.hodAt=t;hodHit(s)}}
  if(s.lo==null||p<s.lo)setF(s,'lo',p,T,g);
  if(s.sym===sel){dirty.chart=true;dirty.tape=true}
}
function onQuote(m,g){const s=bySym(m.S);if(!s||!m.bp||!m.ap)return;setF(s,'lq',{bp:m.bp,ap:m.ap,bs:m.bs,as:m.as},{src:lsrc(),pt:pms(m.t),via:'stream'},g);if(s.sym===sel)dirty.tape=true}
function onBar(m){const s=bySym(m.S);if(!s)return;const e=et(pms(m.t));const b=s.bars.find(x=>x.t===e.s-e.s%60);if(b){b.o=m.o;b.h=m.h;b.l=m.l;b.c=m.c;b.v=m.v}}
function wsConnect(){const g=sessionGen;
  try{if(live.ws)live.ws.close()}catch(e){}
  let ws;try{ws=new WebSocket('wss://stream.data.alpaca.markets/v2/'+live.feed)}catch(e){setPart('stream',false,'Live stream blocked here',g);return}
  live.ws=ws;live.authed=false;live.subs=new Set();
  ws.onopen=()=>ws.send(JSON.stringify({action:'auth',key:live.key,secret:live.secret}));
  ws.onmessage=ev=>{if(ws!==live.ws||g!==sessionGen)return;let a;try{a=JSON.parse(ev.data)}catch(x){return}
    for(const m of a){
      if(m.T==='success'&&m.msg==='authenticated'){live.authed=true;setPart('stream',true,'',g);resub()}
      else if(m.T==='error'){setPart('stream',false,m.code==406?'Stream open on another device':'Stream error '+m.code,g);liveErr(new Error(m.code==406?'Alpaca allows one live stream per account. Close Gapscope on your other device, then reload.':m.code+' '+m.msg),'Live stream')}
      else if(m.T==='t')onTrade(m,g);else if(m.T==='q')onQuote(m,g);else if(m.T==='b'||m.T==='u')onBar(m);
    }};
  ws.onclose=()=>{live.authed=false;if(ws!==live.ws||g!==sessionGen)return;if(MODE==='live'&&!live.stop){setPart('stream',false,'Reconnecting…',g);setTimeout(()=>{if(ws===live.ws&&g===sessionGen)wsConnect()},4000)}};
}
function resub(){
  if(!live.authed||!live.ws)return;
  const want=new Set([sel].filter(Boolean));
  const add=[...want].filter(x=>!live.subs.has(x)),rem=[...live.subs].filter(x=>!want.has(x));
  if(rem.length)live.ws.send(JSON.stringify({action:'unsubscribe',trades:rem,quotes:rem,bars:rem}));
  if(add.length)live.ws.send(JSON.stringify({action:'subscribe',trades:add,quotes:add,bars:add}));
  live.subs=want;
}
const liveNote=()=>'Live prices from Alpaca ('+live.feed.toUpperCase()+' feed). '+(live.feed==='iex'?'IEX is one exchange, so volume and rankings cover only part of the US market.':'');
function startLive(){
  enterMode('live');live.stop=false;live.ok=false;live.lastErr='';live.newsSeen=false;live.fallback=false;t=et(Date.now()).s;
  document.body.classList.add('live');$('#fnote').textContent=liveNote();setConn('connecting','Connecting to Alpaca…');
  alerts.push({t,sym:'',msg:'Live data from Alpaca. Volume and quotes come from the '+live.feed.toUpperCase()+' feed.',kind:''});
  loadCalendar(sessionGen,et(Date.now()).d);loadClock(sessionGen);
  pollScan().then(()=>{pollNews();if(live.ok)wsConnect()});
  live.timers.push(setInterval(pollScan,15000),setInterval(pollNews,60000),setInterval(()=>loadClock(sessionGen),60000));
}
/* Live chosen but no keys on this device: stay in Live, empty, and say so. Never Demo Data. */
function liveWaiting(){enterMode('live');live.stop=true;t=et(Date.now()).s;document.body.classList.add('live');$('#fnote').textContent=liveNote();setConn('waiting','Waiting for keys: add your Alpaca keys in Data source')}
function stopLive(){live.stop=true;live.timers.forEach(clearInterval);live.timers=[];try{live.ws&&live.ws.close()}catch(e){}live.ws=null;live.authed=false;live.subs=new Set();document.body.classList.remove('live')}
