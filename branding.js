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
    const rawPath=(location.pathname.split("/").pop()||"dashboard.html").toLowerCase();
    const page=rawPath.replace(/\.html$/,"").replace(/[^a-z0-9_-]/g,"")||"dashboard";
    const activeMap={
      dashboard:"dashboard",home:"dashboard",
      wallet:"wallet",transactions:"transactions",
      purchases:"purchases",pending:"purchases",orders:"purchases",
      virtualnumber:"numbers",numbers:"numbers",number:"numbers",
      categories:"logs",sociallogs:"logs",logs:"logs",products:"logs",services:"logs",gmail:"logs", "working-profile":"logs",workingprofile:"logs",
      boosting:"boosting", "flight-ticket":"flight",flightticket:"flight", "tracking-number":"tracking",trackingnumber:"tracking", "ai-studio":"ai",aistudio:"ai",gift:"gift",profile:"profile",
      notification:"notifications",notifications:"notifications",
      "support-chat":"support",support:"support",refer:"refer"
    };
    const active=activeMap[page]||"";
    const bottomActive=({
      dashboard:"dashboard",numbers:"number",logs:"log",boosting:"log",gift:"log",
      purchases:"order",profile:"profile"
    })[active]||"";
    const bottomItems=[
      {key:"dashboard",label:"Dashboard",href:"dashboard.html",svg:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>'},
      {key:"number",label:"Number",href:"virtualnumber.html",svg:'<rect x="6" y="2.5" width="12" height="19" rx="2"/><path d="M10 5h4M10 18h4"/>'},
      {key:"log",label:"Log",href:"categories.html",svg:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>'},
      {key:"order",label:"Order",href:"purchases.html",svg:'<path d="M3 4h2l2.2 11.2a2 2 0 0 0 2 1.6h8.9a2 2 0 0 0 1.9-1.5L22 8H6"/><circle cx="10" cy="20" r="1"/><circle cx="18" cy="20" r="1"/>'},
      {key:"profile",label:"Profile",href:"profile.html",svg:'<circle cx="12" cy="8" r="3.5"/><path d="M5 21a7 7 0 0 1 14 0"/>'}
    ];

    // Own the five-tab navigation on every customer page; replace stale page-specific markup.
    let nav=document.querySelector(".dv-bottom-nav");
    if(!nav){nav=document.createElement("nav");nav.className="dv-bottom-nav";document.body.appendChild(nav);}
    nav.setAttribute("aria-label","Main navigation");
    nav.setAttribute("data-dv-nav-managed","true");
    nav.innerHTML=bottomItems.map(item=>{
      const yes=bottomActive===item.key;
      return '<a class="dv-bottom-nav-item'+(yes?' is-active':'')+'" data-dv-nav-key="'+item.key+'" href="'+item.href+'"'+(yes?' aria-current="page"':'')+'><svg viewBox="0 0 24 24" aria-hidden="true">'+item.svg+'</svg><span>'+item.label+'</span></a>';
    }).join("");
    document.querySelectorAll(".dv-bottom-nav").forEach(el=>{if(el!==nav)el.remove();});

    const groups=[
      {title:"WALLET & ACTIVITY",items:[["wallet","Fund Wallet","wallet.html","◈"],["transactions","Transactions","transactions.html","▤"],["purchases","My Purchases","purchases.html","▣"]]},
      {title:"SERVICES",items:[["logs","Logs","categories.html","▦"],["numbers","Virtual Numbers","virtualnumber.html","☎"],["boosting","Boosting","boosting.html","↗"],["flight","Flight Ticket","flight-ticket.html","✈"],["tracking","Tracking Number","tracking-number.html","⌖"],["ai","AI Studio","ai-studio.html","✧"]]},
      {title:"ACCOUNT & SUPPORT",items:[["profile","Profile","profile.html","♙"],["refer","Refer & Earn","refer.html","♧"],["notifications","Notifications","notification.html","♢"],["support","Contact Support","support-chat.html","✉"]]}
    ];
    let panel=document.getElementById("menu"),overlay=document.getElementById("overlay");
    if(!panel){
      overlay=document.createElement("div");overlay.id="dv-global-menu-overlay";overlay.className="dv-global-menu-overlay";
      panel=document.createElement("aside");panel.id="dv-global-menu";panel.className="dv-global-menu";panel.setAttribute("aria-label","Customer menu");
      document.body.append(overlay,panel);
      const groupsHtml=groups.map(g=>'<section class="dv-global-menu-group"><div class="dv-global-menu-title">'+g.title+'</div>'+g.items.map(it=>'<a class="dv-global-menu-item" data-menu-key="'+it[0]+'" href="'+it[2]+'"'+(it[2]==="#"?' data-pending-service="'+it[1]+'"':'')+'><span class="dv-global-menu-icon">'+it[3]+'</span><span>'+it[1]+'</span><b>›</b></a>').join("")+'</section>').join("");
      panel.innerHTML='<div class="dv-global-menu-head"><strong>Your Menu</strong><button type="button" class="dv-global-menu-close" aria-label="Close menu">✕</button></div><a class="dv-global-menu-item" data-menu-key="dashboard" href="dashboard.html"><span class="dv-global-menu-icon">⌂</span><span>Dashboard</span><b>›</b></a>'+groupsHtml+'<button type="button" class="dv-global-menu-signout"><span class="dv-global-menu-icon">⇥</span><span>Sign Out</span></button>';
      const close=()=>{panel.classList.remove("open");overlay.classList.remove("open");document.body.classList.remove("dv-menu-open");};
      const open=()=>{panel.classList.add("open");overlay.classList.add("open");document.body.classList.add("dv-menu-open");};
      panel.querySelector(".dv-global-menu-close").addEventListener("click",close);
      overlay.addEventListener("click",close);
      panel.querySelector(".dv-global-menu-signout").addEventListener("click",async()=>{try{if(window.supabase?.createClient){const c=window.supabase.createClient("https://hkfhehbhmucymusaytoe.supabase.co","sb_publishable_O-aPnRtG3EZ6-Lwo8_sRuw_ZQqSQSF_");await c.auth.signOut();}}catch(e){}location.href="login.html";});
      panel.querySelectorAll("[data-pending-service]").forEach(el=>el.addEventListener("click",e=>{e.preventDefault();close();let note=document.getElementById("dvServicePendingNotice");if(!note){note=document.createElement("div");note.id="dvServicePendingNotice";note.className="dv-service-pending-notice";document.body.appendChild(note);}note.textContent=el.dataset.pendingService+" will be connected when its service setup is added.";note.hidden=false;note.scrollIntoView({behavior:"smooth",block:"center"});}));
      const trigger=document.createElement("button");trigger.type="button";trigger.className="dv-global-menu-trigger";trigger.setAttribute("aria-label","Open menu");trigger.setAttribute("title","Open menu");trigger.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>';trigger.addEventListener("click",open);
      let pageHeader=document.querySelector("body > header, body > .page > header, header.topbar, header.top, header.dv-list-header");
      let navHost;
      if(page==="profile"){
        // Keep Profile's own heading clean; place the menu button at the far right of that heading.
        navHost=document.querySelector(".profile-page .page-heading");
        if(navHost){
          navHost.classList.add("dv-profile-heading-menu");
          if(!navHost.querySelector(".dv-global-menu-trigger"))navHost.appendChild(trigger);
        }
      }
      if(!navHost){
        if(!pageHeader){pageHeader=document.createElement("header");pageHeader.className="dv-customer-header";pageHeader.innerHTML='<a class="dv-customer-brand" href="dashboard.html">Delight Vendor Logs</a>';document.body.insertBefore(pageHeader,document.body.firstChild);}
        navHost=pageHeader.querySelector(".nav, nav")||pageHeader;
        if(!navHost.querySelector(".dv-global-menu-trigger"))navHost.appendChild(trigger);
      }
    } else {
      // Dashboard has its own designed drawer. Add Dashboard first without replacing its markup.
      const head=panel.querySelector(".menu-head");
      if(head&&!panel.querySelector('[data-menu-key="dashboard"]')){
        const link=document.createElement("a");link.className="menu-item dv-menu-dashboard";link.href="dashboard.html";link.dataset.menuKey="dashboard";link.innerHTML='<span class="menu-item-icon">⌂</span> Dashboard';head.insertAdjacentElement("afterend",link);
      }
    }

    // Apply the same active state to both the shared drawer and the dashboard's original drawer.
    const hrefKeys={
      "dashboard.html":"dashboard","wallet.html":"wallet","transactions.html":"transactions",
      "purchases.html":"purchases","pending.html":"purchases","categories.html":"logs",
      "sociallogs.html":"logs","logs.html":"logs","products.html":"logs","services.html":"logs",
      "gmail.html":"logs","working-profile.html":"logs","virtualnumber.html":"numbers","boosting.html":"boosting","flight-ticket.html":"flight","tracking-number.html":"tracking","ai-studio.html":"ai","gift.html":"gift",
      "profile.html":"profile","refer.html":"refer","notification.html":"notifications",
      "support-chat.html":"support"
    };
    panel.querySelectorAll("a[href],button[data-pending-service]").forEach(el=>{
      if(el.hasAttribute("data-pending-service")){
        const k=String(el.dataset.pendingService||"").toLowerCase();
        el.dataset.menuKey=k.includes("flight")?"flight":k.includes("tracking")?"tracking":"ai";
      }else{
        const href=(el.getAttribute("href")||"").split("?")[0].split("#")[0].split("/").pop().toLowerCase();
        if(hrefKeys[href])el.dataset.menuKey=hrefKeys[href];
      }
    });
    panel.querySelectorAll("[data-menu-key]").forEach(el=>{
      const yes=el.dataset.menuKey===active;
      el.classList.toggle("is-active",yes);
      if(yes)el.setAttribute("aria-current","page");
      else el.removeAttribute("aria-current");
    });

    if(!document.getElementById("dv-universal-navigation-style")){
      const style=document.createElement("style");style.id="dv-universal-navigation-style";
      style.textContent='.dv-bottom-nav{position:fixed!important;z-index:1200!important;left:50%!important;bottom:0!important;transform:translateX(-50%)!important;width:100%!important;max-width:760px!important;display:grid!important;grid-template-columns:repeat(5,minmax(0,1fr))!important;gap:4px!important;padding:8px 10px calc(8px + env(safe-area-inset-bottom))!important;background:rgba(15,16,22,.99)!important;border-top:1px solid #80672d!important;box-shadow:0 -10px 30px #0009!important}.dv-bottom-nav-item{min-width:0!important;min-height:51px!important;display:flex!important;flex-direction:column!important;align-items:center!important;justify-content:center!important;gap:4px!important;border:1px solid transparent!important;border-radius:12px!important;color:#aaa394!important;text-decoration:none!important;font-size:10px!important;font-weight:750!important;line-height:1.1!important;transition:all .15s ease!important}.dv-bottom-nav-item svg{width:21px!important;height:21px!important;fill:none!important;stroke:currentColor!important;stroke-width:1.8!important;stroke-linecap:round!important;stroke-linejoin:round!important}.dv-bottom-nav-item.is-active{min-height:56px!important;color:#17130a!important;background:linear-gradient(145deg,#f2d477,#d4a936)!important;border:1px solid #ffe69a!important;box-shadow:0 0 0 2px #d4af3740,0 4px 14px #d4af3755!important;font-weight:950!important;transform:translateY(-4px) scale(1.04)!important}.dv-bottom-nav-item.is-active svg,.dv-bottom-nav-item.is-active span{color:#17130a!important;stroke:#17130a!important;font-weight:950!important}.dv-global-menu-overlay{position:fixed;inset:0;z-index:1300;background:#0009;opacity:0;visibility:hidden;transition:.2s}.dv-global-menu-overlay.open{opacity:1;visibility:visible}.dv-global-menu{position:fixed;z-index:1301;top:0;right:0;width:min(88vw,360px);height:100dvh;overflow:auto;padding:16px 14px 100px;background:#101116;color:#f5f0df;border-left:1px solid #57451f;box-shadow:-12px 0 35px #0008;transform:translateX(105%);transition:transform .24s ease}.dv-global-menu.open{transform:translateX(0)}.dv-global-menu-head{display:flex;align-items:center;justify-content:space-between;padding:7px 4px 16px;border-bottom:1px solid #393126;font-size:18px}.dv-global-menu-close{width:36px;height:36px;border:1px solid #514329;border-radius:10px;background:#211b0b;color:#e5bd52;font-size:17px}.dv-global-menu-item{width:100%;min-height:46px;display:flex;align-items:center;gap:11px;padding:10px 11px;margin:2px 0;border:1px solid transparent;border-radius:11px;background:transparent;color:#f4f0e5;text-decoration:none;text-align:left;font:inherit;font-size:13px}.dv-global-menu-item>span:nth-child(2){flex:1}.dv-global-menu-icon{width:25px;min-width:25px;display:grid;place-items:center;color:#d4af37;font-size:17px}.dv-global-menu-item>b{margin-left:auto;color:#b99a4c;font-size:20px;font-weight:500}.dv-global-menu-item.is-active,.dv-global-menu-group .dv-global-menu-item.is-active,#menu.dv-approved-menu .menu-item.is-active{background:#d4af3730!important;border:1px solid #e4bf5a!important;color:#ffe18a!important;box-shadow:inset 4px 0 #e5bd52,0 0 0 2px #d4af3720!important;font-weight:900!important}.dv-global-menu-group{padding:13px 0 9px;border-bottom:1px solid #342b19}.dv-global-menu-title{padding:0 11px 7px;color:#c6a34e;font-size:10px;font-weight:900;letter-spacing:1.2px}.dv-global-menu-signout{display:flex;align-items:center;gap:10px;width:100%;margin-top:14px;padding:12px;border:1px solid #5a3a2a;border-radius:12px;background:#261714;color:#efb2a5;font:inherit;font-size:13px;text-align:left}.dv-global-menu-trigger{position:static!important;z-index:2;flex:0 0 42px;width:42px;height:42px;margin-left:auto;display:grid;place-items:center;border:1px solid #57451f;border-radius:12px;background:#17140d;color:#e5bd52;box-shadow:0 3px 12px #0005;cursor:pointer}.dv-global-menu-trigger:focus-visible{outline:2px solid #f2d477;outline-offset:3px}.dv-customer-header{min-height:64px;padding:10px 16px;display:flex;align-items:center;gap:12px;background:#101010;border-bottom:1px solid #40331b}.dv-customer-brand{color:#f3e8c7;text-decoration:none;font-weight:800;font-size:15px;letter-spacing:.2px}.dv-profile-heading-menu{display:grid!important;grid-template-columns:minmax(0,1fr) 42px!important;grid-template-rows:auto auto!important;column-gap:18px!important;align-items:center!important}.dv-profile-heading-menu h1,.dv-profile-heading-menu p{grid-column:1!important}.dv-profile-heading-menu h1{grid-row:1!important}.dv-profile-heading-menu p{grid-row:2!important}.dv-profile-heading-menu .dv-global-menu-trigger{grid-column:2!important;grid-row:1/3!important;justify-self:end!important;align-self:center!important;margin:0!important}.dv-global-menu-trigger svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round}body{padding-bottom:calc(82px + env(safe-area-inset-bottom))!important}body.dv-menu-open{overflow:hidden!important}@media(max-width:760px){.nav{flex-wrap:nowrap!important;gap:8px!important}.navlinks{width:auto!important;margin-left:auto!important;justify-content:flex-end!important;flex:0 1 auto!important}.navlinks a{white-space:nowrap!important}.brand{min-width:0!important;flex:1 1 auto!important}.dv-global-menu-trigger{margin-left:0!important;flex:0 0 40px!important;width:40px!important;height:40px!important}}@media(min-width:761px){.dv-bottom-nav{bottom:14px!important;width:min(calc(100% - 32px),560px)!important;border:1px solid #57451f!important;border-radius:18px!important}body{padding-bottom:105px!important}}';
      document.head.appendChild(style);
    }
    // Re-apply after browser back/forward restoration, when cached pages can restore stale classes.
    const syncActive=()=>{
      nav.querySelectorAll("[data-dv-nav-key]").forEach(el=>{
        const yes=el.dataset.dvNavKey===bottomActive;
        el.classList.toggle("is-active",yes);
        if(yes)el.setAttribute("aria-current","page");else el.removeAttribute("aria-current");
      });
      panel.querySelectorAll("[data-menu-key]").forEach(el=>{
        const yes=el.dataset.menuKey===active;
        el.classList.toggle("is-active",yes);
        if(yes)el.setAttribute("aria-current","page");else el.removeAttribute("aria-current");
      });
    };
    syncActive();
    window.addEventListener("pageshow",syncActive);
    window.addEventListener("popstate",syncActive);
    if(!window.__dvNavObserver){
      window.__dvNavObserver=new MutationObserver(()=>syncActive());
      window.__dvNavObserver.observe(document.body,{childList:true,subtree:true});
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