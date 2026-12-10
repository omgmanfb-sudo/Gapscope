// components/scanner-fields.js: Scanner list, chart link colours and the 23 scanner columns with their values
/* ---------- scanners ---------- */
const SCANS=[['hod','HOD momentum','New highs of day on stocks up 10%+'],['gain','Top gainers',''],['lowf','Low float','Top gainers with float under 10M'],['run','Running up','Biggest 5 minute moves up'],['down','Running down','Biggest 5 minute drops'],['gap','Gappers','Gap from prior close'],['p5','5 pillars','Stocks meeting all five pillars now'],['p5a','5 pillar alerts','When a stock first met all five pillars'],['halt','Halts',''],['news','News',''],['log','Scanner log','Every stock each scanner caught today']];
const LNK={A:'#f59e0b',B:'#a855f7'};
const cSym=c=>(c&&c.link&&c.sym&&bySym(c.sym))?c.sym:sel;
const nv=x=>x==null||isNaN(x)?null:x;
const pnum=v=>{if(v==null||v==='')return null;const m=String(v).trim().replace(/,/g,'').match(/^(-?[\d.]+)\s*([kmb])?$/i);if(!m)return null;return +m[1]*({k:1e3,m:1e6,b:1e9}[(m[2]||'').toLowerCase()]||1)};
const MC={};
function met(s){let m=MC[s.sym];if(m&&m.t===t&&m.n===s.bars.length&&m.px===s.px)return m;
  const tb=[];for(let k=s.bars.length-1;k>=0;k--){const b=s.bars[k];if(b.t<0)break;tb.push(b)}tb.reverse();
  let pmh=null,pmv=0;tb.forEach(b=>{if(b.t<OPEN){pmh=pmh==null?b.h:Math.max(pmh,b.h);pmv+=b.v}});
  const L=tb.length;let v5=null,atr=null;if(L){v5=0;for(let k=Math.max(0,L-5);k<L;k++)v5+=tb[k].v}
  if(L>=2){let q=0,n=0;for(let k=Math.max(1,L-14);k<L;k++){const b=tb[k],pc=tb[k-1].c;q+=Math.max(b.h-b.l,Math.abs(b.h-pc),Math.abs(b.l-pc));n++}atr=q/n}
  m={t,n:s.bars.length,px:s.px,pmh,pmv:L?pmv:null,v1:L?tb[L-1].v:null,v5,atr,sp:tb.slice(-30).map(b=>b.c)};MC[s.sym]=m;return m}
const ffl=x=>x==null?NA:x.toFixed(1)+'M';
const fmin=v=>v<60?Math.max(0,Math.round(v))+'m':(v/60).toFixed(1)+'h';
const fpp=v=>fpc(v/100);
/* key: [label, header, value, format, unit hint] */
const FLD={price:['Price','Price',s=>s.px,fp,'$'],chg:['Change today %','Chg',s=>{const c=chg(s);return c==null?null:c*100},fpp,'%'],gap:['Gap from prior close %','Gap',s=>chg(s)==null?null:((s.open??s.px)/s.prev-1)*100,fpp,'%'],
  m1:['1 minute change %','1m',s=>s.px?(s.px/ago(s,1)-1)*100:null,fpp,'%'],m5:['5 minute change %','5m',s=>s.px?(s.px/ago(s,5)-1)*100:null,fpp,'%'],
  vol:['Volume today','Volume',s=>s.vol,fv,'shares, 500K or 2M'],v1:['Volume last minute','Vol 1m',s=>met(s).v1,fv,'shares'],v5:['Volume last 5 minutes','Vol 5m',s=>met(s).v5,fv,'shares'],
  dvol:['Dollar volume','$ Vol',s=>s.vol==null||s.px==null?null:(s.pv||s.vol*s.px),v=>'$'+fv(v),'$, 10M'],rvol:['Volume vs yesterday (today\'s volume against the previous day\'s, scaled to the time of day)','Vol/Yday',s=>rvol(s),fx1,'x'],
  float:['Float (millions)','Float',s=>s.float,ffl,'M shares'],spread:['Bid/ask spread','Spread',s=>{const q=quote(s);return q.ask==null||q.bid==null?null:q.ask-q.bid},fp,'$'],
  hod:['Distance from high of day %','From HOD',s=>s.hi?(s.px/s.hi-1)*100:null,fpp,'%, 0 = at the high'],vwapd:['Distance from VWAP %','From VWAP',s=>s.vol&&s.pv?(s.px/(s.pv/s.vol)-1)*100:null,fpp,'%'],
  since:['Minutes since new high of day','HOD age',s=>s.hodAt>0&&t>=s.hodAt?(t-s.hodAt)/60:null,fmin,'minutes'],atr:['1 minute ATR (14)','ATR',s=>met(s).atr,fp,'$'],
  pmh:['Pre-market high','PM high',s=>met(s).pmh,fp,'$'],pmv:['Pre-market volume','PM vol',s=>met(s).pmv,fv,'shares'],
  news:['Minutes since news','News',s=>s.cat&&s.newsDone?Math.max(0,t-s.newsT)/60:null,fmin,'minutes'],halts:['Halts today','Halts',s=>{const r=recF(s,'halt');return r&&r.st==='unsupported'?null:(s.haltN||0)},v=>String(v),''],
  pill:['Pillars met (0 to 5)','Pillars',s=>s.px?pillars(s).filter(Boolean).length:null,v=>v+'/5','']};
const COLS=Object.assign(Object.fromEntries(Object.entries(FLD).map(([k,v])=>[k,v[1]])),{spark:'Trend',why:'Alert'});
const COL_DESC=Object.assign(Object.fromEntries(Object.entries(FLD).map(([k,v])=>[k,v[0]])),{spark:'Small price chart of the last 30 minutes',why:'Why the stock is moving'});
