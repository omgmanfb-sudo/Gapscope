// components/stock-helpers.js: Small calculations shared by every data mode: change, relative volume, price minutes ago, find a stock
function expFrac(tt){return tt<OPEN?0.08*Math.max(0,(tt-14400))/(OPEN-14400):0.08+0.92*Math.min(1,(tt-OPEN)/(CLOSE-OPEN))}
/* Volume vs yesterday (key rvol): today's volume against the previous day's volume (s.avg, in millions)
   scaled by expFrac, the expected share of a day's volume by now. Unchanged from v12; it is one day's
   volume, not an average. Unknown inputs give null (N/A), never 0. */
const rvol=s=>s.avg==null||s.vol==null||!fieldOk(s,'avg')?null:s.avg?s.vol/Math.max(1,s.avg*1e6*expFrac(t)):0;
/* Change from the previous close. Null (N/A) when the previous close or price is unknown; the open is never used instead. */
const chg=s=>s&&s.prev&&s.px!=null&&fieldOk(s,'prev')?s.px/s.prev-1:null;
/* Live: scanners rank only stocks that came from Alpaca's top movers or most-active lists. Fallback
   symbols, looked-up symbols and the selected stock are loaded for charts, not as scan results. */
const scanUniverse=s=>MODE!=='live'||!!(s.orig&&(s.orig.movers||s.orig.actives));
const ago=(s,m)=>{if(s.live&&!s.bars.length){const h=s.hist.find(x=>x[0]>=t-m*60);return h?h[1]:s.px}const b=s.bars;return b.length>m?b[b.length-1-m].c:(b[0]?b[0].o:s.px)};
const bySym=k=>S.find(s=>s.sym===k);

