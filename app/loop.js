// app/loop.js: The clock and redraw loop, background ticking, and a new Demo Data day
/* ---------- loop ---------- */
let acc=0,lastNow=performance.now(),lastScan=0,lastTape=0,lastAl=0;
function simSecond(){
  if(t>=CLOSE)return;t++;
  S.forEach(step);
  if(t===OPEN&&sel)addAlert(bySym(sel),'market open','');
  if(t===CLOSE){speed=0;$$('#spd button').forEach(b=>b.classList.toggle('on',b.dataset.s==='0'));toast(MODE==='replay'?'Replay reached the close.':'Demo market closed. Press New day to start another.')}
  dirty.chart=true;
}
function advance(now){const dt=Math.min(document.hidden?65000:1000,now-lastNow);lastNow=now;acc+=dt*speed/1000;
  let k=0;if(MODE==='live'){t=et(Date.now()).s;acc=0}else{const cap=document.hidden?4000:200;while(acc>=1&&k<cap){simSecond();acc--;k++}if(k>=cap)acc=0}return dt}
let lastCust=0;
function bgTick(){if(!document.hidden)return;const now=performance.now();advance(now);checkAlertLines();checkCustom();renderScan();if(sel&&bySym(sel)&&charts[0])try{drawChart(charts[0])}catch(e){}if(dirty.alerts){renderAlerts();dirty.alerts=false}}
(function(){let w=null;try{const src='setInterval(()=>postMessage(0),1000)';w=new Worker(URL.createObjectURL(new Blob([src],{type:'text/javascript'})));w.onmessage=bgTick}catch(e){w=null}if(!w)setInterval(bgTick,1000)})();
document.addEventListener('visibilitychange',()=>{if(!document.hidden){lastNow=performance.now();dirty.chart=dirty.scan=dirty.tape=true}else if(actx&&actx.state==='suspended')actx.resume()});
function frame(now){
  const dt=advance(now);charts.forEach(c=>{if(!c.root.hidden)animStep(c,Math.min(64,dt))});
  if(now-lastCust>1000){checkCustom();lastCust=now}
  $('#clock').textContent=ft0(t)+' ET'+(TZD?'  ·  '+ft(t).slice(0,-3)+' '+tzAbbr():'')+(MODE==='replay'?' replay':'')+(t<OPEN?' pre-market':t>=CLOSE?(MODE==='live'?' after hours':' closed'):'');
  const has=sel&&bySym(sel);
  if(!has&&!frame.blank){charts.forEach(c=>{c.ctx.setTransform(1,0,0,1,0,0);c.ctx.clearRect(0,0,c.cv.width,c.cv.height);c.lg.innerHTML=''});$('#cSym').textContent='—';$('#cPx').textContent='';$('#cChg').textContent='';$('#cInfo').textContent=MODE==='sim'?'':'Waiting for market data…';$('#pillars').innerHTML='';$('#cNews').textContent='';$('#ts').innerHTML='';frame.blank=true}
  if(has)frame.blank=false;
  /* Empty states: refreshed when there is no stock, and charts redrawn when the connection changes. */
  if(!has&&now-infoAt>500){charts.forEach(c=>{if(!c.root.hidden)chartEmpty(c,emptyWhy([],noDataMsg()))});renderInfo();infoAt=now}
  if(conn.at!==frame.connAt){frame.connAt=conn.at;dirty.chart=true;infoAt=0}
  if(has){charts.forEach(c=>{if(!c.root.hidden&&(dirty.chart||c.dirty)){drawChart(c);c.dirty=false}});if(dirty.chart)renderHead();dirty.chart=false}
  if(has&&(now-lastTape>220||dirty.tape)){renderTape();lastTape=now;dirty.tape=false}
  if(now-lastAl>500){checkAlertLines();lastAl=now}
  if(now-lastScan>700||dirty.scan){renderScan();lastScan=now;dirty.scan=false}
  if(dirty.alerts){renderAlerts();dirty.alerts=false}
  if(has&&now-infoAt>1000&&$('#pInfo').offsetParent){renderInfo();infoAt=now;if(MODE!=='sim'&&sel)fetchNews(sel)}
  requestAnimationFrame(frame);
}
function newDay(){
  enterMode('sim');$('#fnote').textContent='Demo Data: tickers, companies, prices and news are made up.';
  S=DEFS.map(mkStock);alerts=[];hodRows=[];t=PRE;booting=true;
  while(t<START){t++;S.forEach(step)}
  p5Rows=[];p5Seen.clear();checkP5();
  booting=false;
  S.filter(s=>chg(s)>0.1&&s.px>=2&&s.px<=20).sort((a,b)=>chg(b)-chg(a)).forEach((s,i)=>hodRows.push({t:START-20-i*37,sym:s.sym,px:s.hi,vol:s.vol,fl:s.float,rv:rvol(s),ch:s.hi/s.prev-1}));
  alerts.push({t:START,sym:'',msg:'Demo Data session loaded at 9:42. Every ticker, price and headline is made up. Press 5x or 20x to speed it up.',kind:''});
  const best=S.filter(s=>s.px>=2&&s.px<=20).sort((a,b)=>chg(b)-chg(a))[0];
  const keep=store.get('sym',null);select(keep&&bySym(keep)&&chg(bySym(keep))>0.05?keep:best.sym);
  renderConn();speedBtn(5);
  Object.keys(dirty).forEach(k=>dirty[k]=true);
}
function speedBtn(v){speed=v;$$('#spd button').forEach(b=>b.classList.toggle('on',+b.dataset.s===v))}

