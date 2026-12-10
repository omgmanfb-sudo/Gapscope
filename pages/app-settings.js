// pages/app-settings.js: App settings dialog
/* ---------- app settings ---------- */
const QSEC={ring:'Price ring and today\'s stats',ev:'Events',news:'Headlines',tech:'Technical reading',stats:'More stats',about:'About the company'};
const UX_UI=[
 ['Time and sales',[['h','Time and sales'],['ts','Show time and sales','chk'],['tsRows','Prints shown','num',[10,300,10]],['tsMin','Hide prints smaller than (shares)','num',[0,1e6,100]],['tsBig','Highlight prints of at least (shares, 0 = off)','num',[0,1e7,1000]],['tsSec','Show seconds','chk'],['tsColor','Color prints by','sel',[['tick','Up or down tick'],['side','At bid or ask'],['none','No color']]]]],
 ['Quote panel',[['h','Sections'],['qOrder','Order (use the arrows)','order',QSEC],['qRing','Price ring and today\'s stats','chk'],['qEv','Events','chk'],['qNews','Headlines','chk'],['qImg','Headline pictures','chk'],['qNewsN','Headlines shown before "Show more"','num',[1,20,1]],['qTech','Technical reading','chk'],['qStats','More stats','chk'],['qStatsOpen','Open More stats by default','chk'],['qAbout','About the company','chk']]],
 ['Look',[['h','Theme'],['theme','Theme','sel',[['auto','Match this device'],['light','Light'],['dark','Dark']]],['accent','Accent color','color','ac'],['upCol','Up color (app)','color','up'],['dnCol','Down color (app)','color','dn'],
   ['ff','Font','sel',[['inter','Inter Tight'],['system','System font'],['mono','Monospace numbers everywhere']]],['listZoom','Text size in lists (scanners, tape, alerts) %','sel',[[85,'85%'],[100,'100%'],[115,'115%'],[130,'130%']]],
   ['h','Top bar and header'],['hClock','Clock','chk'],['hPill','Five pillars checks','chk'],['hNews','News line','chk'],
   ['h','Alerts list'],['alPanel','Show the alerts list under the scanners','chk'],['alKinds','Show','sel',[['all','Every alert'],['mine','Only my alerts (price lines, custom, scripts)'],['market','Only market alerts (highs, scanners, halts, news)']]],['alMax','Alerts kept','num',[10,500,10]],['toastSec','Pop-up message time (seconds)','num',[1,15,1]],
   ['link','Chart settings…','cs'],['link','Alert sounds…','al']]],
 ['Backup',[['h','Back up or move your settings'],['link','Download settings file','exp'],['link','Load settings file…','imp'],['note','The file holds every setting, layout, scanner, script and drawing. API keys are left out on purpose: enter them again on the new device.'],['link','Old paper-trading data…','old'],['h','Reset'],['link','Reset these app settings to defaults','rst']]]];
let uxTab=0;
function renderUX(){$('#uxTabs').innerHTML=UX_UI.map((g,i)=>`<button type="button" data-i="${i}" class="${i===uxTab?'on':''}">${g[0]}</button>`).join('');
  $('#uxBody').innerHTML=UX_UI[uxTab][1].map(f=>{const [k,lab,ty,o]=f,v=ux[k];
    if(k==='h')return`<h4>${lab}</h4>`;if(k==='note')return`<p class="mu sm">${lab}</p>`;if(k==='link')return`<div class="csr"><button type="button" data-go="${ty}">${lab}</button></div>`;
    if(ty==='chk')return`<label class="csr"><span>${lab}</span><input type="checkbox" data-u="${k}" ${v?'checked':''}></label>`;
    if(ty==='sel')return`<label class="csr"><span>${lab}</span><select data-u="${k}">${o.map(x=>`<option value="${x[0]}" ${String(x[0])===String(v)?'selected':''}>${x[1]}</option>`).join('')}</select></label>`;
    if(ty==='num')return`<label class="csr"><span>${lab}</span><input type="number" data-u="${k}" min="${o[0]}" max="${o[1]}" step="${o[2]}" value="${v}"></label>`;
    if(ty==='text')return`<label class="csr"><span>${lab}</span><input data-u="${k}" value="${esc(v)}" style="max-width:220px"></label>`;
    if(ty==='color')return`<label class="csr"><span>${lab}</span><span class="csc"><input type="color" data-u="${k}" value="${v||toHex(colors[o])}"><button type="button" data-ureset="${k}" class="mini" ${v?'':'disabled'}>Theme</button></span></label>`;
    if(ty==='order'){const ks=String(v).split(',').filter(x=>o[x]);Object.keys(o).forEach(x=>{if(!ks.includes(x))ks.push(x)});return`<div class="csr ordr"><span>${lab}</span><div>${ks.map((x,i)=>`<div><span>${o[x]}</span><button type="button" class="mini" data-om="${k}|${x}|-1" ${i?'':'disabled'} aria-label="Move ${o[x]} up">↑</button><button type="button" class="mini" data-om="${k}|${x}|1" ${i<ks.length-1?'':'disabled'} aria-label="Move ${o[x]} down">↓</button></div>`).join('')}</div></div>`}}).join('')}
function openUX(tab){if(tab!=null)uxTab=tab;renderUX();showDlg('uxD',true)}
function setUX(k,v){ux[k]=v;store.set('ux',ux);applyUX();dirty.chart=dirty.scan=dirty.tape=dirty.alerts=true;infoKey=''}
function applyUX(boot){const de=document.documentElement,root=de.style;
  if(ux.theme==='auto')de.removeAttribute('data-theme');else de.setAttribute('data-theme',ux.theme);
  [['--ac',ux.accent],['--up',ux.upCol],['--dn',ux.dnCol]].forEach(([n,v])=>{if(v)root.setProperty(n,v);else root.removeProperty(n)});
  document.body.style.fontFamily=ux.ff==='system'?'system-ui,-apple-system,"Segoe UI",sans-serif':'';document.body.classList.toggle('ffmono',ux.ff==='mono');
  root.setProperty('--lz',(+ux.listZoom||100)/100);
  const show=(sel_,on)=>$$(sel_).forEach(e=>e.style.display=on?'':'none');
  show('#tsh,#ts',ux.ts);
  show('#pillars',ux.hPill);show('#cNews',ux.hNews);show('#clock',ux.hClock);show('#alerts',ux.alPanel);
  const ib=$('#info');if(ib){Object.keys(QSEC).forEach(k=>ib.classList.toggle('qno-'+k,!ux['q'+k[0].toUpperCase()+k.slice(1)]));ib.classList.toggle('qnoimg',!ux.qImg);String(ux.qOrder).split(',').forEach((k,i)=>ib.style.setProperty('--o-'+k,i+1))}
  readColors();charts.forEach&&charts.forEach(c=>{c.ah=null;c.dirty=true})}
$('#uxTabs').addEventListener('click',e=>{const b=e.target.closest('[data-i]');if(!b)return;uxTab=+b.dataset.i;renderUX()});
$('#uxBody').addEventListener('change',e=>{const el=e.target,k=el.dataset.u;if(!k)return;const f=UX_UI.flatMap(g=>g[1]).find(x=>x[0]===k);let v=el.type==='checkbox'?el.checked:el.value;
  if(f[2]==='num'){if(el.value===''||isNaN(+el.value)){el.value=ux[k];return}v=Math.max(f[3][0],Math.min(f[3][1],+v));el.value=v}setUX(k,v);if(f[2]==='color'){const r=el.parentNode.querySelector('[data-ureset]');if(r)r.disabled=false}});
$('#uxBody').addEventListener('input',e=>{const el=e.target;if(el.type==='color'&&el.dataset.u)setUX(el.dataset.u,el.value)});
$('#uxBody').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.ureset){setUX(b.dataset.ureset,'');renderUX();return}
  if(b.dataset.om){const [k,x,dd]=b.dataset.om.split('|'),o=UX_UI.flatMap(g=>g[1]).find(f=>f[0]===k)[3],ks=String(ux[k]).split(',').filter(z=>o[z]);Object.keys(o).forEach(z=>{if(!ks.includes(z))ks.push(z)});const i=ks.indexOf(x),j=i+(+dd);if(j<0||j>=ks.length)return;[ks[i],ks[j]]=[ks[j],ks[i]];setUX(k,ks.join(','));renderUX();return}
  const g=b.dataset.go;if(!g)return;
  if(g==='hk'){showDlg('uxD',false);$('#hkBtn').click()}if(g==='cs'){showDlg('uxD',false);openCS()}if(g==='al'){showDlg('uxD',false);openAlD()}
  if(g==='old'){showDlg('uxD',false);openOld()}if(g==='exp')exportAll();if(g==='imp')$('#uxFile').click();if(g==='rst'){if(b.dataset.sure){ux=Object.assign({},UX0);store.set('ux',ux);applyUX();renderUX();toast('App settings reset');dirty.chart=dirty.scan=dirty.tape=true;infoKey=''}else{b.dataset.sure='1';b.textContent='Click again to reset';setTimeout(()=>{if(b.isConnected){delete b.dataset.sure;b.textContent='Reset these app settings to defaults'}},3000)}}});
$('#uxFile').addEventListener('change',e=>{const f=e.target.files[0];if(f)importAll(f);e.target.value=''});
$('#uxD').addEventListener('keydown',e=>{if(e.key!=='Escape')e.stopPropagation()});
$('#setBtn').addEventListener('click',()=>openUX());
