// components/popouts.js: Clicking a stock in a list, and pop-out panels
/* ---------- events ---------- */
function pick(e){
  const r=e.target.closest('[data-s]');if(r&&r.dataset.s&&bySym(r.dataset.s)){select(r.dataset.s);if(innerWidth<=1000)setView('chart')}}
$('#alerts').addEventListener('click',pick);
const POP_T={pScan:'Scanners',pChart:'Charts',pTape:'Time and sales',pInfo:'Stock quote'};
function popOut(id){if(pops.has(id)){pops.get(id).w.focus();return}const el=document.getElementById(id);if(!el)return;const r=el.getBoundingClientRect();
  const w=window.open('','gs_'+id,`popup,width=${Math.round(Math.max(420,r.width))},height=${Math.round(Math.max(360,r.height))}`);if(!w){toast('Your browser blocked the pop-out window. Allow pop-ups for this site.');return}
  const d=w.document;d.open();d.write('<!DOCTYPE html><html><head><meta charset="utf-8"><title>Gapscope · '+POP_T[id]+'</title></head><body class="popb"></body></html>');d.close();
  // copy the app's styles into the new window; our own style files are copied as text so the panel is styled at once
  // (a relative file link would not load in the blank pop-out window)
  document.querySelectorAll('style,link[rel=stylesheet],link[rel=preconnect]').forEach(s=>{let css=null;try{if(s.tagName==='LINK'&&s.sheet&&new URL(s.href).origin===location.origin)css=[...s.sheet.cssRules].map(r=>r.cssText).join('\n')}catch(e){}if(css==null){d.head.appendChild(d.importNode(s,true));return}const st=d.createElement('style');st.textContent=css;d.head.appendChild(st)});
  for(const at of document.documentElement.attributes)d.documentElement.setAttribute(at.name,at.value);
  const ph=document.createComment('pop:'+id);el.parentNode.insertBefore(ph,el);d.body.appendChild(d.adoptNode(el));
  pops.set(id,{w,ph,el});$('#main').classList.add('pop-'+id);
  d.addEventListener('keydown',onKey);
  const rs=()=>{charts.forEach(c=>c.size());dirty.chart=dirty.scan=dirty.tape=true};w.addEventListener('resize',rs);
  w.addEventListener('pagehide',()=>dock(id));setTimeout(rs,60);toast(POP_T[id]+' opened in a new window. Close it to put it back.')}
function dock(id){const p=pops.get(id);if(!p)return;pops.delete(id);try{p.ph.parentNode.insertBefore(document.adoptNode(p.el),p.ph);p.ph.remove()}catch(e){}$('#main').classList.remove('pop-'+id);setTimeout(()=>{charts.forEach(c=>c.size());dirty.chart=dirty.scan=dirty.tape=true},30)}
window.addEventListener('pagehide',()=>pops.forEach(p=>{try{p.w.close()}catch(e){}}));
document.addEventListener('click',e=>{const b=e.target.closest('.popB');if(b){const id=b.closest('.panel').id;if(pops.has(id)){try{pops.get(id).w.close()}catch(x){}dock(id)}else popOut(id)}},true);
