// data/demo-market.js: Demo Data: made-up companies and their price history

/* Made-up companies. [symbol, name, prior close, float M, avg daily vol M, catalyst headline or '', catalyst kind] */
const DEFS=[
['ZPHR','Zephyra Therapeutics',3.12,4.1,1.8,'Zephyra receives FDA Fast Track designation for ZT-401 in rare liver disease'],
['QRKX','Quarkline Quantum',6.48,8.6,3.2,'Quarkline signs multi-year supply deal with a top-five cloud provider'],
['NVYQ','Novyq Robotics',2.21,12.4,4.1,'Novyq Robotics wins $48M warehouse automation contract'],
['TRVQ','Travique Holdings',11.30,18.2,2.2,''],
['HLXZ','Helixzen Bio',4.87,2.9,1.1,'Helixzen Phase 2 trial meets primary endpoint, shares halted pending news'],
['MPRZ','Mapraz Energy',8.05,31.0,5.5,''],
['KYQN','Kyquen Pharma',1.64,6.8,6.2,'Kyquen announces positive topline data in Phase 1b oncology study'],
['VXLT','Voxalt Semiconductor',17.42,44.0,3.9,''],
['ORBQ','Orbiq Space Systems',5.33,9.7,2.8,'Orbiq selected for NASA small-launch demonstration program'],
['DRZN','Drezan Mobility',2.95,15.5,3.6,''],
['PLQX','Plaquex Medical',7.71,5.2,0.9,'Plaquex receives CE Mark for its cardiac imaging system'],
['CYRQ','Cyriq AI',3.48,7.3,2.4,'Cyriq AI launches enterprise agent platform, partners with major retailer'],
['FNXQ','Fenyx Fintech',12.66,22.1,1.7,''],
['BQTR','Biquatra Labs',0.86,38.0,9.5,''],
['JOLZ','Jolzen Foods',4.12,11.0,1.3,''],
['WAVQ','Waveq Networks',9.24,6.1,1.9,'Waveq Networks receives buyout offer at $14.00 per share'],
['SKYQ','Skyquell Drones',2.58,3.4,2.6,'Skyquell awarded defense drone contract worth up to $30M'],
['AXZN','Axzen Materials',14.90,27.0,1.4,''],
['LMRQ','Lumerq Solar',3.77,19.4,3.3,''],
['XTRQ','Xtraq Gaming',6.02,13.8,1.6,''],
['RHZO','Rhizo Genomics',1.95,4.6,2.0,'Rhizo Genomics granted key patent for CRISPR delivery method'],
['GRQN','Greqon Mining',5.61,24.0,2.7,''],
['OPZX','Opzix Optics',8.88,9.1,1.2,''],
['TMZQ','Tamzeq Biotech',2.37,5.9,2.9,'Tamzeq enters licensing deal worth up to $210M with large pharma partner']];




function mkStock(d){
  const [sym,name,prev,float,avg,head]=d;
  const cat=!!head;
  const s=initFields({sym,name,bars:[],prints:[],pv:0,
    mu:0,sig:(cat?0.0011:0.00035)*(0.7+rnd()*0.6),act:1,boost:0,boostT:0,newsDone:false,hodAt:0,lastAlert:-999,book:null,daily:[]},sessionGen);
  const g=sessionGen,D={src:'demo'};
  setF(s,'prev',prev,D,g);setF(s,'float',float,D,g);setF(s,'avg',avg,D,g);setF(s,'vol',0,D,g);setF(s,'halt',0,D,g);
  setF(s,'open',null,{src:'demo',st:'pending',why:'Opens at 9:30'},g);setF(s,'hi',null,{src:'demo',st:'pending',why:'No trades yet'},g);setF(s,'lo',null,{src:'demo',st:'pending',why:'No trades yet'},g);
  setF(s,'lq',null,{src:'demo',st:'unsupported',why:'Demo Data makes up bid and ask from the price'},g);
  let px0=prev;
  if(cat){
    const early=rnd()<0.55;
    const nt=early?PRE-3600:PRE+1800+Math.floor(rnd()*(OPEN+5400-PRE-1800));
    // a made-up headline: no real publisher, publication or retrieval time
    setF(s,'cat',mkHead({h:head,provider:'demo',publisher:'Demo Data (made up)',t:nt}),{src:'demo',pt:null,rt:null},g);
    if(early){px0=rt(prev*(1+0.15+rnd()*0.6));s.act=8+rnd()*8;s.newsDone=true;s.mu=s.sig*0.05}
  }else{px0=rt(prev*(1+gauss()*0.03));setF(s,'cat',null,{src:'demo',st:'missing',why:'No headline today',rt:null},g)}
  setF(s,'px',px0,D,g);
  let p=prev*(0.6+rnd()*0.9);const days=[];
  for(let i=0;i<160;i++){const o=p;const c=o*Math.exp(gauss()*0.05+(Math.log(prev)-Math.log(o))*0.03*(i/160));days.push({t:i,o,h:Math.max(o,c)*(1+rnd()*0.04),l:Math.min(o,c)*(1-rnd()*0.04),c,v:avg*1e6*(0.4+rnd()*1.2)});p=c}
  const k=prev/days[days.length-1].c;days.forEach(b=>{b.o*=k;b.h*=k;b.l*=k;b.c*=k});
  s.daily=days;
  s.bars=simHistory(days,3);
  return s;
}
function simHistory(days,K){const out=[];for(let k=K;k>=1;k--){const d=days[days.length-k];if(!d)continue;const n=540,w=[0];for(let i=1;i<=n;i++)w.push(w[i-1]+gauss());const br=w.map((v,i)=>v-w[n]*i/n),mx=Math.max(...br.map(Math.abs))||1;
  const path=br.map((v,i)=>d.o+(d.c-d.o)*i/n+v/mx*(d.h-d.l)*0.35);let pv=0,vv=0;
  for(let i=0;i<n;i++){const o=path[i],c=path[i+1],tt=PRE+i*60;const h=Math.min(d.h,Math.max(o,c)*(1+rnd()*0.004)),l=Math.max(d.l,Math.min(o,c)*(1-rnd()*0.004));const v=Math.round(d.v/n*(tt>=OPEN&&tt<OPEN+1800?3:tt<OPEN?0.4:1)*(0.3+rnd()*1.4)/100)*100;pv+=(h+l+c)/3*v;vv+=v;
    out.push({t:tt-k*86400,o:rt(Math.min(h,Math.max(l,o))),h:rt(h),l:rt(l),c:rt(Math.min(h,Math.max(l,c))),v,vw:pv/Math.max(1,vv)})}}return out}
