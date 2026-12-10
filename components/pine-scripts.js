// components/pine-scripts.js: Pine-style script interpreter
/* ---------- Pine-style scripts: a vectorized interpreter for a subset of Pine Script v5 ---------- */
const PCOL={red:'#f23645',green:'#089981',blue:'#2962ff',orange:'#ff9800',yellow:'#ffeb3b',purple:'#9c27b0',white:'#ffffff',black:'#000000',gray:'#787b86',teal:'#00897b',aqua:'#00bcd4',lime:'#00e676',fuchsia:'#e040fb',maroon:'#880e4f',navy:'#311b92',olive:'#808000',silver:'#b2b5be'};
function pTok(src){
  const out=[],re=/\s*(?:(\/\/[^\n]*)|(\d+\.?\d*(?:e[+-]?\d+)?|\.\d+)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|(#[0-9a-fA-F]{6,8})|([A-Za-z_][\w.]*)|(:=|==|!=|<=|>=|=>|[-+*/%<>=?:()\[\],]))/y;
  let m,i=0;
  while(i<src.length){re.lastIndex=i;m=re.exec(src);if(!m){if(/\s/.test(src.slice(i)))break;throw new Error('Unexpected character "'+src[i]+'"')}i=re.lastIndex;
    if(m[1])continue;if(m[2])out.push({k:'n',v:parseFloat(m[2])});else if(m[3])out.push({k:'s',v:m[3].slice(1,-1)});else if(m[4])out.push({k:'c',v:m[4]});else if(m[5])out.push({k:'i',v:m[5]});else if(m[6])out.push({k:'o',v:m[6]})}
  return out;
}
function pParse(toks){
  let p=0;const pk=()=>toks[p],nx=()=>toks[p++],is=(v)=>toks[p]&&toks[p].k!=='s'&&toks[p].v===v;
  const exp=v=>{if(!is(v))throw new Error('Expected "'+v+'"'+(pk()?' near "'+pk().v+'"':''));p++};
  const BP={'?':1,or:2,and:3,'==':4,'!=':4,'<':5,'>':5,'<=':5,'>=':5,'+':6,'-':6,'*':7,'/':7,'%':7};
  function prim(){const t=nx();if(!t)throw new Error('Unexpected end of line');
    if(t.k==='n')return{t:'num',v:t.v};if(t.k==='s')return{t:'str',v:t.v};if(t.k==='c')return{t:'col',v:t.v};
    if(t.v==='(' ){const e=expr(0);exp(')');return e}
    if(t.v==='['){const items=[];if(!is(']'))do{items.push(expr(0))}while(is(',')&&nx());exp(']');return{t:'tup',items}}
    if(t.v==='-')return{t:'neg',a:expr(8)};if(t.v==='not')return{t:'not',a:expr(8)};
    if(t.k==='i'){if(t.v==='true')return{t:'num',v:1};if(t.v==='false')return{t:'num',v:0};return{t:'id',v:t.v}}
    throw new Error('Unexpected "'+t.v+'"')}
  function post(e){for(;;){
    if(is('(')){p++;const args=[],named={};if(!is(')'))do{if(pk()&&pk().k==='i'&&toks[p+1]&&toks[p+1].v==='='){const n=nx().v;p++;named[n]=expr(0)}else args.push(expr(0))}while(is(',')&&nx());exp(')');e={t:'call',f:e.v,args,named};continue}
    if(is('[')){p++;const n=expr(0);exp(']');e={t:'hist',a:e,n};continue}
    return e}}
  function expr(min){let l=post(prim());for(;;){const t=pk();if(!t||t.k==='s')break;const op=t.v,bp=BP[op];if(bp==null||bp<min)break;p++;
    if(op==='?'){const a=expr(0);exp(':');const b=expr(1);l={t:'tern',c:l,a,b};continue}
    l={t:'bin',op,a:l,b:expr(bp+1)}}return l}
  return{expr,done:()=>p>=toks.length,pk,nx,is,exp,get p(){return p},set p(v){p=v}};
}
function pCompile(code){
  const raw=code.replace(/\r/g,'').split('\n'),stmts=[];let buf='',start=0,depth=0;
  raw.forEach((ln,i)=>{const s=ln.replace(/\/\/.*$/,'');if(!buf)start=i+1;buf+=(buf?' ':'')+s.trim();depth+= (s.match(/[(\[]/g)||[]).length-(s.match(/[)\]]/g)||[]).length;
    if(depth<=0&&!/[,+\-*/=?:(]\s*$|\b(and|or)\s*$/.test(buf)){if(buf.trim())stmts.push({line:start,src:buf});buf='';depth=0}});
  if(buf.trim())stmts.push({line:start,src:buf});
  const out=[];
  for(const st of stmts){
    try{
      let src=st.src.trim();
      if(/^\/\/@version/.test(src))continue;
      if(/^(if|for|while|switch)\b/.test(src)||/=>/.test(src))throw new Error('if, for, while, switch and custom functions are not supported yet. Use the ?: operator instead.');
      src=src.replace(/^(var|varip)\s+/,'').replace(/^(float|int|bool|color|string|series|simple|const)\s+(?=[A-Za-z_])/,'');
      const P=pParse(pTok(src));let node;
      const m=src.match(/^([A-Za-z_]\w*)\s*(:=|=)(?!=)/),tm=src.match(/^\[([^\]]+)\]\s*=/);
      if(tm){const names=tm[1].split(',').map(x=>x.trim());while(!P.is('='))P.nx();P.nx();node={t:'tupset',names,e:P.expr(0)}}
      else if(m){P.nx();P.nx();node={t:'set',name:m[1],e:P.expr(0)}}
      else node={t:'stmt',e:P.expr(0)};
      if(!P.done())throw new Error('Unexpected "'+P.pk().v+'"');
      node.line=st.line;out.push(node);
    }catch(e){e.message='Line '+st.line+': '+e.message;throw e}
  }
  return out;
}
function pRun(prog,bars){
  const N=bars.length,isA=Array.isArray,col=k=>bars.map(b=>b[k]);
  const ser={open:col('o'),high:col('h'),low:col('l'),close:col('c'),volume:col('v')};
  ser.hl2=bars.map(b=>(b.h+b.l)/2);ser.hlc3=bars.map(b=>(b.h+b.l+b.c)/3);ser.ohlc4=bars.map(b=>(b.o+b.h+b.l+b.c)/4);ser.bar_index=bars.map((b,i)=>i);ser.vwap=bars.map(b=>b.vw??b.c);
  const env=Object.create(null),R={title:'Script',overlay:true,plots:[],shapes:[],hlines:[],bg:null,alerts:[]};
  const A=v=>isA(v)?v:new Array(N).fill(v);
  const map2=(a,b,f)=>!isA(a)&&!isA(b)?f(a,b):Array.from({length:N},(_,i)=>f(isA(a)?a[i]:a,isA(b)?b[i]:b));
  const map1=(a,f)=>isA(a)?a.map(f):f(a);
  const num=(v,d)=>v==null?d:isA(v)?v[N-1]:v;
  const shift=(a,n)=>{a=A(a);n=Math.max(0,Math.round(n));return a.map((v,i)=>i-n>=0?a[i-n]:NaN)};
  const win=(a,n,f)=>{a=A(a);n=Math.max(1,Math.round(n));return a.map((v,i)=>{if(i<n-1)return NaN;const w=a.slice(i-n+1,i+1);return w.some(x=>isNaN(x))?NaN:f(w)})};
  const emaF=(a,n,k)=>{a=A(a);let e=NaN;return a.map(v=>{if(isNaN(v))return e;e=isNaN(e)?v:v*k+e*(1-k);return e})};
  const rma=(a,n)=>emaF(a,n,1/n),emaS=(a,n)=>emaF(a,n,2/(n+1));
  const tr=bars.map((b,i)=>i?Math.max(b.h-b.l,Math.abs(b.h-bars[i-1].c),Math.abs(b.l-bars[i-1].c)):b.h-b.l);
  const ccol=v=>typeof v==='string'?v:PCOL.blue;
  const F={
    'ta.sma':(a,n)=>win(a,num(n,14),w=>w.reduce((x,y)=>x+y,0)/w.length),'ta.ema':(a,n)=>emaS(a,num(n,14)),'ta.rma':(a,n)=>rma(a,num(n,14)),
    'ta.wma':(a,n)=>{n=num(n,14);return win(a,n,w=>w.reduce((s,v,i)=>s+v*(i+1),0)/(n*(n+1)/2))},
    'ta.stdev':(a,n)=>win(a,num(n,20),w=>{const m=w.reduce((x,y)=>x+y,0)/w.length;return Math.sqrt(w.reduce((s,v)=>s+(v-m)**2,0)/w.length)}),
    'ta.highest':(a,n)=>n==null?win(ser.high,num(a,14),w=>Math.max(...w)):win(a,num(n,14),w=>Math.max(...w)),
    'ta.lowest':(a,n)=>n==null?win(ser.low,num(a,14),w=>Math.min(...w)):win(a,num(n,14),w=>Math.min(...w)),
    'ta.rsi':(a,n)=>{n=num(n,14);a=A(a);const ch=a.map((v,i)=>i?v-a[i-1]:0),up=rma(ch.map(x=>Math.max(x,0)),n),dn=rma(ch.map(x=>Math.max(-x,0)),n);return up.map((u,i)=>i<n?NaN:dn[i]===0?100:100-100/(1+u/dn[i]))},
    'ta.atr':n=>rma(tr,num(n,14)),'ta.tr':()=>tr,
    'ta.change':(a,n)=>map2(A(a),shift(a,num(n,1)),(x,y)=>x-y),'ta.mom':(a,n)=>map2(A(a),shift(a,num(n,10)),(x,y)=>x-y),
    'ta.roc':(a,n)=>map2(A(a),shift(a,num(n,10)),(x,y)=>100*(x-y)/y),
    'ta.crossover':(a,b)=>{a=A(a);b=A(b);return a.map((v,i)=>i&&v>b[i]&&a[i-1]<=b[i-1]?1:0)},
    'ta.crossunder':(a,b)=>{a=A(a);b=A(b);return a.map((v,i)=>i&&v<b[i]&&a[i-1]>=b[i-1]?1:0)},
    'ta.cross':(a,b)=>{a=A(a);b=A(b);return a.map((v,i)=>i&&(v>b[i])!==(a[i-1]>b[i-1])?1:0)},
    'ta.cum':a=>{let s=0;return A(a).map(v=>s+=isNaN(v)?0:v)},'ta.vwap':()=>ser.vwap,
    'ta.macd':(a,f,s,g)=>{const m=map2(emaS(a,num(f,12)),emaS(a,num(s,26)),(x,y)=>x-y),sg=emaS(m,num(g,9));return{tuple:[m,sg,map2(m,sg,(x,y)=>x-y)]}},
    'ta.bb':(a,n,k)=>{n=num(n,20);k=num(k,2);const m=F['ta.sma'](a,n),sd=F['ta.stdev'](a,n);return{tuple:[m,map2(m,sd,(x,y)=>x+k*y),map2(m,sd,(x,y)=>x-k*y)]}},
    'ta.barssince':c=>{let k=NaN;return A(c).map(v=>{k=v?0:isNaN(k)?NaN:k+1;return k})},
    'ta.valuewhen':(c,src,o)=>{const cc=A(c),s=A(src),hist=[];return cc.map((v,i)=>{if(v)hist.push(s[i]);return hist.length>num(o,0)?hist[hist.length-1-num(o,0)]:NaN})},
    'math.abs':a=>map1(a,Math.abs),'math.sqrt':a=>map1(a,Math.sqrt),'math.log':a=>map1(a,Math.log),'math.round':(a,d)=>map1(a,v=>d?+v.toFixed(num(d,0)):Math.round(v)),
    'math.max':(...a)=>a.reduce((x,y)=>map2(x,y,Math.max)),'math.min':(...a)=>a.reduce((x,y)=>map2(x,y,Math.min)),'math.pow':(a,b)=>map2(a,b,Math.pow),'math.avg':(...a)=>map1(a.reduce((x,y)=>map2(x,y,(p,q)=>p+q)),v=>v/a.length),
    'math.sign':a=>map1(a,Math.sign),'math.floor':a=>map1(a,Math.floor),'math.ceil':a=>map1(a,Math.ceil),
    nz:(a,d)=>map2(a,d??0,(x,y)=>isNaN(x)?y:x),na:a=>map1(a,v=>v==null||(typeof v==='number'&&isNaN(v))?1:0),fixnan:a=>{let l=NaN;return A(a).map(v=>isNaN(v)?l:(l=v))},
    'color.new':(c,t)=>{const h=ccol(c);if(h[0]!=='#')return h;const a=1-num(t,0)/100;return h.slice(0,7)+Math.round(Math.max(0,Math.min(1,a))*255).toString(16).padStart(2,'0')},
    'color.rgb':(r,g,b,t)=>`rgba(${num(r,0)},${num(g,0)},${num(b,0)},${1-num(t,0)/100})`,
    input:(d)=>d,'input.int':d=>d,'input.float':d=>d,'input.bool':d=>d,'input.source':d=>d,'input.string':d=>d,'input.color':d=>d,'input.price':d=>d,
  };
  const ev=n=>{switch(n.t){
    case 'num':case 'str':case 'col':return n.v;
    case 'tup':return{tuple:n.items.map(ev)};
    case 'id':{const v=n.v;if(v in env)return env[v];if(v in ser)return ser[v];if(v==='na')return NaN;
      if(v.startsWith('color.')&&PCOL[v.slice(6)])return PCOL[v.slice(6)];if(/^(shape|location|plot\.style|size|line\.style|hline\.style|display|position|text|xloc|yloc|format|extend)/.test(v))return v;
      throw new Error('Unknown name "'+v+'"')}
    case 'neg':return map1(ev(n.a),v=>-v);case 'not':return map1(ev(n.a),v=>v?0:1);
    case 'hist':return shift(ev(n.a),num(ev(n.n),1));
    case 'tern':{const c=ev(n.c),a=ev(n.a),b=ev(n.b);if(!isA(c))return c&&!isNaN(c)?a:b;return c.map((v,i)=>v&&!isNaN(v)?(isA(a)?a[i]:a):(isA(b)?b[i]:b))}
    case 'bin':{const a=ev(n.a),b=ev(n.b),o=n.op;
      const f={'+':(x,y)=>x+y,'-':(x,y)=>x-y,'*':(x,y)=>x*y,'/':(x,y)=>x/y,'%':(x,y)=>x%y,'==':(x,y)=>x===y?1:0,'!=':(x,y)=>x!==y?1:0,'<':(x,y)=>x<y?1:0,'>':(x,y)=>x>y?1:0,'<=':(x,y)=>x<=y?1:0,'>=':(x,y)=>x>=y?1:0,and:(x,y)=>x&&y?1:0,or:(x,y)=>x||y?1:0}[o];return map2(a,b,f)}
    case 'call':return call(n)}};
  const call=n=>{const f=n.f,a=n.args.map(ev),nm={};for(const k in n.named)nm[k]=ev(n.named[k]);
    if(f==='indicator'||f==='study'||f==='strategy'){R.title=a[0]||nm.title||'Script';if(nm.overlay!=null)R.overlay=!!num(nm.overlay,1);else if(a[2]!=null)R.overlay=!!a[2];return}
    if(f==='plot'){R.plots.push({d:A(a[0]),title:a[1]||nm.title||'Plot',color:nm.color??a[2]??PCOL.blue,w:num(nm.linewidth,1.5),style:String(nm.style||'plot.style_line')});return}
    if(f==='plotshape'||f==='plotchar'||f==='plotarrow'){R.shapes.push({d:A(a[0]),style:String(nm.style||(f==='plotchar'?'shape.circle':'shape.xcross')),loc:String(nm.location||'location.abovebar'),color:nm.color??PCOL.blue,text:nm.text||(f==='plotchar'?(nm.char||a[2]||''):'')});return}
    if(f==='hline'){R.hlines.push({p:num(a[0],0),color:ccol(nm.color??PCOL.gray),title:a[1]||''});return}
    if(f==='bgcolor'){R.bg=A(a[0]??nm.color);return}
    if(f==='alertcondition'||f==='alert'){R.alerts.push({d:A(a[0]),title:a[1]||nm.title||'Script alert'});return}
    if(f==='fill'||f==='barcolor'||f==='label.new'||f==='line.new'||f==='box.new'||f==='table.new'||f.startsWith('strategy.'))return;
    if(F[f])return F[f](...a,...Object.values(nm));
    throw new Error('Function "'+f+'" is not supported yet')};
  for(const st of prog){try{
    if(st.t==='set')env[st.name]=ev(st.e);
    else if(st.t==='tupset'){const v=ev(st.e);if(!v||!v.tuple)throw new Error('Right side does not return several values');st.names.forEach((k,i)=>env[k]=v.tuple[i])}
    else ev(st.e)}catch(e){e.message='Line '+st.line+': '+e.message;throw e}}
  return R;
}
const PINE_EX={
'EMA cross':`//@version=5
indicator("EMA 9/20 cross", overlay=true)
fast = ta.ema(close, 9)
slow = ta.ema(close, 20)
plot(fast, "Fast", color=color.aqua, linewidth=2)
plot(slow, "Slow", color=color.orange, linewidth=2)
plotshape(ta.crossover(fast, slow), style=shape.triangleup, location=location.belowbar, color=color.green)
plotshape(ta.crossunder(fast, slow), style=shape.triangledown, location=location.abovebar, color=color.red)
alertcondition(ta.crossover(fast, slow), "EMA cross up")`,
'VWAP bands':`//@version=5
indicator("VWAP with ATR bands", overlay=true)
mult = input.float(1.5, "ATR multiple")
band = ta.atr(14) * mult
plot(vwap, "VWAP", color=color.yellow, linewidth=2)
plot(vwap + band, "Upper", color=color.new(color.gray, 30))
plot(vwap - band, "Lower", color=color.new(color.gray, 30))
bgcolor(close > vwap + band ? color.new(color.green, 85) : na)`,
'RSI levels':`//@version=5
indicator("RSI with levels", overlay=false)
r = ta.rsi(close, 14)
plot(r, "RSI", color=r > 70 ? color.red : r < 30 ? color.green : color.purple, linewidth=2)
hline(70, "Overbought", color=color.red)
hline(30, "Oversold", color=color.green)`,
'Volume spike':`//@version=5
indicator("Volume spike", overlay=true)
avg = ta.sma(volume, 20)
spike = volume > avg * 3 and close > open
plotshape(spike, "Spike", style=shape.labelup, location=location.belowbar, color=color.lime, text="VOL")
alertcondition(spike, "Volume spike")`,
'MACD':`//@version=5
indicator("MACD histogram", overlay=false)
[m, s, h] = ta.macd(close, 12, 26, 9)
plot(h, "Hist", color=h >= 0 ? color.green : color.red, style=plot.style_columns)
plot(m, "MACD", color=color.blue)
plot(s, "Signal", color=color.orange)
hline(0)`};
let scripts=store.get('scripts',null);
if(!scripts)scripts=[{id:'s1',name:'EMA 9/20 cross',code:PINE_EX['EMA cross'],on:false}];
const progCache=new Map();
function progOf(sc){let c=progCache.get(sc.id);if(!c||c.code!==sc.code){try{c={code:sc.code,prog:pCompile(sc.code),err:null}}catch(e){c={code:sc.code,prog:null,err:e.message}}progCache.set(sc.id,c)}return c}
function runScripts(bars){return scripts.filter(s=>s.on).map(sc=>{const c=progOf(sc);if(c.err)return{err:c.err,title:sc.name,id:sc.id};try{const r=pRun(c.prog,bars);r.id=sc.id;if(!r.title||r.title==='Script')r.title=sc.name;return r}catch(e){return{err:e.message,title:sc.name,id:sc.id}}})}

