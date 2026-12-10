// components/freshness.js: Freshness and usability rules per field, N/A text, source tags
/* States: pending (asked, no answer yet), unsupported, error/missing (no valid value: N/A with the reason),
   fresh or stale (current-market and dated values), valid or invalid (previous-day reference values).
   Live uses the wall clock and Alpaca's calendar. Replay uses the replay clock. Demo Data is made up and
   has no freshness. A failed refresh keeps the last value and its timestamps; freshness is still worked
   out from those, so the value stays fresh until it passes its own threshold, with the error beside it. */
const FR={px:120e3,stream:120e3,snap:45e3,lq:30e3,float:30*864e5,profile:7*864e5,news:5*60e3,replay:300e3};
const MARKET_F=['px','vol','open','hi','lo','lq'],REF_F=['prev','avg','float','profile'];
const etTime=ms=>ms==null?'unknown time':ft0(et(ms).s)+' ET';
const ageTxt=ms=>{const a=Math.max(0,Math.round(ms/1000));return a<60?a+' s':a<3600?Math.floor(a/60)+'m '+(a%60)+'s':a<86400?Math.round(a/3600)+'h':Math.round(a/86400)+' days'};
const shortDay=d=>new Date(d+'T12:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'});
const savedOn=r=>r.v&&typeof r.v==='object'&&typeof r.v.at==='number'&&r.v.at>0?new Date(r.v.at).toLocaleDateString():'';
function freshOf(o,f){
  const r=recF(o,f);if(!r)return{state:'pending',label:'Loading'};
  if(r.st!=='ok')return{state:r.st,label:r.why||(r.st==='pending'?'Loading':'Not available')};
  if(MODE==='sim'||r.src==='demo')return{state:'fresh',label:'Demo Data · made up'};
  if(f==='prev'||f==='avg'){
    if(MODE==='live'||MODE==='replay'){const want=prevTradingDay();if(!want)return{state:'valid',label:'calendar not confirmed'};
      if(r.pt==null)return{state:'valid',label:'date not given by the provider'};const d=et(r.pt).d;
      return d===want?{state:'valid',label:''}:{state:'invalid',label:'From '+shortDay(d)+', not the previous trading day'}}
    return{state:'valid',label:''}}
  /* A profile saved before Stage 3 has no retrieval time, but kept the time it was saved (at): show it as
     "saved on", and still treat source and age as unknown. */
  if(f==='float'||f==='profile'||f==='news'){if(r.rt==null)return{state:'stale',label:'source unknown · age unknown'+(savedOn(r)?' · saved on '+savedOn(r):'')};const a=Date.now()-r.rt;
    return a<FR[f]?{state:'fresh',label:''}:{state:'stale',label:(f==='news'?'List stale · retrieved ':'Stale · retrieved ')+(f==='news'?etTime(r.rt):new Date(r.rt).toLocaleDateString())}}
  if(f==='open'||f==='hi'||f==='lo'||f==='vol')return freshOf(o,'px');
  if(MODE==='replay'){const a=replayMs(t)-(r.pt||0);return a<=FR.replay?{state:'fresh',label:''}:{state:'stale',label:'No trades since '+etTime(r.pt)+' (replay)'}}
  const closed=regularOpen()===false,lab=f==='lq'?'last quote':'last trade';
  let res;
  if(f==='lq'){const a=Date.now()-(r.pt||0);res=a<FR.lq?{state:'fresh',label:''}:{state:'stale',label:'Stale quote · '+ageTxt(a)+' old'}}
  else if(r.via==='snapshot'){const a=Date.now()-(r.rt||0);res=a<FR.snap?{state:'fresh',label:''}:{state:'stale',label:'Stale · retrieved '+ageTxt(a)+' ago'}}
  else{const a=Date.now()-(r.pt||0);res=a<FR.stream?{state:'fresh',label:''}:{state:'stale',label:'No trade since '+etTime(r.pt)}}
  if(closed)res.label='Regular session closed · '+lab+' at '+etTime(r.pt);
  return res}
/* Usable: what scanner conditions and alerts may rely on. Market values must be fresh; reference
   values must be valid under their own rules. Bid/ask only counts in Live (elsewhere it is estimated). */
function usable(o,f){if(!o)return false;if(f==='lq'&&MODE!=='live')return true;const r=recF(o,f);if(!r||r.st!=='ok')return false;if(MODE==='sim')return true;
  const s=freshOf(o,f).state;return s==='fresh'||s==='valid'}
/* A stock may be ranked by scanners only if it is in the scan universe and its price and volume are fresh. */
const usableAll=s=>scanUniverse(s)&&usable(s,'px')&&usable(s,'vol');
const INPUTS={chg:['prev'],gap:['prev'],rvol:['avg'],float:['float'],spread:['lq']};
/* A scanner column's value for conditions and filters: null unless every input is usable. */
function scanVal(s,k){const F=FLD[k];if(!F)return null;if((INPUTS[k]||[]).some(f=>!usable(s,f)))return null;return nv(F[2](s))}
const chgU=s=>usable(s,'prev')?chg(s):null,rvolU=s=>usable(s,'avg')?rvol(s):null,floatU=s=>usable(s,'float')?s.float:null;
const NA_OF={chg:'prev',gap:'prev',rvol:'avg',float:'float',halts:'halt',spread:'lq',price:'px',vol:'vol'};
function naWhy(s,k){const r=recF(s,NA_OF[k]||k);return r&&r.why?r.why:(r&&r.st==='ok'?'':'Not available')}
const naCell=(s,k)=>`<span class="na" title="${esc(naWhy(s,k))}">${NA}</span>`;
/* Small tag beside a value: source, provider time, retrieval time and status in its tooltip; text only when not fresh. */
function tagF(o,f){const r=recF(o,f);if(!r)return '';const fr=freshOf(o,f),bits=[];
  bits.push('Source: '+(r.src||'unknown'));if(r.pt!=null)bits.push('Provider time: '+(MODE==='replay'?etTime(r.pt)+' (replay day)':new Date(r.pt).toLocaleString()));
  bits.push('Retrieved: '+(r.rt!=null?new Date(r.rt).toLocaleString():'unknown'));if(r.rt==null&&savedOn(r))bits.push('Saved on: '+new Date(r.v.at).toLocaleString());bits.push('Status: '+fr.state+(fr.label?' · '+fr.label:''));if(r.err)bits.push('Refresh failed '+new Date(r.err.at).toLocaleTimeString()+': '+r.err.msg);
  const txt=(fr.state==='fresh'||fr.state==='valid')&&!fr.label?'':fr.label;
  return`<i class="fs fs-${fr.state}${r.err?' fs-err':''}" title="${esc(bits.join('\n'))}">${esc(txt)}${r.err?(txt?' · ':'')+'refresh failed':''}</i>`}
/* Headline display: the publisher, plus the provider when it is not obvious; made-up Demo Data headlines
   always say so. */
const PROV_NAME={alpaca:'Alpaca',finnhub:'Finnhub',demo:'Demo Data'};
const headBy=n=>n.provider==='demo'?'Demo Data headline (made up)':(n.publisher||'unknown publisher')+' · via '+(PROV_NAME[n.provider]||n.provider||'unknown');
const headText=n=>n?n.h+(n.provider==='demo'?' (made-up Demo Data headline)':''):'';
