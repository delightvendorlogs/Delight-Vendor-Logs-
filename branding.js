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
      "wallet.html":"wallet",
      "transactions.html":"transactions",
      "purchases.html":"purchases","pending.html":"purchases",
      "virtualnumber.html":"numbers",
      "categories.html":"logs","sociallogs.html":"logs","products.html":"logs","services.html":"logs","gmail.html":"logs",
      "boosting.html":"boosting",
      "profile.html":"profile",
      "notification.html":"notifications",
      "support-chat.html":"support","refer.html":"refer",
      "about.html":"about","faq.html":"faq","terms.html":"terms","privacy.html":"privacy","refund-policy.html":"refund"
    };
    const active=activeMap[path]||"";
    const bottomActive=({dashboard:"dashboard",numbers:"number",logs:"log",boosting:"log",purchases:"order",transactions:"order",profile:"profile",wallet:"profile"})[active]||"";
    const bottomItems=[
      {key:"dashboard",label:"Dashboard",href:"dashboard.html",svg:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>'},
      {key:"number",label:"Number",href:"virtualnumber.html",svg:'<rect x="6" y="2.5" width="12" height="19" rx="2"/><path d="M10 5h4M10 18h4"/>'},
      {key:"log",label:"Log",href:"categories.html",svg:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>'},
      {key:"order",label:"Order",href:"purchases.html",svg:'<path d="M3 4h2l2.2 11.2a2 2 0 0 0 2 1.6h8.9a2 2 0 0 0 1.9-1.5L22 8H6"/><circle cx="10" cy="20" r="1"/><circle cx="18" cy="20" r="1"/>'},
      {key:"profile",label:"Profile",href:"profile.html",svg:'<circle cx="12" cy="8" r="3.5"/><path d="M5 21a7 7 0 0 1 14 0"/>'}
    ];
    let nav=document.querySelector(".dv-bottom-nav");
    if(!nav){nav=document.createElement("nav");nav.className="dv-bottom-nav";nav.setAttribute("aria-label","Main navigation");document.body.appendChild(nav);}
    nav.innerHTML=bottomItems.map(item=>'<a class="dv-bottom-nav-item'+(bottomActive===item.key?' is-active':'')+'" href="'+item.href+'"'+(bottomActive===item.key?' aria-current="page"':'')+'><svg viewBox="0 0 24 24" aria-hidden="true">'+item.svg+'</svg><span>'+item.label+'</span></a>').join("");
    document.querySelectorAll(".dv-bottom-nav").forEach((el,index)=>{if(index>0)el.remove()});

    const menuItems=[
      {group:"WALLET & ACTIVITY",items:[
        {key:"wallet",label:"Fund Wallet",href:"wallet.html",icon:"◈"},
        {key:"transactions",label:"Transactions",href:"transactions.html",icon:"▤"},
        {key:"purchases",label:"My Purchases",href:"purchases.html",icon:"▣"}
      ]},
      {group:"SERVICES",items:[
        {key:"logs",label:"Logs",href:"categories.html",icon:"▦"},
        {key:"numbers",label:"Virtual Numbers",href:"virtualnumber.html",icon:"☎"},
        {key:"boosting",label:"Boosting",href:"boosting.html",icon:"↗"},
        {key:"flight",label:"Flight Ticket",href:"#",icon:"✈",pending:true},
        {key:"tracking",label:"Tracking ID",href:"#",icon:"⌖",pending:true},
        {key:"ai",label:"AI Studio",href:"#",icon:"✧",pending:true}
      ]},
      {group:"ACCOUNT & SUPPORT",items:[
        {key:"profile",label:"Profile",href:"profile.html",icon:"♙"},
        {key:"refer",label:"Refer & Earn",href:"refer.html",icon:"♧"},
        {key:"notifications",label:"Notifications",href:"notification.html",icon:"♢"},
        {key:"support",label:"Contact Support",href:"support-chat.html",icon:"✉"}
      ]}
    ];
    let panel=document.getElementById("menu"),overlay=document.getElementById("overlay");
    const existingDashboardMenu=!!panel;
    if(!panel){
      overlay=document.createElement("div");overlay.id="dv-global-menu-overlay";overlay.className="dv-global-menu-overlay";
      panel=document.createElement("aside");panel.id="dv-global-menu";panel.className="dv-global-menu";panel.setAttribute("aria-label","Customer menu");
      document.body.append(overlay,panel);
    } else {
      // Add a Dashboard shortcut at the very top of the existing dashboard menu.
      const head=panel.querySelector(".menu-head");
      if(head&&!panel.querySelector('[data-menu-key="dashboard"]')){
        const link=document.createElement("a");link.className="menu-item dv-menu-dashboard";link.href="dashboard.html";link.dataset.menuKey="dashboard";link.innerHTML='<span class="menu-item-icon">⌂</span> Dashboard';
        head.insertAdjacentElement("afterend",link);
      }
    }
    const close=()=>{
      panel.classList.remove("open");
      if(overlay)overlay.classList.remove("open");
      document.body.classList.remove("dv-menu-open");
    };
    const open=()=>{
      panel.classList.add("open");
      if(overlay)overlay.classList.add("open");
      document.body.classList.add("dv-menu-open");
    };
    if(!existingDashboardMenu){
      const renderGroups=menuItems.map(group=>'<section class="dv-global-menu-group"><div class="dv-global-menu-title">'+group.group+'</div>'+group.items.map(item=>'<a class="dv-global-menu-item'+(active===item.key?' is-active':'')+'" data-menu-key="'+item.key+'" href="'+item.href+'"'+(item.pending?' data-pending-service="'+item.label+'"':'')+(active===item.key?' aria-current="page"':'')+'><span class="dv-global-menu-icon">'+item.icon+'</span><span>'+item.label+'</span><b>›</b></a>').join("")+'</section>').join("");
      panel.innerHTML='<div class="dv-global-menu-head"><strong>Your Menu</strong><button type="button" class="dv-global-menu-close" aria-label="Close menu">✕</button></div><a class="dv-global-menu-item'+(active==="dashboard"?' is-active':'')+'" data-menu-key="dashboard" href="dashboard.html"><span class="dv-global-menu-icon">⌂</span><span>Dashboard</span><b>›</b></a>'+renderGroups+'<button type="button" class="dv-global-menu-signout"><span class="dv-global-menu-icon">⇥</span><span>Sign Out</span></button>';
      panel.querySelector(".dv-global-menu-close").addEventListener("click",close);
      panel.querySelector(".dv-global-menu-signout").addEventListener("click",async()=>{
        try{
          if(window.supabase&&typeof window.supabase.createClient==="function"){
            const client=window.supabase.createClient("https://hkfhehbhmucymusaytoe.supabase.co","sb_publishable_O-aPnRtG3EZ6-Lwo8_sRuw_ZQqSQSF_");
            await client.auth.signOut();
          }
        }catch(e){}
        location.href="login.html";
      });
      panel.querySelectorAll("[data-pending-service]").forEach(el=>el.addEventListener("click",e=>{
        e.preventDefault();close();
        let note=document.getElementById("dvServicePendingNotice");
        if(!note){note=document.createElement("div");note.id="dvServicePendingNotice";note.className="dv-service-pending-notice";document.body.appendChild(note);}
        note.textContent=el.dataset.pendingService+" will be connected when its service setup is added.";
        note.hidden=false;note.scrollIntoView({behavior:"smooth",block:"center"});
      }));
      overlay.addEventListener("click",close);
      const trigger=document.createElement("button");trigger.type="button";trigger.className="dv-global-menu-trigger";trigger.setAttribute("aria-label","Open menu");trigger.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>';trigger.addEventListener("click",open);document.body.appendChild(trigger);
    } else {
      // Highlight the current dashboard-menu destination.
      panel.querySelectorAll("[data-menu-key]").forEach(el=>el.classList.toggle("is-active",el.dataset.menuKey===active));
      panel.querySelectorAll(".dv-menu-group .menu-item").forEach(el=>{
        const href=(el.getAttribute("href")||"").split("/").pop();
        const map={"wallet.html":"wallet","transactions.html":"transactions","purchases.html":"purchases","categories.html":"logs","virtualnumber.html":"numbers","boosting.html":"boosting","profile.html":"profile","refer.html":"refer","notification.html":"notifications","support-chat.html":"support"};
        const key=map[href];el.classList.toggle("is-active",!!key&&key===active);
      });
    }
    if(!document.getElementById("dv-universal-navigation-style")){
      const style=document.createElement("style");style.id="dv-universal-navigation-style";
      style.textContent=`
      .dv-bottom-nav{position:fixed!important;z-index:1200!important;left:50%!important;bottom:0!important;transform:translateX(-50%)!important;width:100%!important;max-width:760px!important;display:grid!important;grid-template-columns:repeat(5,minmax(0,1fr))!important;gap:4px!important;padding:8px 10px calc(8px + env(safe-area-inset-bottom))!important;background:rgba(15,16,22,.98)!important;border-top:1px solid #57451f!important;box-shadow:0 -10px 30px #0008!important;backdrop-filter:blur(16px)!important;-webkit-backdrop-filter:blur(16px)!important}
      .dv-bottom-nav-item{min-width:0!important;min-height:48px!important;display:flex!important;flex-direction:column!important;align-items:center!important;justify-content:center!important;gap:4px!important;border-radius:11px!important;color:#aaa394!important;text-decoration:none!important;font-size:10px!important;font-weight:750!important;line-height:1.1!important}
      .dv-bottom-nav-item svg{width:20px!important;height:20px!important;fill:none!important;stroke:currentColor!important;stroke-width:1.7!important;stroke-linecap:round!important;stroke-linejoin:round!important}
      .dv-bottom-nav-item.is-active{color:#e5bd52!important;background:#e5bd5220!important;box-shadow:inset 0 0 0 1px #d4af3740!important}
      .dv-global-menu-overlay{position:fixed;inset:0;z-index:1300;background:#0009;opacity:0;visibility:hidden;transition:.2s}
      .dv-global-menu-overlay.open{opacity:1;visibility:visible}
      .dv-global-menu{position:fixed;z-index:1301;top:0;right:0;width:min(88vw,360px);height:100dvh;overflow:auto;padding:16px 14px 100px;background:#101116;color:#f5f0df;border-left:1px solid #57451f;box-shadow:-12px 0 35px #0008;transform:translateX(105%);transition:transform .24s ease}
      .dv-global-menu.open{transform:translateX(0)}
      .dv-global-menu-head{display:flex;align-items:center;justify-content:space-between;padding:7px 4px 16px;border-bottom:1px solid #393126;font-size:18px}
      .dv-global-menu-close{width:36px;height:36px;border:1px solid #514329;border-radius:10px;background:#211b0b;color:#e5bd52;font-size:17px}
      .dv-global-menu-item{width:100%;min-height:46px;display:flex;align-items:center;gap:11px;padding:10px 11px;margin:2px 0;border:1px solid transparent;border-radius:11px;background:transparent;color:#f4f0e5;text-decoration:none;text-align:left;font:inherit;font-size:13px}
      .dv-global-menu-item>span:nth-child(2){flex:1}
      .dv-global-menu-icon{width:25px;min-width:25px;display:grid;place-items:center;color:#d4af37;font-size:17px}
      .dv-global-menu-item>b{margin-left:auto;color:#b99a4c;font-size:20px;font-weight:500}
      .dv-global-menu-item.is-active,.dv-menu-group .menu-item.is-active,.dv-menu-dashboard.is-active{background:#d4af3720!important;border-color:#d4af3760!important;color:#f4d77d!important;box-shadow:inset 3px 0 #d4af37!important}
      .dv-global-menu-group{padding:13px 0 9px;border-bottom:1px solid #342b19}
      .dv-global-menu-title{padding:0 11px 7px;color:#c6a34e;font-size:10px;font-weight:900;letter-spacing:1.2px}
      .dv-global-menu-signout{display:flex;align-items:center;gap:10px;width:100%;margin-top:14px;padding:12px;border:1px solid #5a3a2a;border-radius:12px;background:#261714;color:#efb2a5;font:inherit;font-size:13px;text-align:left}
      .dv-global-menu-trigger{position:fixed;z-index:1250;top:12px;right:12px;width:42px;height:42px;display:grid;place-items:center;border:1px solid #57451f;border-radius:12px;background:#17140d;color:#e5bd52;box-shadow:0 4px 16px #0005}
      .dv-global-menu-trigger svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round}
      body{padding-bottom:calc(78px + env(safe-area-inset-bottom))!important}
      body.dv-menu-open{overflow:hidden!important}
      @media(min-width:761px){.dv-bottom-nav{bottom:14px!important;width:min(calc(100% - 32px),560px)!important;border:1px solid #57451f!important;border-radius:18px!important}body{padding-bottom:105px!important}}
      `;
      document.head.appendChild(style);
    }
    // Existing dashboard menu should also have the shared active-state appearance.
    if(existingDashboardMenu&&!document.getElementById("dv-dashboard-active-menu-style")){
      const style=document.createElement("style");style.id="dv-dashboard-active-menu-style";
      style.textContent='#menu.dv-approved-menu .menu-item.is-active{background:#d4af3720!important;border:1px solid #d4af3760!important;border-radius:10px!important;color:#f4d77d!important;box-shadow:inset 3px 0 #d4af37!important}#menu.dv-approved-menu .dv-menu-dashboard{display:flex;align-items:center;min-height:44px;padding:10px 15px;color:#f4f0e5;text-decoration:none;font-size:13px}';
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