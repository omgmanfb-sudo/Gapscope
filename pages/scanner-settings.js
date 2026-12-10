// pages/scanner-settings.js: Per-scanner settings dialog
/* ---------- per-scanner settings ---------- */
let sxB=null;
function sxCols(){return sxB.cfg.cols||cols}
function renderSX(){const b=sxB,c=b.cfg,k=b.k,isU=k.startsWith('u:');$('#sxT').textContent='Scanner '+(b.i+1)+' · '+scInfo(k)[1];
  const fi=(key,lab,ph)=>`<label>${lab}<input data-f="${key}" value="${esc(c.f[key])}" placeholder="${ph}" inputmode="decimal" ${c.useF?'':'disabled'}></label>`;
  const opt=(arr,v)=>arr.map(x=>`<option value="${x[0]}" ${String(x[0])===String(v)?'selected':''}>${x[1]}</option>`).join('');
  const cl=sxCols(),order=cl.concat(Object.keys(COLS).filter(x=>!cl.includes(x)));
  $('#sxBody').innerHTML=`
  <section><h4>Scanner</h4><div class="sxr"><select data-x="k">${skOptions().replace('<option value="__new">+ New scanner…</option>','')}</select>${isU?'<button type="button" data-a="edit">Edit conditions</button><button type="button" data-a="dup">Copy</button>':'<button type="button" data-a="new">New scanner…</button>'}</div><p class="mu sm">${esc(scInfo(k)[2]||'')}</p></section>
  <section><h4>Filters</h4><label class="ck"><input type="checkbox" data-x="useF" ${c.useF?'checked':''}> Use its own filters instead of the shared ones at the top</label>
    <div class="sxf">${fi('min','Price from','any')}${fi('max','Price to','any')}${fi('fl','Float under (M)','any')}${fi('chg','Change at least %','any')}${fi('rv','Vol/Yday at least','any')}${fi('vol','Volume at least','e.g. 500K')}</div></section>
  <section><h4>Display</h4><div class="sxg">
    <label>Rows<select data-x="rows">${opt([[10,'10'],[20,'20'],[30,'30'],[50,'50'],[100,'100']],c.rows)}</select></label>
    <label>Runs<select data-x="win">${opt(WINS,c.win)}</select></label>
    <label>Clicking a stock<select data-x="link">${opt([['main','Opens it on the main charts'],['A','Opens it in link group A charts'],['B','Opens it in link group B charts']],c.link)}</select></label>
    <label>Text size<select data-x="dense">${opt([['compact','Compact'],['normal','Normal'],['large','Large']],c.dense)}</select></label>
    <label>Sort<select data-x="sort">${opt([['','Scanner default'],['sym','Symbol']].concat(Object.keys(FLD).map(x=>[x,FLD[x][0]])),c.sort)}</select></label>
    <label>Direction<select data-x="sd">${opt([[-1,'Highest first'],[1,'Lowest first']],c.sd)}</select></label></div>
    <p class="mu sm">Tip: click a column title in the scanner to sort by it. Click again to flip, a third time to go back.</p></section>
  <section><h4>Columns</h4><label class="ck"><input type="checkbox" data-x="sharedCols" ${c.cols?'':'checked'}> Same columns as the other scanners</label>
    <div class="sxcols">${order.map(x=>`<div class="sxc"><input type="checkbox" data-col="${x}" ${cl.includes(x)?'checked':''} aria-label="${COLS[x]}"><span><b>${COLS[x]}</b> <small class="mu">${esc(COL_DESC[x])}</small></span><button type="button" class="mini" data-mv="-1" data-c="${x}" aria-label="Move ${COLS[x]} up" ${cl.includes(x)?'':'disabled'}>↑</button><button type="button" class="mini" data-mv="1" data-c="${x}" aria-label="Move ${COLS[x]} down" ${cl.includes(x)?'':'disabled'}>↓</button></div>`).join('')}</div></section>
  <section><h4>Alerts</h4><div class="sxg">
    <label>Sound<select data-x="bell">${opt([[1,'On'],[0,'Off']],b.bell?1:0)}</select></label>
    <label>Alert when<select data-x="al">${opt([['new','A stock enters the top 5'],['first','A stock appears for the first time today']],c.al)}</select></label>
    <label>Same stock again after<select data-x="cool">${opt([[0,'No wait'],[60,'1 minute'],[120,'2 minutes'],[300,'5 minutes'],[900,'15 minutes'],[86400,'Never (once a day)']],c.cool)}</select></label>
    <label>Ringtone<select data-x="tone">${opt([['','Same as Alerts settings']].concat(RING),c.tone)}</select></label></div>
    <button type="button" data-a="test">▶ Test sound</button></section>
  <section><h4>Color rules <small class="mu">shared by all scanners</small></h4>
    <div class="crl">${crules.length?crules.map((r,ix)=>`<div><span class="crs cr-${r.st}">${esc(FLD[r.f]?FLD[r.f][1]:r.f)} ${OPS[r.op]} ${esc(r.v)}</span><button type="button" class="mini" data-crdel="${ix}">Remove</button></div>`).join(''):'<p class="mu sm">No color rules yet. Example: RVol above 10 in green.</p>'}</div>
    <div class="sxr"><select id="crF" aria-label="Column">${Object.keys(FLD).map(x=>`<option value="${x}">${FLD[x][1]}</option>`).join('')}</select><select id="crOp" aria-label="Condition"><option value=">">above</option><option value="<">below</option></select><input id="crV" placeholder="Value" aria-label="Value" inputmode="decimal" style="max-width:90px"><select id="crSt" aria-label="Style">${opt(CRS,'g')}</select><button type="button" data-a="cradd">Add</button></div></section>
  <section><h4>Pinned and hidden stocks <small class="mu">shared</small></h4>
    <p class="mu sm">Right-click a stock in any scanner (or press and hold on a phone) to pin it to the top or hide it.</p>
    <div class="chips">${[...pins].map(s=>`<button type="button" class="chip" data-unpin="${s}">📌 ${s} ✕</button>`).join('')}${[...hides].map(s=>`<button type="button" class="chip" data-unhide="${s}">Hidden: ${s} ✕</button>`).join('')||''}</div></section>`}
function openSX(b){sxB=b;renderSX();showDlg('sxD',true)}
function sxSet(fn){fn();saveB(sxB);sxB.sync();dirty.scan=true;renderScanBox(sxB)}
$('#sxBody').addEventListener('change',e=>{const el=e.target,b=sxB;if(!b)return;const x=el.dataset.x;
  if(el.dataset.col){sxSet(()=>{let cl=(b.cfg.cols||cols).slice();if(el.checked)cl.push(el.dataset.col);else cl=cl.filter(z=>z!==el.dataset.col);b.cfg.cols=cl});renderSX();return}
  if(!x)return;
  if(x==='k'){b.k=el.value;b.seen=null;b.primed=null;store.set('sk'+b.i,b.k);b.sync();dirty.scan=true;renderSX();return}
  if(x==='useF'){sxSet(()=>b.cfg.useF=el.checked);renderSX();return}
  if(x==='sharedCols'){sxSet(()=>b.cfg.cols=el.checked?null:cols.slice());renderSX();return}
  if(x==='bell'){b.bell=el.value==='1';store.set('bell'+b.i,b.bell);b.sync();return}
  sxSet(()=>{b.cfg[x]=['rows','sd','cool'].includes(x)?+el.value:el.value})});
$('#sxBody').addEventListener('input',e=>{const el=e.target;if(!el.dataset.f||!sxB)return;sxSet(()=>sxB.cfg.f[el.dataset.f]=el.value.trim())});
$('#sxBody').addEventListener('click',e=>{const b=sxB,el=e.target.closest('button');if(!el||!b)return;
  if(el.dataset.mv){sxSet(()=>{const cl=(b.cfg.cols||cols).slice(),i=cl.indexOf(el.dataset.c),j=i+(+el.dataset.mv);if(i<0||j<0||j>=cl.length)return;[cl[i],cl[j]]=[cl[j],cl[i]];b.cfg.cols=cl});renderSX();return}
  const a=el.dataset.a;
  if(a==='edit'){openUB(myScans.find(u=>'u:'+u.id===b.k),b);return}
  if(a==='new'){openUB(null,b);return}
  if(a==='dup'){const u=myScans.find(u=>'u:'+u.id===b.k);if(u)openUB(Object.assign(JSON.parse(JSON.stringify(u)),{id:null,name:u.name+' copy'}),b);return}
  if(a==='test'){ensureAudio();if(!sound){sound=true;$('#snd').textContent='Sound on';$('#snd').classList.add('on')}chime('scan',{sym:'GAP'},'entered '+scInfo(b.k)[1].toLowerCase(),true,b.cfg.tone);return}
  if(a==='cradd'){const v=$('#crV').value.trim();if(pnum(v)==null){toast('Enter a number, like 10 or 500K');return}crules.push({f:$('#crF').value,op:$('#crOp').value,v,st:$('#crSt').value});store.set('crules',crules);dirty.scan=true;renderSX();renderScan();return}
  if(el.dataset.crdel!=null){crules.splice(+el.dataset.crdel,1);store.set('crules',crules);dirty.scan=true;renderSX();renderScan();return}
  if(el.dataset.unpin){pins.delete(el.dataset.unpin);store.set('pins',[...pins]);renderSX();renderScan();return}
  if(el.dataset.unhide){hides.delete(el.dataset.unhide);store.set('hides',[...hides]);renderSX();renderScan();return}});
$('#sxD').addEventListener('keydown',e=>{if(e.key!=='Escape')e.stopPropagation()});

