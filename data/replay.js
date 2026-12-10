// data/replay.js: Replay: loading and playing a past day from Alpaca bars
/* Replay keeps its own clock (t, seconds since midnight ET on replayDate). Field records store the
   historical bar time as the provider time and the real wall-clock time the bars were fetched as the
   retrieval time; the replay clock is never stored as a retrieval time. Any failure keeps the app in
   Replay with an error; Demo Data is never brought in. */
let replayDay0=0,replayFeed='';
const replayMs=secs=>replayDay0+secs*1000;
function etMidnight(d){for(const h of [4,5]){const ms=Date.parse(d+'T0'+h+':00:00Z'),e=et(ms);if(e.d===d&&e.s===0)return ms}return Date.parse(d+'T05:00:00Z')}
function replayStock(sym,o){const g=o.g,src='alpaca-'+o.feed,s=initFields({sym,name:sym,newsDone:false,bars:o.hist,prints:[],pv:0,hodAt:0,lastAlert:-999,
    daily:o.dl.map((b,i)=>({t:i,o:b.o,h:b.h,l:b.l,c:b.c,v:b.v})),rb:o.rb,ri:0,replay:true,rsrc:src,rrt:o.rt},g);if(!s)return null;
  const P={src,pt:o.pd&&o.pd.t?pms(o.pd.t):null,rt:o.rt};
  if(o.pd){setF(s,'prev',o.pd.c,P,g);setF(s,'avg',(o.pd.v||0)/1e6,P,g)}
  else{setF(s,'prev',null,{src,st:'missing',why:'No daily bar before '+replayDate,rt:o.rt},g);setF(s,'avg',null,{src,st:'missing',why:'No daily bar before '+replayDate,rt:o.rt},g)}
  const B={src,pt:replayMs(o.rb[0].t),rt:o.rt};setF(s,'px',o.rb[0].o,B,g);setF(s,'vol',0,B,g);
  setF(s,'open',null,{src,st:'pending',why:'Opens at 9:30',rt:o.rt},g);setF(s,'hi',null,{src,st:'pending',why:'No trades yet',rt:o.rt},g);setF(s,'lo',null,{src,st:'pending',why:'No trades yet',rt:o.rt},g);
  setF(s,'lq',null,{src,st:'unsupported',why:'Replay estimates bid and ask from the bars',rt:null},g);
  unsupF(s,'halt','Halt data is not in Alpaca\'s feed',src,g);applyCachedFloat(s,g);return s}
/* Switch to Replay at once (empty, Loading), then fetch. Returns true when the day is loaded. */
async function startReplay(cfg){
  const syms=cfg.syms.join(','),d0=cfg.date;
  enterMode('replay');replayDate=d0;replayDay0=etMidnight(d0);replayFeed='';speedBtn(0);
  store.set('mode','replay');store.set('rDate',d0);store.set('rSyms',cfg.syms.join(', '));store.set('rStart',cfg.start);
  const g=sessionGen;setConn('loading','Loading '+cfg.syms.length+' tickers for '+d0+'…');
  $('#fnote').textContent='Replay of real 1-minute bars from '+d0+'. Trades between bars are estimated from the bars.';
  try{
  const startISO=new Date(Date.parse(d0+'T08:00:00Z')-5*864e5).toISOString(),nx=new Date(Date.parse(d0+'T12:00:00Z')+864e5).toISOString().slice(0,10);
  let endISO=nx+'T01:00:00Z';const lim=new Date(Date.now()-16*60e3).toISOString();if(endISO>lim)endISO=lim;
  const getAll=async path=>{const out={};let tok='',n=0;do{const r=await api(path+(tok?'&page_token='+encodeURIComponent(tok):''));const b=r.bars||{};for(const k in b)(out[k]=out[k]||[]).push(...b[k]);tok=r.next_page_token;n++}while(tok&&n<30);return out};
  loadCalendar(g,d0);
  let feed='sip',mins,sipErr='';
  try{mins=await getAll(`/v2/stocks/bars?symbols=${syms}&timeframe=1Min&start=${startISO}&end=${endISO}&limit=10000&adjustment=split&feed=sip`)}
  catch(e){if(g!==sessionGen)return false;sipErr=e.message||'SIP unavailable';feed='iex';mins=await getAll(`/v2/stocks/bars?symbols=${syms}&timeframe=1Min&start=${startISO}&end=${endISO}&limit=10000&adjustment=split&feed=iex`)}
  if(g!==sessionGen)return false;
  const days=await getAll(`/v2/stocks/bars?symbols=${syms}&timeframe=1Day&start=${new Date(Date.parse(d0)-420*864e5).toISOString()}&end=${d0}T00:00:00Z&limit=10000&adjustment=split&feed=${feed}`);
  if(g!==sessionGen)return false;
  const fetchedAt=Date.now();replayFeed=feed;setPart('bars',true,sipErr?'SIP unavailable, using IEX':'',g);
  let news=[],newsRt=null,newsErr='';try{const r=await api(`/v1beta1/news?symbols=${syms}&start=${startISO}&end=${endISO}&limit=50&sort=asc`);newsRt=Date.now();news=r.news||[];setPart('news',true,'',g)}catch(e){newsErr=e instanceof TypeError?'Could not reach Alpaca news':e.message;setPart('news',false,newsErr,g)}
  if(g!==sessionGen)return false;
  for(const sym of cfg.syms){
    const all=(mins[sym]||[]).map(b=>({e:et(pms(b.t)),b}));
    const rb=all.filter(x=>x.e.d===d0).map(({e,b})=>({t:e.s-e.s%60,o:b.o,h:b.h,l:b.l,c:b.c,v:b.v}));
    if(!rb.length)continue;
    let hpv=0,hv=0,hd='';const hist=all.filter(x=>x.e.d<d0).map(({e,b})=>{if(e.d!==hd){hd=e.d;hpv=0;hv=0}hpv+=(b.vw||b.c)*b.v;hv+=b.v;const k=Math.round((Date.parse(d0)-Date.parse(e.d))/864e5);return{t:e.s-e.s%60-k*86400,o:b.o,h:b.h,l:b.l,c:b.c,v:b.v,vw:hpv/Math.max(1,hv)}});
    const dl=(days[sym]||[]).filter(b=>et(pms(b.t)).d<d0),pd=dl[dl.length-1];
    const rs=replayStock(sym,{pd,rb,dl,hist,feed,rt:fetchedAt,g});if(rs)S.push(rs);
  }
  if(!S.length)throw new Error('No minute bars found for those tickers on '+d0+'. Check the date is a trading day.');
  replayHeads(news,newsRt,newsErr,d0,g);
  t=Math.min(...S.map(s=>s.rb[0].t))-1;
  while(t<cfg.start){t++;S.forEach(step)}
  booting=false;
  S.filter(s=>chgU(s)>=0.1&&s.px>=2&&s.px<=20).sort((a,b)=>chgU(b)-chgU(a)).forEach(s=>hodRows.push({t,sym:s.sym,px:s.hi,vol:s.vol,fl:s.float,rv:rvol(s),ch:chg(s)}));
  alerts.push({t,sym:'',msg:`Replaying ${d0} with ${S.length} tickers (${feed.toUpperCase()} data). Press 5x or 20x to speed it up.`,kind:''});
  const best=S.filter(s=>chg(s)!=null).sort((a,b)=>chg(b)-chg(a))[0]||S[0];select(best.sym);
  setConn('ready','Replay ready · '+feed.toUpperCase()+' data'+(sipErr?' (SIP unavailable, using IEX)':''));speedBtn(1);
  Object.keys(dirty).forEach(k=>dirty[k]=true);return true;
  }catch(e){if(g!==sessionGen)return false;const m=e instanceof TypeError?'Could not reach Alpaca':e.message;setConn('error',m);setPart('bars',false,m,g);S=[];sel=null;Object.keys(dirty).forEach(k=>dirty[k]=true);throw e}
}
/* Replay chosen but no keys on this device: stay in Replay with the saved day, and ask for keys. */
function replayWaiting(){enterMode('replay');replayDate=store.get('rDate','');replayDay0=replayDate?etMidnight(replayDate):0;setConn('waiting','Waiting for keys: add your Alpaca keys in Data source to load '+(replayDate||'the replay'));$('#fnote').textContent='Replay of real 1-minute bars'+(replayDate?' from '+replayDate:'')+'. No keys on this device.'}
function lastWeekday(){const d=new Date();do{d.setDate(d.getDate()-1)}while(d.getDay()===0||d.getDay()===6);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}

/* Replay headlines: each stock's headlines from the replay day as headline records (provider alpaca,
   publisher, publication time, and when the news reply arrived), in rnews, and its first headline of the
   day as its catalyst. Both stay hidden until the replay clock reaches their publication time. */
function replayHeads(news,rt,err,d0,g){const by={};
  news.forEach(n=>{const pt=pms(n.created_at),e=et(pt);if(e.d!==d0)return;(n.symbols||[]).forEach(k=>{if(bySym(k))(by[k]=by[k]||[]).push(mkHead({h:n.headline,provider:'alpaca',publisher:n.source,pt,rt,t:e.s,url:n.url}))})});
  S.forEach(s=>{if(err){failF(s,'rnews',err,g);failF(s,'cat',err,g);return}const list=(by[s.sym]||[]).sort((a,b)=>a.t-b.t);
    setF(s,'rnews',list,{src:'alpaca',pt:null,rt},g);
    if(list.length)setF(s,'cat',list[0],{src:'alpaca',pt:list[0].pt,rt},g);else setF(s,'cat',null,{src:'alpaca',st:'missing',why:'No headline on '+d0,rt},g)})}
