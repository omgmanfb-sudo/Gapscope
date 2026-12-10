// pages/symbol-search.js: Symbol box, type-anywhere symbol search and keyboard handling

$('#sqI').addEventListener('input',()=>{sqIdx=0;renderSq()});
$('#sqI').addEventListener('keydown',e=>{e.stopPropagation();const m=sqMatches();if(e.key==='ArrowDown'){e.preventDefault();sqIdx=Math.min(m.length-1,sqIdx+1);renderSq()}else if(e.key==='ArrowUp'){e.preventDefault();sqIdx=Math.max(0,sqIdx-1);renderSq()}else if(e.key==='Enter'){e.preventDefault();const v=$('#sqI').value.trim().toUpperCase();pickSq(m[sqIdx]&&(m[sqIdx].sym.startsWith(v)||!v)?m[sqIdx].sym:v)}else if(e.key==='Escape')showDlg('sqD',false)});
$('#sqL').addEventListener('click',e=>{const b=e.target.closest('[data-s]');if(b)pickSq(b.dataset.s)});
$('#symF').addEventListener('submit',e=>{e.preventDefault();const v=$('#symI').value.trim().toUpperCase();$('#symI').value='';$('#symI').blur();gotoSym(v)});
async function gotoSym(v){if(!v)return;
  if(MODE!=='live'){if(bySym(v))select(v);else toast(v+(MODE==='replay'?' is not loaded in this replay.':' is not in Demo Data. Connect live data to look up real stocks.'));return}
  if(!/^[A-Z.]{1,6}$/.test(v)){toast('Enter a ticker like TSLA');return}
  const g=sessionGen;
  try{const r=await api('/v2/stocks/snapshots?feed='+live.feed+'&symbols='+v);if(g!==sessionGen)return;const sn=(r.snapshots||r)[v];if(!sn){toast('No data for '+v);return}applySnap(liveStock(v),sn,g);const w=store.get('watch',[])||[];if(!w.includes(v)){w.unshift(v);store.set('watch',w.slice(0,20))}select(v);if(innerWidth<=1000)setView('chart')}catch(err){toast(liveErr(err,v))}}
/* type anywhere to pick a symbol */
function openSq(ch){showDlg('sqD',true);const i=$('#sqI');i.value=ch||'';renderSq();i.focus();try{i.setSelectionRange(i.value.length,i.value.length)}catch(e){}}
let sqIdx=0;
function sqMatches(){const v=$('#sqI').value.trim().toUpperCase();const all=S.filter(s=>s.px>0||MODE==='sim');let m=v?all.filter(s=>s.sym.startsWith(v)||(s.name&&s.name.toUpperCase().includes(v))):all.slice().sort((a,b)=>chg(b)-chg(a));
  m.sort((a,b)=>(b.sym===v)-(a.sym===v)||(b.sym.startsWith(v))-(a.sym.startsWith(v))||chg(b)-chg(a));m=m.slice(0,12);
  if(MODE==='live'&&/^[A-Z.]{1,6}$/.test(v)&&!m.some(s=>s.sym===v))m.unshift({sym:v,name:'Look up '+v+' on Alpaca',lookup:true});return m}
function renderSq(){const m=sqMatches();sqIdx=Math.min(sqIdx,Math.max(0,m.length-1));$('#sqL').innerHTML=m.length?m.map((s,i)=>`<button data-s="${esc(s.sym)}" class="${i===sqIdx?'on':''}"><b>${esc(s.sym)}</b><span class="mu">${esc(s.name||'')}</span>${s.lookup?'':`<span class="n ${chg(s)>=0?'up':'dn'}">${s.px?fp(s.px)+'  '+fpc(chg(s)):''}</span>`}</button>`).join(''):'<p class="mu sm">No match. '+(MODE==='sim'?'Demo Data only has its own made-up tickers.':'Press Enter to look it up.')+'</p>'}
function pickSq(sym){showDlg('sqD',false);const v=(sym||$('#sqI').value).trim().toUpperCase();if(v)gotoSym(v)}
function onKey(e){
  if(hkCap){e.preventDefault();const c=combo(e);if(!c)return;for(const k in hk)if(hk[k]===c&&k!==hkCap)hk[k]='';hk[hkCap]=c;store.set('hk',hk);hkCap=null;renderHk();return}
  if($$('.ov').some(o=>!o.hidden)){if(e.key==='Escape')$$('.ov').forEach(o=>o.hidden=true);return}
  {const ae=document.activeElement,ty=ae&&(ae.tagName==='TEXTAREA'||ae.tagName==='SELECT'||(ae.tagName==='INPUT'&&!['checkbox','radio','button'].includes(ae.type)));
   if(!ty&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.shiftKey&&/^[a-zA-Z]$/.test(e.key)){e.preventDefault();openSq(e.key.toUpperCase());return}}
  {const ae=document.activeElement,ty=ae.tagName==='TEXTAREA'||(ae.tagName==='INPUT'&&!['checkbox','radio','button'].includes(ae.type));
   if(!ty&&(e.ctrlKey||e.metaKey)&&!e.shiftKey&&e.key.toLowerCase()==='z'){e.preventDefault();undoDrawing();return}
   if(!ty&&e.key==='Escape'){const M=$('#ctxM');if(M)M.hidden=true;let had=false;charts.forEach(c=>{if(c.tool!=='cur'||c.draft){c.tool='cur';c.draft=null;c.sync&&c.sync();had=true}});if(had){dirty.chart=true;return}}}
  const c=combo(e);if(!c||e.metaKey)return;
  const ae=document.activeElement,typing=ae.tagName==='TEXTAREA'||ae.tagName==='SELECT'||(ae.tagName==='INPUT'&&!['checkbox','radio','button'].includes(ae.type));
  if(typing&&c!=='Escape')return;
  const a=Object.keys(hk).find(k=>hk[k]===c);if(!a)return;
  e.preventDefault();if(typing)document.activeElement.blur();act(a);
}
document.addEventListener('keydown',onKey);
