// components/hotkeys.js: Hotkeys: actions, key names and the hotkeys dialog
function moveSel(d){const rows=$$('.sbox tr[data-s]').map(r=>r.dataset.s).filter((v,i,a)=>a.indexOf(v)===i);if(!rows.length)return;let i=rows.indexOf(sel);i=i<0?0:(i+d+rows.length)%rows.length;select(rows[i])}
function pauseToggle(){if(MODE==='live')return;const b=$$('#spd button').find(x=>x.dataset.s===(speed?'0':'5'));b.click()}
const ACTS=[['next','Next stock in scanner',()=>moveSel(1)],['prev','Previous stock',()=>moveSel(-1)],['pause','Pause or resume',pauseToggle]];
const HK_DEF={next:'Shift+j',prev:'Shift+k',pause:'Space'};
const HK_TRADE=['buy','sell','half','flat','cancel','be','qup','qdn'];
if(!store.get('hkv2',false)){const o=store.get('hk',null);if(o){for(const k in o)if(/^[a-z]$/.test(o[k]))o[k]='Shift+'+o[k];store.set('hk',o)}store.set('hkv2',true)}
let hk=Object.assign({},HK_DEF,store.get('hk',{})),hkCap=null;HK_TRADE.forEach(k=>delete hk[k]);
function combo(e){if(['Shift','Control','Alt','Meta'].includes(e.key))return null;const k=/^Key[A-Z]$/.test(e.code)?e.code.slice(3).toLowerCase():/^Digit\d$/.test(e.code)?e.code.slice(5):e.code==='Space'?'Space':e.key;return(e.ctrlKey?'Ctrl+':'')+(e.altKey?'Alt+':'')+(e.shiftKey&&k.length===1?'Shift+':'')+k}
const keyLabel=c=>!c?'—':c.split('+').map(x=>x.length===1?x.toUpperCase():x.replace('ArrowUp','↑').replace('ArrowDown','↓').replace('ArrowLeft','←').replace('ArrowRight','→').replace('Escape','Esc')).join('+');
function renderHk(){$('#hkRows').innerHTML=ACTS.map(a=>`<div><span>${a[1]}</span><button data-hk="${a[0]}" class="${hkCap===a[0]?'on':''}">${hkCap===a[0]?'Press a key…':esc(keyLabel(hk[a[0]]))}</button></div>`).join('')}
function act(a){const f=ACTS.find(x=>x[0]===a);if(f)return f[2]()}

$('#hkBtn').addEventListener('click',()=>{renderHk();showDlg('hkD',true)});
$('#hkRows').addEventListener('click',e=>{const b=e.target.closest('[data-hk]');if(!b)return;hkCap=b.dataset.hk;renderHk()});
$('#hkReset').addEventListener('click',()=>{hk=Object.assign({},HK_DEF);store.set('hk',hk);hkCap=null;renderHk()});
