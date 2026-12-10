// pages/indicators-dialog.js: Indicators list and per-indicator settings dialog
const IND_DEF=[['vwap','VWAP','Volume weighted average price, resets each day'],['e9','EMA 9','Fast exponential moving average'],['e20','EMA 20','Exponential moving average'],['e200','EMA 200','Long term trend average'],['bb','Bollinger Bands','20 period average with 2 standard deviation bands'],['vol','Volume','Volume bars under the chart'],['macd','MACD','12, 26, 9 momentum in its own pane'],['rsi','RSI','14 period relative strength in its own pane']];
function renderIndList(){const box=$('#iList');if(!box||$('#iD').hidden)return;const f=$('#iQ').value.trim().toLowerCase(),ok=t=>!f||t.toLowerCase().includes(f);
  const row=(k,name,desc,on,tag)=>`<button data-k="${k}" class="${on?'on':''}" aria-pressed="${on}"><b>${esc(name)}</b><small class="mu">${esc(desc)}</small>${ISCH[k]?`<span class="ig" data-g="${k}" role="button" title="Settings" aria-label="Settings for ${esc(name)}">⚙</span>`:''}<span class="ck">${on?'On':tag||'Add'}</span></button>`;
  let h='';const b=IND_DEF.filter(d=>ok(d[1]+' '+d[2]));if(b.length)h+='<p class="mu">Built-in</p>'+b.map(d=>row(d[0],/^e\d/.test(d[0])?maName(isx[d[0]]):d[1],/^e\d/.test(d[0])?SRCS.find(x=>x[0]===isx[d[0]].src)[1]+' · '+(MAT.find(x=>x[0]===isx[d[0]].type)||MAT[0])[1]:d[2],!!ind[d[0]])).join('');
  const my=scripts.filter(s=>ok(s.name));if(my.length)h+='<p class="mu">Your scripts</p>'+my.map(s=>row('s:'+s.id,s.name,progOf(s).err?'Has an error. Open Scripts to fix it':'Pine-style script',s.on)).join('');
  const ex=Object.keys(PINE_EX).filter(ok);if(ex.length)h+='<p class="mu">Example scripts</p>'+ex.map(k=>row('x:'+k,k,'Adds a copy you can edit in Scripts',false,'Add copy')).join('');
  box.innerHTML=h||'<p class="mu">Nothing matches.</p>'}
const W_=[['1','1 px'],['1.3','1.3 px'],['1.8','1.8 px'],['2.5','2.5 px'],['3.5','3.5 px']],LS_=[['solid','Solid'],['dash','Dashed'],['dot','Dotted']];
const ISCH={vwap:['VWAP',[],[['color','Line color','color','vw'],['w','Line width','w'],['ls','Line style','ls']]],
  e9:['Moving average 1',[['type','Type','sel',MAT],['len','Length','num',[1,500,1]],['src','Source','sel',SRCS]],[['color','Line color','color','e9'],['w','Line width','w'],['ls','Line style','ls']]],
  e20:['Moving average 2',[['type','Type','sel',MAT],['len','Length','num',[1,500,1]],['src','Source','sel',SRCS]],[['color','Line color','color','e20'],['w','Line width','w'],['ls','Line style','ls']]],
  e200:['Moving average 3',[['type','Type','sel',MAT],['len','Length','num',[1,500,1]],['src','Source','sel',SRCS]],[['color','Line color','color','e200'],['w','Line width','w'],['ls','Line style','ls']]],
  bb:['Bollinger Bands',[['len','Length','num',[2,200,1]],['mult','Standard deviations','num',[0.5,5,0.1]],['src','Source','sel',SRCS]],[['color','Color','color','bb'],['w','Line width','w'],['fill','Shade between the bands','chk']]],
  vol:['Volume',[['ma','Show moving average','chk'],['maLen','Average length','num',[1,200,1]]],[['up','Up bars','color','up'],['dn','Down bars','color','dn'],['alpha','Bar opacity (%)','num',[10,100,5]],['maColor','Average line','color','bb'],['w','Average line width','w']]],
  macd:['MACD',[['fast','Fast length','num',[1,100,1]],['slow','Slow length','num',[2,200,1]],['sig','Signal smoothing','num',[1,50,1]],['src','Source','sel',SRCS]],[['mc','MACD line','color','e9'],['sc','Signal line','color','vw'],['hu','Histogram above zero','color','up'],['hd','Histogram below zero','color','dn'],['w','Line width','w']]],
  rsi:['RSI',[['len','Length','num',[2,100,1]],['src','Source','sel',SRCS],['ob','Overbought level','num',[50,100,1]],['os','Oversold level','num',[0,50,1]]],[['color','Line color','color','e20'],['w','Line width','w']]]};
const VISF=[['tag','Value tag on the price scale','chk'],['lg','Values in the status line','chk'],['db','Values in the press-and-hold data box','chk']];
let isK='e9',isTab='in';
const isVal=(k,f)=>k==='vol'&&f==='alpha'?cs.volAlpha:isx[k][f];
function isFields(){const sc=ISCH[isK];return isTab==='in'?sc[1]:isTab==='st'?sc[2]:VISF}
function renderIS(){const sc=ISCH[isK];$('#isT').textContent=sc[0];
  $('#isTabs').innerHTML=[['in','Inputs'],['st','Style'],['vi','Visibility']].filter(x=>x[0]!=='in'||sc[1].length).map(x=>`<button type="button" data-t="${x[0]}" class="${x[0]===isTab?'on':''}">${x[1]}</button>`).join('');
  $('#isBody').innerHTML=isFields().map(f=>{const [k,lab,ty,o]=f,v=isVal(isK,k);
    if(ty==='chk')return`<label class="csr"><span>${lab}</span><input type="checkbox" data-f="${k}" ${v?'checked':''}></label>`;
    if(ty==='sel'||ty==='w'||ty==='ls'){const op=ty==='w'?W_:ty==='ls'?LS_:o;return`<label class="csr"><span>${lab}</span><select data-f="${k}">${op.map(x=>`<option value="${x[0]}" ${String(x[0])===String(v)?'selected':''}>${x[1]}</option>`).join('')}</select></label>`}
    if(ty==='num')return`<label class="csr"><span>${lab}</span><input type="number" data-f="${k}" min="${o[0]}" max="${o[1]}" step="${o[2]}" value="${v}"></label>`;
    if(ty==='color')return`<label class="csr"><span>${lab}</span><span class="csc"><input type="color" data-f="${k}" value="${v||toHex(colors[o])}"><button type="button" data-reset="${k}" class="mini" ${v?'':'disabled'}>Theme</button></span></label>`}).join('')}
function openIS(k){if(!ISCH[k])return;isK=k;isTab=ISCH[k][1].length?'in':'st';renderIS();showDlg('isD',true)}
function setIS(f,v){if(isK==='vol'&&f==='alpha'){cs.volAlpha=v;store.set('cs',cs)}else isx[isK][f]=v;store.set('isx',isx);charts.forEach(c=>{c.ah=null;c.dirty=true});dirty.chart=true;renderIndList()}
function openInd(){showDlg('iD',true);$('#iQ').value='';renderIndList();setTimeout(()=>$('#iQ').focus(),30)}
$('#isTabs').addEventListener('click',e=>{const b=e.target.closest('[data-t]');if(!b)return;isTab=b.dataset.t;renderIS()});
$('#isBody').addEventListener('input',e=>{const el=e.target,f=el.dataset.f;if(!f)return;const F=isFields().find(x=>x[0]===f);let v=el.type==='checkbox'?el.checked:el.value;
  if(F[2]==='num'){if(el.value===''||isNaN(+el.value))return;v=Math.max(F[3][0],Math.min(F[3][1],+v))}else if(F[2]==='w')v=+v;setIS(f,v);if(F[2]==='color'){const r=el.parentNode.querySelector('[data-reset]');if(r)r.disabled=false}});
$('#isBody').addEventListener('change',e=>{const el=e.target;if(el.type==='number'&&el.dataset.f)el.value=isVal(isK,el.dataset.f)});
$('#isBody').addEventListener('click',e=>{const b=e.target.closest('[data-reset]');if(!b)return;setIS(b.dataset.reset,'');renderIS()});
$('#isReset').addEventListener('click',()=>{isx[isK]=Object.assign({},IDEF[isK]);if(isK==='vol'){cs.volAlpha=45;store.set('cs',cs)}setIS('_r',0);delete isx[isK]._r;store.set('isx',isx);renderIS()});
$('#isBody').addEventListener('keydown',e=>{if(e.key!=='Escape')e.stopPropagation()});
$('#iQ').addEventListener('input',renderIndList);$('#iQ').addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape')showDlg('iD',false)});
$('#iList').addEventListener('click',e=>{const g=e.target.closest('[data-g]');if(g){e.preventDefault();e.stopPropagation();openIS(g.dataset.g);return}const b=e.target.closest('[data-k]');if(!b)return;const k=b.dataset.k;
  if(k.startsWith('s:')){const sc=scripts.find(x=>x.id===k.slice(2));sc.on=!sc.on;store.set('scripts',scripts)}
  else if(k.startsWith('x:')){const nm=k.slice(2);scripts.push({id:'s'+Date.now().toString(36),name:nm,code:PINE_EX[nm],on:true});store.set('scripts',scripts);toast(nm+' added')}
  else{ind[k]=!ind[k];store.set('ind',ind)}dirty.chart=true;renderIndList()});
