// pages/scanner-columns.js: Filters and columns dialog, number of scanners
function renderCols(){$('#colBox').innerHTML=Object.entries(COLS).map(([k,v])=>`<label class="ck"><input type="checkbox" data-col="${k}" ${cols.includes(k)?'checked':''}> ${v}</label>`).join('')}
$('#scSet').addEventListener('click',()=>{renderCols();showDlg('scD',true)});
$('#colBox').addEventListener('change',e=>{const k=e.target.dataset.col;if(!k)return;cols=Object.keys(COLS).filter(c=>c===k?e.target.checked:cols.includes(c));store.set('cols',cols);dirty.scan=true});
$('#scN').addEventListener('change',e=>{scN=+e.target.value;store.set('scN',scN);applySplit();e.target.blur();dirty.scan=true});
