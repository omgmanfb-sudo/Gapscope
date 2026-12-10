// pages/chart-settings.js: Chart settings dialog
const CS_UI=[['Candles',[['ctype','Chart type','sel',[['candle','Candles'],['hollow','Hollow candles'],['ha','Heikin Ashi'],['bar','OHLC bars'],['line','Line']]],['upC','Up color','color','up'],['dnC','Down color','color','dn'],['wick','Show wicks','chk'],['volAlpha','Volume bar strength (%)','num',[10,100,5]]]],
 ['Status line',[['lgOHLC','Show open, high, low, close and volume','chk'],['lgInd','Show indicator values','chk']]],
 ['Scales and lines',[['scale','Price scale','sel',[['reg','Regular'],['log','Logarithmic'],['pct','Percent from first visible bar']]],['invert','Flip the price scale','chk'],['lastLine','Last price line','chk'],['lastLabel','Last price label','chk'],['countdown','Countdown to bar close','chk'],['indTags','Indicator values on the price scale','chk'],['indNames','Indicator names next to their values','chk'],['dbox','Data box with all values','sel',[['hold','When you press and hold'],['hover','Whenever the mouse is over the chart'],['off','Off']]],['xhair','Crosshair lines','sel',[['dash','Dashed'],['dot','Dotted'],['solid','Solid']]]]],
 ['Canvas',[['bg','Background','color','pn'],['grid','Grid lines','sel',[['both','Both'],['h','Horizontal only'],['v','Vertical only'],['none','None']]],['text','Text size (px)','num',[9,16,1]],['watermark','Symbol watermark','chk'],['daySep','Lines between days','chk'],['rightPad','Empty bars on the right','num',[0,40,1]]]],
 ['Time and sessions',[['tz','Time zone for chart and list times','sel',TZS.map(z=>[z[0],z[1]])],['ext','Show pre-market and after hours bars','chk'],['session','Shade pre-market and after hours','chk'],['wsess','World trading sessions','sel',[['off','Off'],['bands','Colored bands at the top'],['shade','Bands and background']]]]],
 ['Animation',[['animZoom','Smooth zoom and scrolling','chk'],['momentum','Keep gliding after you flick the chart','chk'],['animScale','Smooth price scale changes','chk'],['animPrice','Smooth last price changes','chk']]],
 ['Advanced',[['magnet','Magnet: snap drawings to candle prices','chk'],['keepPlace','Keep my place when changing interval','chk']]]];
let csTab=0;
const toHex=c=>{const m=String(c).match(/\d+(\.\d+)?/g);if(!m)return '#888888';return '#'+m.slice(0,3).map(x=>Math.round(+x).toString(16).padStart(2,'0')).join('')};
function csVal(k){return k==='ctype'?ctype:k==='magnet'?magnet:cs[k]}
function renderCS(){$('#csTabs').innerHTML=CS_UI.map((g,i)=>`<button data-i="${i}" class="${i===csTab?'on':''}">${g[0]}</button>`).join('');
  $('#csBody').innerHTML=CS_UI[csTab][1].map(f=>{const [k,lab,ty,o]=f,v=csVal(k);
    if(ty==='chk')return`<label class="csr"><span>${lab}</span><input type="checkbox" data-k="${k}" ${v?'checked':''}></label>`;
    if(ty==='sel')return`<label class="csr"><span>${lab}</span><select data-k="${k}">${o.map(x=>`<option value="${x[0]}" ${x[0]===v?'selected':''}>${x[1]}</option>`).join('')}</select></label>`;
    if(ty==='num')return`<label class="csr"><span>${lab}</span><input type="number" data-k="${k}" min="${o[0]}" max="${o[1]}" step="${o[2]}" value="${v}"></label>`;
    if(ty==='color')return`<label class="csr"><span>${lab}</span><span class="csc"><input type="color" data-k="${k}" value="${v||toHex(colors[o])}"><button type="button" data-reset="${k}" class="mini" ${v?'':'disabled'}>Theme</button></span></label>`}).join('')}
function openCS(){renderCS();showDlg('csD',true)}
function setCS(k,v){if(k==='tz'){cs.tz=v;store.set('cs',cs);applyTz();return}if(k==='ctype'){ctype=v;store.set('ctype',v);$('#ctype').value=v}else if(k==='magnet'){magnet=v;store.set('magnet',v);charts.forEach(c=>c.sync&&c.sync())}else{cs[k]=v;store.set('cs',cs)}charts.forEach(c=>{c.ah=null;c.dirty=true});if(review.c)review.c.dirty=true;dirty.chart=true}
$('#csTabs').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;csTab=+b.dataset.i;renderCS()});
$('#csBody').addEventListener('input',e=>{const el=e.target,k=el.dataset.k;if(!k)return;const f=CS_UI.flatMap(g=>g[1]).find(x=>x[0]===k);let v=el.type==='checkbox'?el.checked:el.value;if(f[2]==='num'){v=Math.max(f[3][0],Math.min(f[3][1],+v||f[3][0]))}setCS(k,v);if(f[2]==='color')el.parentNode.querySelector('[data-reset]').disabled=false});
$('#csBody').addEventListener('click',e=>{const b=e.target.closest('[data-reset]');if(!b)return;setCS(b.dataset.reset,'');renderCS()});
$('#csReset').addEventListener('click',()=>{cs=Object.assign({},CS_DEF);store.set('cs',cs);setCS('ctype','candle');renderCS();toast('Chart settings reset')});
