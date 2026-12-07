import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const URL=Deno.env.get("SUPABASE_URL")||"", ANON=Deno.env.get("SUPABASE_ANON_KEY")||"", SERVICE=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"", KEY=Deno.env.get("XCLUSIVEPLUGS_API_KEY")||"";
const BASE="https://www.xclusiveplugs.com/api/v1";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json"};
const reply=(x:unknown,s=200)=>new Response(JSON.stringify(x),{status:s,headers:cors});
const err=(message:string,status=400)=>reply({error:message},status);
const db=createClient(URL,SERVICE,{auth:{persistSession:false}});
function listFrom(x:any):any[]{const a=x?.data?.categories??x?.categories??x?.data?.parent_categories??x?.parent_categories??x?.data?.items??x?.items??x?.data??x?.results??[];return Array.isArray(a)?a:[];}
function idOf(x:any){return String(x?.category_id??x?.id??x?._id??"");}
function categoryOf(x:any){const c=x?.category??x?.category_name??x?.type??x?.group??x?.parent_category??"";return String(typeof c==="object"?(c?.name??c?.title??c?.slug??""):c).trim().toLowerCase();}
function priceOf(x:any){for(const v of [x?.price,x?.unit_price,x?.unitPrice,x?.amount,x?.price_ngn,x?.selling_price]){const n=Number(v);if(Number.isFinite(n)&&n>=0)return n;}return 0;}
function titleOf(x:any){return String(x?.name??x?.title??x?.product_name??x?.label??"Mail product");}
async function api(path:string,method="GET",payload?:unknown){const response=await fetch(BASE+path,{method,headers:{Authorization:"Bearer "+KEY,Accept:"application/json","Content-Type":"application/json"},...(payload===undefined?{}:{body:JSON.stringify(payload)}),signal:AbortSignal.timeout(30000)});const raw=await response.text();let data:any=raw;try{data=JSON.parse(raw)}catch{}return {response,data,raw};}
async function userFrom(req:Request){const auth=req.headers.get("Authorization")||"";if(!auth)return null;const c=createClient(URL,ANON,{global:{headers:{Authorization:auth}},auth:{persistSession:false}});const {data,error}=await c.auth.getUser();return error||!data.user?null:{user:data.user,client:c};}
async function admin(user:any){const q=await db.from("admin_users").select("user_id").eq("user_id",user.id).maybeSingle();if(q.error)throw q.error;return !!q.data;}
async function catalog(includeDisabled=false){
 const parentResponse=await api("/logs/parent-categories");
 let parents:any[]=[];
 if(parentResponse.response.ok) parents=listFrom(parentResponse.data);
 else console.error("Xclusive Mail parent categories request failed",JSON.stringify({status:parentResponse.response.status,body:String(parentResponse.raw).slice(0,800)}));
 const mailParents=parents.filter((x:any)=>/^mails?$/i.test(String(x?.name??x?.title??x?.slug??"").trim()));
 let all:any[]=[];
 const baseResponse=await api("/logs/categories?per_page=100");
 if(!baseResponse.response.ok){
   console.error("Xclusive Mail provider /logs/categories failed",JSON.stringify({status:baseResponse.response.status,body:String(baseResponse.raw).slice(0,1200)}));
   throw new Error("Could not load Mail products from the provider (HTTP "+baseResponse.response.status+").");
 }
 all.push(...listFrom(baseResponse.data));
 for(const parent of mailParents){
   const pid=String(parent?.id??parent?.parent_category_id??"");
   if(!pid)continue;
   const filtered=await api("/logs/categories?per_page=100&parent_category_id="+encodeURIComponent(pid));
   if(filtered.response.ok){
     const rows=listFrom(filtered.data).map((x:any)=>({...x,parent_category:x?.parent_category??{id:parent.id,name:parent.name??"Mail"}}));
     all.push(...rows);
   }else{
     console.error("Xclusive Mail filtered categories request failed",JSON.stringify({parent_id:pid,status:filtered.response.status,body:String(filtered.raw).slice(0,800)}));
   }
 }
 const seen=new Map<string,any>();
 for(const x of all){const id=idOf(x);if(id)seen.set(id,x);}
 all=Array.from(seen.values());
 const mailParentIds=new Set(mailParents.map((x:any)=>String(x?.id??x?.parent_category_id??"")).filter(Boolean));
 const mail=all.filter((x:any)=>{
   const parentId=String(x?.parent_category?.id??x?.parent_category_id??"");
   return categoryOf(x)==="mail" ||
     /^mails?$/i.test(String(x?.name??"").trim()) ||
     /^mails?$/i.test(String(x?.parent_category?.name??"").trim()) ||
     (!!parentId&&mailParentIds.has(parentId));
 });
 console.log("Xclusive Mail catalogue discovery",JSON.stringify({parent_count:parents.length,mail_parent_count:mailParents.length,category_count:all.length,mail_product_count:mail.length,parent_names:parents.map((x:any)=>String(x?.name??x?.title??"")).slice(0,40)}));
 const ids=mail.map(idOf).filter(Boolean);
 const [p,s]=await Promise.all([ids.length?db.from("xclusive_mail_pricing").select("*").in("log_id",ids):Promise.resolve({data:[],error:null}),db.from("xclusive_mail_settings").select("*").eq("id",true).maybeSingle()]);
 if(p.error)throw p.error;if(s.error)throw s.error;
 const cfg=new Map((p.data||[]).map((x:any)=>[String(x.log_id),x]));
 const settings=s.data||{pricing_mode:"markup",global_markup:0,global_fixed_price:null};
 const products=mail.map((x:any)=>{
   const id=idOf(x),c=cfg.get(id)||{},base=priceOf(x),markup=Number(c.markup_percent??settings.global_markup??0);let price=base*(1+markup/100);
   // A saved per-product fixed price is honoured even when the global
   // default is markup. Explicit global fixed-all remains an override.
   if(settings.pricing_mode==="fixed_all"&&settings.global_fixed_price!==null)price=Number(settings.global_fixed_price);
   else if(c.custom_price!==null&&c.custom_price!==undefined)price=Number(c.custom_price);
   else price=base*(1+markup/100);
   return {id,name:titleOf(x),description:String(x?.description??""),provider_price:base,customer_price:Math.round(price*100)/100,markup_percent:markup,custom_price:c.custom_price??null,enabled:c.enabled!==false,available:x?.available!==false&&x?.is_available!==false&&x?.in_stock!==false&&Number(x?.available_quantity??1)>0,raw:x};
 }).filter((x:any)=>x.id&&(includeDisabled||x.enabled));
 return {products,settings};
}
Deno.serve(async(req)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return err("POST required.",405);
 if(!KEY)return err("Mail provider is not configured. Please contact support.",503);
 const session=await userFrom(req);if(!session)return err("Please sign in.",401);
 try{
 const body=await req.json().catch(()=>({})),action=String(body.action||"");
 if(action==="catalog"){const c=await catalog(false);return reply({ok:true,products:c.products.map(({raw,...p})=>p)});}
 if(action==="admin_catalog"||action==="save_settings"||action==="save_product"){
   if(!await admin(session.user))return err("Admin access required.",403);
   if(action==="admin_catalog"){const c=await catalog(true);return reply({ok:true,products:c.products.map(({raw,...p})=>p),settings:c.settings});}
   if(action==="save_settings"){
     const mode=["markup","fixed_all","per_product"].includes(body.pricing_mode)?body.pricing_mode:"markup";
     const markup=Number(body.global_markup||0),fixed=body.global_fixed_price===null||body.global_fixed_price===""?null:Number(body.global_fixed_price);
     if(!Number.isFinite(markup)||markup<0|| (mode==="fixed_all"&&(!Number.isFinite(fixed)||fixed<0)))return err("Enter valid pricing values.");
     const q=await db.from("xclusive_mail_settings").upsert({id:true,pricing_mode:mode,global_markup:markup,global_fixed_price:fixed,updated_at:new Date().toISOString()},{onConflict:"id"});if(q.error)throw q.error;return reply({ok:true});
   }
   if(action==="save_product"){
     const id=String(body.log_id||""),title=String(body.title||"Mail product"),markup=Number(body.markup_percent||0),custom=body.custom_price===null||body.custom_price===""?null:Number(body.custom_price);
     if(!id||!Number.isFinite(markup)||markup<0||(custom!==null&&(!Number.isFinite(custom)||custom<0)))return err("Enter valid product pricing.");
     const q=await db.from("xclusive_mail_pricing").upsert({log_id:id,title,provider_price:Number(body.provider_price||0),markup_percent:markup,custom_price:custom,enabled:body.enabled!==false,updated_at:new Date().toISOString()},{onConflict:"log_id"});if(q.error)throw q.error;return reply({ok:true});
   }
 }
 if(action==="buy"){
   const id=String(body.log_id||"");if(!id)return err("Select a Mail product.");
   const c=await catalog(false),product=c.products.find(x=>x.id===id);if(!product)return err("This Mail product is no longer available. Please refresh and choose another.");
   const quantity=1,total=product.customer_price;
   if(!Number.isFinite(total)||total<=0)return err("This product is temporarily unavailable.");
   const reference="XMAIL-"+crypto.randomUUID();
   const reserve=await session.client.rpc("reserve_xclusive_mail_purchase",{p_log_id:id,p_title:product.name,p_quantity:quantity,p_provider_unit_price:product.provider_price,p_customer_total:total,p_reference:reference});
   if(reserve.error){if(/insufficient/i.test(reserve.error.message||""))return reply({error:"Insufficient funds. Please fund your wallet.",code:"WALLET_INSUFFICIENT"});throw reserve.error;}
   if(!reserve.data?.ok)return err("Purchase could not be started. Please contact support.",500);
   let placed:any;
   try{placed=await api("/logs/orders","POST",{category_id:Number.isFinite(Number(id))?Number(id):id,quantity,idempotency_key:reference});}
   catch(e){await db.from("xclusive_mail_orders").update({status:"review_required",updated_at:new Date().toISOString()}).eq("wallet_reference",reference);return reply({ok:false,reviewRequired:true,message:"Your order is being verified. Please contact support before trying again."},202);}
   const providerData=placed.data?.data??placed.data;
   const bad=!placed.response.ok||providerData?.success===false||providerData?.status===false||!!providerData?.error;
   if(bad){
     const message=String(providerData?.message??providerData?.error?.message??providerData?.error??placed.raw??"");
     const low=/insufficient|not enough balance|low balance|out of funds/i.test(message);
     if(placed.response.status>=500){await db.from("xclusive_mail_orders").update({status:"review_required",provider_response:placed.data,updated_at:new Date().toISOString()}).eq("wallet_reference",reference);return reply({ok:false,reviewRequired:true,message:"Your order is being verified. Please contact support before trying again."},202);}
     const rollback=await db.rpc("finish_xclusive_mail_purchase",{p_reference:reference,p_success:false,p_note:low?"Provider balance unavailable":"Provider rejected order",p_response:placed.data});
     if(rollback.error)console.error("Mail purchase refund needs review",rollback.error.message);
     return reply({error:low?"Insufficient funds. Please contact support.":"Purchase could not be completed. Your wallet has been refunded.",code:low?"PROVIDER_INSUFFICIENT_FUNDS":"PURCHASE_FAILED",refunded:!rollback.error});
   }
   const orderId=String(providerData?.order_id??providerData?.orderId??providerData?.id??"");
   const credential=providerData?.credential??providerData?.credentials??providerData?.content??providerData?.log??providerData?.account??providerData;
   const content=typeof credential==="string"?credential:JSON.stringify(credential);
   const finish=await db.rpc("finish_xclusive_mail_purchase",{p_reference:reference,p_success:true,p_content:content,p_provider_order_id:orderId||null,p_response:placed.data});
   if(finish.error)console.error("Mail purchase completion update needs review",finish.error.message);
   return reply({ok:true,success:true,status:"completed",credential:credential,message:"Purchase successful."});
 }
 return err("Unknown action.");
 }catch(e){console.error("Xclusive Mail API error",e instanceof Error?e.message:e);return err("The Mail service is temporarily unavailable. Please try again or contact support.",503);}
});