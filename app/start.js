// app/start.js: Start-up: top bar buttons, phone tabs, theme, create the charts and start the chosen data mode
$('#indBtn').addEventListener('click',openInd);$('#csBtn').addEventListener('click',openCS);
$('#ctype').value=ctype;$('#ctype').addEventListener('change',e=>{setCS('ctype',e.target.value);e.target.blur()});
$('#spd').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;speedBtn(+b.dataset.s)});
$('#snd').addEventListener('click',()=>{sound=!sound;if(sound&&!actx){try{actx=new (window.AudioContext||window.webkitAudioContext)()}catch(e){}}if(actx&&actx.state==='suspended')actx.resume();$('#snd').textContent=sound?'Sound on':'Sound off';$('#snd').classList.toggle('on',sound);if(sound)chime('hod',null,'Sound on',true)});
$('#newday').addEventListener('click',()=>{if(MODE==='replay'){openSettings();return}newDay();toast('New Demo Data day started')});
$$('.ctl select').forEach(x=>x.addEventListener('change',()=>x.blur()));
function setView(v){$('#main').dataset.v=v;$$('#tabbar button').forEach(b=>b.classList.toggle('on',b.dataset.v===v));dirty.chart=dirty.tape=dirty.scan=true;requestAnimationFrame(()=>charts.forEach(c=>c.size()))}
$('#tabbar').addEventListener('click',e=>{const b=e.target.closest('button');if(b)setView(b.dataset.v)});
const mq=matchMedia('(prefers-color-scheme: dark)');const reTheme=()=>{readColors();dirty.chart=true};mq.addEventListener('change',reTheme);
new MutationObserver(reTheme).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});

$$('#charts .cw').forEach((el,i)=>charts.push(mkChart(el,i)));
applyUX(true);applyTz();setInterval(applyTz,36e5);readColors();applySplit();fillLaySel();applyLay();renderHk();
if(store.get('mode','sim')==='live'&&live.key&&live.secret)startLive();else newDay();
if(oldData().n&&store.get('oldSeen',null)!==localDate())setTimeout(openOld,800);
document.fonts&&document.fonts.ready.then(()=>dirty.chart=true);
requestAnimationFrame(frame);
try{if('serviceWorker' in navigator&&location.protocol==='https:'&&!/claude\.ai|claudeusercontent/.test(location.hostname))navigator.serviceWorker.register('sw.js').catch(()=>{})}catch(e){}
window.__gs={get t(){return t},S:()=>S,charts,act,select};
