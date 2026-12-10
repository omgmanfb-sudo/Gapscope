// pages/scan-builder.js: Build-your-own scanner dialog
/* ---------- scanner builder ---------- */
const UB_T={'':['Blank',[]],sq:['Squeeze: fast 5 minute move',[{f:'m5',op:'>',v:'5'},{f:'rvol',op:'>',v:'3'},{f:'price',op:'>',v:'1'}]],lf:['Low float runner',[{f:'float',op:'<',v:'10'},{f:'chg',op:'>',v:'20'},{f:'rvol',op:'>',v:'5'}]],
  pm:['Pre-market gapper',[{f:'gap',op:'>',v:'10'},{f:'pmv',op:'>',v:'50K'}]],hod:['Fresh high of day',[{f:'hod',op:'>',v:'-1'},{f:'since',op:'<',v:'5'},{f:'chg',op:'>',v:'10'}]],
  vw:['Holding above VWAP',[{f:'vwapd',op:'>',v:'0'},{f:'chg',op:'>',v:'10'},{f:'m5',op:'>',v:'0'}]],nw:['Fresh news',[{f:'news',op:'<',v:'30'},{f:'chg',op:'>',v:'5'}]],
  vs:['Volume spike',[{f:'v1',op:'>',v:'50K'},{f:'m1',op:'>',v:'1'}]]};
let ub=null,ubBox=null;
function openUB(u,b){ubBox=b;ub=u?JSON.parse(JSON.stringify(u)):{id:null,name:'',conds:[{f:'chg',op:'>',v:'10'}],any:false,sort:'chg',dir:-1,usef:true};
  $('#ubT').textContent=ub.id?'Edit scanner':'New scanner';$('#ubDel').hidden=!ub.id;$('#ubName').value=ub.name;$('#ubAny').value=ub.any?'1':'0';$('#ubDir').value=String(ub.dir);$('#ubUseF').checked=ub.usef!==false;
  $('#ubTpl').innerHTML=Object.entries(UB_T).map(([k,v])=>`<option value="${k}">${v[0]}</option>`).join('');$('#ubTpl').value='';
  $('#ubSort').innerHTML=Object.keys(FLD).map(x=>`<option value="${x}">${FLD[x][0]}</option>`).join('');$('#ubSort').value=ub.sort;renderUB();showDlg('ubD',true);setTimeout(()=>$('#ubName').focus(),30)}
function renderUB(){$('#ubConds').innerHTML=ub.conds.map((c,i)=>`<div class="ubc" data-i="${i}"><select data-c="f" aria-label="Value">${Object.keys(FLD).map(x=>`<option value="${x}" ${x===c.f?'selected':''}>${FLD[x][0]}</option>`).join('')}</select><select data-c="op" aria-label="Condition">${Object.entries(OPS).map(([k,v])=>`<option value="${k}" ${k===c.op?'selected':''}>${v}</option>`).join('')}</select><input data-c="v" value="${esc(c.v)}" placeholder="Value" aria-label="Value" ${c.op==='has'?'hidden':''}><small class="mu">${c.op==='has'?'':esc(FLD[c.f][4])}</small><button type="button" class="mini" data-c="rm" aria-label="Remove condition">✕</button></div>`).join('')||'<p class="mu sm">No conditions: every stock that passes the filters is listed.</p>';ubPrev()}
function ubPrev(){const pf=ubBox?passF(ubBox):passes,l=userMatch(ub,pf);$('#ubPrev').textContent=l.length+' stock'+(l.length===1?'':'s')+' match right now'+(l.length?': '+sortBy(l,ub.sort,+ub.dir).slice(0,6).map(s=>s.sym).join(', ')+(l.length>6?'…':''):'')+'.'}
$('#ubConds').addEventListener('input',e=>{const r=e.target.closest('[data-i]');if(!r)return;const c=ub.conds[+r.dataset.i],k=e.target.dataset.c;if(k==='v'){c.v=e.target.value;ubPrev()}});
$('#ubConds').addEventListener('change',e=>{const r=e.target.closest('[data-i]');if(!r)return;const c=ub.conds[+r.dataset.i],k=e.target.dataset.c;if(k==='f'||k==='op'){c[k]=e.target.value;renderUB()}});
$('#ubConds').addEventListener('click',e=>{const b=e.target.closest('[data-c=rm]');if(!b)return;ub.conds.splice(+b.closest('[data-i]').dataset.i,1);renderUB()});
$('#ubAdd').addEventListener('click',()=>{ub.conds.push({f:'rvol',op:'>',v:'2'});renderUB()});
$('#ubTpl').addEventListener('change',e=>{const T=UB_T[e.target.value];if(!T)return;ub.conds=JSON.parse(JSON.stringify(T[1]));if(e.target.value&&!$('#ubName').value.trim()){$('#ubName').value=T[0];ub.name=T[0]}renderUB()});
$('#ubAny').addEventListener('change',e=>{ub.any=e.target.value==='1';ubPrev()});
$('#ubSort').addEventListener('change',e=>{ub.sort=e.target.value;ubPrev()});$('#ubDir').addEventListener('change',e=>{ub.dir=+e.target.value;ubPrev()});
$('#ubUseF').addEventListener('change',e=>{ub.usef=e.target.checked;ubPrev()});
$('#ubName').addEventListener('input',e=>ub.name=e.target.value);
$('#ubSave').addEventListener('click',()=>{const nm=$('#ubName').value.trim();if(!nm){toast('Give the scanner a name');$('#ubName').focus();return}ub.name=nm;ub.conds=ub.conds.filter(c=>c.op==='has'||pnum(c.v)!=null);
  if(ub.id){const i=myScans.findIndex(u=>u.id===ub.id);myScans[i]=ub}else{ub.id=Date.now().toString(36);myScans.push(ub)}store.set('myScans',myScans);
  if(ubBox){ubBox.k='u:'+ub.id;ubBox.primed=null;ubBox.seen=null;store.set('sk'+ubBox.i,ubBox.k)}fillSk();showDlg('ubD',false);if(!$('#sxD').hidden&&sxB)renderSX();dirty.scan=true;renderScan();toast('Scanner saved: '+nm)});
$('#ubDel').addEventListener('click',()=>{if(!ub.id)return;myScans=myScans.filter(u=>u.id!==ub.id);store.set('myScans',myScans);boxes.forEach(b=>{if(b.k==='u:'+ub.id){b.k='gain';store.set('sk'+b.i,'gain')}});fillSk();showDlg('ubD',false);if(!$('#sxD').hidden&&sxB)renderSX();dirty.scan=true;renderScan();toast('Scanner deleted')});
$('#ubD').addEventListener('keydown',e=>{if(e.key!=='Escape')e.stopPropagation()});

