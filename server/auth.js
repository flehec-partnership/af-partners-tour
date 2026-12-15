import {SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY} from '../src/authConfig.js';
const ACCESS='__Host-dashboard-access',REFRESH='__Host-dashboard-refresh';
export const noStore=res=>{res.setHeader('Cache-Control','private, no-store, max-age=0');res.setHeader('Vary','Cookie');res.setHeader('X-Content-Type-Options','nosniff');};
export const sameOrigin=req=>req.headers.origin===`https://${req.headers.host}`;
export const cookie=(req,name)=>String(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(name+'='))?.slice(name.length+1);
export async function supabaseRequest(path,{token,body,method='GET',fetchImpl=fetch}={}){
 const response=await fetchImpl(SUPABASE_URL+path,{method,headers:{apikey:SUPABASE_PUBLISHABLE_KEY,...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),cache:'no-store',signal:AbortSignal.timeout(15000)});
 let data;try{data=await response.json();}catch{data={};}return {ok:response.ok,status:response.status,data};
}
const credential=(name,value,maxAge)=>`${name}=${value}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;
export function saveSession(res,session){res.setHeader('Set-Cookie',[credential(ACCESS,session.access_token,Math.max(1,session.expires_in||3600)),credential(REFRESH,session.refresh_token,60*60*24*7)]);}
export function clearSession(res){res.setHeader('Set-Cookie',[credential(ACCESS,'',0),credential(REFRESH,'',0)]);}
async function verifiedAccount(req,{fetchImpl=fetch,allowPending=false}={}){
 const token=cookie(req,ACCESS);if(!token)return null;
 const result=await supabaseRequest('/auth/v1/user',{token,fetchImpl});
 const user=result.data;
 if(!result.ok||!user.id||!user.email_confirmed_at||user.is_anonymous)return null;
 // RLS also checks that the signed session still exists, and resolves current confirmed email.
 const membership=await supabaseRequest('/rest/v1/dashboard_memberships?select=display_name,role,psm,active,approval_state&email=eq.'+encodeURIComponent(user.email.toLowerCase())+'&limit=1',{token,fetchImpl});
 if(!membership.ok||!Array.isArray(membership.data)||membership.data.length!==1)return null;
 const access=membership.data[0];
 if(!['admin','finance','manager','psm'].includes(access.role))return null;
 if(access.role==='psm'&&access.psm!=null&&access.psm!==''&&!['Arthur','Valentin','Alina','Alessandro','Franz'].includes(access.psm))return null;
 if(!allowPending&&(!access.active||access.approval_state!=='approved'))return null;
 return {id:user.id,email:user.email,name:access.display_name,role:access.role,psm:access.psm||null,approved:access.active&&access.approval_state==='approved',approvalState:access.approval_state};
}

export async function dashboardIdentity(req,{fetchImpl=fetch,allowPending=false}={}){
 const identity=await verifiedAccount(req,{fetchImpl,allowPending:true});if(!identity)return null;
 if(identity.role==='admin'&&identity.email==='flehec@assessfirst.com')return identity;
 const r=await supabaseRequest('/rest/v1/rpc/request_application_access',{method:'POST',token:cookie(req,'__Host-dashboard-access'),fetchImpl,body:{target_application:'partner_tours'}});
 if(!r.ok||!r.data?.approval_state)return null;
 const view={...identity,role:'viewer',psm:null,approved:r.data.approval_state==='approved',approvalState:r.data.approval_state};
 return allowPending||view.approved?view:null;
}
