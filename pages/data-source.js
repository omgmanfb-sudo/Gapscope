// pages/data-source.js: Connect live data dialog: Demo Data, Live or Replay
function syncSetForm(){const m=$('#sMode').value;$('#sKeys').hidden=m==='sim';$('#sRep').hidden=m!=='replay'}
function openSettings(){showDlg('set',true);$('#sMode').value=MODE;$('#sKey').value=live.key;$('#sSec').value=live.secret;$('#sFeed').value=live.feed;$('#sAv').value=live.av;$('#sFh').value=live.fh;
  $('#rDate').value=store.get('rDate',lastWeekday());$('#rSyms').value=store.get('rSyms','TSLA, NVDA, AMD, PLTR, SOFI, MARA, RIOT, GME');$('#rStart').value=String(store.get('rStart',34200));$('#sMsg').textContent='';syncSetForm()}
$('#sMode').addEventListener('change',syncSetForm);
$('#dsrc').addEventListener('click',openSettings);$('#connOpen').addEventListener('click',openSettings);
/* "Open Data source" buttons in chart and quote panel empty states (listeners on the panels, so they still work when a panel is popped out). */
['#charts','#info'].forEach(q=>$(q).addEventListener('click',e=>{if(e.target.closest('[data-open-ds]'))openSettings()}));
/* Missing or rejected Alpaca keys change nothing: the mode, every key in use and every saved key
   (Alpaca, Finnhub, Alpha Vantage) stay as they were, and the error shows here. Only after the check
   passes are the typed keys used, saved or forgotten by the Remember box, and the mode switched. A failure
   after that (quotes, stream, news, calendar, bars) keeps the new mode. Demo Data needs no check: its
   optional keys follow the same Remember rule, and the Alpaca keys are left alone. */
$('#sForm').addEventListener('submit',e=>{e.preventDefault();
  const mode=$('#sMode').value,cand={key:$('#sKey').value.trim(),secret:$('#sSec').value.trim()},feed=$('#sFeed').value;
  const opt={fh:$('#sFh').value.trim(),av:$('#sAv').value.trim()},rem=$('#sRem').checked;
  if(mode==='sim'){useKeys(opt,rem);store.set('mode','sim');showDlg('set',false);newDay();return}
  if(!cand.key||!cand.secret){$('#sMsg').textContent='Enter your Alpaca key ID and secret.';return}
  let syms=[],date='',start=0;
  if(mode==='replay'){syms=[...new Set($('#rSyms').value.toUpperCase().split(/[\s,]+/).filter(x=>/^[A-Z.]{1,6}$/.test(x)))].slice(0,30);date=$('#rDate').value;start=+$('#rStart').value;
    if(!syms.length||!date){$('#sMsg').textContent='Pick a date and at least one ticker.';return}}
  const fail=err=>{$('#sMsg').textContent=err instanceof TypeError?'Could not reach Alpaca. Check your internet connection, or open the hosted site instead of the copy inside Claude.':/401|403/.test(err.message)?'Alpaca rejected these keys ('+err.message+'). Copy both keys again from your paper account; the live SIP feed needs a paid plan.':err.message};
  $('#sMsg').textContent='Checking your keys…';
  api('/v2/stocks/snapshots?feed=iex&symbols=SPY',null,cand).then(()=>{
    // accepted: from here on these are the keys in use
    useKeys({key:cand.key,secret:cand.secret,fh:opt.fh,av:opt.av},rem);live.feed=feed;store.set('afeed',feed);
    if(mode==='live'){$('#sMsg').textContent='';store.set('mode','live');showDlg('set',false);startLive();return}
    store.set('rDate',date);store.set('rSyms',syms.join(', '));store.set('rStart',start);
    $('#sMsg').textContent='Loading '+syms.length+' tickers for '+date+'…';
    // keys are valid: a failure loading the day stays in Replay with its error (startReplay reports it)
    return startReplay({syms,date,start}).then(ok=>{if(ok){$('#sMsg').textContent='';showDlg('set',false)}},err=>{$('#sMsg').textContent='Replay could not load: '+(err&&err.message||err)});
  },fail)});
// Forget keys: every provider key, saved and in use (Alpaca, Finnhub, Alpha Vantage)
$('#sForget').addEventListener('click',()=>{useKeys({key:'',secret:'',fh:'',av:''},false);$('#sKey').value=$('#sSec').value=$('#sFh').value=$('#sAv').value='';toast('Keys removed from this device')});
