// components/alerts.js: Alerts list, alert sounds, notifications and custom alerts
/* ---------- alerts ---------- */
let hodRows=[],booting=true;
function hodHit(s){
  if(booting||!scanUniverse(s))return;
  hodRows.unshift({t,sym:s.sym,px:s.px,vol:s.vol,fl:s.float,rv:rvol(s),ch:chg(s),why:whyOf(s)||'New high of day'});
  if(hodRows.length>60)hodRows.length=60;
  if(t-s.lastAlert>120){s.lastAlert=t;addAlert(s,'new high of day '+fp(s.px)+' · '+fpc(chg(s))+' · Vol/Yday '+fx1(rvol(s)),'hod')}
}
function addAlert(s,msg,kind){
  if(booting)return;
  alerts.unshift({t,sym:s?s.sym:'',msg,kind});if(alerts.length>Math.max(60,+ux.alMax||0))alerts.length=Math.max(60,+ux.alMax||0);
  if(['news','halt','price','p5','script','custom','fill','scan'].includes(kind)&&kind!=='scan')chime(kind,s,msg);
  dirty.alerts=true;
}
const TONES={hod:880,gain:740,run:990,gap:620,halt:440,news:660,price:1180};
/* ---------- alert sounds, notifications and custom alerts ---------- */
const AL_TYPES=[['hod','New high of day (HOD scanner)','chime'],['scan','New stock in a scanner','ding'],['news','Breaking news','bell'],['halt','Halt or resume','alarm'],['price','Price line crossed','double'],['p5','Stock meets all 5 pillars','rising'],['script','Script alert','marimba'],['custom','Your custom alerts','triple']];
const RING=[['beep','Beep'],['double','Double beep'],['triple','Triple beep'],['chime','Chime'],['ding','Ding'],['bell','Bell'],['marimba','Marimba'],['rising','Rising'],['alarm','Alarm'],['siren','Siren'],['cash','Cash register'],['pop','Pop'],['voice','Voice (reads the alert)']];
let alc=store.get('alc',null);if(!alc){alc={vol:120,rep:1,notify:false,types:{}};}AL_TYPES.forEach(x=>{if(!alc.types[x[0]])alc.types[x[0]]={on:true,tone:x[2],notify:true}});
let customAl=store.get('customAl',[]);const custState={};
let master=null;
function audioOut(){if(!actx)return null;if(!master){const comp=actx.createDynamicsCompressor();comp.threshold.value=-10;comp.knee.value=6;comp.ratio.value=8;comp.attack.value=0.002;comp.release.value=0.2;master=actx.createGain();master.connect(comp).connect(actx.destination)}master.gain.value=Math.min(2.2,alc.vol/100*1.1);return master}
function tone(f,t0,dur,type,vol,f2){const o=actx.createOscillator(),g=actx.createGain();o.type=type||'sine';o.frequency.setValueAtTime(f,t0);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t0+dur);g.gain.setValueAtTime(0.0001,t0);g.gain.exponentialRampToValueAtTime(vol||0.6,t0+0.008);g.gain.exponentialRampToValueAtTime(0.0001,t0+dur);o.connect(g).connect(master);o.start(t0);o.stop(t0+dur+0.02)}
function noise(t0,dur,vol){const n=actx.createBuffer(1,Math.floor(actx.sampleRate*dur),actx.sampleRate),dd=n.getChannelData(0);for(let i=0;i<dd.length;i++)dd[i]=(Math.random()*2-1)*(1-i/dd.length);const src=actx.createBufferSource(),g=actx.createGain();src.buffer=n;g.gain.value=vol||0.4;src.connect(g).connect(master);src.start(t0)}
function playRing(name,t0,text){
  switch(name){
    case 'beep':tone(1000,t0,0.22,'square',0.35);return 0.25;
    case 'double':tone(1050,t0,0.13,'square',0.35);tone(1050,t0+0.18,0.13,'square',0.35);return 0.35;
    case 'triple':[0,0.14,0.28].forEach(d=>tone(1250,t0+d,0.1,'square',0.32));return 0.42;
    case 'chime':tone(880,t0,0.5,'sine',0.7);tone(1320,t0+0.16,0.7,'sine',0.6);return 0.9;
    case 'ding':tone(1568,t0,0.9,'triangle',0.75);tone(3136,t0,0.4,'sine',0.15);return 0.9;
    case 'bell':[523,1046,1568,2093].forEach((f,i)=>tone(f,t0,1.6-i*0.25,'sine',0.55/(i+1)));tone(659,t0+0.35,1.4,'sine',0.4);return 1.6;
    case 'marimba':[660,880,1320].forEach((f,i)=>{tone(f,t0+i*0.12,0.35,'sine',0.7);tone(f*4,t0+i*0.12,0.05,'sine',0.2)});return 0.6;
    case 'rising':tone(420,t0,0.55,'sawtooth',0.3,1700);return 0.6;
    case 'alarm':for(let i=0;i<6;i++)tone(i%2?620:940,t0+i*0.14,0.13,'square',0.4);return 0.9;
    case 'siren':tone(600,t0,0.5,'sawtooth',0.3,1500);tone(1500,t0+0.5,0.5,'sawtooth',0.3,600);return 1.05;
    case 'cash':noise(t0,0.08,0.5);tone(2093,t0+0.09,0.5,'triangle',0.6);tone(2637,t0+0.2,0.7,'triangle',0.6);return 0.9;
    case 'pop':tone(320,t0,0.12,'sine',0.9,90);return 0.15;
    case 'voice':try{if(window.speechSynthesis){const u=new SpeechSynthesisUtterance(text||'Alert');u.rate=1.05;u.volume=1;speechSynthesis.speak(u)}}catch(e){}return 1.2;
  }return 0.3}
function chime(kind,s,msg,force,tov){const k=kind==='hod'?'hod':AL_TYPES.some(x=>x[0]===kind)?kind:'scan';const T=alc.types[k];if(!T||(!T.on&&!force))return;
  const text=(s&&s.sym?s.sym.split('').join(' ')+', ':'')+(msg||AL_TYPES.find(x=>x[0]===k)[1]);
  if(sound&&actx){try{if(actx.state==='suspended')actx.resume();audioOut();let t0=actx.currentTime+0.02;const tn=tov||T.tone,reps=tn==='voice'?1:alc.rep;for(let r=0;r<reps;r++)t0+=playRing(tn,t0,text)+0.12}catch(e){}}
  if(alc.notify&&T.notify&&document.hidden&&!force&&'Notification' in window&&Notification.permission==='granted'){try{const n=new Notification('Gapscope'+(s&&s.sym?' · '+s.sym:''),{body:msg||AL_TYPES.find(x=>x[0]===k)[1],tag:k+(s?s.sym:''),silent:true});n.onclick=()=>{window.focus();if(s&&s.sym&&bySym(s.sym))select(s.sym);n.close()}}catch(e){}}}
const CF=[['price','Price'],['chg','Change %'],['m5','5 min change %'],['rvol','Volume vs yesterday'],['vol','Volume'],['float','Float (M)']];
function cfVal(s,f){return f==='price'?s.px:f==='chg'?(chg(s)==null?null:chg(s)*100):f==='m5'?(s.px/ago(s,5)-1)*100:f==='rvol'?rvol(s):f==='vol'?s.vol:f==='float'?s.float:null}
function checkCustom(){if(!customAl.length)return;customAl.forEach(r=>{if(!r.on)return;const list=r.sym?[bySym(r.sym)].filter(Boolean):S.filter(s=>s.px>0);list.forEach(s=>{if(!usableAll(s))return;const v=cfVal(s,r.f);if(v==null||isNaN(v))return;const hit=r.op==='>'?v>r.v:v<r.v,key=r.id+'|'+s.sym,was=custState[key];custState[key]=hit;
  if(hit&&was===false){const lab=CF.find(x=>x[0]===r.f)[1].toLowerCase();addAlert(s,lab+(r.op==='>'?' above ':' below ')+(r.f==='vol'?fv(r.v):r.v),'custom');if(r.once){r.on=false;store.set('customAl',customAl);renderAlD()}}})})}

const MINE=['price','custom','script'];function renderAlerts(){const AL=alerts.filter(x=>ux.alKinds==='all'||(ux.alKinds==='mine')===MINE.includes(x.kind)).slice(0,+ux.alMax||50);$('#alerts').innerHTML=AL.length?AL.map(a=>`<div data-s="${esc(a.sym)}"><span class="mu n">${ft(a.t)}</span> <b>${esc(a.sym)}</b> <span class="${a.kind==='halt'?'dn':a.kind==='news'||a.kind==='price'?'':'up'}">${esc(a.msg)}</span></div>`).join(''):'<div class="mu">Alerts for new highs, news, halts and your price lines appear here.</div>'}
