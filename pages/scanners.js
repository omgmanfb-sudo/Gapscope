// pages/scanners.js: Scanner boxes: built-in scanners, filters, rows, pins, colour rules, scanner log
let p5Rows=[];const p5Seen=new Set();
let cols=store.get('cols',['price','chg','vol','rvol','float']);
let scN=store.get('scN',store.get('split',innerWidth>1000)?2:1);
let myScans=store.get('myScans',[]);
const OPS={'>':'above','<':'below','has':'has a value'};
const condText=u=>(u.conds||[]).map(c=>FLD[c.f]?FLD[c.f][1]+' '+OPS[c.op]+(c.op==='has'?'':' '+c.v):'').filter(Boolean).join(u.any?' or ':', ');
const allScans=()=>SCANS.concat(myScans.map(u=>['u:'+u.id,u.name,condText(u)]));
const scInfo=k=>allScans().find(x=>x[0]===k)||SCANS[0];
const WINS=[['all','All day'],['pre','Pre-market only'],['open30','First 30 minutes'],['first','First hour'],['reg','Regular hours only'],['after','After hours only']];
const winR=w=>w==='pre'?[0,OPEN]:w==='open30'?[OPEN,OPEN+1800]:w==='first'?[OPEN,OPEN+3600]:w==='reg'?[OPEN,CLOSE]:w==='after'?[CLOSE,86400]:[0,86400];
const SCFG0={useF:false,f:{min:'',max:'',fl:'',chg:'',rv:'',vol:''},rows:30,win:'all',link:'main',cols:null,sort:'',sd:-1,al:'new',cool:120,tone:'',dense:'normal'};
let pins=new Set(store.get('pins',[])),hides=new Set(store.get('hides',[]));
let crules=store.get('crules',[]);
const CRS=[['g','Green'],['r','Red'],['y','Yellow'],['b','Blue'],['bold','Bold text']];
let scanLog=[],caught=new Set(),lastLogT=null;
const SK0=['hod','gain','run','lowf'];
const boxes=[0,1,2,3].map(i=>({i,el:$('#sb'+i),k:store.get('sk'+i,SK0[i]),bell:store.get('bell'+i,i===0),seen:null,lastHod:null,lastAl:{},primed:null,cfg:Object.assign(JSON.parse(JSON.stringify(SCFG0)),store.get('scfg'+i,{}))}));
const saveB=b=>store.set('scfg'+b.i,b.cfg);
const bellSvg='<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2a4 4 0 0 0-4 4v3l-1.5 2h11L12 9V6a4 4 0 0 0-4-4zM6.5 13a1.5 1.5 0 0 0 3 0" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>';
const gearSvg='<svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="2.2" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2M3.4 3.4l1.4 1.4M11.2 11.2l1.4 1.4M3.4 12.6l1.4-1.4M11.2 4.8l1.4-1.4" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>';
function skOptions(){const my=myScans.map(u=>`<option value="u:${u.id}">${esc(u.name)}</option>`).join('');return SCANS.map(x=>`<option value="${x[0]}" title="${esc(x[2])}">${x[1]}</option>`).join('')+(my?`<optgroup label="My scanners">${my}</optgroup>`:'')+'<option value="__new">+ New scanner…</option>'}
function fillSk(){boxes.forEach(b=>{b.el.querySelector('.sksel').innerHTML=skOptions();if(!scInfo(b.k)||(b.k.startsWith('u:')&&!myScans.some(u=>'u:'+u.id===b.k)))b.k='gain';b.sync()})}
boxes.forEach(b=>{
  b.el.innerHTML=`<div class="ph"><select class="sksel" aria-label="Scanner">${skOptions()}</select><span class="slnk" hidden></span><span class="sdesc mu"></span><button class="sgear" title="Settings for this scanner" aria-label="Scanner settings">${gearSvg}</button><button class="bell" title="Sound when a new stock appears in this scanner" aria-label="Scanner sound">${bellSvg}</button></div><div class="body"></div>`;
  b.body=b.el.querySelector('.body');
  const sync=()=>{const sc=scInfo(b.k);b.el.querySelector('.sksel').value=b.k;b.el.querySelector('.sdesc').textContent=sc[2];b.el.querySelector('.bell').classList.toggle('on',b.bell);b.el.dataset.dense=b.cfg.dense;
    const l=b.el.querySelector('.slnk');l.hidden=b.cfg.link==='main';l.textContent=b.cfg.link;l.style.background=LNK[b.cfg.link]||'';l.title='Clicks open in charts linked to '+b.cfg.link;b.el.querySelector('.sgear').classList.toggle('act',b.cfg.useF||!!b.cfg.cols||b.cfg.win!=='all')};sync();b.sync=sync;
  b.el.querySelector('.sksel').addEventListener('change',e=>{if(e.target.value==='__new'){e.target.value=b.k;e.target.blur();openUB(null,b);return}b.k=e.target.value;b.seen=null;b.primed=null;store.set('sk'+b.i,b.k);sync();e.target.blur();dirty.scan=true});
  b.el.querySelector('.bell').addEventListener('click',()=>{b.bell=!b.bell;store.set('bell'+b.i,b.bell);sync();if(b.bell&&!sound)toast('Turn on Sound in the top bar to hear scanner alerts')});
  b.el.querySelector('.sgear').addEventListener('click',()=>openSX(b));
  b.body.addEventListener('click',e=>{const th=e.target.closest('th[data-sort]');if(th){const k=th.dataset.sort;if(b.cfg.sort===k){if(b.cfg.sd===-1)b.cfg.sd=1;else{b.cfg.sort='';b.cfg.sd=-1}}else{b.cfg.sort=k;b.cfg.sd=k==='sym'?1:-1}saveB(b);dirty.scan=true;renderScanBox(b);return}
    if(b.cfg.link!=='main'){const r=e.target.closest('[data-s]');if(r&&bySym(r.dataset.s)){linkPick(b.cfg.link,r.dataset.s);renderScanBox(b);return}}pick(e)});
  {let lp=null,lpd=false;b.body.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse')return;const r=e.target.closest('[data-s]');if(!r)return;const x=e.clientX,y=e.clientY;lpd=false;clearTimeout(lp);lp=setTimeout(()=>{lpd=true;try{navigator.vibrate&&navigator.vibrate(12)}catch(z){}rowMenu(r.dataset.s,x,y)},550)});
    ['pointerup','pointercancel','pointermove'].forEach(ev=>b.body.addEventListener(ev,e=>{if(ev==='pointermove'&&lp&&e.pointerType!=='mouse'){}if(ev!=='pointermove')clearTimeout(lp)}));
    b.body.addEventListener('scroll',()=>clearTimeout(lp),{passive:true});b.body.addEventListener('click',e=>{if(lpd){lpd=false;e.stopImmediatePropagation();e.preventDefault()}},true)}
  b.body.addEventListener('contextmenu',e=>{const r=e.target.closest('[data-s]');if(!r||!bySym(r.dataset.s))return;e.preventDefault();rowMenu(r.dataset.s,e.clientX,e.clientY)});
});
function linkPick(g,sym){const cl=charts.filter(c=>!c.fixed&&c.link===g);if(!cl.length){toast('No chart is in link group '+g+'. Click the small dot at the top left of a chart to add it to group '+g+'.');return}
  if(MODE==='live'){const ls=liveStock(sym);if(!ls.bars.length)loadLive(sym)}cl.forEach(c=>{c.sym=sym;store.set('lsym'+c.i,sym);c.view.off=0;c.ah=null;c.dirty=true});dirty.chart=true}
function rowMenu(sym,cx,cy){const M=$('#ctxM'),it=[[pins.has(sym)?'unpin':'pin',pins.has(sym)?'Unpin '+sym:'Pin '+sym+' to the top of scanners'],['hide','Hide '+sym+' from all scanners'],['-'],['main','Open '+sym+' on the main charts']];
  Object.keys(LNK).forEach(g=>{if(charts.some(c=>!c.fixed&&c.link===g))it.push(['l'+g,'Open '+sym+' in link group '+g+' charts'])});
  M.innerHTML=it.map(x=>x[0]==='-'?'<hr>':`<button data-c="${x[0]}">${x[1]}</button>`).join('');M.hidden=false;const r=M.getBoundingClientRect();M.style.left=Math.min(cx,innerWidth-r.width-6)+'px';M.style.top=Math.min(cy,innerHeight-r.height-6)+'px';
  M.onclick=e=>{const b=e.target.closest('button');if(!b)return;M.hidden=true;const k=b.dataset.c;
    if(k==='pin'){pins.add(sym);store.set('pins',[...pins]);toast(sym+' pinned')}if(k==='unpin'){pins.delete(sym);store.set('pins',[...pins])}
    if(k==='hide'){hides.add(sym);pins.delete(sym);store.set('hides',[...hides]);store.set('pins',[...pins]);toast(sym+' hidden. Unhide it in any scanner\'s settings.')}
    if(k==='main')select(sym);if(k[0]==='l'&&LNK[k.slice(1)])linkPick(k.slice(1),sym);dirty.scan=true;renderScan()}}
function applySplit(){boxes.forEach(b=>b.el.hidden=b.i>=scN);$('#scN').value=String(scN)}
/* Float under: a known float must be below the threshold. An unknown float cannot be checked, so it
   passes only the untouched default box; once the user has typed a value (saved as fFl), it fails. */
const floatPass=(fu,fl,userSet)=>fu==null?!userSet:!isNaN(fu)&&fu<fl;
function passes(s){
  const mn=num('#fMin',0),mx=num('#fMax',1e9),fl=num('#fFl',1e9);
  const fu=floatU(s),c=chgU(s),rv=rvolU(s);
  return s.px>=mn&&s.px<=mx&&(fl>=1e9||floatPass(fu,fl,store.get('fFl',null)!=null))&&ge(c==null?null:c*100,num('#fChg',-1e9))&&(num('#fRv',0)<=0||ge(rv,num('#fRv',0)))&&s.vol>=num('#fVol',0)*1000;
}
/* v >= x, and false when v is unknown (null), so unknown values never pass a filter by accident. */
const ge=(v,x)=>v!=null&&!isNaN(v)&&v>=x,le=(v,x)=>v!=null&&!isNaN(v)&&v<=x;
function passF(b){if(!b.cfg.useF)return passes;const f=b.cfg.f,mn=pnum(f.min),mx=pnum(f.max),fl=pnum(f.fl),c=pnum(f.chg),rv=pnum(f.rv),vo=pnum(f.vol);
  return s=>{const fu=floatU(s),cu=chgU(s);return(mn==null||s.px>=mn)&&(mx==null||s.px<=mx)&&(fl==null||floatPass(fu,fl,true))&&(c==null||ge(cu==null?null:cu*100,c))&&(rv==null||ge(rvolU(s),rv))&&(vo==null||s.vol>=vo)}}
/* Each pillar is true, false, or null when its input is unknown or not usable (shown as unknown, counted as not met). */
function pillarsU(s){const c=chgU(s),rv=rvolU(s),fu=floatU(s);return[s.px==null?null:s.px>=2&&s.px<=20,c==null?null:c>=0.1,rv==null?null:rv>=5,!!(s.cat&&s.newsDone),fu==null?null:fu<10]}
function pillars(s){return pillarsU(s).map(v=>v===true)}
function rowCls(s){const n=pillars(s).filter(Boolean).length;return n===5?'p5':n===4?'p4':''}
const prevPx={};
function badges(s){return(s.cat&&s.newsDone?'<span class="badge bN" title="Has news">N</span>':'')+(s.halt?'<span class="badge bH">H</span>':'')}
function crOf(k,v){if(v==null||isNaN(v))return '';for(const r of crules){if(r.f!==k)continue;const x=pnum(r.v);if(x==null)continue;if(r.op==='>'?v>x:v<x)return r.st}return ''}
function spark(s){const p=met(s).sp;if(p.length<2)return '';const mn=Math.min(...p),mx=Math.max(...p),w=56,h=16,r=mx-mn||1;const pts=p.map((v,i)=>(i/(p.length-1)*w).toFixed(1)+','+(h-1-(v-mn)/r*(h-2)).toFixed(1)).join(' ');return`<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="var(--${p[p.length-1]>=p[0]?'up':'dn'})" stroke-width="1.3"/></svg>`}
function cell(k,s,r){
  if(k==='why')return`<td class="l why">${esc(r&&r.why||whyOf(s))}</td>`;
  if(k==='spark')return`<td class="spk">${spark(s)}</td>`;
  const F=FLD[k];if(!F)return '<td></td>';
  const v=nv(r&&k==='price'&&r.px!=null?r.px:r&&k==='chg'&&r.ch!=null?r.ch*100:F[2](s));let cls='',sty='';
  if(k==='price'){const p=prevPx[s.sym];cls=p==null||p===s.px||r?'':s.px>p?'fu':'fd'}
  else if(k==='chg'&&v!=null){cls=(v>=0?'up':'dn')+(v>=10?' hCh':'');sty=`--h:${Math.min(1,Math.max(0,v/100)/1.5).toFixed(2)}`}
  else if((k==='gap'||k==='m1'||k==='m5'||k==='vwapd')&&v!=null)cls=v>=0?'up':'dn';
  else if(k==='rvol'&&v!=null){cls=v>=5?'hRv':'';sty=`--h:${Math.min(1,v/20).toFixed(2)}`}
  else if(k==='float')cls=s.float!=null&&s.float<10?'hFl':s.float!=null&&s.float<20?'hFl2':'';
  else if(k==='halts'&&v)cls='dn';
  const cr=crOf(k,v);if(cr)cls+=' cr-'+cr;
  return`<td class="${cls}"${sty?` style="${sty}"`:''}>${v==null?naCell(s,k):F[3](v)}</td>`
}
function whyOf(s){const m5=s.px/ago(s,5)-1;if(s.halt)return 'Halted';if(m5>=0.1)return 'Squeeze: up 10% in 5 min';if(m5>=0.05)return 'Squeeze: up 5% in 5 min';if(m5<=-0.05)return 'Dropping: down 5% in 5 min';if(s.hi&&s.px>=s.hi)return 'At high of day';if(s.cat&&s.newsDone)return 'News today';return ''}
function checkP5(){S.forEach(s=>{if(usableAll(s)&&s.px&&pillars(s).every(Boolean)&&!p5Seen.has(s.sym)){p5Seen.add(s.sym);p5Rows.unshift({t,sym:s.sym,px:s.px,ch:chg(s),why:'All 5 pillars met'});if(!booting)addAlert(s,'meets all 5 pillars','p5')}})}
function condOk(c,s){const F=FLD[c.f];if(!F)return true;const v=scanVal(s,c.f);if(c.op==='has')return v!=null;if(v==null)return false;const x=pnum(c.v);if(x==null)return true;return c.op==='>'?v>x:v<x}
function sortBy(list,k,d){const f=k==='sym'?(s=>s.sym):FLD[k]?FLD[k][2]:null;if(!f)return list;return list.map(s=>[s,f(s)]).sort((p,q)=>{const x=p[1],y=q[1];if(typeof x==='string')return d*x.localeCompare(y);const nx=nv(x),ny=nv(y);if(nx==null)return ny==null?0:1;if(ny==null)return -1;return d*(nx-ny)}).map(p=>p[0])}
function userMatch(u,pf){return S.filter(s=>usableAll(s)&&s.px>0&&(u.usef===false||pf(s))&&(!u.conds.length||(u.any?u.conds.some(c=>condOk(c,s)):u.conds.every(c=>condOk(c,s)))))}
function scanList(k,pf){
  pf=pf||passes;const U=S.filter(usableAll);let list=U.filter(pf);
  if(k.startsWith('u:')){const u=myScans.find(x=>'u:'+x.id===k);if(!u)return[];return sortBy(userMatch(u,pf),u.sort||'chg',+u.dir||-1)}
  if(k==='gain')list=list.filter(s=>ge(chgU(s),1e-12)).sort((a,b)=>chgU(b)-chgU(a));
  if(k==='run')list=list.map(s=>(s._r=s.px/ago(s,5)-1,s)).filter(s=>s._r>0).sort((a,b)=>b._r-a._r);
  if(k==='down')list=U.filter(s=>s.px>0).map(s=>(s._r=s.px/ago(s,5)-1,s)).filter(s=>s._r<0).sort((a,b)=>a._r-b._r);
  if(k==='lowf')list=list.filter(s=>ge(chgU(s),1e-12)&&floatU(s)!=null&&floatU(s)<10).sort((a,b)=>chgU(b)-chgU(a));
  if(k==='p5')list=U.filter(s=>s.px&&pillars(s).every(Boolean)).sort((a,b)=>chgU(b)-chgU(a));
  if(k==='gap')list=list.filter(s=>chgU(s)!=null).map(s=>(s._g=(s.open??s.px)/s.prev-1,s)).filter(s=>s._g>0.04).sort((a,b)=>b._g-a._g);
  if(k==='halt')list=MODE!=='sim'?[]:S.filter(s=>s.halt||s.wasHalted).sort((a,b)=>(b.halt?1:0)-(a.halt?1:0));
  return list;
}
function logCatch(k,s,nm){const id=k+'|'+s.sym;if(caught.has(id))return false;caught.add(id);scanLog.unshift({t,sym:s.sym,px:s.px,ch:chg(s),scan:nm});if(scanLog.length>600)scanLog.length=600;return true}
function scanAlert(b,s,m){const la=b.lastAl[s.sym];if(la!=null&&t>=la&&t-la<b.cfg.cool)return;b.lastAl[s.sym]=t;chime('scan',s,m,false,b.cfg.tone);addAlert(s,m,'scan')}
function boxSel(b){if(b.cfg.link==='main')return sel;const c=charts.find(c=>!c.fixed&&c.link===b.cfg.link);return c?cSym(c):sel}
function renderScanBox(b){
  if(b.i>=scN)return;
  const k=b.k,cfg=b.cfg,cc=(cfg.cols||cols).filter(c=>COLS[c]),pf=passF(b),nm=scInfo(k)[1],bs=boxSel(b),[w0,w1]=winR(cfg.win),inWin=t>=w0&&t<w1;let h='';
  const th=(key,lab,cls)=>`<th${cls?` class="${cls}"`:''} data-sort="${key}" title="Sort by ${esc(COL_DESC[key]||lab)}">${lab}${cfg.sort===key?(cfg.sd<0?' ▾':' ▴'):''}</th>`;
  const head=(first)=>'<table><thead><tr>'+first+th('sym','Symbol','l')+cc.map(c=>th(c,COLS[c])).join('')+'</tr></thead><tbody>';
  const n=cc.length+(k==='hod'||k==='p5a'?2:1);
  const trs=(s,r,first)=>`<tr data-s="${s.sym}" class="${s.sym===bs?'sel':''} ${rowCls(s)} ${pins.has(s.sym)&&!r?'pin':''}">${first||''}<td class="l"><span class="sym">${s.sym}</span>${pins.has(s.sym)&&!r?'<span class="pinI" title="Pinned">📌</span>':''}${badges(s)}${!r&&MODE!=='sim'&&!usableAll(s)?staleTag(s):''}</td>${cc.map(c=>cell(c,s,r)).join('')}</tr>`;
  const offMsg=`This scanner runs ${WINS.find(x=>x[0]===cfg.win)[1].toLowerCase()} (${ft(w0).slice(0,-3)} to ${ft(Math.min(w1,86399)).slice(0,-3)}). Change it in its settings.`;
  if(k==='hod'||k==='p5a'){
    let rows=(k==='p5a'?p5Rows:hodRows).filter(r=>{const s=bySym(r.sym);return s&&!hides.has(r.sym)&&r.t>=w0&&r.t<w1&&(k==='p5a'||pf(s))});
    rows.slice(0,cfg.rows).forEach(r=>logCatch(k,bySym(r.sym),nm));
    if(b.primed!==k){b.primed=k;b.lastHod=rows[0]||null}
    else if(b.bell&&rows[0]&&rows[0]!==b.lastHod){const r0=rows[0],s0=bySym(r0.sym);if(cfg.al!=='first'||!b.lastAl[r0.sym]){const la=b.lastAl[r0.sym];if(la==null||t<la||t-la>=cfg.cool){b.lastAl[r0.sym]=t;chime(k==='p5a'?'p5':'hod',s0,k==='p5a'?'meets all 5 pillars':'new high of day '+fp(r0.px),false,cfg.tone)}}}
    b.lastHod=rows[0]||b.lastHod||null;
    if(cfg.sort)rows=sortBy(rows.map(r=>Object.assign(Object.create(null),{s:bySym(r.sym),r})).map(o=>(o.s._row=o.r,o.s)),cfg.sort,cfg.sd).map(s=>s._row);
    h=head(th('time','Time'))+(rows.length?rows.slice(0,cfg.rows).map(r=>trs(bySym(r.sym),r,`<td class="mu">${ft(r.t)}</td>`)).join(''):`<tr><td colspan="${n}" class="empty">${!inWin&&cfg.win!=='all'?offMsg:k==='p5a'?'No stock has met all five pillars yet':'Waiting for a stock up 10% or more to make a new high of day…'}</td></tr>`)+'</tbody></table>';
  }else if(k==='news'){
    const ns=S.filter(s=>scanUniverse(s)&&s.cat&&s.newsDone&&!hides.has(s.sym)&&pf(s)).sort((a,b)=>b.cat.t-a.cat.t).slice(0,cfg.rows);
    h=ns.length?'<table><tbody>'+ns.map(s=>`<tr data-s="${s.sym}" class="${s.sym===bs?'sel':''}"><td class="l" style="white-space:normal"><span class="sym">${s.sym}</span> <span class="${chg(s)>=0?'up':'dn'} n">${fpc(chg(s))}</span> <span class="mu n">${s.cat.t<PRE&&MODE==='sim'?'pre-market':ft(s.cat.t)}</span><br><span title="${esc(headBy(s.cat))}">${esc(headText(s.cat))}</span></td></tr>`).join('')+'</tbody></table>':'<div class="empty">No headlines yet</div>';
  }else if(k==='log'){
    const L=scanLog.filter(x=>!hides.has(x.sym)&&bySym(x.sym)).slice(0,Math.max(cfg.rows,60));
    h=L.length?'<table><thead><tr><th>Time</th><th class="l">Symbol</th><th class="l">Scanner</th><th>In at</th><th>Now</th><th>Since</th></tr></thead><tbody>'+L.map(x=>{const s=bySym(x.sym),dv=s.px/x.px-1;return`<tr data-s="${x.sym}" class="${x.sym===bs?'sel':''}"><td class="mu">${ft(x.t)}</td><td class="l"><span class="sym">${x.sym}</span>${badges(s)}</td><td class="l mu">${esc(x.scan)}</td><td>${fp(x.px)}</td><td>${fp(s.px)}</td><td class="${dv>=0?'up':'dn'}">${fpc(dv)}</td></tr>`}).join('')+'</tbody></table>':'<div class="empty">Stocks your scanners catch today are listed here, with the price they came in at.</div>';
  }else if(!inWin){h=`<div class="empty">${offMsg}</div>`}
  else{
    let list=scanList(k,pf).filter(s=>!hides.has(s.sym));
    if(cfg.sort)list=sortBy(list,cfg.sort,cfg.sd);
    const shown=list.filter(s=>!pins.has(s.sym)).slice(0,cfg.rows),top5=shown.slice(0,5);
    const newly=shown.filter(s=>logCatch(k,s,nm));
    if(b.primed!==k){b.primed=k}
    else if(b.bell&&b.seen&&cfg.al!=='off'){const nw=cfg.al==='first'?newly[0]:top5.find(s=>!b.seen.has(s.sym));if(nw)scanAlert(b,nw,'entered '+nm.toLowerCase())}
    b.seen=new Set(top5.map(s=>s.sym));
    const pinned=['halt'].includes(k)?[]:[...pins].map(bySym).filter(s=>s&&s.px>0&&!hides.has(s.sym));
    const rows=pinned.concat(shown);
    h=head('')+(rows.length?rows.map(s=>trs(s)).join(''):`<tr><td colspan="${n}" class="empty">${MODE!=='sim'&&k==='halt'?'N/A: halt data is not in Alpaca\'s feed':MODE!=='sim'&&!S.some(usableAll)?esc(noDataMsg()):'Nothing matches these filters right now'}</td></tr>`)+'</tbody></table>';
  }
  h=scanBanner(k)+h;
  const st=b.body.scrollTop;b.body.innerHTML=h;b.body.scrollTop=st;
}
function renderScan(){if(lastLogT!=null&&t<lastLogT-3600){caught.clear();scanLog=[];boxes.forEach(b=>{b.primed=null;b.lastAl={}})}lastLogT=t;checkP5();boxes.forEach(renderScanBox);S.forEach(s=>prevPx[s.sym]=s.px)}

['fMin','fMax','fFl','fChg','fRv','fVol'].forEach(id=>{const v=store.get(id,null);if(v!=null)$('#'+id).value=v;$('#'+id).addEventListener('input',e=>{store.set(id,e.target.value);dirty.scan=true})});
