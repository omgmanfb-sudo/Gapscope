// pages/chart-header.js: Symbol header above the charts, five pillars, alert-line checks
function checkAlertLines(){S.forEach(s=>{const k=drKey(s.sym);const list=drawings[k];if(!list)return;let ch=false;list.forEach(d=>{if(d.k!=='hline')return;if(d.last!=null&&(d.last<d.a.p)!==(s.px<d.a.p)&&s.px!==d.a.p){addAlert(s,'crossed your line at '+fp(d.a.p),'price');d.hit=(d.hit||0)+1;ch=true}d.last=s.px});if(ch)saveDr(s.sym)})}

const PILLAR_LAB=['$2–$20','Up 10%+','Vol/Yday 5x+','News','Float <10M'];
function renderHead(){
  const s=bySym(sel),c=chg(s);
  $('#cSym').textContent=s.sym;$('#cPx').innerHTML=esc(fp(s.px))+(MODE==='sim'?'':tagF(s,'px'));
  const ce=$('#cChg');ce.textContent=c==null?NA+' change':fpc(c)+'  '+(c>=0?'+':'−')+fp(Math.abs(s.px-s.prev));ce.className='n '+(c==null?'mu':c>=0?'up':'dn');
  $('#cInfo').textContent=`Vol ${fv(s.vol)} · Vol/Yday ${fx1(rvol(s))} · Float ${ffl(s.float)} · HOD ${fp(s.hi)}`;
  $('#pillars').innerHTML=pillarsHtml(s);
  $('#cNews').textContent=s.cat&&s.newsDone?(s.cat.t<PRE&&MODE==='sim'?'Pre-market: ':ft(s.cat.t)+'  ')+headText(s.cat):s.name+(MODE==='sim'?' · no news today':'');
}
