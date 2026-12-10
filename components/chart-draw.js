// components/chart-draw.js: Drawing a chart: candles, indicators, drawings and value tags
function drawChart(c){if(c.ab)c.ab.hidden=!c.view.pr;
  const ctx=c.ctx,W=c.cv.clientWidth,H=c.cv.clientHeight;if(!W||!H)return;
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,H);
  const D=c.src?c.src():null,s=D?D.s:bySym(cSym(c));if(!s){chartEmpty(c,D?null:emptyWhy([],noDataMsg()));return}
  const raw0=D?D.bars:agg(s,c.tf),raw=(!D&&c.tf!=='D'&&!cs.ext)?raw0.filter(b=>{const z=tod(b.t);return z>=OPEN&&z<CLOSE}):raw0,N=raw.length;c.hb.style.display=!D&&s.halt?'block':'none';if(!D&&s.halt)c.hb.textContent='Halted · resumes '+ft(s.halt);
  if(!N){const why=D?null:emptyWhy(['bars'],s.barsErr?'Chart bars unavailable: '+s.barsErr:null);chartEmpty(c,why);if(why){c.lg.textContent='';return}
    if(s.live&&s.barsAt&&!isSecTf(c.tf)){c.lg.textContent=raw0.length?'No '+tfLong(c.tf)+' bars for '+s.sym+' in regular hours. Extended hours are off in chart settings.':'No '+tfLong(c.tf)+' bars returned by Alpaca for '+s.sym+'.';return}
    c.lg.textContent=isSecTf(c.tf)?(s.live?(s.secLoading?'Loading recent trades…':'No trades yet for '+tfLabel(c.tf)+' bars. They fill in as trades print.'):'No trades yet'):(s.live?'Loading chart…':'');return}
  chartEmpty(c,D?null:(conn.state==='error'||conn.state==='waiting')?emptyWhy([]):null,true);
  let bars=ctype==='ha'?heikin(raw):raw;
  const ak=s.sym+'|'+c.tf+'|'+N;
  if(cs.animPrice&&!D&&N){const lc=raw[N-1].c;if(c.lpk!==s.sym+'|'+c.tf||c.lp==null)c.lp=lc;else{c.lp+=(lc-c.lp)*0.3;if(Math.abs(lc-c.lp)<tick(lc)*0.3)c.lp=lc;else c.dirty=true}
    if(c.lp!==bars[N-1].c){if(bars===raw)bars=raw.slice();const lb=bars[N-1];bars[N-1]={...lb,c:c.lp,h:Math.max(lb.h,c.lp),l:Math.min(lb.l,c.lp)}}}
  c.lpk=s.sym+'|'+c.tf;
  const UP=cs.upC||colors.up,DN=cs.dnC||colors.dn,FNT=cs.text+'px "Inter Tight",system-ui,sans-serif';
  if(cs.bg&&!c.fixed){ctx.fillStyle=cs.bg;ctx.fillRect(0,0,W,H)}
  const IX=isx,C=Object.assign({},colors,{vw:IX.vwap.color||colors.vw,e9:IX.e9.color||colors.e9,e20:IX.e20.color||colors.e20,e200:IX.e200.color||colors.e200,bb:IX.bb.color||colors.bb}),K={vma:IX.vol.maColor||colors.bb,vu:IX.vol.up||UP,vd:IX.vol.dn||DN,mc:IX.macd.mc||colors.e9,ms:IX.macd.sc||colors.vw,hu:IX.macd.hu||colors.up,hd:IX.macd.hd||colors.dn,rs:IX.rsi.color||colors.e20},LB={vwap:'VWAP',e9:maName(IX.e9),e20:maName(IX.e20),e200:maName(IX.e200),vma:'MA '+IX.vol.maLen,macd:'MACD '+IX.macd.fast+' '+IX.macd.slow+' '+IX.macd.sig,rsi:'RSI '+IX.rsi.len},daily=!D&&c.tf==='D',tfs=daily?1:(D?60:tfSec(c.tf)),secs=!D&&isSecTf(c.tf);
  const n=Math.max(15,c.view.n);c.view.off=Math.max(-n*0.8,Math.min(c.view.off,N-10));
  const offE=c.view.off-(c.fixed?0:cs.rightPad),stRaw=N-offE-n,st=Math.max(0,Math.floor(stRaw)),lead=st-stRaw,end=Math.max(st,Math.min(N,Math.ceil(stRaw+n)+1)),vis=bars.slice(st,end);
  const SRC=k=>raw.map(b=>srcV(b,k)),MAx=o=>maOf(SRC(o.src),Math.max(1,o.len|0),o.type);
  const E9=ind.e9?MAx(IX.e9):null,E20=ind.e20?MAx(IX.e20):null,E200=ind.e200?MAx(IX.e200):null;
  const mS=SRC(IX.macd.src),mF=ema(mS,IX.macd.fast),mL=ema(mS,IX.macd.slow),macd=mF.map((v,i)=>v-mL[i]),sig=ema(macd,IX.macd.sig);
  const bS=ind.bb?SRC(IX.bb.src):null,BM=ind.bb?sma(bS,IX.bb.len):null,BS=ind.bb?stdev(bS,IX.bb.len,BM):null,BK=+IX.bb.mult||2,RS=ind.rsi?rsi(SRC(IX.rsi.src),IX.rsi.len):null;
  const axW=W<520?50:62,axH=20,top=24,inner=H-axH-top;
  const volH=ind.vol?Math.round(inner*0.13):0,mH=ind.macd?Math.round(inner*0.15):0,rH=ind.rsi?Math.round(inner*0.14):0;
  const SR=runScripts(raw),SP=SR.filter(r=>!r.err&&!r.overlay),sH=SP.length?Math.round(inner*0.14):0;
  const pH=inner-volH-mH-rH-sH*SP.length-6,cw=(W-axW)/n,X=i=>(i+lead+0.5)*cw;
  let hi=-1e9,lo=1e9;
  vis.forEach((b,i)=>{hi=Math.max(hi,b.h);lo=Math.min(lo,b.l);const j=st+i;
    if(!daily&&ind.vwap&&b.vw){hi=Math.max(hi,b.vw);lo=Math.min(lo,b.vw)}
    if(ind.e9&&E9[j]!=null){hi=Math.max(hi,E9[j]);lo=Math.min(lo,E9[j])}
    if(ind.e20&&E20[j]!=null){hi=Math.max(hi,E20[j]);lo=Math.min(lo,E20[j])}
    if(BM&&BM[j]!=null){hi=Math.max(hi,BM[j]+BK*BS[j]);lo=Math.min(lo,BM[j]-BK*BS[j])}});
  if(!vis.length){hi=raw[N-1].h;lo=raw[N-1].l}
  const pad=(hi-lo)*0.07||hi*0.01;hi+=pad;lo-=pad;
  if(c.view.pr){hi=c.view.pr.hi;lo=c.view.pr.lo;c.ahk=null}
  else if(cs.animScale){const k=s.sym+'|'+c.tf;if(c.ahk!==k||c.ah==null){c.ah=hi;c.al=lo;c.ahk=k}else{const r=(hi-lo)||1;c.ah+=(hi-c.ah)*0.22;c.al+=(lo-c.al)*0.22;if(Math.abs(hi-c.ah)>r*0.002||Math.abs(lo-c.al)>r*0.002)c.dirty=true;else{c.ah=hi;c.al=lo}hi=c.ah;lo=c.al}}
  const LG=cs.scale==='log'&&lo>0,fS=LG?Math.log:(v=>v),fI=LG?Math.exp:(v=>v),fh=fS(hi),fl=fS(lo),INV=cs.invert;
  const Y=p=>{const y=(fh-fS(Math.max(p,LG?1e-9:-1e18)))/(fh-fl)*pH;return top+(INV?pH-y:y)}, P=y=>{let u=(y-top)/pH;if(INV)u=1-u;return fI(fh-u*(fh-fl))};
  const pBase=vis.length?vis[0].c:raw[N-1].c;
  const idxOf=tt=>{if(daily)return tt;let a=0,z=N-1;if(tt<raw[0].t)return -1;while(a<z){const m=(a+z+1)>>1;if(raw[m].t<=tt)a=m;else z=m-1}return a+((tt-raw[a].t)/tfs)};
  const XT=tt=>X(idxOf(tt)-st), TX=x=>{const fi=x/cw-0.5-lead+st,i=Math.max(0,Math.min(N-1,Math.round(fi)));return daily?Math.round(fi):raw[i].t+(fi>N-1?Math.round(fi-(N-1))*tfs:0)};
  const barAt=x=>{const i=Math.round(x/cw-0.5-lead+st);return i>=0&&i<N?raw[i]:null};
  c.meta={top,pH,hi,lo,cw,axW,axH,P,Y,XT,TX,daily,W,H,st,lead,N,barAt,rp:c.fixed?0:cs.rightPad};if(c.gb)c.gb.hidden=c.view.off<=2;
  ctx.font=FNT;ctx.textBaseline='middle';
  if(cs.watermark&&!c.fixed){ctx.save();ctx.globalAlpha=0.07;ctx.fillStyle=C.ink;ctx.textAlign='center';const wt=s.sym+' · '+(daily?'1D':tfLabel(c.tf));let wf=Math.round(Math.min(pH/3,90));ctx.font='700 '+wf+'px "Inter Tight",system-ui';const ww=ctx.measureText(wt).width;if(ww>(W-axW)*0.8){wf=Math.floor(wf*(W-axW)*0.8/ww);ctx.font='700 '+wf+'px "Inter Tight",system-ui'}ctx.fillText(wt,(W-axW)/2,top+pH/2);ctx.restore();ctx.font=FNT;ctx.textBaseline='middle'}
  if(cs.session&&(!daily&&!D||D)){ctx.fillStyle=C.pn2;if(!daily)vis.forEach((b,i)=>{const z=tod(b.t);if(z<OPEN||z>=CLOSE)ctx.fillRect((i+lead)*cw,top,cw+0.5,inner)})}
  if(!daily&&cs.daySep){ctx.strokeStyle=C.mu;ctx.fillStyle=C.mu;ctx.textAlign='left';vis.forEach((b,i)=>{const pb=bars[st+i-1];if(pb&&Math.floor(pb.t/86400)!==Math.floor(b.t/86400)){const x=Math.round((i+lead)*cw)+0.5;ctx.setLineDash([2,3]);ctx.beginPath();ctx.moveTo(x,top);ctx.lineTo(x,H-axH);ctx.stroke();ctx.setLineDash([]);ctx.fillText(dayLabel(Math.floor(b.t/86400)),x+4,top+pH-8)}})}
  if(cs.wsess!=='off'&&!daily&&!D){const ss=WSESS.map(z=>[z,sessET(z)]);ss.forEach(([z,se],r)=>{let run=null;const flush=(i)=>{if(!run)return;const x0=(run+lead)*cw,x1=(i+lead)*cw;ctx.fillStyle=z[4];
      if(cs.wsess==='shade'){ctx.globalAlpha=0.07;ctx.fillRect(x0,top,x1-x0,pH);ctx.globalAlpha=1}ctx.globalAlpha=0.85;ctx.fillRect(x0,top+pH-(3-r)*5,x1-x0,3);ctx.globalAlpha=1;if(x1-x0>50){ctx.fillStyle=z[4];ctx.textAlign='left';ctx.font='600 10px "Inter Tight",system-ui';ctx.fillText(z[0],Math.max(2,x0+3),top+pH-20-r*11);ctx.font=FNT}run=null};
      vis.forEach((b,i)=>{const on=inSess(tod(b.t),se[0],se[1]);if(on&&run===null)run=i;if(!on&&run!==null)flush(i)});flush(vis.length)})}
  const stp=nice((hi-lo)/Math.max(3,pH/32)),GL=[];ctx.strokeStyle=C.ln;ctx.lineWidth=1;ctx.fillStyle=C.mu;ctx.textAlign='left';const gH=cs.grid==='both'||cs.grid==='h',gV=cs.grid==='both'||cs.grid==='v';
  const axLab=p=>cs.scale==='pct'?((p/pBase-1)*100).toFixed(Math.abs(p/pBase-1)<0.1?2:1)+'%':fp(p);
  for(let p=Math.ceil(lo/stp)*stp;p<=hi;p+=stp){const y=Math.round(Y(p))+0.5;if(gH){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W-axW,y);ctx.stroke()}GL.push([y,axLab(p)])}
  const every=Math.max(1,Math.ceil(70/cw));ctx.textAlign='center';
  vis.forEach((b,i)=>{const j=st+i;if(j%every)return;const x=X(i);if(gV){ctx.strokeStyle=C.ln;ctx.globalAlpha=0.5;ctx.beginPath();ctx.moveTo(Math.round(x)+0.5,top);ctx.lineTo(Math.round(x)+0.5,H-axH);ctx.stroke();ctx.globalAlpha=1}
    ctx.fillStyle=C.mu;ctx.fillText(daily?(b.today||j===N-1?'Today':'−'+(N-1-j)+'d'):secs?ft(b.t):ft(b.t).slice(0,-3),x,H-axH/2)});
  function line(arr,f,col,w,dash){ctx.strokeStyle=col;ctx.lineWidth=w;ctx.setLineDash(dash||[]);ctx.beginPath();let on=false;arr.forEach((v,i)=>{if(v==null||isNaN(v))return;const x=X(i),y=f(v);on?ctx.lineTo(x,y):ctx.moveTo(x,y);on=true});ctx.stroke();ctx.setLineDash([])}
  function drawScript(r,F,ov){
    r.hlines.forEach(h=>{ctx.strokeStyle=h.color;ctx.setLineDash([4,4]);ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(0,F(h.p));ctx.lineTo(W-axW,F(h.p));ctx.stroke();ctx.setLineDash([])});
    if(!ov&&r.bg)r.bg.slice(st,end).forEach((cl,i)=>{if(typeof cl==='string'){ctx.fillStyle=cl;ctx.fillRect((i+lead)*cw,F(1e12)-0,cw+0.5,0)}});
    r.plots.forEach(pl=>{const d=pl.d.slice(st,end),cs=Array.isArray(pl.color)?pl.color.slice(st,end):null,c0=typeof pl.color==='string'?pl.color:C.ac;
      if(/histogram|columns/.test(pl.style)){d.forEach((v,i)=>{if(isNaN(v))return;ctx.fillStyle=cs?(typeof cs[i]==='string'?cs[i]:c0):c0;const y0=F(0),y1=F(v);ctx.fillRect(X(i)-cw*0.3,Math.min(y0,y1),Math.max(1,cw*0.6),Math.max(1,Math.abs(y1-y0)))});return}
      if(/circles|cross/.test(pl.style)){d.forEach((v,i)=>{if(isNaN(v))return;ctx.fillStyle=cs?(typeof cs[i]==='string'?cs[i]:c0):c0;ctx.beginPath();ctx.arc(X(i),F(v),2.5,0,7);ctx.fill()});return}
      ctx.lineWidth=pl.w;for(let i=1;i<d.length;i++){if(isNaN(d[i])||isNaN(d[i-1]))continue;ctx.strokeStyle=cs?(typeof cs[i]==='string'?cs[i]:c0):c0;ctx.beginPath();ctx.moveTo(X(i-1),F(d[i-1]));if(/step/.test(pl.style))ctx.lineTo(X(i),F(d[i-1]));ctx.lineTo(X(i),F(d[i]));ctx.stroke()}});
    if(ov)r.shapes.forEach(sh=>{const cl=typeof sh.color==='string'?sh.color:C.ac;sh.d.slice(st,end).forEach((v,i)=>{if(!v||isNaN(v))return;const b=vis[i];if(!b)return;const below=/below/.test(sh.loc),up=/up/.test(sh.style)||(below&&!/down/.test(sh.style)),y=below?F(b.l)+10:F(b.h)-10,x=X(i);ctx.fillStyle=cl;ctx.beginPath();
      if(/triangle|arrow|label/.test(sh.style)){if(up){ctx.moveTo(x,y-5);ctx.lineTo(x-5,y+4);ctx.lineTo(x+5,y+4)}else{ctx.moveTo(x,y+5);ctx.lineTo(x-5,y-4);ctx.lineTo(x+5,y-4)}ctx.fill()}else{ctx.arc(x,y,3.5,0,7);ctx.fill()}
      if(sh.text){ctx.font='600 11px "Inter Tight",system-ui';ctx.textAlign='center';ctx.fillText(String(sh.text),x,below?y+13:y-13);ctx.font=FNT}})})}
  ctx.save();ctx.beginPath();ctx.rect(0,0,W-axW,H);ctx.clip();
  let py=top+pH+6;const panes=[],PTG=[],PS=[],le=Math.max(st,end-1);
  const grp=(y0,y1)=>{const g={y0,y1,T:[]};PTG.push(g);return g.T};
  const sep=y=>{ctx.fillStyle=C.ln;ctx.fillRect(0,Math.round(y)-1,W,2)};
  const ticks=(lo0,hi0,F,fmt,n,skip0)=>{const s=nice((hi0-lo0)/(n||2)||1);for(let v=Math.ceil(lo0/s)*s;v<=hi0+s*1e-6;v+=s){const z=Math.abs(v)<s*1e-6?0:v;if(skip0&&z===0)continue;const y=F(z);PS.push([y,fmt(z)]);if(gH){ctx.strokeStyle=C.ln;ctx.globalAlpha=0.6;ctx.beginPath();ctx.moveTo(0,Math.round(y)+0.5);ctx.lineTo(W-axW,Math.round(y)+0.5);ctx.stroke();ctx.globalAlpha=1}}};
  const V20=volH&&IX.vol.ma?sma(raw.map(b=>b.v),Math.max(1,IX.vol.maLen|0)):null;
  if(volH){const vy=py,vm=Math.max(...vis.map(b=>b.v))||1,VY=v=>vy+volH-(v/vm)*(volH-4),T=grp(vy,vy+volH);sep(vy-3);ticks(0,vm,VY,fv,2,true);
    vis.forEach((b,i)=>{const h=b.v/vm*(volH-4);ctx.fillStyle=b.c>=b.o?K.vu:K.vd;ctx.globalAlpha=cs.volAlpha/100;ctx.fillRect(X(i)-cw*0.35,vy+volH-h,Math.max(1,cw*0.7),h)});ctx.globalAlpha=1;
    if(V20)line(V20.slice(st,end),VY,K.vma,IX.vol.w);const lb=raw[le];
    if(lb&&IX.vol.tag){T.push({y:VY(lb.v),t:fv(lb.v),c:lb.c>=lb.o?K.vu:K.vd,n:'Volume'});if(V20&&V20[le]!=null)T.push({y:VY(V20[le]),t:fv(V20[le]),c:K.vma,n:LB.vma})}
    panes.push(['vol','Volume',vy,j=>{if(!IX.vol.lg)return[];const r=[[fv(raw[j].v),raw[j].c>=raw[j].o?K.vu:K.vd]];if(V20)r.push([LB.vma+' '+(V20[j]!=null?fv(V20[j]):'—'),K.vma]);return r}]);py+=volH}
  if(mH){const ms=macd.slice(st,end),ss=sig.slice(st,end),my=py,hs=ms.map((v,i)=>v-ss[i]);const mx=Math.max(...ms.map(Math.abs),...ss.map(Math.abs),...hs.map(Math.abs))||1;const MY=v=>my+mH/2-v/mx*(mH/2-4),T=grp(my,my+mH);
    sep(my);ticks(-mx,mx,MY,fx,2);
    hs.forEach((hv,i)=>{const pv=i?hs[i-1]:(st>0?macd[st-1]-sig[st-1]:hv);ctx.fillStyle=hv>=0?K.hu:K.hd;ctx.globalAlpha=Math.abs(hv)>=Math.abs(pv)?0.75:0.4;const y0=MY(0),y1=MY(hv);ctx.fillRect(X(i)-cw*0.3,Math.min(y0,y1),Math.max(1,cw*0.6),Math.max(1,Math.abs(y1-y0)))});ctx.globalAlpha=1;
    line(ms,MY,K.mc,IX.macd.w);line(ss,MY,K.ms,IX.macd.w);
    if(IX.macd.tag){const mv=macd[le],sv=sig[le],hv2=mv-sv;T.push({y:MY(hv2),t:fx(hv2),c:hv2>=0?K.hu:K.hd,n:'Histogram'});T.push({y:MY(mv),t:fx(mv),c:K.mc,n:'MACD'});T.push({y:MY(sv),t:fx(sv),c:K.ms,n:'Signal'})}
    panes.push(['macd',LB.macd,my,j=>IX.macd.lg?[[fx(macd[j]),K.mc],[fx(sig[j]),K.ms],[fx(macd[j]-sig[j]),macd[j]-sig[j]>=0?K.hu:K.hd]]:[]]);py+=mH}
  if(rH){const ry=py,RY=v=>ry+4+(100-v)/100*(rH-8),rs=RS.slice(st,end),T=grp(ry,ry+rH);sep(ry);
    ctx.strokeStyle=C.mu;ctx.globalAlpha=0.5;ctx.setLineDash([3,3]);[IX.rsi.os,IX.rsi.ob].forEach(v=>{ctx.beginPath();ctx.moveTo(0,RY(v));ctx.lineTo(W-axW,RY(v));ctx.stroke()});ctx.setLineDash([]);
    ctx.fillStyle=K.rs;ctx.globalAlpha=0.06;ctx.fillRect(0,RY(IX.rsi.ob),W-axW,RY(IX.rsi.os)-RY(IX.rsi.ob));ctx.globalAlpha=1;
    line(rs,RY,K.rs,IX.rsi.w);PS.push([RY(IX.rsi.ob),String(IX.rsi.ob)]);PS.push([RY(IX.rsi.os),String(IX.rsi.os)]);if(IX.rsi.tag&&RS[le]!=null)T.push({y:RY(RS[le]),t:RS[le].toFixed(1),c:K.rs,n:'RSI'});
    panes.push(['rsi',LB.rsi,ry,j=>IX.rsi.lg?[[RS[j]!=null?RS[j].toFixed(1):'—',K.rs]]:[]]);py+=rH}
  SP.forEach(r=>{const sy=py;let a=1e9,b=-1e9;r.plots.forEach(pl=>pl.d.slice(st,end).forEach(v=>{if(!isNaN(v)){a=Math.min(a,v);b=Math.max(b,v)}}));r.hlines.forEach(h=>{a=Math.min(a,h.p);b=Math.max(b,h.p)});if(a>b){a=0;b=1}if(a===b){a-=1;b+=1}
    const SY=v=>sy+4+(b-v)/(b-a)*(sH-8),T=grp(sy,sy+sH);sep(sy);ticks(a,b,SY,fx,2);drawScript(r,SY,false);r.plots.forEach(pl=>{const v=pl.d[le];if(!isNaN(v))T.push({y:SY(v),t:fx(v),c:typeof pl.color==='string'?pl.color:C.ac,n:pl.title})});
    panes.push(['s:'+r.id,r.title,sy,j=>r.plots.map(pl=>[fx(pl.d[j]),typeof pl.color==='string'?pl.color:C.ac])]);py+=sH});
  ctx.restore();
  ctx.save();ctx.beginPath();ctx.rect(0,top,W-axW,pH);ctx.clip();
  SR.filter(r=>!r.err&&r.overlay&&r.bg).forEach(r=>{r.bg.slice(st,end).forEach((cl,i)=>{if(typeof cl==='string'){ctx.fillStyle=cl;ctx.fillRect((i+lead)*cw,top,cw+0.5,pH)}})});
  if(BM){const bm=BM.slice(st,end),bs=BS.slice(st,end),bu=bm.map((v,i)=>v==null?null:v+BK*bs[i]),bl=bm.map((v,i)=>v==null?null:v-BK*bs[i]);if(IX.bb.fill){ctx.fillStyle=C.bb;ctx.globalAlpha=0.07;ctx.beginPath();let f=-1;bu.forEach((v,i)=>{if(v==null)return;if(f<0){ctx.moveTo(X(i),Y(v));f=i}else ctx.lineTo(X(i),Y(v))});for(let i=bl.length-1;i>=Math.max(0,f);i--)if(bl[i]!=null)ctx.lineTo(X(i),Y(bl[i]));if(f>=0)ctx.fill();ctx.globalAlpha=1}line(bm,Y,C.bb,IX.bb.w,[4,3]);line(bu,Y,C.bb,IX.bb.w);line(bl,Y,C.bb,IX.bb.w)}
  if(ctype==='line')line(vis.map(b=>b.c),Y,C.ac,1.8);
  else vis.forEach((b,i)=>{const x=X(i),upc=b.c>=b.o;ctx.strokeStyle=ctx.fillStyle=upc?UP:DN;ctx.lineWidth=1;const xr=Math.round(x)+0.5;ctx.beginPath();
    if(cs.wick||ctype==='bar'){ctx.moveTo(xr,Y(b.h));ctx.lineTo(xr,Y(b.l))}
    if(ctype==='bar'){ctx.moveTo(x-cw*0.35,Y(b.o));ctx.lineTo(xr,Y(b.o));ctx.moveTo(xr,Y(b.c));ctx.lineTo(x+cw*0.35,Y(b.c));ctx.stroke()}
    else{ctx.stroke();let y1=Y(Math.max(b.o,b.c)),y2=Y(Math.min(b.o,b.c));if(y1>y2)[y1,y2]=[y2,y1];if(ctype==='hollow'&&upc){ctx.strokeRect(Math.round(x-cw*0.36)+0.5,Math.round(y1)+0.5,Math.max(1,Math.round(cw*0.72)-1),Math.max(1,Math.round(y2-y1)))}else ctx.fillRect(x-cw*0.36,y1,Math.max(1,cw*0.72),Math.max(1,y2-y1))}});
  if(!daily&&ind.vwap)line(vis.map(b=>b.vw),Y,C.vw,IX.vwap.w,LSD[IX.vwap.ls]);
  if(ind.e9)line(E9.slice(st,end),Y,C.e9,IX.e9.w,LSD[IX.e9.ls]);
  if(ind.e20)line(E20.slice(st,end),Y,C.e20,IX.e20.w,LSD[IX.e20.ls]);
  if(ind.e200)line(E200.slice(st,end),Y,C.e200,IX.e200.w,LSD[IX.e200.ls]);
  SR.filter(r=>!r.err&&r.overlay).forEach(r=>drawScript(r,Y,true));
  // drawings
  if(!D){const list=getDr(s.sym).filter(d=>!!d.d===daily);if(c.draft)list.push(c.draft);
    list.forEach(d=>{ctx.lineWidth=1.5;ctx.strokeStyle=d.k==='hline'?C.warn:C.ac;ctx.fillStyle=C.ac;
      if(d.k==='hline'){const y=Y(d.a.p);ctx.setLineDash([6,4]);ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W-axW,y);ctx.stroke();ctx.setLineDash([]);tag(4,y,'Alert '+fp(d.a.p),C.warn,'left',true);return}
      if(!d.b)return;const x1=XT(d.a.t),y1=Y(d.a.p),x2=XT(d.b.t),y2=Y(d.b.p);
      if(d.k==='trend'){ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke()}
      if(d.k==='rect'){ctx.globalAlpha=0.12;ctx.fillRect(Math.min(x1,x2),Math.min(y1,y2),Math.abs(x2-x1),Math.abs(y2-y1));ctx.globalAlpha=1;ctx.strokeRect(Math.min(x1,x2),Math.min(y1,y2),Math.abs(x2-x1),Math.abs(y2-y1))}
      if(d.k==='fib'){FIB.forEach(f=>{const p=d.b.p+(d.a.p-d.b.p)*f,y=Y(p);ctx.globalAlpha=f===0.5||f===0.618?1:0.6;ctx.beginPath();ctx.moveTo(Math.min(x1,x2),y);ctx.lineTo(W-axW,y);ctx.stroke();ctx.globalAlpha=1;ctx.fillStyle=C.ac;ctx.textAlign='left';ctx.fillText((f*100).toFixed(1)+'%  '+fp(p),Math.min(x1,x2)+4,y-8)})}
      if(d.k==='measure'){const dp=d.b.p-d.a.p,col=dp>=0?C.up:C.dn;ctx.strokeStyle=col;ctx.globalAlpha=0.15;ctx.fillStyle=col;ctx.fillRect(Math.min(x1,x2),Math.min(y1,y2),Math.abs(x2-x1),Math.abs(y2-y1));ctx.globalAlpha=1;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();
        const nb=Math.round(Math.abs(idxOf(d.b.t)-idxOf(d.a.t)));tag((x1+x2)/2,Math.min(y1,y2)-12,(dp>=0?'+':'−')+fp(Math.abs(dp))+'  '+fpc(dp/d.a.p)+'  '+nb+' bars',col,'center')}
    })}
  ctx.restore();
  {const MT=[],lb=raw[le],add=(k,v,col,nm)=>{if(v==null||isNaN(v)||(k&&IX[k]&&!IX[k].tag))return;const y=Y(v);if(y>top+4&&y<top+pH-4)MT.push({y,t:fp(v),c:col,n:nm})};
    const showT=cs.indTags&&!c.fixed,cd=cs.countdown&&!daily&&!D&&t<CLOSE,lyy=Y(bars[N-1].c),res=cs.lastLabel&&lyy>top&&lyy<top+pH?[lyy-9,lyy+9+(cd?13:0)]:null;
    if(showT&&lb){if(!daily&&ind.vwap&&lb.vw)add('vwap',lb.vw,C.vw,'VWAP');if(ind.e9)add('e9',E9[le],C.e9,LB.e9);if(ind.e20)add('e20',E20[le],C.e20,LB.e20);if(ind.e200)add('e200',E200[le],C.e200,LB.e200);if(BM&&BM[le]!=null){add('bb',BM[le]+BK*BS[le],C.bb,'BB upper');add('bb',BM[le]-BK*BS[le],C.bb,'BB lower')}
      SR.filter(r=>!r.err&&r.overlay).forEach(r=>r.plots.forEach(pl=>add(null,pl.d[le],typeof pl.color==='string'?pl.color:C.ac,pl.title)))}
    const placed=showT?placeTags(MT,top,top+pH,res).concat(PTG.flatMap(g=>placeTags(g.T,g.y0,g.y1,null))):[];
    const busy=y=>placed.some(q=>Math.abs(q.y-y)<12)||(res&&y>res[0]-6&&y<res[1]+6);
    ctx.textAlign='left';ctx.fillStyle=C.mu;ctx.font=FNT;GL.forEach(([y,tx])=>{if(y>top+6&&y<top+pH-4&&!busy(y))ctx.fillText(tx,W-axW+7,y)});
    ctx.font='11px "Inter Tight",system-ui';PS.forEach(([y,tx])=>{if(!busy(y))ctx.fillText(tx,W-axW+7,y)});
    drawTags(placed);ctx.font=FNT}
  function placeTags(T,y0,y1,res){T=T.filter(x=>x.y>=y0-2&&x.y<=y1+2);if(!T.length)return T;T.sort((p,q)=>p.y-q.y);const G=14;
    if(res){const mid=(res[0]+res[1])/2,A=T.filter(x=>x.y<mid).reverse(),B=T.filter(x=>x.y>=mid);let lim=res[0]-G/2;A.forEach(x=>{if(x.y>lim)x.y=lim;lim=x.y-G});lim=res[1]+G/2;B.forEach(x=>{if(x.y<lim)x.y=lim;lim=x.y+G});T=A.reverse().concat(B)}
    else{for(let k=1;k<T.length;k++)if(T[k].y<T[k-1].y+G)T[k].y=T[k-1].y+G;const over=T[T.length-1].y-(y1-G/2);if(over>0)T.forEach(x=>x.y-=over);const und=y0+G/2-T[0].y;if(und>0)T.forEach(x=>x.y+=und)}
    return T.filter(x=>x.y>y0+5&&x.y<y1-5)}
  function drawTags(T){ctx.font='600 11px "Inter Tight",system-ui';ctx.textAlign='left';T.forEach(x=>{const tw=ctx.measureText(x.t).width,w=Math.min(axW-4,tw+10);ctx.fillStyle=x.c;rrect(ctx,W-axW+2,x.y-7,w,14,3);ctx.fill();ctx.fillStyle=txtOn(x.c);ctx.fillText(x.t,W-axW+7,x.y+0.5);
      if(cs.indNames&&x.n){const nw=ctx.measureText(x.n).width+10,nx=W-axW-nw-3;ctx.fillStyle=C.pn;ctx.globalAlpha=0.9;rrect(ctx,nx,x.y-7,nw,14,3);ctx.fill();ctx.globalAlpha=1;ctx.strokeStyle=x.c;ctx.lineWidth=1;ctx.stroke();ctx.fillStyle=x.c;ctx.fillText(x.n,nx+5,x.y+0.5)}})}
  const last=bars[N-1],ly=Y(last.c);if(ly>top&&ly<top+pH){const col=last.c>=last.o?UP:DN;if(cs.lastLine){ctx.setLineDash([2,3]);ctx.strokeStyle=col;ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(0,ly);ctx.lineTo(W-axW,ly);ctx.stroke();ctx.setLineDash([])}
    if(cs.lastLabel){const cd=cs.countdown&&!daily&&!D&&t<CLOSE,tc=txtOn(col);ctx.fillStyle=col;rrect(ctx,W-axW+1,ly-9,axW-2,cd?31:18,3);ctx.fill();ctx.fillStyle=tc;ctx.textAlign='left';ctx.font='600 '+cs.text+'px "Inter Tight",system-ui';ctx.fillText(cs.scale==='pct'?axLab(last.c):fp(last.c),W-axW+6,ly);
      if(cd){const left=tfs-(Math.floor(t)%tfs);const mm=Math.floor(left/60),ss=left%60;ctx.globalAlpha=0.85;ctx.font='500 10.5px "Inter Tight",system-ui';ctx.fillText((mm>=60?Math.floor(mm/60)+':'+String(mm%60).padStart(2,'0'):mm)+':'+String(ss).padStart(2,'0'),W-axW+6,ly+14);ctx.globalAlpha=1}ctx.font=FNT}}
  function tag(x,y,txt,col,al,soft){ctx.font='600 12px "Inter Tight",system-ui';const w=ctx.measureText(txt).width+10;const x0=al==='left'?x:al==='center'?x-w/2:x-w;ctx.fillStyle=col;ctx.globalAlpha=soft?0.85:1;ctx.fillRect(x0,y-9,w,18);ctx.globalAlpha=1;ctx.fillStyle=soft?'#000':'#fff';ctx.textAlign='left';ctx.fillText(txt,x0+5,y);ctx.font=FNT}
  let hb=raw[N-1],hj=N-1;const hv=c.hover;
  if(hv&&hv.x<W-axW&&vis.length){const i=Math.max(0,Math.min(vis.length-1,Math.round(hv.x/cw-0.5-lead)));hb=raw[st+i];hj=st+i;
    ctx.strokeStyle=C.mu;ctx.setLineDash(cs.xhair==='dash'?[3,3]:cs.xhair==='dot'?[1,3]:[]);ctx.beginPath();ctx.moveTo(X(i),top);ctx.lineTo(X(i),H-axH);ctx.moveTo(0,hv.y);ctx.lineTo(W-axW,hv.y);ctx.stroke();ctx.setLineDash([]);
    if(hv.y>top&&hv.y<top+pH){ctx.fillStyle=C.ink;ctx.fillRect(W-axW,hv.y-9,axW,18);ctx.fillStyle=C.pn;ctx.textAlign='left';ctx.fillText(axLab(P(hv.y)),W-axW+6,hv.y)}
    const tl=daily?(hj===N-1?'Today':(N-1-hj)+' days ago'):(D?'':(Math.floor(hb.t/86400)!==0?dayLabel(Math.floor(hb.t/86400))+'  ':'')+(secs?ft(hb.t):ft(hb.t).slice(0,-3)));
    if(tl){ctx.font='600 11px "Inter Tight",system-ui';const tw=ctx.measureText(tl).width+12,tx=Math.max(0,Math.min(W-axW-tw,X(i)-tw/2));ctx.fillStyle=C.ink;ctx.fillRect(tx,H-axH,tw,axH);ctx.fillStyle=C.pn;ctx.textAlign='left';ctx.fillText(tl,tx+6,H-axH/2);ctx.font=FNT}}
  const L=[[daily?(hj===N-1?'Today':'−'+(N-1-hj)+'d'):(D?'':secs?ft(hb.t):ft(hb.t).slice(0,-3)),''],['O '+fp(hb.o),''],['H '+fp(hb.h),''],['L '+fp(hb.l),''],['C '+fp(hb.c),hb.c>=hb.o?'up':'dn'],['V '+fv(hb.v),'']];
  if(D)L[0][0]=ft(hb.t).slice(0,-3);
  if(!daily&&ind.vwap&&hb.vw&&IX.vwap.lg)L.push(['VWAP '+fp(hb.vw),'',C.vw]);else if(!daily&&ind.vwap)L.push(['VWAP','',C.vw,'vwap']);
  if(L.length>6&&L[6][0].startsWith('VWAP'))L[6][3]='vwap';
  const fq=v=>v==null||isNaN(v)?'—':fp(v);[['e9',E9],['e20',E20],['e200',E200]].forEach(([k,A])=>{if(ind[k])L.push([LB[k]+(IX[k].lg?' '+fq(A[hj]):''),'',C[k],k])});
  if(BM)L.push(['BB '+IX.bb.len+' '+BK+(IX.bb.lg&&BM[hj]!=null?'  '+fp(BM[hj]-BK*BS[hj])+'–'+fp(BM[hj]+BK*BS[hj]):''),'',C.bb,'bb']);
  SR.forEach(r=>{if(r.err)L.push(['⚠ '+r.title+': script error','dn',null,'s:'+r.id]);else if(r.overlay){let first=true;r.plots.forEach(pl=>{const v=pl.d[hj];L.push([pl.title+' '+(isNaN(v)?'':fp(v)),'',typeof pl.color==='string'?pl.color:null,first?'s:'+r.id:null]);first=false});if(first)L.push([r.title,'',null,'s:'+r.id])}});
  if(!D&&!c.fixed&&c.i===0&&hj===N-1)SR.forEach(r=>{if(r.err)return;r.alerts.forEach(a=>{const k=s.sym+'|'+r.title+'|'+a.title;if(a.d[N-1]&&!isNaN(a.d[N-1])&&raw[N-1].t!==scriptAlertSeen[k]){scriptAlertSeen[k]=raw[N-1].t;addAlert(s,a.title,'script')}})});
  if(!cs.lgOHLC)L.splice(1,5);if(!cs.lgInd)for(let q=L.length-1;q>=1;q--)if(L[q][3])L.splice(q,1);
  c.lg.innerHTML=(c.fixed?'':`<b class="lgt">${s.sym} · ${daily?'1D':tfLabel(c.tf)}</b>`)+L.map(a=>`<span class="n ${a[1]}" ${a[2]?`style="color:${a[2]}"`:''}>${esc(a[0])}${a[3]&&!c.fixed?(ISCH[a[3]]?`<button class="x g" data-g="${a[3]}" title="Settings" aria-label="Settings for ${esc(a[0])}">⚙</button>`:'')+`<button class="x" data-x="${a[3]}" title="Remove" aria-label="Remove ${esc(a[0])}">×</button>`:''}</span>`).join('');
  c.pl.innerHTML=panes.map(p=>`<span style="top:${p[2]+2}px">${esc(p[1])}${p[3]?p[3](hj).map(v=>` <b class="n" style="color:${v[1]}">${esc(v[0])}</b>`).join(''):''}${c.fixed?'':(ISCH[p[0]]?`<button class="x g" data-g="${p[0]}" title="Settings" aria-label="Settings for ${esc(p[1])}">⚙</button>`:'')+`<button class="x" data-x="${p[0]}" title="Remove" aria-label="Remove ${esc(p[1])}">×</button>`}</span>`).join('');
  const showBox=!c.fixed&&cs.dbox!=='off'&&c.hover&&c.hover.x<W-axW&&(c.inspect||(cs.dbox==='hover'&&c.hoverMouse));
  if(showBox){const pc=hj>0?raw[hj-1].c:hb.o,chv=hb.c-pc,rows=[['Open',fp(hb.o)],['High',fp(hb.h)],['Low',fp(hb.l)],['Close',fp(hb.c),hb.c>=hb.o?UP:DN],['Change',(chv>=0?'+':'−')+fp(Math.abs(chv))+' ('+fpc(chv/pc)+')',chv>=0?UP:DN],['Volume',fv(hb.v)]];if(!IX.vol.db)rows.pop();
    if(IX.vol.db&&V20&&V20[hj]!=null)rows.push(['Volume '+LB.vma,fv(V20[hj]),K.vma]);const sep=()=>rows.push(['-']);sep();
    if(!daily&&ind.vwap&&hb.vw&&IX.vwap.db)rows.push(['VWAP',fp(hb.vw),C.vw]);[['e9',E9],['e20',E20],['e200',E200]].forEach(([k,A])=>{if(ind[k]&&IX[k].db&&A[hj]!=null)rows.push([LB[k],fp(A[hj]),C[k]])});
    if(BM&&BM[hj]!=null&&IX.bb.db){rows.push(['BB upper',fp(BM[hj]+BK*BS[hj]),C.bb]);rows.push(['BB basis',fp(BM[hj]),C.bb]);rows.push(['BB lower',fp(BM[hj]-BK*BS[hj]),C.bb])}
    if(ind.macd&&IX.macd.db){rows.push(['MACD',fx(macd[hj]),K.mc]);rows.push(['Signal',fx(sig[hj]),K.ms]);rows.push(['Histogram',fx(macd[hj]-sig[hj]),macd[hj]-sig[hj]>=0?K.hu:K.hd])}
    if(RS&&RS[hj]!=null&&IX.rsi.db)rows.push([LB.rsi,RS[hj].toFixed(1),K.rs]);
    SR.forEach(r=>{if(r.err)return;r.plots.forEach(pl=>{const v=pl.d[hj];if(!isNaN(v))rows.push([pl.title||r.title,fx(v),typeof pl.color==='string'?pl.color:null])})});
    if(rows[rows.length-1][0]==='-')rows.pop();
    const tlab=daily?(hj===N-1?'Today':(N-1-hj)+' days ago'):(Math.floor(hb.t/86400)!==0?dayLabel(Math.floor(hb.t/86400))+' ':'Today ')+(secs?ft(hb.t):ft(hb.t).slice(0,-3));
    c.db.innerHTML=`<div class="dbt">${esc(s.sym)} · ${esc(tlab)}</div>`+rows.map(r=>r[0]==='-'?'<hr>':`<div><span>${esc(r[0])}</span><b class="n" ${r[2]?`style="color:${r[2]}"`:''}>${esc(r[1])}</b></div>`).join('');
    c.db.hidden=false;c.db.classList.remove('two','tiny');c.db.style.maxHeight='';const avail=H-axH-top-16;if(c.db.offsetHeight>avail){c.db.classList.add('two');if(c.db.offsetHeight>avail)c.db.classList.add('tiny')}const bw=c.db.offsetWidth||170;let lx=c.hover.x>(W-axW)/2?Math.max(4,c.hover.x-bw-18):Math.min(W-axW-bw-4,c.hover.x+18);
    if(c.db.offsetHeight>avail){const r=c.cv.getBoundingClientRect(),vw=c.cv.ownerDocument.defaultView,bh=c.db.offsetHeight;c.db.style.position='fixed';c.db.style.zIndex='60';c.db.style.left=Math.max(4,Math.min(vw.innerWidth-bw-4,r.left+lx))+'px';c.db.style.top=Math.max(4,Math.min(vw.innerHeight-bh-4,r.top+top+8))+'px';c.db.style.maxHeight=(vw.innerHeight-8)+'px'}
    else{c.db.style.position='';c.db.style.zIndex='';c.db.style.maxHeight=avail+'px';c.db.style.left=lx+'px';c.db.style.top=(top+8)+'px'}}
  else if(c.db&&!c.db.hidden)c.db.hidden=true;
}
const scriptAlertSeen={};
