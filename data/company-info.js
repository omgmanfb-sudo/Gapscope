// data/company-info.js: Company profile, headlines and float from Finnhub and Alpha Vantage (made up in Demo Data)
/* ---------- stock quote panel: company profile and headlines ---------- */
/* Saved caches: prof (profiles: fields plus src, rt and at = when the app saved it) and flt (float:
   {v, src, rt}). profHold and newsCache hold the field records for this session; a profile or float
   restored from the saved cache gets source cache:<provider>, or cache:unknown when the provider was
   never recorded. Failed requests keep the last good value and show the error separately. */
const profCache=store.get('prof',{}),newsCache={},profHold={};let infoSym=null,infoAt=0;
const SECT=[[/Therap|Bio|Pharm|Genom|Medic|Health|Cell|Thera/i,'Healthcare','Biotechnology'],[/Quantum|Robot|Tech|Data|Cyber|Semi|Micro|Soft|Cloud|AI\b|Systems|Network/i,'Technology','Software and hardware'],[/Energy|Solar|Oil|Power|Fuel|Lithium|Battery/i,'Energy','Alternative energy'],[/Air|Aero|Space|Drone|Defen/i,'Industrials','Aerospace and defense'],[/Bank|Capital|Financ|Holdings|Pay/i,'Financials','Diversified financials'],[/Food|Bever|Brand|Retail|Apparel|Motor|Auto/i,'Consumer','Consumer goods']];
function simProfile(s){const m=SECT.find(x=>x[0].test(s.name))||[0,'Industrials','Diversified'];return{name:s.name,exchange:'NASDAQ',sector:m[1],industry:m[2],desc:s.name+' is a made-up '+m[2].toLowerCase()+' company in Gapscope\'s Demo Data. Its news, float and prices are made up.',sharesOut:s.float?s.float*1.35e6:null,mcap:s.float?s.float*1.35e6*s.px:null,sim:true}}
const cacheSrc=src=>!src||src==='unknown'?'cache:unknown':String(src).startsWith('cache:')?src:'cache:'+src;
function profOf(sym){let h=profHold[sym];if(h)return h;h=profHold[sym]={sym,profile:null};const c=profCache[sym],g=sessionGen;
  if(c)setF(h,'profile',c,{src:cacheSrc(c.src),pt:null,rt:c.rt==null?null:c.rt},g);return h}
async function fetchProfile(sym){const s=bySym(sym);if(!s||MODE==='sim')return;const g=sessionGen,h=profOf(sym),c=profCache[sym];if(c&&c.rt&&Date.now()-c.rt<7*864e5)return;
  const fh=store.get('fhkey',''),av=store.get('avkey','');let p=c?{...c}:{},from=[],err='';
  if(!fh&&!av){if(!fieldOk(h,'profile'))setF(h,'profile',null,{st:'missing',why:'Add a free Finnhub or Alpha Vantage key in Data source to see company details',rt:null},g);return}
  try{if(fh){const r=await fetch('https://finnhub.io/api/v1/stock/profile2?symbol='+encodeURIComponent(sym)+'&token='+encodeURIComponent(fh));if(r.ok){const j=await r.json();if(j&&j.name){from.push('finnhub');Object.assign(p,{name:j.name,exchange:j.exchange,industry:j.finnhubIndustry,sector:j.finnhubIndustry,sharesOut:j.shareOutstanding?j.shareOutstanding*1e6:null,mcap:j.marketCapitalization?j.marketCapitalization*1e6:null,web:j.weburl,logo:j.logo,ipo:j.ipo,country:j.country})}}else{err='Finnhub '+r.status;if(r.status===401||r.status===403)toast('Finnhub key was not accepted')}}}catch(e){err='Finnhub could not be reached';toast('Finnhub could not be reached from this page')}
  try{if(av&&!avBusy){avBusy=true;const r=await fetch('https://www.alphavantage.co/query?function=OVERVIEW&symbol='+encodeURIComponent(sym)+'&apikey='+encodeURIComponent(av));const j=await r.json();avBusy=false;
    if(j&&j.Symbol){from.push('alphavantage');Object.assign(p,{name:j.Name||p.name,exchange:j.Exchange||p.exchange,sector:j.Sector||p.sector,industry:j.Industry||p.industry,desc:j.Description,sharesOut:+j.SharesOutstanding||p.sharesOut,mcap:+j.MarketCapitalization||p.mcap,hi52:+j['52WeekHigh']||null,lo52:+j['52WeekLow']||null,insiders:+j.PercentInsiders||null,inst:+j.PercentInstitutions||null});
      const f=parseFloat(j.SharesFloat);if(f>0)saveFloat(s,f/1e6,g)}else if(j&&(j.Note||j.Information)){err='Alpha Vantage daily limit reached or key not valid';toast('Alpha Vantage: daily limit reached or key not valid')}}}catch(e){avBusy=false;err=err||'Alpha Vantage could not be reached'}
  try{if(fh){const d0=new Date(),d1=new Date(Date.now()+90*864e5),f=x=>x.toISOString().slice(0,10);const r=await fetch(`https://finnhub.io/api/v1/calendar/earnings?from=${f(d0)}&to=${f(d1)}&symbol=${encodeURIComponent(sym)}&token=${encodeURIComponent(fh)}`);if(r.ok){const j=await r.json();const e=(j.earningsCalendar||[]).sort((x,y)=>x.date<y.date?-1:1)[0];p.earn=e?{date:e.date,hour:e.hour,eps:e.epsEstimate}:null}}}catch(e){}
  if(g!==sessionGen)return;
  if(from.length){const rt=Date.now();p.src=from.join(',');p.rt=rt;p.at=rt;profCache[sym]=p;store.set('prof',profCache);setF(h,'profile',p,{src:p.src,pt:null,rt},g)}
  else failF(h,'profile',err||'No company details from Finnhub or Alpha Vantage',g);
  if(sym===sel)infoAt=0}
/* Headlines for one stock (Live), as headline records. Each provider's items carry that provider's
   name, the publisher it names, the publication time and the time that provider's reply arrived. If one
   provider fails and another answers, the answer is kept and the failure is shown beside it. */
async function fetchNews(sym){if(MODE!=='live')return;const g=sessionGen;let h=newsCache[sym];if(h&&h.at&&Date.now()-h.at<120000)return;
  if(!h)h=newsCache[sym]={sym,news:null};h.at=Date.now();const list=[],from=[],errs=[];
  if(live.key)try{const r=await api('/v1beta1/news?limit=20&sort=desc&symbols='+encodeURIComponent(sym));const rt=Date.now();from.push('alpaca');
    (r.news||[]).forEach(n=>list.push(mkHead({h:n.headline,provider:'alpaca',publisher:n.source,pt:pms(n.created_at),rt,url:n.url,sum:n.summary,img:((n.images||[]).find(x=>x.size==='thumb')||(n.images||[])[0]||{}).url||''})))}
    catch(e){errs.push(e instanceof TypeError?'Could not reach Alpaca news':'Alpaca news: '+e.message)}
  const fh=store.get('fhkey','');
  if(fh&&list.length<5)try{const to=new Date(),fr=new Date(Date.now()-14*864e5),d=x=>x.toISOString().slice(0,10);
    const r=await fetch(`https://finnhub.io/api/v1/company-news?symbol=${encodeURIComponent(sym)}&from=${d(fr)}&to=${d(to)}&token=${encodeURIComponent(fh)}`);const rt=Date.now();
    if(r.ok){from.push('finnhub');const j=await r.json();(Array.isArray(j)?j:[]).slice(0,20).forEach(n=>list.push(mkHead({h:n.headline,provider:'finnhub',publisher:n.source,pt:n.datetime?n.datetime*1000:null,rt,url:n.url,sum:n.summary,img:n.image||''})))}
    else errs.push('Finnhub news '+r.status)}catch(e){errs.push('Could not reach Finnhub news')}
  if(g!==sessionGen)return;
  list.sort((x,y)=>(y.pt||0)-(x.pt||0));
  // src names the providers that answered; rt is when the last of them answered
  if(from.length){setF(h,'news',list,{src:from.join(','),pt:null,rt:Date.now()},g);if(errs.length)failF(h,'news',errs.join(' · '),g)}
  else failF(h,'news',errs.join(' · ')||'No news source answered',g);
  if(sym===sel)infoAt=0}
/* Float cache: {v, src, rt}. Older saved entries are moved to this shape by the schema 2 migration. */
const fltCache=store.get('flt',{});
const cachedFloat=sym=>{const c=fltCache[sym];return c&&typeof c==='object'&&!Array.isArray(c)&&c.v!=null?c:null};
function applyCachedFloat(s,g){const c=cachedFloat(s.sym);if(c)setF(s,'float',c.v,{src:cacheSrc(c.src),pt:null,rt:c.rt==null?null:c.rt},g);
  else setF(s,'float',null,{src:'unknown',st:'missing',why:store.get('avkey','')?'Float not loaded yet':'Float needs a free Alpha Vantage key (Data source)',rt:null},g)}
function saveFloat(s,v,g){const rt=Date.now();if(!setF(s,'float',v,{src:'alphavantage',pt:null,rt},g))return;fltCache[s.sym]={v,src:'alphavantage',rt};store.set('flt',fltCache);dirty.scan=dirty.chart=true}
let avBusy=false;
async function fetchFloat(sym){const key=store.get('avkey','');const s=bySym(sym);if(!s||usable(s,'float'))return;if(!key||avBusy)return;const g=sessionGen;
  avBusy=true;try{const r=await fetch('https://www.alphavantage.co/query?function=OVERVIEW&symbol='+encodeURIComponent(sym)+'&apikey='+encodeURIComponent(key));const j=await r.json();const f=parseFloat(j.SharesFloat);
    if(f>0)saveFloat(s,f/1e6,g);else if(j.Note||j.Information){toast('Alpha Vantage: daily limit reached or key not valid');failF(s,'float','Alpha Vantage daily limit reached or key not valid',g)}else failF(s,'float','Alpha Vantage has no float for '+sym,g)}catch(e){failF(s,'float','Could not reach Alpha Vantage',g)}avBusy=false}
