// components/dialogs.js: Opening and closing dialogs
/* ---------- dialogs ---------- */
function showDlg(id,on){$('#'+id).hidden=!on}
$$('.ov').forEach(o=>{o.addEventListener('click',e=>{if(e.target===o||e.target.closest('[data-close]')){o.hidden=true;if(o.id==='hkD'){hkCap=null;renderHk()}}})});
