// pages/data-source.js: Connect live data dialog: Demo Data, Live or Replay
function syncSetForm(){const m=$('#sMode').value;$('#sKeys').hidden=m==='sim';$('#sRep').hidden=m!=='replay'}
function openSettings(){showDlg('set',true);$('#sMode').value=MODE;$('#sKey').value=live.key;$('#sSec').value=live.secret;$('#sFeed').value=live.feed;$('#sAv').value=store.get('avkey','');$('#sFh').value=store.get('fhkey','');
  $('#rDate').value=store.get('rDate',lastWeekday());$('#rSyms').value=store.get('rSyms','TSLA, NVDA, AMD, PLTR, SOFI, MARA, RIOT, GME');$('#rStart').value=String(store.get('rStart',34200));$('#sMsg').textContent='';syncSetForm()}
$('#sMode').addEventListener('change',syncSetForm);
$('#dsrc').addEventListener('click',openSettings);$('#connOpen').addEventListener('click',openSettings);
$('#sForm').addEventListener('submit',e=>{e.preventDefault();
  const mode=$('#sMode').value;live.key=$('#sKey').value.trim();live.secret=$('#sSec').value.trim();live.feed=$('#sFeed').value;store.set('avkey',$('#sAv').value.trim());store.set('fhkey',$('#sFh').value.trim());
  if(mode!=='sim'&&(!live.key||!live.secret)){$('#sMsg').textContent='Enter your Alpaca key ID and secret.';return}
  const rem=$('#sRem').checked;store.set('akey',rem?live.key:'');store.set('asec',rem?live.secret:'');store.set('afeed',live.feed);
  if(mode==='sim'){store.set('mode','sim');showDlg('set',false);newDay();return}
  const fail=err=>{$('#sMsg').textContent=err instanceof TypeError?'Could not reach Alpaca. Check your internet connection, or open the hosted site instead of the copy inside Claude.':/401|403/.test(err.message)?'Alpaca rejected these keys ('+err.message+'). Copy both keys again from your paper account; the live SIP feed needs a paid plan.':err.message};
  $('#sMsg').textContent='Checking your keys…';
  api('/v2/stocks/snapshots?feed=iex&symbols=SPY').then(()=>{
    if(mode==='live'){$('#sMsg').textContent='';store.set('mode','live');showDlg('set',false);startLive();return}
    const syms=[...new Set($('#rSyms').value.toUpperCase().split(/[\s,]+/).filter(x=>/^[A-Z.]{1,6}$/.test(x)))].slice(0,30),date=$('#rDate').value,start=+$('#rStart').value;
    if(!syms.length||!date){$('#sMsg').textContent='Pick a date and at least one ticker.';return}
    store.set('rDate',date);store.set('rSyms',syms.join(', '));store.set('rStart',start);
    $('#sMsg').textContent='Loading '+syms.length+' tickers for '+date+'…';
    return startReplay({syms,date,start}).then(ok=>{if(ok){$('#sMsg').textContent='';showDlg('set',false)}});
  }).catch(fail)});
$('#sForget').addEventListener('click',()=>{store.set('akey','');store.set('asec','');live.key=live.secret='';$('#sKey').value=$('#sSec').value='';toast('Keys removed from this device')});
