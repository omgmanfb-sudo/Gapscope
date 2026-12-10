// pages/alert-settings.js: Alert sounds and custom alerts dialog
function ensureAudio(){if(!actx){try{actx=new (window.AudioContext||window.webkitAudioContext)()}catch(e){}}if(actx&&actx.state==='suspended')actx.resume()}
function renderAlD(){const box=$('#alTypes');if(!box||$('#alD').hidden)return;
  box.innerHTML='<div class="alh"><span>Alert</span><span>On</span><span>Sound</span><span></span><span title="Desktop notification when Gapscope is in the background">Pop-up</span></div>'+AL_TYPES.map(x=>{const T=alc.types[x[0]];return`<div class="alr" data-k="${x[0]}"><span>${x[1]}</span><input type="checkbox" data-f="on" ${T.on?'checked':''} aria-label="${x[1]} on"><select data-f="tone" aria-label="${x[1]} sound">${RING.map(r=>`<option value="${r[0]}" ${r[0]===T.tone?'selected':''}>${r[1]}</option>`).join('')}</select><button type="button" class="mini" data-test="${x[0]}" aria-label="Test ${x[1]}">▶</button><input type="checkbox" data-f="notify" ${T.notify?'checked':''} aria-label="${x[1]} pop-up"></div>`}).join('');
  $('#alVol').value=alc.vol;$('#alVolV').textContent=alc.vol+'%';$('#alRep').value=alc.rep;$('#alNot').checked=alc.notify;
  $('#alNotMsg').textContent=!('Notification' in window)?'This browser does not support pop-up notifications.':alc.notify&&Notification.permission==='denied'?'Pop-ups are blocked for this site in your browser settings.':'';
  $('#cuList').innerHTML=customAl.length?customAl.map(r=>`<div data-id="${r.id}"><input type="checkbox" ${r.on?'checked':''} data-cu="on" aria-label="Alert on"><span><b>${esc(r.sym||'Any stock')}</b> ${CF.find(x=>x[0]===r.f)[1].toLowerCase()} ${r.op==='>'?'above':'below'} ${r.f==='vol'?fv(r.v):r.v}${r.once?' · once':''}</span><button type="button" class="mini" data-cu="del">Remove</button></div>`).join(''):'<p class="mu sm">No custom alerts yet.</p>'}
function openAlD(){showDlg('alD',true);renderAlD()}
$('#alBtn').addEventListener('click',openAlD);
$('#cuF').innerHTML=CF.map(x=>`<option value="${x[0]}">${x[1]}</option>`).join('');
const saveAlc=()=>store.set('alc',alc);
$('#alTypes').addEventListener('change',e=>{const r=e.target.closest('[data-k]');if(!r)return;const T=alc.types[r.dataset.k],f=e.target.dataset.f;if(f==='tone'){T.tone=e.target.value;ensureAudio();sound=true;$('#snd').textContent='Sound on';$('#snd').classList.add('on');chime(r.dataset.k,{sym:'GAP'},'test alert',true)}else T[f]=e.target.checked;saveAlc()});
$('#alTypes').addEventListener('click',e=>{const b=e.target.closest('[data-test]');if(!b)return;ensureAudio();if(!sound){sound=true;$('#snd').textContent='Sound on';$('#snd').classList.add('on')}chime(b.dataset.test,{sym:'GAP'},'test alert',true)});
$('#alVol').addEventListener('input',e=>{alc.vol=+e.target.value;$('#alVolV').textContent=alc.vol+'%';if(master)master.gain.value=Math.min(2.2,alc.vol/100*1.1);saveAlc()});
$('#alVol').addEventListener('change',()=>{ensureAudio();chime('hod',null,'volume',true)});
$('#alRep').addEventListener('change',e=>{alc.rep=+e.target.value;saveAlc()});
$('#alNot').addEventListener('change',async e=>{alc.notify=e.target.checked;if(alc.notify&&'Notification' in window&&Notification.permission==='default'){try{await Notification.requestPermission()}catch(x){}}saveAlc();renderAlD()});
$('#cuAdd').addEventListener('click',()=>{const v=parseFloat($('#cuV').value),m=$('#cuMsg');if(isNaN(v)){m.textContent='Enter a number to compare against.';return}const sym=$('#cuSym').value.trim().toUpperCase();if(sym&&!/^[A-Z.]{1,6}$/.test(sym)){m.textContent='Enter a ticker like TSLA, or leave it empty for any stock.';return}
  customAl.push({id:'c'+Date.now().toString(36),sym,f:$('#cuF').value,op:$('#cuOp').value,v,once:$('#cuOnce').checked,on:true});store.set('customAl',customAl);m.textContent='';$('#cuV').value='';renderAlD()});
$('#cuList').addEventListener('click',e=>{const r=e.target.closest('[data-id]');if(!r)return;const i=customAl.findIndex(x=>x.id===r.dataset.id);if(e.target.dataset.cu==='del'){customAl.splice(i,1)}else if(e.target.dataset.cu==='on'){customAl[i].on=e.target.checked}else return;store.set('customAl',customAl);renderAlD()});
['#cuSym','#cuV'].forEach(id=>$(id).addEventListener('keydown',e=>e.stopPropagation()));
