// components/empty-state.js: Empty states for charts and the quote panel
/* When Live or Replay has nothing to show in a chart or the quote panel, say the real reason (the
   mode, then the connection or data problem) and offer a button that opens Data source. Demo Data
   always has data, so it never shows one. Nothing here invents values or switches modes. */
const isLoadingState=()=>conn.state==='loading'||conn.state==='connecting';
/* The reason, or null when there is no problem to report. parts: connection parts that feed this
   panel (see PART_NAMES). extra: a panel-specific reason used when the connection itself is fine. */
function emptyWhy(parts,extra){if(MODE==='sim')return null;const L=modeLabel();
  if(conn.state==='waiting'||conn.state==='error'){const st=STATE_TXT[conn.state],m=conn.msg||'';return L+' · '+(m.startsWith(st)?m:st+(m?': '+m:''))}
  for(const k of parts||[]){const P=conn.parts[k];if(P&&!P.ok)return L+' · '+(PART_NAMES[k]||k)+' unavailable'+(P.msg?': '+P.msg:'')}
  return extra?L+' · '+extra:null}
/* The box itself. The button is hidden while a connection is still loading. */
function emptyHtml(msg,note){return `<div class="empty-st" role="status"><p class="empty-why">${esc(msg)}</p>${note?`<p class="mu sm">${esc(note)}</p>`:''}${isLoadingState()?'':'<button type="button" data-open-ds>Open Data source</button>'}</div>`}
/* A chart's overlay: full = nothing to draw; mini = bars are drawn but the connection has failed since. */
function chartEmpty(c,msg,mini){if(!c.em)return;const k=msg?(mini?'m':'f')+msg+isLoadingState():'';if(c.emK===k)return;c.emK=k;
  c.em.hidden=!msg;c.em.className='cempty'+(msg&&mini?' mini':'');c.em.innerHTML=msg?emptyHtml(msg,mini?'The chart shows the last bars received.':''):''}
