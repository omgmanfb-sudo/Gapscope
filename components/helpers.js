// components/helpers.js: Shared helpers: element lookup, random numbers, number and time formats, market hours
const pops=new Map();
const popDocs=()=>{const o=[];pops.forEach(p=>{try{if(!p.w.closed)o.push(p.w.document)}catch(e){}});return o};
const $=s=>{const r=document.querySelector(s);if(r||!pops.size)return r;for(const d of popDocs()){const x=d.querySelector(s);if(x)return x}return null}, $$=s=>{const r=[...document.querySelectorAll(s)];if(pops.size)popDocs().forEach(d=>r.push(...d.querySelectorAll(s)));return r};
let seed=(Date.now()%2147483646)+1;
const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
const gauss=()=>{let u=0;while(!u)u=rnd();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*rnd())};
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const tick=p=>p<1?0.0001:0.01, rt=p=>{const t=tick(p);return Math.round(p/t)*t};
const NA='N/A';/* unknown values always show N/A, never 0 */
const fp=p=>p==null||isNaN(p)?NA:(p<1?p.toFixed(4):p.toFixed(2));
const fv=v=>v==null||isNaN(v)?NA:v>=1e9?(v/1e9).toFixed(2)+'B':v>=1e6?(v/1e6).toFixed(v>=1e7?1:2)+'M':v>=1e3?(v/1e3).toFixed(v>=1e4?0:1)+'K':String(Math.round(v));
const fm=(v,sign)=>(v<0?'−':sign&&v>0?'+':'')+'$'+Math.abs(v).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const fx1=v=>v==null||isNaN(v)?NA:v.toFixed(1)+'x';
const fpc=v=>v==null||isNaN(v)?NA:(v>=0?'+':'−')+Math.abs(v*100).toFixed(1)+'%';
const tod=t=>((Math.floor(t)%86400)+86400)%86400;
let TZD=0;
const ft0=t=>{t=tod(t);const h=Math.floor(t/3600),m=Math.floor(t%3600/60),s=t%60;return h+':'+String(m).padStart(2,'0')+':'+String(s).padStart(2,'0')};
const ft=t=>{t=tod(t+TZD);const h=Math.floor(t/3600),m=Math.floor(t%3600/60),s=t%60;return h+':'+String(m).padStart(2,'0')+':'+String(s).padStart(2,'0')};
const OPEN=34200, CLOSE=57600, PRE=25200, START=34920;
