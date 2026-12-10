/* Shared Delight Vendor Logs branding — use the original DV asset. */
(function(){
  const logoPath = "assets/dv-logo.png";
  window.SITE_BRANDING = { name: "Delight Vendor Logs", logo: logoPath };
  function applyBranding(){
    document.querySelectorAll("link[rel~='icon'],link[rel='apple-touch-icon']").forEach(function(link){link.href=logoPath;});
    if(!document.querySelector("link[rel~='icon']")){
      const icon=document.createElement("link");icon.rel="icon";icon.type="image/png";icon.href=logoPath;document.head.appendChild(icon);
    }
    document.querySelectorAll("[data-brand-logo]").forEach(function(img){img.src=logoPath;img.alt="Delight Vendor Logs logo";});
    document.querySelectorAll("[data-brand-name]").forEach(function(el){el.textContent=window.SITE_BRANDING.name;});
    document.querySelectorAll("h1,h2,.brand-name").forEach(function(el){
      const label=(el.textContent||"").trim();
      if(!/^(Delight Vendor Logs|Delight Vendor Logs\s*[—-].*)$/i.test(label)) return;
      if(el.querySelector("img")) return;
      const img=document.createElement("img");img.src=logoPath;img.alt="";img.setAttribute("data-auto-brand-logo","true");
      img.style.cssText="width:1.45em;height:1.45em;object-fit:contain;vertical-align:middle;margin-right:.45em;display:inline-block";
      el.insertBefore(img,el.firstChild);
    });
  }


  function setupCustomerNavigation(){
    const path=(location.pathname.split("/").pop()||"dashboard.html").toLowerCase();
    if(/^(index|login|register|forgot-password|admin|admin_|admin-|delete-users|view-user)/.test(path))return;
    const activeMap={
      "dashboard.html":"dashboard",
      "virtualnumber.html":"number",
      "categories.html":"log","sociallogs.html":"log","products.html":"log","services.html":"log","gmail.html":"log",
      "purchases.html":"order","transactions.html":"order","pending.html":"order",
      "profile.html":"profile"
    };
    const active=activeMap[path]||"";
    const items=[
      {key:"dashboard",label:"Dashboard",href:"dashboard.html",svg:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>'},
      {key:"number",label:"Number",href:"virtualnumber.html",svg:'<rect x="6" y="2.5" width="12" height="19" rx="2"/><path d="M10 5h4M10 18h4"/>'},
      {key:"log",label:"Log",href:"categories.html",svg:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>'},
      {key:"order",label:"Order",href:"purchases.html",svg:'<path d="M3 4h2l2.2 11.2a2 2 0 0 0 2 1.6h8.9a2 2 0 0 0 1.9-1.5L22 8H6"/><circle cx="10" cy="20" r="1"/><circle cx="18" cy="20" r="1"/>'},
      {key:"profile",label:"Profile",href:"profile.html",svg:'<circle cx="12" cy="8" r="3.5"/><path d="M5 21a7 7 0 0 1 14 0"/>'}
    ];
    let nav=document.querySelector(".dv-bottom-nav");
    if(!nav){nav=document.createElement("nav");nav.className="dv-bottom-nav";nav.setAttribute("aria-label","Main navigation");document.body.appendChild(nav);}
    nav.innerHTML=items.map(item=>'<a class="dv-bottom-nav-item'+(active===item.key?' is-active':'')+'" href="'+item.href+'"'+(active===item.key?' aria-current="page"':'')+'><svg viewBox="0 0 24 24" aria-hidden="true">'+item.svg+'</svg><span>'+item.label+'</span></a>').join("");
    document.querySelectorAll(".dv-bottom-nav").forEach((el,index)=>{if(index>0)el.remove()});
    if(!document.getElementById("dv-customer-nav-style")){
      const style=document.createElement("style");style.id="dv-customer-nav-style";
      style.textContent='.dv-bottom-nav{position:fixed!important;z-index:999!important;left:50%!important;bottom:0!important;transform:translateX(-50%)!important;width:100%!important;max-width:760px!important;display:grid!important;grid-template-columns:repeat(5,minmax(0,1fr))!important;gap:4px!important;padding:8px 10px calc(8px + env(safe-area-inset-bottom))!important;background:rgba(15,16,22,.97)!important;border-top:1px solid #57451f!important;box-shadow:0 -10px 30px #0008!important;backdrop-filter:blur(16px)!important;-webkit-backdrop-filter:blur(16px)!important}.dv-bottom-nav-item{min-width:0!important;min-height:48px!important;display:flex!important;flex-direction:column!important;align-items:center!important;justify-content:center!important;gap:4px!important;border-radius:11px!important;color:#aaa394!important;text-decoration:none!important;font-size:10px!important;font-weight:750!important;line-height:1.1!important}.dv-bottom-nav-item svg{width:20px!important;height:20px!important;fill:none!important;stroke:currentColor!important;stroke-width:1.7!important;stroke-linecap:round!important;stroke-linejoin:round!important}.dv-bottom-nav-item.is-active{color:#e5bd52!important;background:#e5bd5212!important}body{padding-bottom:calc(76px + env(safe-area-inset-bottom))!important}@media(min-width:761px){.dv-bottom-nav{bottom:14px!important;width:min(calc(100% - 32px),560px)!important;border:1px solid #57451f!important;border-radius:18px!important}body{padding-bottom:105px!important}}';
      document.head.appendChild(style);
    }
  }

  function setupNotificationBadge(){
    const bell=document.querySelector(".notification-btn");
    if(!bell||!window.supabase||bell.querySelector(".notification-badge"))return;
    const badge=document.createElement("span");badge.className="notification-badge";badge.style.cssText="position:absolute;top:-7px;right:-7px;min-width:20px;height:20px;padding:0 5px;display:none;align-items:center;justify-content:center;border-radius:12px;background:#e53935;color:#fff;border:2px solid #080808;font:800 11px Arial";bell.style.position="relative";bell.appendChild(badge);
    const sb=window.supabase.createClient("https://hkfhehbhmucymusaytoe.supabase.co","sb_publishable_O-aPnRtG3EZ6-Lwo8_sRuw_ZQqSQSF_");
    async function refresh(){try{const s=await sb.auth.getSession();if(!s.data.session)return;const r=await sb.functions.invoke("delight-notifications",{body:{action:"list"}});if(r.error||!r.data||r.data.error)return;const count=(r.data.notifications||[]).filter(n=>!n.read_at).length;badge.textContent=count>99?"99+":String(count);badge.style.display=count?"flex":"none";bell.setAttribute("aria-label",count+" unread notifications");}catch(e){}}refresh();window.setInterval(refresh,30000);
  }
  if(document.readyState==="loading"){document.addEventListener("DOMContentLoaded",applyBranding);document.addEventListener("DOMContentLoaded",setupNotificationBadge);document.addEventListener("DOMContentLoaded",setupCustomerNavigation);}else{applyBranding();setupNotificationBadge();setupCustomerNavigation();}
})();