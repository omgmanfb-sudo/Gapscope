// data/alpaca-live.js: Live data: polling, websocket, live stocks
function liveStock(sym){let s=bySym(sym);if(s)return s;s={sym,name:sym,prev:0,float:cachedFloat(sym),avg:0,head:'',cat:false,newsDone:false,newsT:0,px:0,bars:[],prints:[],vol:0,pv:0,hi:0,lo:1e9,open:null,halt:0,hodAt:0,lastAlert:-999,daily:[],hist:[],live:true,lq:null};S.push(s);return s}
function applySnap(s,sn){
  const lt=sn.latestTrade,db=sn.dailyBar,pd=sn.prevDailyBar,q=sn.latestQuote;
  if(pd&&pd.c){s.prev=pd.c;s.avg=(pd.v||0)/1e6}
  if(q&&q.bp&&q.ap&&!live.subs.has(s.sym))s.lq={bp:q.bp,ap:q.ap,bs:q.bs,as:q.as};
  if(lt&&lt.p&&!live.subs.has(s.sym))s.px=lt.p;
  if(db){const oldHi=s.hi;s.open=db.o;s.vol=Math.max(db.v||0,live.subs.has(s.sym)?s.vol:0);s.lo=Math.min(s.lo,db.l);
    if(db.h>s.hi){s.hi=db.h;if(s.seen&&oldHi&&s.prev&&s.hi/s.prev-1>=0.1&&t-s.hodAt>45){s.hodAt=t;hodHit(s)}}}
  if(!s.prev&&db)s.prev=db.o;
  if(s.px){s.hist.push([t,s.px]);if(s.hist.length>80)s.hist.shift()}
  s.seen=true;
}
const WATCH=['SPY','QQQ','TSLA','NVDA','AMD','AAPL','PLTR','SOFI','MARA','RIOT','RIVN','LCID','NIO','F','INTC','SNAP','HOOD','GME','AMC','SMCI'];
function liveErr(e,where){const m=e instanceof TypeError?'Could not reach Alpaca (network blocked or offline)':e.message;if(live.lastErr!==m){live.lastErr=m;alerts.unshift({t,sym:'',msg:where+': '+m,kind:'halt'});dirty.alerts=true}return m}
async function pollScan(){
  const syms=new Set();let scanOk=false;
  try{const mv=await api('/v1beta1/screener/stocks/movers?top=50');(mv.gainers||[]).forEach(x=>syms.add(x.symbol));(mv.losers||[]).slice(0,10).forEach(x=>syms.add(x.symbol));scanOk=true}catch(e){liveErr(e,'Top movers')}
  try{const ma=await api('/v1beta1/screener/stocks/most-actives?by=volume&top=50');(ma.most_actives||[]).forEach(x=>syms.add(x.symbol));scanOk=true}catch(e){liveErr(e,'Most active')}
  if(!scanOk)WATCH.forEach(x=>syms.add(x));
  (store.get('watch',[])||[]).forEach(x=>syms.add(x));
  if(sel)syms.add(sel);
  const list=[...syms].filter(x=>/^[A-Z.]{1,6}$/.test(x));
  try{
    for(let i=0;i<list.length;i+=60){const r=await api('/v2/stocks/snapshots?feed='+live.feed+'&symbols='+list.slice(i,i+60).join(','));const sn=r.snapshots||r;for(const k in sn){if(sn[k]&&typeof sn[k]==='object')applySnap(liveStock(k),sn[k])}}
    if(booting)S.filter(x=>chg(x)>=0.1&&x.px>=2&&x.px<=20).sort((a,b)=>chg(b)-chg(a)).forEach(x=>hodRows.push({t,sym:x.sym,px:x.hi||x.px,vol:x.vol,fl:x.float,rv:rvol(x),ch:chg(x)}));
    booting=false;live.ok=true;
    if(!live.authed)setStatus(scanOk?'Alpaca connected':'Alpaca connected · watchlist only',!scanOk);
    if(!sel){const best=S.filter(s=>s.px>=2&&s.px<=20&&s.prev).sort((a,b)=>chg(b)-chg(a))[0]||S[0];if(best)select(best.sym)}
    dirty.scan=true;
  }catch(e){live.ok=false;setStatus(liveErr(e,'Quotes'),true)}
}
async function pollNews(){
  try{const syms=S.map(s=>s.sym).slice(0,100).join(',');if(!syms)return;
    const r=await api('/v1beta1/news?limit=50&sort=desc&symbols='+syms);const today=et(Date.now()).d;
    (r.news||[]).forEach(n=>{const e=et(pms(n.created_at));if(e.d!==today)return;(n.symbols||[]).forEach(k=>{const s=bySym(k);if(s&&(!s.cat||e.s>s.newsT)){const fresh=!s.cat;s.cat=s.newsDone=true;s.head=n.headline;s.newsT=e.s;if(fresh&&live.newsSeen)addAlert(s,'news: '+n.headline,'news')}})});
    live.newsSeen=true;dirty.scan=dirty.chart=true;
  }catch(e){}
}
async function seedSec(sym){const s=bySym(sym);if(!s||!s.live||s.secLoading)return;if(live.subs&&live.subs.has(sym)&&s.secAt&&Date.now()-s.secAt<36e5)return;s.secLoading=true;dirty.chart=true;
  try{const now=Date.now(),e0=et(now),startMs=now-Math.min(90*60,Math.max(60,e0.s-14400))*1000;let tok='',trades=[],pages=0;
    do{const r=await api(`/v2/stocks/${sym}/trades?feed=${live.feed}&limit=10000&start=${new Date(startMs).toISOString()}${tok?'&page_token='+tok:''}`);trades=trades.concat(r.trades||[]);tok=r.next_page_token||'';pages++}while(tok&&pages<4);
    const today=e0.d,out=[],mv={};s.bars.forEach(b=>{if(b.t>=0)mv[b.t]=b.vw});
    for(const x of trades){const e=et(pms(x.t));if(e.d!==today)continue;const k=e.s-e.s%5;let b=out[out.length-1];if(!b||b.t!==k){b={t:k,o:x.p,h:x.p,l:x.p,c:x.p,v:0};out.push(b)}b.h=Math.max(b.h,x.p);b.l=Math.min(b.l,x.p);b.c=x.p;b.v+=x.s;b.vw=mv[k-k%60]||b.vw||x.p}
    const lastT=out.length?out[out.length-1].t:-1,keep=(s.b5||[]).filter(b=>b.t>lastT);s.b5=out.concat(keep);s.secAt=Date.now()}
  catch(e){toast(e instanceof TypeError?'Live data blocked in this viewer':'Could not load recent trades: '+e.message)}
  s.secLoading=false;dirty.chart=true}
async function loadLive(sym){
  const s=liveStock(sym);if(s.loading)return;s.loading=true;
  try{
    const r=await api('/v2/stocks/'+sym+'/bars?timeframe=1Min&limit=10000&sort=asc&feed='+live.feed+'&start='+new Date(Date.now()-8*864e5).toISOString());
    const today=et(Date.now()).d,bars=(r.bars||[]).map(b=>({e:et(pms(b.t)),b}));
    if(bars.length){let pv=0,v=0,cd='';const tb=[];
      s.bars=bars.map(({e,b})=>{if(e.d!==cd){cd=e.d;pv=0;v=0}pv+=(b.vw||b.c)*b.v;v+=b.v;const k=Math.round((Date.parse(today)-Date.parse(e.d))/864e5);const o={t:e.s-e.s%60-k*86400,o:b.o,h:b.h,l:b.l,c:b.c,v:b.v,vw:pv/Math.max(1,v)};if(k===0)tb.push(o);return o});
      if(tb.length){s.pv=pv;s.bvol=v;s.hi=Math.max(s.hi,...tb.map(b=>b.h));s.lo=Math.min(s.lo,...tb.map(b=>b.l))}const last=s.bars[s.bars.length-1];if(!s.px)s.px=last.c}
    const d=await api('/v2/stocks/'+sym+'/bars?timeframe=1Day&limit=1000&sort=asc&feed='+live.feed+'&start='+new Date(Date.now()-420*864e5).toISOString());
    s.daily=(d.bars||[]).map((b,i)=>({t:i,o:b.o,h:b.h,l:b.l,c:b.c,v:b.v}));s.dailyLive=true;
    if(s.name===sym){for(const h of ['https://paper-api.alpaca.markets','https://api.alpaca.markets']){try{const a=await api('/v2/assets/'+sym,h);if(a&&a.name){s.name=a.name;break}}catch(e){}}}
  }catch(e){toast(e instanceof TypeError?'Live data blocked in this viewer':e.message)}
  s.loading=false;dirty.chart=dirty.scan=true;
}
function onTrade(m){
  const s=bySym(m.S);if(!s)return;const e=et(pms(m.t)),p=m.p,z=m.s||0,q=s.lq;
  s.prints.push([e.s,p,z,q?(p>=q.ap?1:p<=q.bp?-1:0):0]);if(s.prints.length>200)s.prints.splice(0,80);
  s.px=p;s.vol+=z;s.pv+=p*z;s.bvol=(s.bvol||0)+z;pushS(s,e.s,p,z);
  const mn=e.s-e.s%60;let b=s.bars[s.bars.length-1];
  if(!b||mn>b.t){b={t:mn,o:p,h:p,l:p,c:p,v:0};s.bars.push(b)}
  if(mn===b.t){b.h=Math.max(b.h,p);b.l=Math.min(b.l,p);b.c=p;b.v+=z;b.vw=s.pv/Math.max(1,s.bvol)}
  const oldHi=s.hi;if(p>s.hi){s.hi=p;if(oldHi&&s.prev&&p/s.prev-1>=0.1&&t-s.hodAt>45){s.hodAt=t;hodHit(s)}}
  if(p<s.lo)s.lo=p;
  if(s.sym===sel){dirty.chart=true;dirty.tape=true}
}
function onQuote(m){const s=bySym(m.S);if(!s||!m.bp||!m.ap)return;s.lq={bp:m.bp,ap:m.ap,bs:m.bs,as:m.as};if(s.sym===sel)dirty.tape=true}
function onBar(m){const s=bySym(m.S);if(!s)return;const e=et(pms(m.t));const b=s.bars.find(x=>x.t===e.s-e.s%60);if(b){b.o=m.o;b.h=m.h;b.l=m.l;b.c=m.c;b.v=m.v}}
function wsConnect(){
  try{if(live.ws)live.ws.close()}catch(e){}
  let ws;try{ws=new WebSocket('wss://stream.data.alpaca.markets/v2/'+live.feed)}catch(e){setStatus('Live data blocked here',true);return}
  live.ws=ws;live.authed=false;live.subs=new Set();
  ws.onopen=()=>ws.send(JSON.stringify({action:'auth',key:live.key,secret:live.secret}));
  ws.onmessage=ev=>{let a;try{a=JSON.parse(ev.data)}catch(x){return}
    for(const m of a){
      if(m.T==='success'&&m.msg==='authenticated'){live.authed=true;setStatus('Alpaca live · '+live.feed.toUpperCase());resub()}
      else if(m.T==='error'){setStatus(m.code==406?'Stream open on another device':'Stream error '+m.code,true);liveErr(new Error(m.code==406?'Alpaca allows one live stream per account. Close Gapscope on your other device, then reload.':m.code+' '+m.msg),'Live stream')}
      else if(m.T==='t')onTrade(m);else if(m.T==='q')onQuote(m);else if(m.T==='b'||m.T==='u')onBar(m);
    }};
  ws.onclose=()=>{live.authed=false;if(ws!==live.ws)return;if(MODE==='live'&&!live.stop){setStatus('Reconnecting…',true);setTimeout(()=>{if(ws===live.ws)wsConnect()},4000)}};
}
function resub(){
  if(!live.authed||!live.ws)return;
  const want=new Set([sel].filter(Boolean));
  const add=[...want].filter(x=>!live.subs.has(x)),rem=[...live.subs].filter(x=>!want.has(x));
  if(rem.length)live.ws.send(JSON.stringify({action:'unsubscribe',trades:rem,quotes:rem,bars:rem}));
  if(add.length)live.ws.send(JSON.stringify({action:'subscribe',trades:add,quotes:add,bars:add}));
  live.subs=want;
}
function startLive(){
  stopLive();MODE='live';live.stop=false;S=[];sel=null;hodRows=[];alerts=[];booting=true;t=et(Date.now()).s;
  document.body.classList.add('live');$('#fnote').textContent='Live prices from Alpaca ('+live.feed.toUpperCase()+' feed). '+(live.feed==='iex'?'IEX is one exchange, so volume and rankings cover only part of the US market.':'');setStatus('Connecting to Alpaca…');
  alerts.push({t,sym:'',msg:'Connected to Alpaca. Volume and quotes come from the '+live.feed.toUpperCase()+' feed.',kind:''});
  pollScan().then(()=>{pollNews();if(live.ok)wsConnect()});
  live.timers.push(setInterval(pollScan,15000),setInterval(pollNews,60000));
  Object.keys(dirty).forEach(k=>dirty[k]=true);
}
function stopLive(){$('#fnote').textContent='Demo Data: tickers, companies, prices and news are made up.';live.stop=true;live.timers.forEach(clearInterval);live.timers=[];try{live.ws&&live.ws.close()}catch(e){}live.ws=null;document.body.classList.remove('live')}

