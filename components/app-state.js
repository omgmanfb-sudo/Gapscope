// components/app-state.js: App state, app setting defaults, pop-up messages, redraw flags, selecting a stock
let S=[], t=PRE, speed=5, sel, ind, alerts=[], sound=false, actx=null, MODE='sim', replayDate='';
/* ---------- app settings values ---------- */
const UX0={ts:true,tsRows:70,tsMin:0,tsBig:10000,tsSec:true,tsColor:'tick',
  qOrder:'ring,ev,news,tech,stats,about',qRing:true,qEv:true,qNews:true,qTech:true,qStats:true,qAbout:true,qNewsN:4,qStatsOpen:false,qImg:true,
  theme:'auto',accent:'',upCol:'',dnCol:'',ff:'inter',listZoom:100,hPill:true,hNews:true,hClock:true,alPanel:true,alMax:50,alKinds:'all',toastSec:3};
let ux=Object.assign({},UX0,store.get('ux',{}));
/* ---------- UI helpers ---------- */
const num=(id,d)=>{const v=parseFloat($(id).value);return isNaN(v)?d:v};
let toastT;function toast(m){const e=$('#toast');e.textContent=m;e.classList.add('show');clearTimeout(toastT);toastT=setTimeout(()=>e.classList.remove('show'),Math.max(1000,(+ux.toastSec||3)*1000))}
const dirty={chart:true,scan:true,alerts:true,tape:true};
function select(sym){sel=sym;if(MODE==='live'){const ls=liveStock(sym);if(!ls.bars.length)loadLive(sym);if(charts.some(c=>!c.root.hidden&&isSecTf(c.tf)))seedSec(sym);resub()}if(MODE!=='sim'){fetchProfile(sym).then(()=>fetchFloat(sym));fetchNews(sym)}infoAt=0;store.set('sym',sym);charts.forEach(c=>c.view.off=0);dirty.chart=dirty.scan=dirty.tape=true;}

