import test from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/tour.js';
const res=()=>({headers:{},setHeader(k,v){this.headers[k]=v;return this;},status(s){this.code=s;return this;},send(body){this.body=body;return this;}});
const request=path=>({method:'GET',url:'/'+path,query:{path},headers:{}});
test('unauthenticated visitors only see login, never HTML or asset content',async()=>{
 let r=res();await handler(request(''),r);assert.equal(r.code,200);assert.match(r.body,/Continue with Google/);
 for(const path of ['assets/private.js','index.html/../secret','../package.json']){r=res();await handler(request(path),r);assert.ok([400,401].includes(r.code));assert.doesNotMatch(String(r.body),/BRAND_ASSETS|Referral program/);}
});
test('pending users see approval message while approved AF users can read the original tour',async()=>{
 const old=fetch;let approved=false;
 globalThis.fetch=async input=>({ok:true,json:async()=>String(input).includes('/auth/v1/user')?{id:'u',email:'colleague@assessfirst.com',email_confirmed_at:'now'}:String(input).includes('request_application_access')?{approval_state:approved?'approved':'pending'}:[{role:'manager',active:false,approval_state:'pending'}]});
 try{let r=res();await handler({...request(''),headers:{cookie:'__Host-dashboard-access=test'}},r);assert.equal(r.code,200);assert.match(r.body,/Access request sent/);
 approved=true;r=res();await handler({...request(''),headers:{cookie:'__Host-dashboard-access=test'}},r);assert.equal(r.code,200);assert.equal(typeof r.body,"string");assert.match(r.body.toString(),/<html/);assert.doesNotMatch(r.body.toString(),/Access request sent/);
 }finally{globalThis.fetch=old;}
});
