import {beginGoogle,completeGoogle} from '../server/googleLogin.js';
import {dashboardIdentity,noStore,sameOrigin,cookie,supabaseRequest,saveSession,clearSession} from '../server/auth.js';
export default async function handler(req,res){
 noStore(res);const send=(s,b)=>res.status(s).json(b);
 try{
 if(req.method==='GET'&&new URL(req.url,'https://tour.invalid').searchParams.get('action')==='google-callback')return await completeGoogle(req,res);
 if(req.method==='POST'&&req.body?.action==='google')return await beginGoogle(req,res);
 if(req.method==='GET'){
 let identity=await dashboardIdentity(req,{allowPending:true});
 if(!identity&&cookie(req,'__Host-dashboard-refresh')){
 const r=await supabaseRequest('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:cookie(req,'__Host-dashboard-refresh')}});
 if(r.ok&&r.data.access_token){identity=await dashboardIdentity({...req,headers:{...req.headers,cookie:'__Host-dashboard-access='+r.data.access_token}},{allowPending:true});if(identity)saveSession(res,r.data);}
 }
 if(!identity)clearSession(res);
 return identity?send(200,{identity}):send(401,{error:'Sign in with Google.'});
 }
 if(req.method==='DELETE'){
 if(!sameOrigin(req))return send(403,{error:'Request not allowed.'});
 const token=cookie(req,'__Host-dashboard-access');if(token)await supabaseRequest('/auth/v1/logout?scope=local',{method:'POST',token});clearSession(res);return send(200,{signedOut:true});
 }
 return send(405,{error:'Method not allowed.'});
 }catch{return send(503,{error:'Sign-in is temporarily unavailable.'});}
}
