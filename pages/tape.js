// pages/tape.js: Best bid and ask, and time and sales
function renderTape(){
  const s=bySym(sel),q=quote(s);
  $('#tBid').textContent='Bid '+fp(q.bid);$('#tAsk').innerHTML='Ask '+esc(fp(q.ask))+(MODE==='live'?tagF(s,'lq'):'');
  $('#tqSrc').textContent=s.live?(s.lq?'Best bid and ask from the '+live.feed.toUpperCase()+' feed':'Waiting for a quote'):MODE==='replay'?'Replay: bid and ask are estimated from the bar prices':'Demo Data: made-up bid and ask';
  const mnS=+ux.tsMin||0,bgS=+ux.tsBig||0,pr=(mnS?s.prints.filter(p=>p[2]>=mnS):s.prints).slice(-(+ux.tsRows||70)).reverse(),q2=quote(s);
  const tcl=p=>ux.tsColor==='none'?'':ux.tsColor==='side'?(p[1]>=q2.ask?'up':p[1]<=q2.bid?'dn':'mu'):(p[3]>0?'up':p[3]<0?'dn':'mu');
  $('#ts').innerHTML=pr.map(p=>`<div class="${tcl(p)}${bgS&&p[2]>=bgS?' tsbig':''}"><span>${ux.tsSec?ft(p[0]):ft(p[0]).slice(0,-3)}</span><span style="text-align:right">${fp(p[1])}</span><span style="text-align:right;min-width:4em">${bgS&&p[2]>=bgS?'<b>'+fv(p[2])+'</b>':p[2]}</span></div>`).join('');
  $('#tsv').textContent=s.sym+' · '+(s.halt?'halted':s.live?(live.subs.has(s.sym)?'streaming':'connecting'):MODE==='replay'?'replay':MODE==='sim'?'Demo Data':'live');
}
