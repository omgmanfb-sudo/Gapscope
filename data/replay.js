// data/replay.js: Replay: loading and playing a past day from Alpaca bars
/* ---------- historical replay ---------- */
async function startReplay(cfg){
  const syms=cfg.syms.join(','),d0=cfg.date;
  const startISO=new Date(Date.parse(d0+'T08:00:00Z')-5*864e5).toISOString(),nx=new Date(Date.parse(d0+'T12:00:00Z')+864e5).toISOString().slice(0,10);
  let endISO=nx+'T01:00:00Z';const lim=new Date(Date.now()-16*60e3).toISOString();if(endISO>lim)endISO=lim;
  const getAll=async path=>{const out={};let tok='',n=0;do{const r=await api(path+(tok?'&page_token='+encodeURIComponent(tok):''));const b=r.bars||{};for(const k in b)(out[k]=out[k]||[]).push(...b[k]);tok=r.next_page_token;n++}while(tok&&n<30);return out};
  let feed='sip',mins;
  try{mins=await getAll(`/v2/stocks/bars?symbols=${syms}&timeframe=1Min&start=${startISO}&end=${endISO}&limit=10000&adjustment=split&feed=sip`)}
  catch(e){feed='iex';mins=await getAll(`/v2/stocks/bars?symbols=${syms}&timeframe=1Min&start=${startISO}&end=${endISO}&limit=10000&adjustment=split&feed=iex`)}
  const days=await getAll(`/v2/stocks/bars?symbols=${syms}&timeframe=1Day&start=${new Date(Date.parse(d0)-420*864e5).toISOString()}&end=${d0}T00:00:00Z&limit=10000&adjustment=split&feed=${feed}`);
  let news=[];try{const r=await api(`/v1beta1/news?symbols=${syms}&start=${startISO}&end=${endISO}&limit=50&sort=asc`);news=r.news||[]}catch(e){}
  stopLive();MODE='replay';replayDate=d0;S=[];sel=null;hodRows=[];alerts=[];booting=true;
  for(const sym of cfg.syms){
    const all=(mins[sym]||[]).map(b=>({e:et(pms(b.t)),b}));
    const rb=all.filter(x=>x.e.d===d0).map(({e,b})=>({t:e.s-e.s%60,o:b.o,h:b.h,l:b.l,c:b.c,v:b.v}));
    if(!rb.length)continue;
    let hpv=0,hv=0,hd='';const hist=all.filter(x=>x.e.d<d0).map(({e,b})=>{if(e.d!==hd){hd=e.d;hpv=0;hv=0}hpv+=(b.vw||b.c)*b.v;hv+=b.v;const k=Math.round((Date.parse(d0)-Date.parse(e.d))/864e5);return{t:e.s-e.s%60-k*86400,o:b.o,h:b.h,l:b.l,c:b.c,v:b.v,vw:hpv/Math.max(1,hv)}});
    const dl=(days[sym]||[]).filter(b=>et(pms(b.t)).d<d0),pd=dl[dl.length-1];
    S.push({sym,name:sym,prev:pd?pd.c:rb[0].o,avg:pd?pd.v/1e6:0,float:cachedFloat(sym),head:'',cat:false,newsDone:false,newsT:0,px:rb[0].o,bars:[],prints:[],vol:0,pv:0,hi:0,lo:1e9,open:null,halt:0,hodAt:0,lastAlert:-999,daily:dl.map((b,i)=>({t:i,o:b.o,h:b.h,l:b.l,c:b.c,v:b.v})),rb,ri:0,replay:true,bars:hist});
  }
  if(!S.length)throw new Error('No minute bars found for those tickers on '+d0+'. Check the date is a trading day.');
  news.forEach(n=>{const e=et(pms(n.created_at));if(e.d!==d0)return;(n.symbols||[]).forEach(k=>{const s=bySym(k);if(s&&!s.cat){s.cat=true;s.head=n.headline;s.newsT=e.s}})});
  t=Math.min(...S.map(s=>s.rb[0].t))-1;
  while(t<cfg.start){t++;S.forEach(step)}
  booting=false;
  S.filter(s=>chg(s)>=0.1&&s.px>=2&&s.px<=20).sort((a,b)=>chg(b)-chg(a)).forEach(s=>hodRows.push({t,sym:s.sym,px:s.hi,vol:s.vol,fl:s.float,rv:rvol(s),ch:chg(s)}));
  alerts.push({t,sym:'',msg:`Replaying ${d0} with ${S.length} tickers (${feed.toUpperCase()} data). Press 5x or 20x to speed it up.`,kind:''});
  const best=S.slice().sort((a,b)=>chg(b)-chg(a))[0];select(best.sym);
  setStatus('Replay · '+d0);speedBtn(1);
  $('#fnote').textContent='Replay of real 1-minute bars from '+d0+'. Trades between bars are estimated from the bars.';
  Object.keys(dirty).forEach(k=>dirty[k]=true);
}
function lastWeekday(){const d=new Date();do{d.setDate(d.getDate()-1)}while(d.getDay()===0||d.getDay()===6);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}

