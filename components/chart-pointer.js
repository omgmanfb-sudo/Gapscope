// components/chart-pointer.js: Mouse and touch on charts, zoom, drawing tools, right-click menu
function dayLabel(k){if(k===0)return 'Today';const base=MODE==='live'?et(Date.now()).d:MODE==='replay'?replayDate:localDate();const dt=new Date(Date.parse(base+'T12:00:00Z')+k*864e5);return dt.toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'})}
function hitDrawing(c,x,y){const m=c.meta,list=getDr(cSym(c));for(let i=list.length-1;i>=0;i--){const d=list[i];if(!!d.d!==m.daily)continue;
  if(d.k==='hline'){if(Math.abs(m.Y(d.a.p)-y)<7)return i;continue}if(!d.b)continue;
  const x1=m.XT(d.a.t),y1=m.Y(d.a.p),x2=m.XT(d.b.t),y2=m.Y(d.b.p);
  if(d.k==='trend'||d.k==='measure'){const L2=(x2-x1)**2+(y2-y1)**2,u=L2?Math.max(0,Math.min(1,((x-x1)*(x2-x1)+(y-y1)*(y2-y1))/L2)):0;if(Math.hypot(x-(x1+u*(x2-x1)),y-(y1+u*(y2-y1)))<7)return i}
  else if(x>=Math.min(x1,x2)-5&&x<=(d.k==='fib'?1e9:Math.max(x1,x2)+5)&&y>=Math.min(y1,y2)-5&&y<=Math.max(y1,y2)+5)return i}return -1}
function setTv(c,n,off){if(cs.animZoom){c.tv={n,off}}else{c.view.n=n;c.view.off=off;c.tv=null}c.dirty=true}
function animStep(c,dt){let ch=false;
  if(c.tv){const k=1-Math.pow(0.001,dt/180);c.view.n+=(c.tv.n-c.view.n)*k;c.view.off+=(c.tv.off-c.view.off)*k;if(Math.abs(c.tv.n-c.view.n)<0.02&&Math.abs(c.tv.off-c.view.off)<0.02){c.view.n=c.tv.n;c.view.off=c.tv.off;c.tv=null}ch=true}
  if(c.mom){c.view.off+=c.mom*dt;c.mom*=Math.pow(0.9955,dt);const m=c.meta;if(Math.abs(c.mom)<0.0015||(m&&(c.view.off<=-c.view.n*0.8||c.view.off>=m.N-10)))c.mom=0;ch=true}
  if(ch)c.dirty=true}
function ptOf(c,x,y){const m=c.meta;let p=m.P(y);if(magnet){const b=m.barAt(x);if(b){const cands=[b.o,b.h,b.l,b.c];p=cands.reduce((a,v)=>Math.abs(m.Y(v)-y)<Math.abs(m.Y(a)-y)?v:a)}}return{t:m.TX(x),p:rt(p)}}
function bindPointer(c){
  const cv=c.cv,ptrs=new Map();let drag=null,pinch=null;
  if(!c.fixed)cv.addEventListener('contextmenu',e=>{e.preventDefault();const m=c.meta;if(!m||!sel)return;openCtx(c,e.clientX,e.clientY,e.offsetY>m.top&&e.offsetY<m.top+m.pH?rt(m.P(e.offsetY)):null)});
  cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);ptrs.set(e.pointerId,{x:e.offsetX,y:e.offsetY});const m=c.meta;if(!m)return;
    if(e.button===2)return;
    if(c.tool!=='cur'&&!c.fixed&&sel){const pt=ptOf(c,e.offsetX,e.offsetY);
      if(c.tool==='erase'){const i=hitDrawing(c,e.offsetX,e.offsetY);if(i>=0){getDr(cSym(c)).splice(i,1);saveDr(cSym(c));dirty.chart=true}else toast('Click on a drawing to remove it');return}
      if(c.tool==='hline'){getDr(cSym(c)).push({k:'hline',a:pt,d:m.daily,last:bySym(cSym(c)).px});saveDr(cSym(c));c.tool='cur';c.sync();toast('Alert line at '+fp(pt.p));dirty.chart=true;return}
      c.draft={k:c.tool,a:pt,b:pt,d:m.daily};return}
    if(ptrs.size===2){const [a,b]=[...ptrs.values()];pinch={d:Math.hypot(a.x-b.x,a.y-b.y),n:c.view.n};drag=null}else{c.mom=0;c.tv=null;clearTimeout(c.holdT);if(!c.fixed){const sx=e.offsetX,sy=e.offsetY,pid=e.pointerId;c.holdT=setTimeout(()=>{const pp=ptrs.get(pid);if(drag&&pp&&Math.hypot(pp.x-sx,pp.y-sy)<7&&ptrs.size===1){c.inspect=true;if(drag.price===false&&drag.off!=null){c.view.off=drag.off}drag=null;c.hover={x:pp.x,y:pp.y};cv.style.cursor='crosshair';c.dirty=true;try{navigator.vibrate&&navigator.vibrate(12)}catch(x){}}},320)}drag={hist:[],x:e.offsetX,y:e.offsetY,off:c.view.off,n:c.view.n,hi:m.hi,lo:m.lo,axis:e.offsetX>m.W-m.axW,taxis:e.offsetY>m.H-m.axH&&e.offsetX<m.W-m.axW,price:!!c.view.pr};cv.style.cursor=drag.axis?'ns-resize':drag.taxis?'ew-resize':'grabbing'}});
  cv.addEventListener('pointermove',e=>{if(ptrs.has(e.pointerId))ptrs.set(e.pointerId,{x:e.offsetX,y:e.offsetY});const m=c.meta;
    if(c.draft&&m){c.draft.b=ptOf(c,e.offsetX,e.offsetY)}
    else if(pinch&&ptrs.size===2){const [a,b]=[...ptrs.values()];const d=Math.hypot(a.x-b.x,a.y-b.y);c.view.n=Math.round(Math.max(20,Math.min(2500,pinch.n*pinch.d/Math.max(10,d))))}
    else if(c.inspect){}
    else if(drag&&m){const dx=e.offsetX-drag.x,dy=e.offsetY-drag.y;if(Math.hypot(dx,dy)>7)clearTimeout(c.holdT);
      if(drag.taxis){c.view.n=Math.round(Math.max(20,Math.min(2500,drag.n*Math.exp(-dx/180))))}
      else if(drag.axis){const f=Math.exp(dy/160),mid=(drag.hi+drag.lo)/2,h=(drag.hi-drag.lo)/2*f;c.view.pr={hi:mid+h,lo:mid-h}}
      else{c.view.off=drag.off+dx/m.cw;const tn=performance.now();drag.hist.push([tn,c.view.off]);while(drag.hist.length>2&&tn-drag.hist[0][0]>120)drag.hist.shift();if(drag.price||Math.abs(dy)>6){drag.price=true;const dp=dy/m.pH*(drag.hi-drag.lo);c.view.pr={hi:drag.hi+dp,lo:drag.lo+dp}}}}
    c.hover={x:e.offsetX,y:e.offsetY};c.hoverMouse=e.pointerType==='mouse';c.dirty=true});
  const up=e=>{ptrs.delete(e.pointerId);if(ptrs.size<2)pinch=null;clearTimeout(c.holdT);if(c.inspect){c.inspect=false;if(e.pointerType!=='mouse')c.hover=null;c.dirty=true}
    if(!ptrs.size){if(drag&&cs.momentum&&drag.hist.length>1&&!drag.axis&&!drag.taxis){const h=drag.hist,a0=h[0],a1=h[h.length-1],dt=a1[0]-a0[0];if(dt>0&&performance.now()-a1[0]<60){const v=(a1[1]-a0[1])/dt;if(Math.abs(v)>0.004)c.mom=Math.max(-0.6,Math.min(0.6,v))}}drag=null;cv.style.cursor=''}
    if(c.draft){const d=c.draft;c.draft=null;if(d.a.t!==d.b.t||d.a.p!==d.b.p){getDr(cSym(c)).push(d);saveDr(cSym(c))}c.tool='cur';c.sync();dirty.chart=true}};
  cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
  cv.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'){c.hover=null;c.dirty=true}});
  cv.addEventListener('pointermove',e=>{const m=c.meta;if(drag||!m||e.buttons)return;cv.style.cursor=c.tool!=='cur'?'crosshair':e.offsetX>m.W-m.axW?'ns-resize':e.offsetY>m.H-m.axH?'ew-resize':'crosshair'});
  cv.addEventListener('wheel',e=>{e.preventDefault();const m=c.meta;if(!m)return;
    c.mom=0;if(Math.abs(e.deltaX)>Math.abs(e.deltaY)||(e.shiftKey&&!e.ctrlKey)){const d=e.shiftKey?e.deltaY:e.deltaX;if(!d)return;const base=c.tv?c.tv.off:c.view.off;setTv(c,c.tv?c.tv.n:c.view.n,base-d/m.cw/2);return}
    if(!e.deltaY)return;const cur=c.tv||c.view,n0=cur.n,f=Math.pow(1.0018,Math.max(-120,Math.min(120,e.deltaY))),n1=Math.max(20,Math.min(2500,n0*f));if(Math.abs(n1-n0)<0.01)return;
    const cwc=(m.W-m.axW)/n0,stc=m.N-(cur.off-m.rp)-n0,x=(e.offsetX>m.W-m.axW||cur.off<=0.5)?m.W-m.axW:e.offsetX,fi=x/cwc-0.5+stc,cw1=(m.W-m.axW)/n1;
    setTv(c,n1,x/cw1-0.5-fi+m.N-n1+m.rp)},{passive:false});
  cv.addEventListener('dblclick',()=>{c.mom=0;c.view.pr=null;setTv(c,110,0)});
}
function openCtx(c,cx,cy,p){const M=$('#ctxM'),s=bySym(cSym(c));const it=[];
  if(p!=null){it.push(['alert','Add alert line at '+fp(p)],['cu','Alert when '+s.sym+(p>=s.px?' goes above ':' goes below ')+fp(p)]);it.push(['-'])}
  it.push(['fit','Reset chart view'],['latest','Scroll to latest bar'],['ind','Indicators…'],['set','Chart settings…']);if(getDr(cSym(c)).length)it.push(['undo','Undo last drawing'],['clear','Remove all drawings on '+s.sym]);
  M.innerHTML=it.map(x=>x[0]==='-'?'<hr>':`<button data-c="${x[0]}">${x[1]}</button>`).join('');M.hidden=false;
  const r=M.getBoundingClientRect();M.style.left=Math.min(cx,innerWidth-r.width-6)+'px';M.style.top=Math.min(cy,innerHeight-r.height-6)+'px';
  M.onclick=e=>{const b=e.target.closest('button');if(!b)return;M.hidden=true;const k=b.dataset.c;
    if(k==='alert'){getDr(cSym(c)).push({k:'hline',a:{t:0,p},d:c.meta.daily,last:s.px});saveDr(cSym(c));toast('Alert line at '+fp(p));dirty.chart=true}
    if(k==='fit'){c.view={n:110,off:0,pr:null};c.dirty=true}if(k==='latest'){c.view.off=0;c.dirty=true}
    if(k==='cu'){customAl.push({id:'c'+Date.now().toString(36),sym:s.sym,f:'price',op:p>=s.px?'>':'<',v:+fp(p),once:true,on:true});store.set('customAl',customAl);toast('Alert set: '+s.sym+(p>=s.px?' above ':' below ')+fp(p))}
    if(k==='ind')openInd();if(k==='set')openCS();if(k==='undo')undoDrawing();if(k==='clear'){getDr(cSym(c)).length=0;saveDr(cSym(c));toast('Drawings removed');dirty.chart=true}}}
function undoDrawing(){if(!sel)return;const l=getDr(sel);if(!l.length){toast('No drawings to undo');return}l.pop();saveDr(sel);dirty.chart=true;toast('Drawing removed')}
document.addEventListener('pointerdown',e=>{const M=$('#ctxM');if(M&&!M.hidden&&!e.target.closest('#ctxM'))M.hidden=true},true);
