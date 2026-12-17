export function sortAccountRows(rows,key,direction='desc'){
 const dates=new Set(['created_at','access_created_at','account_created_at','last_sign_in_at','last_seen_at']);
 return [...rows].sort((a,b)=>{
  const rawA=a[key],rawB=b[key],va=dates.has(key)?Date.parse(rawA):String(rawA??'').toLowerCase(),vb=dates.has(key)?Date.parse(rawB):String(rawB??'').toLowerCase();
  const missingA=dates.has(key)?!Number.isFinite(va):!va,missingB=dates.has(key)?!Number.isFinite(vb):!vb;
  if(missingA!==missingB)return missingA?1:-1;
  const delta=missingA?0:typeof va==='number'?va-vb:va.localeCompare(vb,'en',{numeric:true});
  return (direction==='asc'?delta:-delta)||String(a.email).localeCompare(String(b.email));
 });
}
export function isAccountHidden(row,hidden){
 return row.role!=='admin'&&row.approval_state==='rejected'&&Object.prototype.hasOwnProperty.call(hidden,row.email)&&hidden[row.email]===(row.reviewed_at||'rejected');
}
