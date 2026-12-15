import test from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/admin.js';
const response=()=>({setHeader(){},status(code){this.code=code;return this;},json(body){this.body=body;return this;}});
test('only the owner can administer Partner Tours; approvals stay scoped to the tour',async()=>{
 const original=globalThis.fetch;let owner=false;const calls=[];
 globalThis.fetch=async(url,options)=>({ok:true,json:async()=>{
  if(url.includes('/auth/v1/user'))return {id:'user',email:owner?'flehec@assessfirst.com':'viewer@assessfirst.com',email_confirmed_at:'now'};
  if(url.includes('dashboard_memberships'))return [{role:owner?'admin':'manager',active:true,approval_state:'approved'}];
  if(url.endsWith('request_application_access'))return {approval_state:'approved'};
  calls.push({url,body:JSON.parse(options.body)});return {accounts:[]};
 }});
 try{
  const req={method:'POST',headers:{host:'tour.test',origin:'https://tour.test','content-type':'application/json',cookie:'__Host-dashboard-access=test'},body:{email:'colleague@assessfirst.com',decision:'approved'}};
  let res=response();await handler(req,res);assert.equal(res.code,403);assert.equal(calls.length,0);
  owner=true;res=response();await handler(req,res);assert.equal(res.code,200);assert.equal(calls[0].body.target_application,'partner_tours');
  res=response();await handler({...req,body:{...req.body,email:'external@example.com'}},res);assert.equal(res.code,400);
  res=response();await handler({...req,headers:{...req.headers,origin:'https://evil.test'}},res);assert.equal(res.code,403);
 }finally{globalThis.fetch=original;}
});
