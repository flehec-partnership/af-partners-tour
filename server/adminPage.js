import {sortAccountRows,isAccountHidden} from './adminAccounts.js';
export const adminPage=()=>`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Partner Tours · Admin</title><style>body{margin:0;padding:24px;font:14px Arial;background:#F7F6F3;color:#202022}main{max-width:1400px;margin:auto}section{padding:24px;background:white;border:1px solid #E6E5E4;border-radius:20px;margin-top:20px}button,input{padding:10px 14px;border:1px solid #DDD6FE;border-radius:10px;font:inherit;background:white}button{cursor:pointer}th,td{text-align:left;padding:14px;border-bottom:1px solid #E6E5E4}#notice{padding:16px;border-radius:10px}table{width:100%;border-collapse:collapse}</style></head><body><main><a href="/">← Partner tour</a><h1>Partner Tours · Access & accounts <span id="pending"></span></h1><p>These approvals apply to Partner Tours only. They never grant access to Embedded, the Partnership Dashboard or commissions.</p><section><h2>Pre-approve access</h2><form id="add"><input id="email" aria-label="Email to pre-approve" type="email" required placeholder="name@assessfirst.com"><button>Pre-approve</button></form><p id="notice" role="status" hidden></p></section><section style="overflow-x:auto"><label><input id="show-hidden" type="checkbox"> Show hidden rows</label><p style="font-size:12px;color:#77777D">Hidden rows are saved in this browser. Hiding a row keeps its access revoked.</p><table><thead><tr><th aria-sort="none"><button type="button" data-sort="email" style="border:0;padding:0;background:none;font-weight:bold">Email ↕</button></th><th aria-sort="none"><button type="button" data-sort="approval_state" style="border:0;padding:0;background:none;font-weight:bold">Status ↕</button></th><th aria-sort="none"><button type="button" data-sort="created_at" style="border:0;padding:0;background:none;font-weight:bold">Requested ↕</button></th><th aria-sort="none"><button type="button" data-sort="account_created_at" style="border:0;padding:0;background:none;font-weight:bold">Registered ↕</button></th><th aria-sort="none"><button type="button" data-sort="last_sign_in_at" style="border:0;padding:0;background:none;font-weight:bold">Last sign-in ↕</button></th><th aria-sort="none"><button type="button" data-sort="last_seen_at" style="border:0;padding:0;background:none;font-weight:bold">Last activity ↕</button></th><th>Decision</th></tr></thead><tbody id="rows"></tbody></table></section></main><script>
const sortAccountRows=${sortAccountRows.toString()},isAccountHidden=${isAccountHidden.toString()};
const rows=document.getElementById('rows'),notice=document.getElementById('notice');const date=v=>v?new Date(v).toLocaleString('en-GB'):'Never';
function message(text,error=false){notice.hidden=false;notice.textContent=text;notice.style.background=error?'#FEE2E2':'#DCFCE7';}
async function review(email,decision){try{const r=await fetch('/api/admin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,decision})}),b=await r.json();if(!r.ok)throw Error(b.error);message('✓ Access saved for '+email);await load();}catch(e){message(e.message,true);}}
const storageKey='admin-hidden-rows-v1';let accounts=[],sortKey='created_at',sortDirection='desc',hidden={};
try{const saved=JSON.parse(localStorage.getItem(storageKey)||'{}');if(saved&&typeof saved==='object'&&!Array.isArray(saved))hidden=saved;}catch{}
function toggleHidden(a){const next={...hidden};if(isAccountHidden(a,hidden))delete next[a.email];else next[a.email]=a.reviewed_at||'rejected';try{localStorage.setItem(storageKey,JSON.stringify(next));hidden=next;render();}catch{message('Unable to save hidden rows in this browser.',true);}}
function render(){
 rows.replaceChildren();
 const pending=accounts.filter(a=>a.approval_state==='pending').length;
 document.getElementById('pending').textContent=pending?'· '+pending+' pending':'';
 for(const button of document.querySelectorAll('[data-sort]')){const active=button.dataset.sort===sortKey;button.textContent=button.textContent.replace(/ [↑↓↕]$/,'')+' '+(active?(sortDirection==='asc'?'↑':'↓'):'↕');button.parentElement.setAttribute('aria-sort',active?(sortDirection==='asc'?'ascending':'descending'):'none');}
 for(const a of sortAccountRows(accounts,sortKey,sortDirection)){
  const concealed=isAccountHidden(a,hidden);if(concealed&&!document.getElementById('show-hidden').checked)continue;
  const tr=document.createElement('tr');if(concealed)tr.style.opacity='.6';
  for(const text of [a.email,a.approval_state,date(a.created_at),date(a.account_created_at),date(a.last_sign_in_at),date(a.last_seen_at)]){const td=document.createElement('td');td.textContent=text;tr.append(td);}
  const td=document.createElement('td');if(a.role==='admin'){td.textContent='Protected owner';}else{
   for(const [label,decision] of [['Approve','approved'],['Reject / revoke','rejected']]){const button=document.createElement('button');button.textContent=label;button.onclick=()=>review(a.email,decision);td.append(button);}
   if(a.approval_state==='rejected'){const button=document.createElement('button');button.textContent=concealed?'Restore row':'Hide row';button.onclick=()=>toggleHidden(a);td.append(button);}
  }tr.append(td);rows.append(tr);
 }
}
async function load(){try{const r=await fetch('/api/admin',{cache:'no-store'}),b=await r.json();if(!r.ok)throw Error(b.error);accounts=b.accounts;render();}catch(e){message(e.message,true);}}
for(const button of document.querySelectorAll('[data-sort]'))button.onclick=()=>{const key=button.dataset.sort;sortDirection=sortKey===key&&sortDirection==='desc'?'asc':'desc';sortKey=key;render();};
document.getElementById('show-hidden').onchange=render;

document.getElementById('add').onsubmit=e=>{e.preventDefault();review(document.getElementById('email').value,'approved');};load();setInterval(load,60000);
</script></body></html>`;
