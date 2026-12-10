// components/chart-setup.js: Creating and swapping charts, and the custom intervals dialog
function mkChart(root,i,fixed){
  root.innerHTML=(fixed?'':`<div class="cbar"><span class="grip" title="Drag onto another chart to swap them" aria-label="Drag to swap charts">⋮⋮</span><button type="button" class="lnk" aria-label="Chart link group"></button><div class="tabs tfb"></div><select class="tfs" aria-label="Interval"></select><div class="tabs rng" title="Fit a time range"><button data-r="0"></button><button data-r="1"></button><button data-r="2"></button></div></div>`)+`<div class="cin">${fixed?'':`<div class="tools">${TOOLS.map(x=>`<button data-tool="${x[0]}" title="${x[1]}" aria-label="${x[1]}"><svg width="16" height="16" viewBox="0 0 16 16"><path d="${x[2]}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/></svg></button>`).join('')}</div>`}<div class="fig"><canvas></canvas><div class="lg"></div><div class="halt"></div><div class="cempty" hidden></div><div class="pl"></div><div class="dbox" hidden></div><button class="goB" hidden title="Scroll to the latest bar" aria-label="Scroll to the latest bar">»</button><button class="autoB" hidden title="Price scale is manual. Click to fit prices again">Auto</button></div></div>`;
  const c={root,i,fixed,cv:root.querySelector('canvas'),lg:root.querySelector('.lg'),hb:root.querySelector('.halt'),em:root.querySelector('.cempty'),tf:fixed?'1':store.get('tf'+i,TFS0[i]),view:{n:110,off:0,pr:null},hover:null,meta:null,src:null,marks:null,tool:'cur',draft:null};
  c.ctx=c.cv.getContext('2d');
  c.ab=root.querySelector('.autoB');c.ab.addEventListener('click',()=>{c.view.pr=null;c.dirty=true});
  c.gb=root.querySelector('.goB');c.gb.addEventListener('click',()=>{c.mom=0;setTv(c,c.view.n,0)});
  c.pl=root.querySelector('.pl');c.db=root.querySelector('.dbox');
  c.link=fixed?'':store.get('lnk'+i,'');c.sym=store.get('lsym'+i,'');
  {const lb=root.querySelector('.lnk');if(lb){const ls=()=>{lb.textContent=c.link;lb.classList.toggle('on',!!c.link);lb.style.setProperty('--lc',LNK[c.link]||'transparent');lb.title=c.link?'Link group '+c.link+': shows the stock you click in scanners set to group '+c.link+'. Click to change.':'Follows the main symbol. Click to put this chart in link group A or B, then set a scanner to open stocks there.'};ls();
    lb.addEventListener('click',e=>{e.stopPropagation();c.link=c.link===''?'A':c.link==='A'?'B':'';store.set('lnk'+i,c.link);if(c.link&&!bySym(c.sym)){c.sym=sel;store.set('lsym'+i,sel)}ls();c.ah=null;c.dirty=true;dirty.chart=dirty.scan=true;boxes.forEach(b=>b.sync())})}}
  const offInd=e=>{const g=e.target.closest('[data-g]');if(g){e.preventDefault();e.stopPropagation();openIS(g.dataset.g);return}const b=e.target.closest('[data-x]');if(!b)return;e.preventDefault();e.stopPropagation();removeInd(b.dataset.x)};
  c.lg.addEventListener('pointerdown',offInd);c.pl.addEventListener('pointerdown',offInd);
  const RNG={D:['1M','3M','All'],I:['1D','5D','All']};
  c.buildTf=()=>{const tb=root.querySelector('.tfb');if(!tb)return;tb.innerHTML=tfFav.slice().sort(tfSort).map(x=>`<button data-t="${x}">${tfLabel(x)}</button>`).join('');const ts=root.querySelector('.tfs');const list=tfAll();if(!list.includes(c.tf))list.push(c.tf);ts.innerHTML=list.map(x=>`<option value="${x}">${tfLong(x)}</option>`).join('')+'<option value="__custom">Custom interval…</option>'};c.buildTf();
  const sync=()=>{root.querySelectorAll('.cbar button[data-t]').forEach(b=>b.classList.toggle('on',b.dataset.t===c.tf));const ts=root.querySelector('.tfs');if(ts)ts.value=c.tf;root.querySelectorAll('.rng button').forEach((b,j)=>b.textContent=RNG[c.tf==='D'?'D':'I'][j]);root.querySelectorAll('.tools button').forEach(b=>b.classList.toggle('on',b.dataset.tool===c.tool||(b.dataset.tool==='mag'&&magnet)))};c.sync=sync;
  const setTf=t=>{c.tf=t;if(MODE==='live'&&isSecTf(t)&&sel)seedSec(cSym(c));store.set('tf'+i,c.tf);const s=bySym(cSym(c)),N=s?agg(s,t).length:110;if(cs.keepPlace&&c.view.off>0&&c.meta){const tm=c.meta.TX(c.meta.W-c.meta.axW),nb=s?agg(s,t):[];const i=nb.findIndex(b=>b.t>=tm);c.view={n:c.view.n,off:i>=0?Math.max(0,nb.length-1-i):0,pr:null}}else c.view={n:Math.max(20,Math.min(110,N+3)),off:0,pr:null};sync();dirty.chart=true};
  root.querySelector('.cbar')?.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.t)setTf(b.dataset.t);if(b.dataset.r)fitRange(c,+b.dataset.r)});
  root.querySelector('.tfs')?.addEventListener('change',e=>{const v=e.target.value;e.target.blur();if(v==='__custom'){e.target.value=c.tf;openTfD(c);return}setTf(v)});c.setTf=setTf;
  root.querySelector('.tools')?.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||!sel)return;const k=b.dataset.tool;if(k==='clear'){getDr(cSym(c)).length=0;saveDr(cSym(c));toast('Drawings removed');dirty.chart=true;return}if(k==='mag'){magnet=!magnet;store.set('magnet',magnet);charts.forEach(x=>x.sync&&x.sync());toast(magnet?'Magnet on: drawings snap to candles':'Magnet off');return}c.tool=c.tool===k?'cur':k;sync()});
  c.size=()=>{dpr=window.devicePixelRatio||1;c.cv.width=Math.round(c.cv.clientWidth*dpr);c.cv.height=Math.round(c.cv.clientHeight*dpr);dirty.chart=true};
  c.ro=new ResizeObserver(c.size);c.ro.observe(root.querySelector('.fig'));
  sync();const gp=root.querySelector('.grip');if(gp)bindGrip(c,gp);
  bindPointer(c);return c;
}
function bindGrip(c,gp){gp.addEventListener('pointerdown',e=>{e.preventDefault();gp.setPointerCapture(e.pointerId);let tgt=null;
  const hit=ev=>{const el=document.elementFromPoint(ev.clientX,ev.clientY);const w=el&&el.closest('#charts .cw');const o=w&&charts.find(x=>x.root===w&&x!==c&&!x.root.hidden);return o||null};
  const mv=ev=>{const o=hit(ev);if(o!==tgt){tgt&&tgt.root.classList.remove('dropT');tgt=o;tgt&&tgt.root.classList.add('dropT')}};
  const up=()=>{gp.removeEventListener('pointermove',mv);gp.removeEventListener('pointerup',up);gp.removeEventListener('pointercancel',up);if(tgt){tgt.root.classList.remove('dropT');swapCharts(c,tgt)}};
  gp.addEventListener('pointermove',mv);gp.addEventListener('pointerup',up);gp.addEventListener('pointercancel',up)})}
function swapCharts(a,b){[a.tf,b.tf]=[b.tf,a.tf];[a.view,b.view]=[b.view,a.view];store.set('tf'+a.i,a.tf);store.set('tf'+b.i,b.tf);a.sync();b.sync();dirty.chart=true;toast('Charts swapped')}
let tfTarget=null;
function openTfD(c){tfTarget=c;$('#tfIn').value='';$('#tfMsg').textContent='';renderTfD();showDlg('tfD',true);setTimeout(()=>$('#tfIn').focus(),30)}
function renderTfD(){$('#tfList').innerHTML=tfAll().map(x=>`<div><button class="star ${tfFav.includes(x)?'on':''}" data-f="${x}" title="Show as a button on the charts" aria-label="Favorite ${tfLong(x)}">★</button><span>${tfLong(x)}</span>${tfCustom.includes(x)?`<button class="mini" data-del="${x}">Remove</button>`:''}${tfTarget?`<button class="mini" data-use="${x}">Use</button>`:''}</div>`).join('')}
function saveTf(){store.set('tfCustom',tfCustom);store.set('tfFav',tfFav);charts.forEach(c=>{if(c.buildTf){c.buildTf();c.sync()}})}
function removeInd(k){if(k.startsWith('s:')){const sc=scripts.find(x=>x.id===k.slice(2));if(sc){sc.on=false;store.set('scripts',scripts)}}else{ind[k]=false;store.set('ind',ind)}dirty.chart=true;renderIndList()}
function fitRange(c,r){const s=bySym(cSym(c));if(!s)return;const raw=agg(s,c.tf),N=raw.length;let n=N;
  if(c.tf==='D')n=r===0?22:r===1?66:N;else if(r===0)n=raw.filter(b=>b.t>=0).length;else if(r===1)n=raw.filter(b=>b.t>=-4*86400).length;
  c.view={n:Math.max(20,Math.min(2500,n+2)),off:0,pr:null};c.dirty=true}
$('#tfAdd').addEventListener('click',()=>{const v=parseTf($('#tfIn').value),m=$('#tfMsg');if(!v){m.className='dn';m.textContent='Use a number and a unit, like 30s, 2m, 45m or 4h. Seconds must be a multiple of 5.';return}
  if(!tfAll().includes(v))tfCustom.push(v);if(!tfFav.includes(v))tfFav.push(v);saveTf();renderTfD();m.className='up';m.textContent=tfLong(v)+' added.';if(tfTarget){tfTarget.setTf(v);showDlg('tfD',false)}});
$('#tfIn').addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Enter'){e.preventDefault();$('#tfAdd').click()}if(e.key==='Escape')showDlg('tfD',false)});
$('#tfList').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.f){const x=b.dataset.f;tfFav=tfFav.includes(x)?tfFav.filter(y=>y!==x):[...tfFav,x];if(!tfFav.length)tfFav=['1'];saveTf();renderTfD()}
  if(b.dataset.del){tfCustom=tfCustom.filter(y=>y!==b.dataset.del);tfFav=tfFav.filter(y=>y!==b.dataset.del);saveTf();renderTfD()}if(b.dataset.use&&tfTarget){tfTarget.setTf(b.dataset.use);showDlg('tfD',false)}});
