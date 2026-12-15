import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {beginGoogle,completeGoogle} from '../server/googleLogin.js';
const host='af-partners-tour.vercel.app';
const req=()=>({headers:{host,origin:'https://'+host},url:'/api/session'});
const res=()=>({headers:{},setHeader(k,v){this.headers[k]=v;},getHeader(k){return this.headers[k];},status(n){this.code=n;return this;},json(x){this.body=x;return this;},send(x){this.body=x;return this;},redirect(n,url){this.code=n;this.url=url;return this;}});
const json=data=>({ok:true,status:200,json:async()=>data});
test('Google start checks origin and provider before issuing credentials',async()=>{
 let r=res();await beginGoogle({...req(),headers:{host,origin:'https://evil.example'}},r,{fetchImpl:()=>assert.fail()});assert.equal(r.code,403);
 r=res();await beginGoogle(req(),r,{fetchImpl:async()=>json({external:{google:false}})});assert.equal(r.code,503);assert.equal(r.headers['Set-Cookie'],undefined);
});
test('PKCE verifier stays HttpOnly and challenge matches; callback binds same browser',async()=>{
 const r=res();await beginGoogle(req(),r,{fetchImpl:async()=>json({external:{google:true}})});
 const u=new URL(r.body.url),c=r.headers['Set-Cookie'];assert.match(c,/HttpOnly; Secure; SameSite=Lax; Max-Age=600/);
 const raw=c.split(';')[0],verifier=raw.split('=')[1].split('.')[0];assert.equal(u.searchParams.get('code_challenge'),createHash('sha256').update(verifier).digest('base64url'));assert.equal(u.searchParams.get('code_challenge_method'),'s256');assert.ok(!JSON.stringify(r.body).includes(verifier));
 const callback=new URL(u.searchParams.get('redirect_to'));callback.searchParams.set('code','example-code');
 const request={...req(),url:callback.pathname+callback.search,headers:{host,cookie:raw}};
 const membership={display_name:'Arthur',role:'manager',active:true,approval_state:'approved'};
 const user={id:'arthur',email:'adavies@assessfirst.com',email_confirmed_at:'now',identities:[{provider:'google'}]};
 const fetchImpl=async(url,options)=>{if(url.includes('grant_type=pkce')){assert.deepEqual(JSON.parse(options.body),{auth_code:'example-code',code_verifier:verifier});return json({access_token:'access',refresh_token:'refresh',expires_in:3600});}if(url.includes('/auth/v1/user'))return json(user);if(url.includes('request_application_access'))return json({approval_state:'approved'});if(url.includes('/rest/v1/'))return json([membership]);assert.fail(url);};
 const out=res();await completeGoogle(request,out,{fetchImpl});assert.match(out.body,/location.replace/);assert.equal(out.headers['Set-Cookie'].length,3);assert.match(out.headers['Set-Cookie'][0],/HttpOnly; Secure; SameSite=Strict/);
 const bad=res();await completeGoogle({...request,headers:{host}},bad,{fetchImpl:()=>assert.fail()});assert.match(bad.url,/auth_error/);
});
test('Unapproved confirmed Google users get pending session, not automatic approval',async()=>{
 const r=res();await beginGoogle(req(),r,{fetchImpl:async()=>json({external:{google:true}})});const u=new URL(new URL(r.body.url).searchParams.get('redirect_to'));u.searchParams.set('code','c');
 const out=res();await completeGoogle({...req(),url:u.pathname+u.search,headers:{host,cookie:r.headers['Set-Cookie'].split(';')[0]}},out,{fetchImpl:async url=>url.includes('grant_type=pkce')?json({access_token:'a',refresh_token:'r'}):url.includes('/auth/v1/user')?json({id:'pending',email:'new@assessfirst.com',email_confirmed_at:'now',identities:[{provider:'google'}]}):url.includes('request_application_access')?json({approval_state:'pending'}):json([{role:'manager',active:false,approval_state:'pending'}])});
 assert.equal(out.code,200);assert.match(out.body,/location.replace/);
});
test('OAuth start refuses untrusted application hosts even with matching Origin',async()=>{
 const r=res();await beginGoogle({headers:{host:'attacker.example',origin:'https://attacker.example'}},r,{fetchImpl:()=>assert.fail()});assert.equal(r.code,403);assert.equal(r.headers['Set-Cookie'],undefined);
});
test('Mismatched callback state fails before exchanging the authorization code',async()=>{
 const r=res();await beginGoogle(req(),r,{fetchImpl:async()=>json({external:{google:true}})});const u=new URL(new URL(r.body.url).searchParams.get('redirect_to'));u.searchParams.set('code','c');u.searchParams.set('login_state','x'.repeat(43));
 const out=res();await completeGoogle({...req(),url:u.pathname+u.search,headers:{host,cookie:r.headers['Set-Cookie'].split(';')[0]}},out,{fetchImpl:()=>assert.fail()});assert.equal(out.code,303);assert.match(out.url,/auth_error/);assert.match(out.headers['Set-Cookie'],/Max-Age=0/);
});
test('Confirmed external, unverified and non-Google identities never receive application cookies',async()=>{
 for(const user of [
  {email:'external@example.com',email_confirmed_at:'now',identities:[{provider:'google'}]},
  {email:'user@assessfirst.com',email_confirmed_at:null,identities:[{provider:'google'}]},
  {email:'user@assessfirst.com',email_confirmed_at:'now',identities:[{provider:'email'}]}
 ]){
  const r=res();await beginGoogle(req(),r,{fetchImpl:async()=>json({external:{google:true}})});const u=new URL(new URL(r.body.url).searchParams.get('redirect_to'));u.searchParams.set('code','c');let revoked=false;
  const out=res();await completeGoogle({...req(),url:u.pathname+u.search,headers:{host,cookie:r.headers['Set-Cookie'].split(';')[0]}},out,{fetchImpl:async url=>{if(url.includes('grant_type=pkce'))return json({access_token:'a',refresh_token:'r'});if(url.includes('/auth/v1/user'))return json(user);if(url.includes('/logout')){revoked=true;return json({});}assert.fail('Membership must not be queried for an invalid identity');}});
  assert.equal(revoked,true);assert.match(out.url,/auth_error/);assert.equal(typeof out.headers['Set-Cookie'],'string');assert.ok(!out.headers['Set-Cookie'].includes('__Host-dashboard-access='));
 }
});
