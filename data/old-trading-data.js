// data/old-trading-data.js: Old paper-trading data: find it, export a checked copy, clear it after confirmation
/* ---------- old paper-trading data (removed in v13) ----------
   Finds what v12 paper trading left in browser storage, offers a checked download,
   and clears it only when the person confirms. API keys are never read or removed. */
const OLD_KEYS=['journal','liveAcct','qty','off','tStop','tStopC','tTgt','tRisk','tSize'];
const OLD_UX=['chips','qStep','defQty','defType','halfPct','confirmOver','flatType','bHalf','bFlat','bBe','bCancel','tBr','tPlan','tOff','tHk','qbar','startEq','lev','fee','maxLoss','maxTrades','maxPos','maxOrder','l2','l2Rows','l2MM','l2Lots','l2Heat','l2Big','hStats'];
const OLD_HK=['buy','sell','half','flat','cancel','be','qup','qdn'];
function oldData(){const o={keys:{},ux:{},hk:{}};
  OLD_KEYS.forEach(k=>{const v=localStorage.getItem('gs_'+k);if(v!=null&&!isSecretKey('gs_'+k))o.keys['gs_'+k]=v});
  const u=store.get('ux',{})||{};OLD_UX.forEach(k=>{if(k in u)o.ux[k]=u[k]});
  const h=store.get('hk',{})||{};OLD_HK.forEach(k=>{if(k in h)o.hk[k]=h[k]});
  o.n=Object.keys(o.keys).length+Object.keys(o.ux).length+Object.keys(o.hk).length;return o}
function oldSummary(o){let j=[],la=null;try{j=JSON.parse(o.keys.gs_journal||'[]')||[]}catch(e){}try{la=JSON.parse(o.keys.gs_liveAcct||'null')}catch(e){}
  return{trades:Array.isArray(j)?j.length:0,orders:la&&Array.isArray(la.orders)?la.orders.length:0,fills:la&&Array.isArray(la.fills)?la.fills.length:0,settings:Object.keys(o.ux).length+Object.keys(o.hk).length+Object.keys(o.keys).filter(k=>!/journal|liveAcct/.test(k)).length}}
function oldText(m){return`${m.trades} journal trade${m.trades===1?'':'s'}, ${m.orders} saved live-mode order${m.orders===1?'':'s'}, ${m.fills} fill${m.fills===1?'':'s'} and ${m.settings} trading setting${m.settings===1?'':'s'}`}
// builds the export and checks it holds exactly what is stored, with no API keys
function oldExport(){const o=oldData(),file=JSON.stringify({app:'Gapscope',kind:'paper-trading-export',from:'v12',at:new Date().toISOString(),data:o.keys,ux:o.ux,hotkeys:o.hk},null,1);
  const back=JSON.parse(file),ok=Object.keys(o.keys).every(k=>back.data[k]===o.keys[k])&&Object.keys(back.data).length===Object.keys(o.keys).length&&JSON.stringify(back.ux)===JSON.stringify(o.ux)&&JSON.stringify(back.hotkeys)===JSON.stringify(o.hk)&&!Object.keys(back.data).some(isSecretKey);
  return{file,ok,sum:oldSummary(o)}}
function openOld(){const o=oldData();if(!o.n){toast('No old paper-trading data on this device');return}
  $('#oldSum').innerHTML=`<p>Found ${oldText(oldSummary(o))}.</p>`;$('#oldClr').disabled=true;delete $('#oldClr').dataset.sure;$('#oldClr').textContent='Clear old trading data';$('#oldMsg').textContent='';showDlg('oldD',true)}
function clearOld(){const o=oldData();Object.keys(o.keys).forEach(k=>{if(!isSecretKey(k))localStorage.removeItem(k)});
  const u=store.get('ux',{})||{};OLD_UX.forEach(k=>delete u[k]);store.set('ux',u);const h=store.get('hk',{})||{};OLD_HK.forEach(k=>delete h[k]);store.set('hk',h);store.set('oldSeen',true);return oldData().n===0}
$('#oldExp').addEventListener('click',()=>{const x=oldExport();if(!x.ok){$('#oldMsg').textContent='The copy did not match what is stored, so nothing was downloaded. Your data is unchanged.';return}
  const u=URL.createObjectURL(new Blob([x.file],{type:'application/json'})),el=document.createElement('a');el.href=u;el.download='gapscope-paper-trading-'+localDate()+'.json';document.body.appendChild(el);el.click();el.remove();setTimeout(()=>URL.revokeObjectURL(u),2000);
  $('#oldMsg').textContent='Downloaded and checked: '+oldText(x.sum)+'. Open the file to make sure you have it, then you can clear the data here.';$('#oldClr').disabled=false});
$('#oldClr').addEventListener('click',e=>{const b=e.currentTarget;if(!b.dataset.sure){b.dataset.sure='1';b.textContent='Click again to clear for good';return}
  const done=clearOld();showDlg('oldD',false);toast(done?'Old paper-trading data cleared. API keys and other settings were kept.':'Some old data could not be cleared')});
$('#oldD').addEventListener('click',e=>{if(e.target===e.currentTarget||e.target.closest('[data-close]'))store.set('oldSeen',localDate())});
