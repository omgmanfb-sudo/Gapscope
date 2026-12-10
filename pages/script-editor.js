// pages/script-editor.js: Script editor dialog
let pSel=scripts[0]?scripts[0].id:null;
const saveScripts=()=>{store.set('scripts',scripts);dirty.chart=true};
function renderPList(){$('#pList').innerHTML=scripts.length?scripts.map(s=>`<div data-id="${s.id}" class="${s.id===pSel?'sel':''}"><input type="checkbox" ${s.on?'checked':''} aria-label="Show ${esc(s.name)} on chart"><span>${esc(s.name)}</span><small class="mu">${progOf(s).err?'error':s.on?'on chart':'off'}</small></div>`).join(''):'<p class="mu">No scripts yet. Press New script or load an example.</p>'}
function loadP(){const s=scripts.find(x=>x.id===pSel);$('#pName').value=s?s.name:'';$('#pCode').value=s?s.code:'';const m=$('#pMsg');m.className='';m.textContent=s&&progOf(s).err?'Error: '+progOf(s).err:'';if(m.textContent)m.className='err'}
$('#pEx').innerHTML='<option value="">Load example…</option>'+Object.keys(PINE_EX).map(k=>`<option>${k}</option>`).join('');
$('#scrBtn').addEventListener('click',()=>{renderPList();loadP();showDlg('pD',true)});
$('#pList').addEventListener('click',e=>{const r=e.target.closest('[data-id]');if(!r)return;const s=scripts.find(x=>x.id===r.dataset.id);if(e.target.type==='checkbox'){s.on=e.target.checked;saveScripts();renderPList();return}pSel=s.id;renderPList();loadP()});
$('#pEx').addEventListener('change',e=>{const k=e.target.value;if(!k)return;$('#pCode').value=PINE_EX[k];if(!$('#pName').value||!scripts.find(x=>x.id===pSel))$('#pName').value=k;e.target.value='';$('#pMsg').textContent='Example loaded. Press Save to show it.';$('#pMsg').className=''});
$('#pNew').addEventListener('click',()=>{pSel=null;$('#pName').value='';$('#pCode').value='//@version=5\nindicator("My script", overlay=true)\nplot(ta.sma(close, 20), "SMA 20", color.orange)\n';$('#pMsg').textContent='';renderPList();$('#pName').focus()});
$('#pDel').addEventListener('click',()=>{if(!pSel)return;scripts=scripts.filter(x=>x.id!==pSel);progCache.delete(pSel);pSel=scripts[0]?scripts[0].id:null;saveScripts();renderPList();loadP()});
$('#pApply').addEventListener('click',()=>{const code=$('#pCode').value;const m=$('#pMsg');let s=scripts.find(x=>x.id===pSel);
  if(!s){s={id:'s'+Date.now().toString(36),name:'',code:'',on:true};scripts.push(s);pSel=s.id}
  s.code=code;s.name=$('#pName').value.trim()||(code.match(/indicator\(\s*["']([^"']+)/)||[])[1]||'Script';s.on=true;
  const c=progOf(s);if(c.err){m.className='err';m.textContent='Error: '+c.err}else{const sm=sel&&bySym(sel);let err=null;if(sm){try{pRun(c.prog,agg(sm,charts[0].tf))}catch(ex){err=ex.message}}
    if(err){m.className='err';m.textContent='Runtime error: '+err}else{m.className='ok';m.textContent='Saved. It is now on the charts.'}}
  saveScripts();renderPList()});
$('#pCode').addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Tab'){e.preventDefault();const t=e.target,p=t.selectionStart;t.setRangeText('    ',p,t.selectionEnd,'end')}});
$('#pName').addEventListener('keydown',e=>e.stopPropagation());
