// pages/mode-status.js: Mode badge, connection status, empty states and scanner banners
/* The mode badge shows what the user picked (Live (IEX), Replay with its date, Demo Data). The status
   button beside it shows how the connection is doing. They are separate: a failure changes the
   status, never the mode. When Live or Replay has no data, a bar explains why, with a button to
   open Data source. */
const STATE_TXT={idle:'',connecting:'Connecting',connected:'Connected',partial:'Partial',error:'Error',waiting:'Waiting for keys',loading:'Loading',ready:'Ready'};
function modeLabel(){if(MODE==='live')return 'Live ('+live.feed.toUpperCase()+')';if(MODE==='replay')return 'Replay '+(replayDate||'')+(replayFeed?' · '+replayFeed.toUpperCase():'');return 'Demo Data'}
function renderConn(){const b=$('#modeB'),d=$('#dsrc'),bar=$('#connBar');if(!b||!d)return;
  b.textContent=modeLabel();b.dataset.m=MODE;
  if(MODE==='sim'){d.textContent='Connect live data';d.classList.remove('bad');d.title='Choose Demo Data, live data or a replay of a past day'}
  else{const st=STATE_TXT[conn.state]||'',bad=conn.state==='error'||conn.state==='waiting'||conn.state==='partial';
    d.textContent=st+(conn.msg&&conn.state!=='connected'?': '+conn.msg:'');d.classList.toggle('bad',bad);d.title=modeLabel()+' · '+st+(conn.msg?'\n'+conn.msg:'')+partsText()}
  const show=MODE!=='sim'&&(conn.state==='error'||conn.state==='waiting'||(conn.state==='loading'));
  if(bar){bar.hidden=!show;if(show){$('#connMsg').textContent=modeLabel()+' · '+(STATE_TXT[conn.state]||'')+(conn.msg?': '+conn.msg:'');$('#connOpen').hidden=conn.state==='loading'}}
}
function partsText(){const P=conn.parts,k=Object.keys(P);if(!k.length)return '';return '\n'+k.map(x=>(PART_NAMES[x]||x)+': '+(P[x].ok?'ok':'unavailable'+(P[x].msg?' ('+P[x].msg+')':''))+' · '+new Date(P[x].at).toLocaleTimeString()).join('\n')}
/* Why a Live or Replay scanner has nothing to show. */
function noDataMsg(){if(conn.msg&&(conn.state==='error'||conn.state==='waiting'||conn.state==='loading'))return conn.msg;
  if(MODE==='live'&&live.fallback)return 'No scan data: top movers and most active are unavailable. Fallback symbols are loaded for charts only.';
  if(S.length)return 'No stock has fresh data right now. Stale values are shown but never qualify.';return MODE==='live'?'Waiting for Alpaca data…':'Waiting for replay data…'}
/* Live scanners: say which scan source failed, so fallback or partial results are never mistaken for full ones. */
function scanBanner(k){if(MODE!=='live'||k==='log')return '';const P=conn.parts,mv=P.movers,ac=P.actives;let m='';
  if(k==='news'&&P.news&&!P.news.ok)m='News unavailable ('+P.news.msg+')';
  else if(mv&&ac&&!mv.ok&&!ac.ok)m='No scan data: top movers and most active unavailable · fallback symbols loaded for charts only, not ranked';
  else if(mv&&!mv.ok)m='Top movers unavailable ('+mv.msg+') · results below are from most active only';
  else if(ac&&!ac.ok)m='Most active unavailable ('+ac.msg+') · results below are from top movers only';
  return m?`<div class="sbanner" role="status">${esc(m)}</div>`:''}
/* Beside a pinned or listed stock whose data is not usable for scanning. */
function staleTag(s){if(MODE==='live'&&!scanUniverse(s)&&s.orig&&s.orig.fallback)return '<span class="fs fs-stale" title="Loaded because the scan sources failed; not a scan result">fallback symbol</span>';return tagF(s,'px')}
