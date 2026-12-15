import {dashboardIdentity,noStore,sameOrigin,cookie,supabaseRequest} from '../server/auth.js';
export default async function handler(req,res){
 noStore(res);const send=(s,b)=>res.status(s).json(b);
 try{
 const identity=await dashboardIdentity(req);if(!identity)return send(401,{error:'Personal access required.'});if(identity.role!=='admin')return send(403,{error:'Administrator access required.'});
 const token=cookie(req,'__Host-dashboard-access');
 if(req.method==='GET'){const r=await supabaseRequest('/rest/v1/rpc/partner_tours_admin_accounts',{method:'POST',token,body:{}});return r.ok?send(200,r.data):send(503,{error:'Unable to load accounts.'});}
 if(req.method!=='POST')return send(405,{error:'Method not allowed.'});if(!sameOrigin(req))return send(403,{error:'Request not allowed.'});if(!String(req.headers['content-type']||'').startsWith('application/json'))return send(415,{error:'JSON required.'});
 let b=req.body;try{if(typeof b==='string')b=JSON.parse(b);}catch{return send(400,{error:'Invalid request.'});}
 const email=String(b?.email||'').trim().toLowerCase();if(!/^[^@\s]+@assessfirst[.]com$/.test(email)||!['approved','rejected'].includes(b?.decision))return send(400,{error:'Choose an email and decision.'});
 const r=await supabaseRequest('/rest/v1/rpc/review_application_access',{method:'POST',token,body:{target_application:'partner_tours',target_email:email,decision:b.decision}});return r.ok?send(200,{updated:true}):send(400,{error:'Unable to change this access. The owner is protected.'});
 }catch{return send(503,{error:'Access administration unavailable.'});}
}
