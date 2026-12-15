import {randomBytes,createHash,timingSafeEqual} from 'node:crypto';
import {SUPABASE_URL} from '../src/authConfig.js';
import {cookie,sameOrigin,supabaseRequest,dashboardIdentity,saveSession} from './auth.js';
const TRANSIENT='__Host-dashboard-google';
const HOSTS=new Set(['af-partners-tour.vercel.app','af-partners-tour-git-codex-approve-7e1039-flehec-5513s-projects.vercel.app']);
const transient=(value,ttl)=>`${TRANSIENT}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${ttl}`;
export const googleOrigin=req=>{const host=req.headers.host;if(HOSTS.has(host)||host===process.env.VERCEL_URL&&host?.endsWith('.vercel.app'))return 'https://'+host;return null;};
export async function beginGoogle(req,res,{fetchImpl=fetch}={}){
 if(!sameOrigin(req))return res.status(403).json({error:'Request not allowed.'});
 const origin=googleOrigin(req);if(!origin)return res.status(403).json({error:'Unrecognized application address.'});
 const settings=await supabaseRequest('/auth/v1/settings',{fetchImpl});
 if(!settings.ok||!settings.data.external?.google)return res.status(503).json({error:'Google sign-in is being configured. Please try again later.'});
 const verifier=randomBytes(48).toString('base64url'),state=randomBytes(32).toString('base64url');
 const challenge=createHash('sha256').update(verifier).digest('base64url');
 const redirect=new URL('/api/session',origin);redirect.searchParams.set('action','google-callback');redirect.searchParams.set('login_state',state);
 const url=new URL('/auth/v1/authorize',SUPABASE_URL);
 url.search=new URLSearchParams({provider:'google',redirect_to:redirect.href,code_challenge:challenge,code_challenge_method:'s256',hd:'assessfirst.com',prompt:'select_account'}).toString();
 res.setHeader('Set-Cookie',transient(verifier+'.'+state,600));return res.status(200).json({url:url.href});
}
export async function completeGoogle(req,res,{fetchImpl=fetch}={}){
 res.setHeader('Referrer-Policy','no-referrer');
 const origin=googleOrigin(req);const failed=()=>{res.setHeader('Set-Cookie',transient('',0));return res.redirect(303,'/?auth_error=google');};
 if(!origin)return res.status(403).json({error:'Unrecognized application address.'});
 const url=new URL(req.url,origin),code=url.searchParams.get('code'),state=url.searchParams.get('login_state');
 const raw=cookie(req,TRANSIENT)||'';const [verifier,expected]=raw.split('.');
 if(!code||code.length>2048||!verifier||!/^[A-Za-z0-9_-]{64}$/.test(verifier)||!state||!/^[A-Za-z0-9_-]{43}$/.test(state)||!expected||state.length!==expected.length||!timingSafeEqual(Buffer.from(state),Buffer.from(expected)))return failed();
 const result=await supabaseRequest('/auth/v1/token?grant_type=pkce',{method:'POST',body:{auth_code:code,code_verifier:verifier},fetchImpl});
 if(!result.ok||!result.data.access_token||!result.data.refresh_token)return failed();
 const token=result.data.access_token;
 const user=await supabaseRequest('/auth/v1/user',{token,fetchImpl});
 // The domain hint is only UX. Access is checked against the verified Auth user and server-managed membership.
 if(!user.ok||!user.data.email_confirmed_at||!(/^[^@\s]+@assessfirst\.com$/i.test(user.data.email||''))||!user.data.identities?.some(x=>x.provider==='google')){
  await supabaseRequest('/auth/v1/logout?scope=local',{method:'POST',token,fetchImpl});return failed();
 }
 const identity=await dashboardIdentity({...req,headers:{...req.headers,cookie:'__Host-dashboard-access='+token}},{allowPending:true,fetchImpl});
 if(!identity){await supabaseRequest('/auth/v1/logout?scope=local',{method:'POST',token,fetchImpl});return failed();}
 saveSession(res,result.data);res.setHeader('Set-Cookie',[...res.getHeader('Set-Cookie'),transient('',0)]);
 // End the cross-site OAuth redirect chain before using Strict session cookies.
 res.setHeader('Content-Type','text/html; charset=utf-8');
 return res.status(200).send('<!doctype html><meta charset="utf-8"><meta name="referrer" content="no-referrer"><title>Signing in…</title><p>Signing in… <a href="/">Continue</a></p><script>location.replace("/")</script>');
}
