import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
const cors = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const json = (body,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
const supabaseUrl=Deno.env.get("SUPABASE_URL")!;
const anonKey=Deno.env.get("SUPABASE_ANON_KEY")!;
const serviceKey=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const resendKey=Deno.env.get("RESEND_API_KEY")!;
const fromEmail=Deno.env.get("RESEND_FROM_EMAIL") || "Delight Vendor Logs <updates@delightvendorlog.com>";
const replyTo="delightvendorlogs@gmail.com";
const adminMode="admin_users";
const adminRole="admin";
const svc=createClient(supabaseUrl,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});
function wrapHtml(content:string){
 const brand="Delight Vendor Logs";
 const logo="https://delightvendorlog.com/assets/dv-logo.png";
 return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+brand+'</title></head><body style="margin:0;padding:0;background:#f3f1eb;font-family:Arial,Helvetica,sans-serif;color:#222"><div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">An update from '+brand+'</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f3f1eb;padding:28px 12px"><tr><td align="center"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:640px;background:#ffffff;border:1px solid #e7dfc9;border-radius:14px;overflow:hidden"><tr><td style="background:#090909;padding:24px 28px;border-bottom:4px solid #d8b84e"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td style="vertical-align:middle;padding-right:14px"><img src="'+logo+'" width="54" alt="'+brand+' logo" style="display:block;width:54px;max-width:54px;height:auto;border:0"></td><td style="vertical-align:middle"><div style="font-size:19px;line-height:1.3;font-weight:800;color:#f1d77d">'+brand+'</div><div style="font-size:11px;letter-spacing:2px;color:#d5c28b;margin-top:4px">OFFICIAL CUSTOMER UPDATE</div></td></tr></table></td></tr><tr><td style="padding:32px 28px 36px;font-size:15px;line-height:1.75;color:#292929;overflow-wrap:anywhere">'+content+'</td></tr><tr><td style="background:#111111;padding:22px 28px;color:#d9cca4;font-size:12px;line-height:1.7"><strong style="color:#f1d77d">'+brand+'</strong><br>You are receiving this message because you have an account or relationship with '+brand+'.<br>Need help? Use any of these support channels:<br><a href="mailto:delightvendorlogs@gmail.com" style="color:#f1d77d;text-decoration:underline">Gmail: delightvendorlogs@gmail.com</a><br><a href="https://wa.me/2347015908401" style="color:#f1d77d;text-decoration:underline">WhatsApp Support: +234 701 590 8401</a><br><a href="https://t.me/DelightVendorLogsSupportBot" style="color:#f1d77d;text-decoration:underline">Telegram Support: @DelightVendorLogsSupportBot</a><br><span style="color:#9c9278">© '+new Date().getUTCFullYear()+' '+brand+'. All rights reserved.</span></td></tr></table><div style="font-size:11px;color:#8b867a;padding:14px 4px">This is an official message from '+brand+'.</div></td></tr></table></body></html>';
}
async function requireAdmin(req:Request){
 const auth=req.headers.get("Authorization")||"";
 const token=auth.replace(/^Bearer\s+/i,"");
 if(!token) throw new Error("Please sign in again.");
 const userClient=createClient(supabaseUrl,anonKey,{global:{headers:{Authorization:"Bearer "+token}},auth:{persistSession:false,autoRefreshToken:false}});
 const {data,error}=await userClient.auth.getUser(token);
 if(error||!data.user) throw new Error("Your admin session could not be verified.");
 let allowed=false;
 if(adminMode==="admin_users"){
  const {data:row,error:e}=await svc.from("admin_users").select("user_id").eq("user_id",data.user.id).maybeSingle();
  if(e) throw e; allowed=!!row;
 }else{
  const {data:row,error:e}=await svc.from("user_roles").select("user_id").eq("user_id",data.user.id).eq("role",adminRole).maybeSingle();
  if(e) throw e; allowed=!!row;
 }
 if(!allowed) throw new Error("Admin access required.");
 return data.user;
}
function cleanEmail(raw:string){const m=String(raw||"").match(/<([^>]+)>/);return (m?m[1]:raw).trim().toLowerCase();}
async function sendOne(to:string,subject:string,html:string){
 const response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{"Authorization":"Bearer "+resendKey,"Content-Type":"application/json"},body:JSON.stringify({from:fromEmail,to:[to],subject,html:wrapHtml(html),reply_to:replyTo})});
 const payload=await response.json().catch(()=>({}));
 if(!response.ok) throw new Error(payload.message||payload.error||"Resend could not accept this email.");
 return payload;
}
Deno.serve(async(req)=>{
 if(req.method==="OPTIONS") return new Response("ok",{headers:cors});
 if(req.method!=="POST") return json({error:"Method not allowed"},405);
 try{
  const user=await requireAdmin(req);
  const body=await req.json();
  const action=body.action;
  if(action==="users"){
   const nameCol=adminMode==="admin_users"?"full_name":"display_name";
   const {data,error}=await svc.from("profiles").select("id,email,"+nameCol).not("email","is",null).order("created_at",{ascending:false}).limit(5000);
   if(error) throw error;
   return json({users:(data||[]).filter((x:any)=>String(x.email||"").includes("@")).map((x:any)=>({id:x.id,email:x.email,name:x[nameCol]||""}))});
  }
  if(action==="history"){
   const {data,error}=await svc.from("email_messages").select("id,campaign_id,recipient_email,recipient_name,subject,status,error,sent_at,created_at").order("created_at",{ascending:false}).limit(250);
   if(error) throw error; return json({messages:data||[]});
  }
  if(action==="threads"){
   const {data,error}=await svc.from("email_threads").select("id,customer_user_id,customer_email,customer_name,subject,status,last_message_at").order("last_message_at",{ascending:false}).limit(200);
   if(error) throw error; return json({threads:data||[]});
  }
  if(action==="thread_messages"){
   const {data,error}=await svc.from("email_thread_messages").select("id,direction,from_email,to_email,subject,html_body,text_body,created_at").eq("thread_id",body.thread_id).order("created_at",{ascending:true}).limit(300);
   if(error) throw error; return json({messages:data||[]});
  }
  if(action==="send"){
   if(!resendKey) throw new Error("RESEND_API_KEY is not configured in this Supabase project.");
   const subject=String(body.subject||"").trim(), html=String(body.html||"").trim();
   if(!subject||!html) throw new Error("Enter an email subject and message.");
   const audience=body.audience==="all"?"all":"selected";
   const ids=Array.isArray(body.user_ids)?body.user_ids.filter((x:any)=>typeof x==="string"):[];
   const nameCol=adminMode==="admin_users"?"full_name":"display_name";
   let query=svc.from("profiles").select("id,email,"+nameCol).not("email","is",null);
   if(audience!=="all"){if(!ids.length) throw new Error("Select at least one customer.");query=query.in("id",ids);}
   const {data:rows,error:ue}=await query.limit(5000); if(ue) throw ue;
   const recipients=(rows||[]).filter((x:any)=>String(x.email||"").includes("@"));
   if(!recipients.length) throw new Error("No customers with email addresses were found.");
   const {data:campaign,error:ce}=await svc.from("email_campaigns").insert({subject,body_html:html,audience_type:audience==="all"?"all":recipients.length===1?"single":"selected",recipient_count:recipients.length,created_by:user.id}).select("id").single();
   if(ce) throw ce;
   let sent=0,failed=0;
   for(let i=0;i<recipients.length;i+=5){
    const batch=recipients.slice(i,i+5);
    await Promise.all(batch.map(async(row:any)=>{
     let status="sent",providerId=null,errorText=null,sentAt=new Date().toISOString();
     try{const result=await sendOne(row.email,subject,html);providerId=result.id||null;sent++;}
     catch(e){status="failed";errorText=String(e?.message||e);failed++;sentAt=null;}
     await svc.from("email_messages").insert({campaign_id:campaign.id,recipient_user_id:row.id,recipient_email:row.email,recipient_name:row[nameCol]||null,subject,status,provider_email_id:providerId,error:errorText,sent_at:sentAt});
    }));
   }
   await svc.from("email_campaigns").update({sent_count:sent,failed_count:failed}).eq("id",campaign.id);
   return json({ok:true,campaign_id:campaign.id,total:recipients.length,sent,failed});
  }
  if(action==="reply"){
   if(!resendKey) throw new Error("RESEND_API_KEY is not configured in this Supabase project.");
   const threadId=String(body.thread_id||""), html=String(body.html||"").trim();
   if(!threadId||!html) throw new Error("Choose a conversation and enter your reply.");
   const {data:thread,error:te}=await svc.from("email_threads").select("*").eq("id",threadId).single();
   if(te||!thread) throw new Error("Email conversation not found.");
   const subject=String(thread.subject||"").match(/^re:/i)?thread.subject:"Re: "+thread.subject;
   const result=await sendOne(thread.customer_email,subject,html);
   await svc.from("email_thread_messages").insert({thread_id:threadId,direction:"outgoing",from_email:fromEmail,to_email:thread.customer_email,subject,html_body:html,provider_email_id:result.id||null,raw_payload:{}});
   await svc.from("email_threads").update({last_message_at:new Date().toISOString(),status:"open"}).eq("id",threadId);
   return json({ok:true});
  }
  return json({error:"Unknown action"},400);
 }catch(e){return json({error:String(e?.message||e)},400);}
});