// pages/chart-header.js: Symbol header above the charts, five pillars, alert-line checks
function checkAlertLines(){S.forEach(s=>{const k=drKey(s.sym);const list=drawings[k];if(!list)return;let ch=false;list.forEach(d=>{if(d.k!=='hline')return;if(d.last!=null&&(d.last<d.a.p)!==(s.px<d.a.p)&&s.px!==d.a.p){addAlert(s,'crossed your line at '+fp(d.a.p),'price');d.hit=(d.hit||0)+1;ch=true}d.last=s.px});if(ch)saveDr(s.sym)})}

function renderHead(){
  const s=bySym(sel),c=chg(s),q=quote(s);
  $('#cSym').textContent=s.sym;$('#cPx').textContent=fp(s.px);
  const ce=$('#cChg');ce.textContent=fpc(c)+'  '+(c>=0?'+':'−')+fp(Math.abs(s.px-s.prev));ce.className='n '+(c>=0?'up':'dn');
  $('#cInfo').textContent=`Vol ${fv(s.vol)} · RVol ${rvol(s).toFixed(1)}x · Float ${ffl(s.float)} · HOD ${fp(s.hi)}`;
  const pl=pillars(s),nm=['$2–$20','Up 10%+','RVol 5x+','News','Float <10M'];
  $('#pillars').innerHTML=nm.map((x,i)=>`<span class="${pl[i]?'ok':''}">${pl[i]?'✓ ':''}${x}</span>`).join('');
  $('#cNews').textContent=s.cat&&s.newsDone?(s.newsT<PRE&&MODE==='sim'?'Pre-market: ':ft(s.newsT)+'  ')+s.head:s.name+(MODE==='sim'?' · no news today':'');
}
