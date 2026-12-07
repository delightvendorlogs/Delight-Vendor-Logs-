import {createClient} from "https://esm.sh/@supabase/supabase-js@2.49.1";
import {Webhook} from "npm:svix@1.76.1";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"content-type,svix-id,svix-timestamp,svix-signature","Access-Control-Allow-Methods":"POST, OPTIONS"};
const url=Deno.env.get("SUPABASE_URL")||"",service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"",key=Deno.env.get("RESEND_API_KEY")||"",secret=Deno.env.get("RESEND_WEBHOOK_SECRET")||"";
const db=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
const json=(x:unknown,s=200)=>new Response(JSON.stringify(x),{status:s,headers:{...cors,"Content-Type":"application/json"}});
const emailOf=(v:string)=>{const m=String(v||"").match(/<([^>]+)>/);return(m?m[1]:String(v||"")).trim().toLowerCase()};
const norm=(v:string)=>String(v||"").replace(/^(\s*(re|fw|fwd)\s*:\s*)+/i,"").trim().toLowerCase();
const esc=(v:unknown)=>String(v??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
async function alertAdmin(customer:string,name:string,subject:string,preview:string){
 const to=Deno.env.get("ADMIN_NOTIFICATION_EMAIL")||"delightvendorlogs@gmail.com",from=Deno.env.get("RESEND_FROM_EMAIL")||"Delight Vendor Logs <updates@delightvendorlog.com>",token=Deno.env.get("TELEGRAM_BOT_TOKEN")||"",chat=Deno.env.get("TELEGRAM_CHAT_ID")||"";
 let emailSent=false,telegramSent=false,emailError="",telegramError="";
 if(key){try{const r=await fetch("https://api.resend.com/emails",{method:"POST",headers:{"Authorization":"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify({from,to:[to],subject:"Customer email reply — DVL",html:"<h2>New customer email reply</h2><p><b>Customer:</b> "+esc(name)+"</p><p><b>Email:</b> "+esc(customer)+"</p><p><b>Subject:</b> "+esc(subject)+"</p><p><b>Message:</b><br>"+esc(preview)+"</p><p><a href='https://delightvendorlog.com/email-centre.html'>Open Admin Email Centre</a></p>"})});emailSent=r.ok;if(!r.ok)emailError=(await r.text()).slice(0,350)}catch(e){emailError=String(e)}}else emailError="RESEND_API_KEY missing";
 if(token&&chat){try{const r=await fetch("https://api.telegram.org/bot"+token+"/sendMessage",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({chat_id:chat,text:"📩 New DVL customer email reply\nCustomer: "+name+"\nEmail: "+customer+"\nSubject: "+subject+"\nMessage: "+preview.slice(0,650)+"\n\nhttps://delightvendorlog.com/email-centre.html",disable_web_page_preview:true})});const j=await r.json().catch(()=>({}));telegramSent=r.ok&&j.ok===true;if(!telegramSent)telegramError=String(j.description||"Telegram send failed")}catch(e){telegramError=String(e)}}else telegramError="Telegram bot token/chat ID missing";
 return {emailSent,telegramSent,emailError,telegramError};
}
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});if(req.method!=="POST")return json({error:"POST only"},405);
 try{
  if(!secret)throw new Error("RESEND_WEBHOOK_SECRET is not configured.");
  if(!key)throw new Error("RESEND_API_KEY is not configured.");
  const raw=await req.text(),event:any=new Webhook(secret).verify(raw,{"svix-id":req.headers.get("svix-id")||"","svix-timestamp":req.headers.get("svix-timestamp")||"","svix-signature":req.headers.get("svix-signature")||""}),data=event.data||{};
  if(event.type==="email.received"){
   const id=String(data.email_id||"");if(!id)throw new Error("Missing email_id");
   const dup=await db.from("email_thread_messages").select("id").eq("provider_email_id",id).maybeSingle();if(dup.error)throw dup.error;if(dup.data)return json({received:true,duplicate:true});
   const response=await fetch("https://api.resend.com/emails/receiving/"+encodeURIComponent(id),{headers:{"Authorization":"Bearer "+key}});
   const detail:any=await response.json().catch(()=>({}));if(!response.ok)throw new Error(detail.message||"Resend receiving API could not return the message body.");
   const customer=emailOf(detail.from||data.from||"");if(!customer.includes("@"))throw new Error("Missing sender email address");
   const subject=String(detail.subject||data.subject||"(No subject)");
   const pr=await db.from("profiles").select("id,full_name,email").ilike("email",customer).limit(1);if(pr.error)throw pr.error;const profile=pr.data?.[0]||null;
   const tr=await db.from("email_threads").select("id,subject").eq("customer_email",customer).order("last_message_at",{ascending:false}).limit(50);if(tr.error)throw tr.error;
   let thread=(tr.data||[]).find((x:any)=>norm(x.subject)===norm(subject));
   if(!thread){const ins=await db.from("email_threads").insert({customer_user_id:profile?.id||null,customer_email:customer,customer_name:profile?.full_name||null,subject,status:"open",last_message_at:new Date().toISOString()}).select("id").single();if(ins.error)throw ins.error;thread=ins.data;}
   const body=await db.from("email_thread_messages").insert({thread_id:thread.id,direction:"incoming",from_email:customer,to_email:Array.isArray(detail.to)?detail.to.join(", "):String(detail.to||data.to||""),subject,html_body:detail.html||null,text_body:detail.text||null,provider_email_id:id,raw_payload:event});if(body.error)throw body.error;
   const upd=await db.from("email_threads").update({last_message_at:new Date().toISOString(),status:"open"}).eq("id",thread.id);if(upd.error)throw upd.error;
   const preview=String(detail.text||String(detail.html||"").replace(/<[^>]*>/g," ").replace(/\s+/g," ").trim()||"(No text preview)").slice(0,850);
   const alerts=await alertAdmin(customer,profile?.full_name||customer,subject,preview);
   return json({received:true,thread_id:thread.id,alerts});
  }
  if(["email.sent","email.delivered","email.bounced","email.failed"].includes(event.type)){const id=data.email_id;if(id){const status=event.type==="email.delivered"?"delivered":event.type==="email.bounced"?"bounced":event.type==="email.failed"?"failed":"sent";const r=await db.from("email_messages").update({status,error:data.reason||data.bounce?.message||null}).eq("provider_email_id",id);if(r.error)throw r.error;}}
  return json({received:true,ignored:true});
 }catch(e){console.error("Inbound email handler failed",e);return json({error:String((e as any)?.message||e)},400)}
});