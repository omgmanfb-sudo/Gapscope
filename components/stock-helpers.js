// components/stock-helpers.js: Small calculations shared by every data mode: change, relative volume, price minutes ago, find a stock
function expFrac(tt){return tt<OPEN?0.08*Math.max(0,(tt-14400))/(OPEN-14400):0.08+0.92*Math.min(1,(tt-OPEN)/(CLOSE-OPEN))}
const rvol=s=>s.avg?s.vol/Math.max(1,s.avg*1e6*expFrac(t)):0;
const chg=s=>s.prev?s.px/s.prev-1:0;
const ago=(s,m)=>{if(s.live&&!s.bars.length){const h=s.hist.find(x=>x[0]>=t-m*60);return h?h[1]:s.px}const b=s.bars;return b.length>m?b[b.length-1-m].c:(b[0]?b[0].o:s.px)};
const bySym=k=>S.find(s=>s.sym===k);

