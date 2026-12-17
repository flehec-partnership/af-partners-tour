import test from 'node:test';
import assert from 'node:assert/strict';
import {sortAccountRows,isAccountHidden} from '../server/adminAccounts.js';
test('account dates sort chronologically in both directions with absent dates last',()=>{
 const rows=[{email:'blank',created_at:null},{email:'new',created_at:'2027-01-01'},{email:'old',created_at:'2026-12-30'},{email:'invalid',created_at:'invalid'}];
 assert.deepEqual(sortAccountRows(rows,'created_at','asc').map(r=>r.email),['old','new','blank','invalid']);
 assert.deepEqual(sortAccountRows(rows,'created_at','desc').map(r=>r.email),['new','old','blank','invalid']);
 assert.equal(rows[0].email,'blank');
 for(const key of ['access_created_at','account_created_at','last_sign_in_at','last_seen_at'])assert.equal(sortAccountRows([{email:'b',[key]:'2026-02-01'},{email:'a',[key]:'2026-01-01'}],key,'asc')[0].email,'a');
});
test('text columns can be sorted in either direction',()=>{
 for(const key of ['email','approval_state','role']){const rows=[{email:'a',[key]:'Alpha'},{email:'b',[key]:'Zulu'}];assert.equal(sortAccountRows(rows,key,'asc')[0][key],'Alpha');assert.equal(sortAccountRows(rows,key,'desc')[0][key],'Zulu');}
});
test('hiding is reversible, applies only to rejected accounts and cannot hide later requests',()=>{
 const row={email:'a',role:'viewer',approval_state:'rejected',reviewed_at:'old'},hidden={a:'old'};
 assert.equal(isAccountHidden(row,hidden),true);
 assert.equal(isAccountHidden(row,{}),false);
 for(const approval_state of ['pending','approved'])assert.equal(isAccountHidden({...row,approval_state},hidden),false);
 assert.equal(isAccountHidden({...row,reviewed_at:'new'},hidden),false);
 assert.equal(isAccountHidden({...row,role:'admin'},hidden),false);
});
