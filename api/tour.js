import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {dashboardIdentity,noStore,cookie} from '../server/auth.js';
import {adminPage} from '../server/adminPage.js';
import {loginPage} from '../server/loginPage.js';
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.ico':'image/x-icon','.woff2':'font/woff2'};
export default async function handler(req,res){
 noStore(res);if(!['GET','HEAD'].includes(req.method))return res.status(405).send('Method not allowed');
 try{
 let path=String(req.query?.path||'');try{path=decodeURIComponent(path);}catch{return res.status(400).send('Invalid path');}
 if(path.split('/').includes('..')||path.includes('\\'))return res.status(400).send('Invalid path');
 const identity=await dashboardIdentity(req,{allowPending:true});
 if(!identity?.approved){
 if(path&&path!=='index.html'&&path!=='admin')return res.status(401).send('Personal access required.');
 // Renew sessions through the session endpoint before returning to the protected document.
 if(!identity&&cookie(req,'__Host-dashboard-refresh'))return res.status(200).setHeader('Content-Type','text/html; charset=utf-8').send('<!doctype html><meta charset="utf-8"><p>Checking your account…</p><script>fetch("/api/session").then(r=>r.ok?location.replace("/"):location.replace("/?signed_out=1"))</script>');
 res.setHeader('Content-Type','text/html; charset=utf-8');return res.status(200).send(loginPage(identity,new URL(req.url,'https://tour.invalid').searchParams.has('auth_error')));
 }
 if(path==='admin'){if(identity.role!=='admin')return res.status(403).send('Administrator access required.');res.setHeader('Content-Type','text/html; charset=utf-8');return res.status(200).send(adminPage());}
 const root=resolve(process.cwd(),'dist'),file=resolve(root,path||'index.html');
 if(!file.startsWith(root+sep)||!MIME[extname(file)])return res.status(404).send('Not found');
 const body=await readFile(file);res.setHeader('Content-Type',MIME[extname(file)]);const output=extname(file)==='.html'?body.toString().replace('</body>',`<aside style="position:fixed;bottom:12px;left:12px;z-index:99999;background:white;padding:10px;border:1px solid #DDD6FE;border-radius:10px;font:13px Arial;color:#202022">${identity.role==='admin'?'<a href="/admin">Admin · Access <span id="admin-pending" hidden role="status" aria-live="polite" style="margin-left:6px;min-width:18px;padding:3px 6px;border-radius:999px;background:#DC2626;color:white;font:700 12px Arial;text-align:center;vertical-align:middle"></span></a> · ':''}<button onclick="fetch('/api/session',{method:'DELETE'}).then(()=>location.replace('/'))">Sign out</button></aside>${identity.role==='admin'?'<script>async function refreshAccessBadge(){try{const r=await fetch("/api/admin",{cache:"no-store"});if(!r.ok)return;const b=await r.json();const count=(b.accounts||[]).filter(a=>a.approval_state==="pending").length;const badge=document.getElementById("admin-pending");badge.textContent=String(count);badge.hidden=count===0;badge.setAttribute("aria-label",count+" pending access request"+(count===1?"":"s"));}catch{}}refreshAccessBadge();setInterval(refreshAccessBadge,60000);document.addEventListener("visibilitychange",()=>{if(!document.hidden)refreshAccessBadge();});</script>':''}</body>`):body;return res.status(200).send(req.method==='HEAD'?'':output);
 }catch{return res.status(503).send('Partner Programs is temporarily unavailable. Please try again.');}
}
