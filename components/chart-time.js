// components/chart-time.js: Chart time zones, sessions, chart settings values, intervals and saved drawings
/* ---------- charts ---------- */
let dpr=window.devicePixelRatio||1,ctype=store.get('ctype','candle');
const TZS=[['America/New_York','New York (market time)','ET'],['local','This device ('+(Intl.DateTimeFormat().resolvedOptions().timeZone||'local')+')',''],['America/Chicago','Chicago','CT'],['America/Denver','Denver','MT'],['America/Los_Angeles','Los Angeles','PT'],['America/Toronto','Toronto','ET'],['America/Sao_Paulo','São Paulo','BRT'],['UTC','UTC','UTC'],['Europe/London','London','UK'],['Europe/Berlin','Frankfurt / Berlin','CET'],['Europe/Zurich','Zurich','CET'],['Asia/Dubai','Dubai','GST'],['Asia/Kolkata','Mumbai','IST'],['Asia/Singapore','Singapore','SGT'],['Asia/Hong_Kong','Hong Kong','HKT'],['Asia/Shanghai','Shanghai','CST'],['Asia/Tokyo','Tokyo','JST'],['Asia/Seoul','Seoul','KST'],['Australia/Sydney','Sydney','AET'],['Pacific/Auckland','Auckland','NZT']];
function tzOff(tz,ms){try{const o={};new Intl.DateTimeFormat('en-US',{timeZone:tz,hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'}).formatToParts(ms).forEach(p=>o[p.type]=p.value);return(Date.UTC(+o.year,+o.month-1,+o.day,+o.hour%24,+o.minute,+o.second)-Math.floor(ms/1000)*1000)/1000}catch(e){return 0}}
const tzName=()=>cs.tz==='local'?(Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'):cs.tz;
function applyTz(){const now=Date.now();TZD=cs.tz==='America/New_York'?0:tzOff(tzName(),now)-tzOff('America/New_York',now);dirty.chart=dirty.scan=dirty.tape=dirty.alerts=true}
const tzAbbr=()=>{const z=TZS.find(x=>x[0]===cs.tz);if(z&&z[2])return z[2];try{return new Intl.DateTimeFormat('en-US',{timeZone:tzName(),timeZoneName:'short'}).formatToParts(Date.now()).find(p=>p.type==='timeZoneName').value}catch(e){return ''}};
const WSESS=[['Asia (Tokyo)','Asia/Tokyo',9*3600,15*3600,'#f59e0b'],['London','Europe/London',8*3600,16.5*3600,'#3b82f6'],['New York','America/New_York',9.5*3600,16*3600,'#10b981']];
function sessET(z){const now=Date.now(),d=tzOff(z[1],now)-tzOff('America/New_York',now);return[((z[2]-d)%86400+86400)%86400,((z[3]-d)%86400+86400)%86400]}
const inSess=(x,a,b)=>a<b?x>=a&&x<b:x>=a||x<b;
const fx=v=>v==null||isNaN(v)?'—':Math.abs(v)<1?v.toFixed(4):Math.abs(v)<1000?v.toFixed(2):fv(v);
const CS_DEF={indTags:true,indNames:false,dbox:'hold',tz:'America/New_York',ext:true,wsess:'off',upC:'',dnC:'',wick:true,bg:'',grid:'both',text:12,scale:'reg',invert:false,lastLine:true,lastLabel:true,countdown:true,xhair:'dash',watermark:true,session:true,daySep:true,rightPad:4,animZoom:true,momentum:true,animScale:true,animPrice:true,keepPlace:false,lgOHLC:true,lgInd:true,volAlpha:45};
let cs=Object.assign({},CS_DEF,store.get('cs',{}));
const TFS0=['1','5','D','15','10s','2','30','60'];
const isSecTf=t=>/^\d+s$/.test(t);
const TF_BASE=['5s','10s','15s','30s','1','2','3','5','10','15','30','60','120','240','D'];
let tfCustom=store.get('tfCustom',[]),tfFav=store.get('tfFav',['10s','1','5','15','60','D']);
const tfSort=(x,y)=>tfSec(x)-tfSec(y);
const tfAll=()=>[...new Set([...TF_BASE,...tfCustom])].sort(tfSort);
const tfLabel=t=>t==='D'?'D':isSecTf(t)?t:+t>=60&&+t%60===0?(+t/60)+'h':t+'m';
const tfLong=t=>t==='D'?'1 day':isSecTf(t)?parseInt(t)+' seconds':+t>=60&&+t%60===0?(+t/60)+(+t===60?' hour':' hours'):t+(+t===1?' minute':' minutes');
const tfSec=t=>isSecTf(t)?parseInt(t):t==='D'?86400:+t*60;
function parseTf(v){v=String(v).trim().toLowerCase().replace(/\s+/g,'');let m=v.match(/^(\d+)(s|sec|secs|seconds?|m|min|mins|minutes?|h|hr|hrs|hours?|d|day)?$/);if(!m)return null;const n=+m[1],u=(m[2]||'m')[0];if(!n)return null;
  if(u==='s'){if(n%5||n>3600)return null;return n%60===0?String(n/60):n+'s'}if(u==='h'){if(n>24)return null;return String(n*60)}if(u==='d')return 'D';if(n>1440)return null;return String(n)}
let magnet=store.get('magnet',false);
const TOOLS=[['cur','Cursor','M3 2l9 5-4 1 2 4-2 1-2-4-3 3z'],['trend','Trend line','M2 13L14 3'],['hline','Price line with alert','M1 8h14M4 5v6'],['rect','Box','M2 4h12v8H2z'],['fib','Fibonacci retracement','M2 3h12M2 6h12M2 9h12M2 13h12'],['measure','Measure','M3 13V3M13 13V3M3 8h10'],['mag','Magnet: snap drawing points to the candle open, high, low or close','M4 2v6a4 4 0 0 0 8 0V2M4 5h3M9 5h3'],['erase','Eraser: click a drawing to remove it (Ctrl+Z undoes the last drawing)','M3 11l6-6 4 4-4 4H6zM2 14h12'],['clear','Remove all drawings on this stock','M3 4h10M6 4V2h4v2M4 4l1 10h6l1-10']];
let drawings={};
const drKey=s=>s+(MODE==='sim'?':sim':'');
function getDr(sym){const k=drKey(sym);if(!drawings[k])drawings[k]=store.get('dr_'+k,[]);return drawings[k]}
function saveDr(sym){store.set('dr_'+drKey(sym),getDr(sym))}
const charts=[];
