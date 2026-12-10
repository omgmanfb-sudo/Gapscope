// data/price-ticks.js: Price, volume and time and sales bookkeeping for Demo Data and Replay, bid and ask
/* shared bookkeeping for a new price and volume (simulated and replay) */
function book(s,np,v,dir){
  const q=quoteOf(np);
  if(v>0){
    const up=dir>0||(dir===0&&rnd()<0.5);const nP=1+Math.floor(rnd()*3);let left=v;
    for(let i=0;i<nP&&left>0;i++){const sz=i===nP-1?left:Math.max(100,Math.round(left*rnd()/100)*100);left-=sz;const at=rnd()<0.85?(up?q.ask:q.bid):rt(np);s.prints.push([t,at,sz,at>=q.ask?1:at<=q.bid?-1:0])}
    if(s.prints.length>160)s.prints.splice(0,s.prints.length-120);
  }
  const M=tickMeta(s),g=sessionGen;
  setF(s,'px',np,M,g);setF(s,'vol',(s.vol||0)+v,M,g);s.pv+=np*v;
  if(t>=OPEN&&s.open==null)setF(s,'open',np,M,g);
  const m=Math.floor(t/60)*60;let b=s.bars[s.bars.length-1];
  if(!b||b.t!==m){b={t:m,o:np,h:np,l:np,c:np,v:0};s.bars.push(b)}
  b.h=Math.max(b.h,np);b.l=Math.min(b.l,np);b.c=np;b.v+=v;b.vw=s.pv/Math.max(1,s.vol);
  pushS(s,t,np,v);
  if(s.hi==null||np>s.hi){setF(s,'hi',np,M,g);if(chg(s)>0.1&&t-s.hodAt>45){s.hodAt=t;if(np>=2&&np<=20)hodHit(s)}}
  if(s.lo==null||np<s.lo)setF(s,'lo',np,M,g);
}
function pushS(s,tt,np,v){if(!s.b5)s.b5=[];const k=tt-tt%5,a=s.b5;let b=a[a.length-1];if(b&&k<b.t)return;
  if(!b||b.t!==k){b={t:k,o:np,h:np,l:np,c:np,v:0};a.push(b);if(a.length>8000)a.splice(0,1500)}b.h=Math.max(b.h,np);b.l=Math.min(b.l,np);b.c=np;b.v+=v;b.vw=s.pv/Math.max(1,s.vol)}
function step(s){
  if(s.replay)return stepReplay(s);
  if(s.halt){if(t<s.halt)return;setF(s,'halt',0,{src:'demo'},sessionGen);addAlert(s,'resumed trading');s.act*=1.6}
  if(rnd()<1/150)s.mu=gauss()*s.sig*0.12+(s.cat&&chg(s)>0.1?s.sig*0.02:0);
  s.act=1+(s.act-1)*0.9993;
  if(s.cat&&!s.newsDone&&t>=s.cat.t){s.newsDone=true;s.boost=0.12+rnd()*0.45;s.boostT=90;s.act=10+rnd()*12;addAlert(s,'news: '+headText(s.cat),'news')}
  let r=s.mu+s.sig*Math.sqrt(s.act)*gauss()*(t<OPEN?0.7:1);
  if(s.boostT>0){r+=Math.log(1+s.boost)/90;s.boostT--}
  if(s.px<0.5)r+=0.0004;
  const np=Math.max(tick(s.px),rt(s.px*Math.exp(r)));
  if(t>=OPEN&&s.bars.length>5){const ref=ago(s,5);if(Math.abs(np/ref-1)>0.1){setF(s,'halt',t+300,{src:'demo'},sessionGen);setF(s,'px',np,{src:'demo'},sessionGen);s.wasHalted=true;s.haltN=(s.haltN||0)+1;addAlert(s,'halted (volatility pause)','halt');s.mu*=0.3;return}}
  const base=s.avg*1e6/23400*(t<OPEN?0.3:1);
  const v=Math.round(base*s.act*(0.3+rnd()*1.4)*(1+Math.min(8,Math.abs(r)/s.sig*0.6))/100)*100;
  book(s,np,v,Math.sign(np-s.px));
}
function stepReplay(s){
  if(s.cat&&!s.newsDone&&t>=s.cat.t){s.newsDone=true;addAlert(s,'news: '+headText(s.cat),'news')}
  while(s.ri<s.rb.length&&s.rb[s.ri].t+60<=t)s.ri++;
  const M=s.rb[s.ri];if(!M||M.t>t)return;
  const k=t-M.t,pts=M.c>=M.o?[M.o,M.l,M.h,M.c]:[M.o,M.h,M.l,M.c],seg=Math.min(3,k/59*3),i=Math.min(2,Math.floor(seg));
  const np=rt(pts[i]+(pts[i+1]-pts[i])*(seg-i));
  const v=Math.max(0,Math.round(M.v/60*(0.5+rnd())/ (M.v>6000?100:1))*(M.v>6000?100:1));
  book(s,np,v,Math.sign(np-s.px));
}
function tickMeta(s){return s.replay?{src:s.rsrc,pt:replayMs(t),rt:s.rrt}:{src:'demo'}}
function quoteOf(p){const tk=tick(p);const k=Math.max(1,Math.ceil(p*0.0005/tk));return{bid:rt(p-tk*k*(0.5+rnd()*0.3)),ask:rt(p+tk*k*(0.5+rnd()*0.3))}}
/* Live: the provider's best bid and ask, or N/A (null) when there is none; never made up from the price.
   Demo Data and Replay: estimated from the price, and labelled as estimated where shown. */
const quote=s=>{if(s.live){const q=s.lq;if(q&&q.bp>0&&q.ap>0)return{bid:q.bp,ask:q.ap};return{bid:null,ask:null}}if(!s.q||s.qt!==t){s.q=quoteOf(s.px);s.qt=t}return s.q};

