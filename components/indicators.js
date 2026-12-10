// components/indicators.js: Indicator maths, indicator setting defaults and which indicators are on
function agg(s,tf){
  if(tf==='D'){const d=s.daily.slice();if(s.dailyLive){const l=d[d.length-1];if(l&&s.px){d[d.length-1]={...l,c:s.px,h:Math.max(l.h,s.px),l:Math.min(l.l,s.px)}}return d}const tb=s.bars.find(b=>b.t>=0);if(tb)d.push({t:d.length,o:tb.o,h:s.hi,l:s.lo,c:s.px,v:s.vol,today:true});return d}
  if(isSecTf(tf)){const n=parseInt(tf),src=s.b5||[];if(n===5)return src;const out=[];
    for(const b of src){const k=b.t-((b.t%n)+n)%n;const l=out[out.length-1];if(!l||l.t!==k)out.push({t:k,o:b.o,h:b.h,l:b.l,c:b.c,v:b.v,vw:b.vw});else{l.h=Math.max(l.h,b.h);l.l=Math.min(l.l,b.l);l.c=b.c;l.v+=b.v;l.vw=b.vw}}
    return out}
  const m=+tf;if(m===1)return s.bars;const out=[];
  for(const b of s.bars){const k=Math.floor(b.t/(m*60))*m*60;const l=out[out.length-1];if(!l||l.t!==k)out.push({t:k,o:b.o,h:b.h,l:b.l,c:b.c,v:b.v,vw:b.vw});else{l.h=Math.max(l.h,b.h);l.l=Math.min(l.l,b.l);l.c=b.c;l.v+=b.v;l.vw=b.vw}}
  return out;
}
function ema(a,n){const k=2/(n+1);let e=null;return a.map(v=>e=e==null?v:v*k+e*(1-k))}
function sma(a,n){let s=0;return a.map((v,i)=>{s+=v;if(i>=n)s-=a[i-n];return i>=n-1?s/n:null})}
function stdev(a,n,m){return a.map((v,i)=>{if(i<n-1)return null;let q=0;for(let j=i-n+1;j<=i;j++)q+=(a[j]-m[i])**2;return Math.sqrt(q/n)})}
function rsi(a,n){let g=0,l=0;return a.map((v,i)=>{if(!i)return null;const d=v-a[i-1];if(i<=n){g+=Math.max(d,0)/n;l+=Math.max(-d,0)/n;return i<n?null:100-100/(1+g/(l||1e-9))}g=(g*(n-1)+Math.max(d,0))/n;l=(l*(n-1)+Math.max(-d,0))/n;return 100-100/(1+g/(l||1e-9))})}
function heikin(bars){let po,pc;return bars.map(b=>{const c=(b.o+b.h+b.l+b.c)/4,o=po==null?(b.o+b.c)/2:(po+pc)/2;po=o;pc=c;return{...b,o,c,h:Math.max(b.h,o,c),l:Math.min(b.l,o,c)}})}
const SRCS=[['close','Close'],['open','Open'],['high','High'],['low','Low'],['hl2','(H+L)/2'],['hlc3','(H+L+C)/3'],['ohlc4','(O+H+L+C)/4']];
const MAT=[['EMA','Exponential (EMA)'],['SMA','Simple (SMA)'],['WMA','Weighted (WMA)']];
const IDEF={vwap:{color:'',w:1.8,ls:'solid',tag:true,lg:true,db:true},
  e9:{type:'EMA',len:9,src:'close',color:'',w:1.3,ls:'solid',tag:true,lg:true,db:true},
  e20:{type:'EMA',len:20,src:'close',color:'',w:1.3,ls:'solid',tag:true,lg:true,db:true},
  e200:{type:'EMA',len:200,src:'close',color:'',w:1.3,ls:'solid',tag:true,lg:true,db:true},
  bb:{len:20,mult:2,src:'close',color:'',w:1,fill:true,tag:true,lg:true,db:true},
  vol:{ma:true,maLen:20,up:'',dn:'',maColor:'',w:1.2,tag:true,lg:true,db:true},
  macd:{fast:12,slow:26,sig:9,src:'close',mc:'',sc:'',hu:'',hd:'',w:1.2,tag:true,lg:true,db:true},
  rsi:{len:14,src:'close',ob:70,os:30,color:'',w:1.3,tag:true,lg:true,db:true}};
let isx=(()=>{const s=store.get('isx',{}),o={};Object.keys(IDEF).forEach(k=>o[k]=Object.assign({},IDEF[k],s[k]||{}));return o})();
const maName=o=>o.type+' '+o.len;
function srcV(b,k){return k==='open'?b.o:k==='high'?b.h:k==='low'?b.l:k==='hl2'?(b.h+b.l)/2:k==='hlc3'?(b.h+b.l+b.c)/3:k==='ohlc4'?(b.o+b.h+b.l+b.c)/4:b.c}
function wma(a,n){const d=n*(n+1)/2;return a.map((v,i)=>{if(i<n-1)return null;let s=0;for(let j=0;j<n;j++)s+=a[i-j]*(n-j);return s/d})}
function maOf(a,n,t){return t==='SMA'?sma(a,n):t==='WMA'?wma(a,n):ema(a,n)}
const LSD={solid:null,dash:[6,4],dot:[2,3]};
function txtOn(c){let r,g,b;c=String(c);if(c[0]==='#'){let h=c.slice(1);if(h.length===3)h=h.split('').map(x=>x+x).join('');r=parseInt(h.slice(0,2),16);g=parseInt(h.slice(2,4),16);b=parseInt(h.slice(4,6),16)}else{const m=c.match(/[\d.]+/g);if(!m)return '#fff';[r,g,b]=m.map(Number)}return 0.299*r+0.587*g+0.114*b>165?'#111':'#fff'}
function rrect(ctx,x,y,w,h,r){ctx.beginPath();if(ctx.roundRect)ctx.roundRect(x,y,w,h,r);else ctx.rect(x,y,w,h)}
function nice(r){const p=Math.pow(10,Math.floor(Math.log10(r)));const f=r/p;return(f<1.5?1:f<3?2:f<7?5:10)*p}
let colors={};function readColors(){const g=n=>{const d=document.createElement('i');d.style.color=`var(${n})`;document.body.appendChild(d);const c=getComputedStyle(d).color;d.remove();return c};['--up','--dn','--ac','--vw','--e9','--e20','--e200','--mu','--ln','--ink','--pn','--pn2','--warn','--bb'].forEach(n=>colors[n.slice(2)]=g(n))}
const FIB=[0,0.236,0.382,0.5,0.618,0.786,1];
ind=Object.assign({vwap:true,e9:true,e20:true,e200:false,bb:false,vol:true,macd:true,rsi:false},store.get('ind',{}));
