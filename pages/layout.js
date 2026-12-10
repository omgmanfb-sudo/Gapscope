// pages/layout.js: Layout presets, panel resizing and chart arrangements
/* ---------- layout ---------- */
const LAY_PRE={'Momentum desk':{cS:420,cT:290,rA:300,cI:440,n:4,scN:3,info:true,tfs:['10s','1','5','D']},'Standard':{cS:380,cT:300,rA:230,n:2},'Chart focus':{cS:280,cT:290,rA:170,n:1},'Multi-chart':{cS:300,cT:290,rA:190,n:4},'Tape reader':{cS:300,cT:420,rA:200,n:2}};
let lay=Object.assign({},LAY_PRE.Standard,store.get('lay',{}));
function applyLay(){const m=$('#main');m.style.setProperty('--cS',lay.cS+'px');m.style.setProperty('--cT',lay.cT+'px');m.style.setProperty('--rA',lay.rA+'px');m.classList.toggle('noinfo',lay.info===false);$('#infoBtn').classList.toggle('on',lay.info!==false);if(lay.scN){scN=lay.scN;store.set('scN',scN);applySplit()}setN(lay.n);infoAt=0}
const fr=(k,f)=>Array(k).fill(0).map((_,i)=>`minmax(0,${f&&i===0?f:'1'}fr)`).join(' ');
const CH_AR=[['1','1 chart',1,fr(1),fr(1)],['2h','2 side by side',2,fr(1),fr(2)],['2v','2 stacked',2,fr(2),fr(1)],['3a','3: one big, two small',3,fr(2),fr(2,1.5),1],['3h','3 in a row',3,fr(1),fr(3)],['3v','3 stacked',3,fr(3),fr(1)],
  ['4g','4 in a grid',4,fr(2),fr(2)],['4a','4: one big, three small',4,fr(3),fr(2,1.6),1],['4h','4 in a row',4,fr(1),fr(4)],['6a','6: 3 across, 2 down',6,fr(2),fr(3)],['6b','6: 2 across, 3 down',6,fr(3),fr(2)],['8a','8: 4 across, 2 down',8,fr(2),fr(4)],['8b','8: 2 across, 4 down',8,fr(4),fr(2)]];
const AR_DEF={1:'1',2:'2h',3:'3a',4:'4g',6:'6a',8:'8a'};
function setN(n,ar){const key=ar||lay.ar;let A=CH_AR.find(x=>x[0]===key);if(!A||A[2]!==n)A=CH_AR.find(x=>x[0]===AR_DEF[n])||CH_AR[0];
  lay.n=A[2];lay.ar=A[0];const el=$('#charts');el.dataset.n=A[2];el.style.gridTemplate=A[3]+' / '+A[4];charts.forEach((c,i)=>{c.root.hidden=i>=A[2];c.root.style.gridRow=(A[5]&&i===0)?'1 / span '+(A[2]-1):''});
  const s2=$('#chAr');if(s2)s2.value=A[0];dirty.chart=true;requestAnimationFrame(()=>charts.forEach(c=>{if(!c.root.hidden)c.size()}))}
function fillLaySel(){const my=store.get('myLay',null);$('#laySel').innerHTML='<option value="">Layout…</option>'+Object.keys(LAY_PRE).map(k=>`<option>${k}</option>`).join('')+(my?'<option value="__my">My layout</option>':'')}
function bindGut(id,fn){const g=$('#'+id);g.addEventListener('pointerdown',e=>{g.setPointerCapture(e.pointerId);g.classList.add('on');const r=$('#main').getBoundingClientRect();
  const mv=ev=>{fn(ev,r);applyLay()};const upf=()=>{g.classList.remove('on');g.removeEventListener('pointermove',mv);g.removeEventListener('pointerup',upf);store.set('lay',lay)};g.addEventListener('pointermove',mv);g.addEventListener('pointerup',upf)})}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
bindGut('g1',(e,r)=>lay.cS=clamp(e.clientX-r.left-6,220,r.width*0.45));
bindGut('g2',(e,r)=>lay.cT=clamp(r.right-e.clientX-6,240,r.width*0.45));
bindGut('h1',(e,r)=>lay.rA=clamp(r.bottom-e.clientY-6,90,r.height*0.6));

$('#infoBtn').addEventListener('click',()=>{lay.info=lay.info===false;store.set('lay',lay);applyLay();requestAnimationFrame(()=>charts.forEach(c=>c.size()))});
$('#chAr').innerHTML=CH_AR.map(x=>`<option value="${x[0]}">${x[1]}</option>`).join('');
$('#chAr').addEventListener('change',e=>{const A=CH_AR.find(x=>x[0]===e.target.value);setN(A[2],A[0]);store.set('lay',lay);e.target.blur()});
$('#laySel').addEventListener('change',e=>{const v=e.target.value;if(!v)return;const L=v==='__my'?store.get('myLay',null):LAY_PRE[v];if(L){lay=Object.assign({},L);if(L.tfs)charts.forEach((c,i)=>{if(L.tfs[i]){c.tf=L.tfs[i];store.set('tf'+i,c.tf);c.sync()}});applyLay();store.set('lay',lay)}e.target.value=''});
$('#laySave').addEventListener('click',()=>{store.set('myLay',{...lay,scN,tfs:charts.map(c=>c.tf)});fillLaySel();toast('Saved as My layout')});
