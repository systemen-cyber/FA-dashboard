/* FA COCKPIT: Sales Hub.
   De Sales Hub zelf (één HTML-bestand) staat NIET in deze repo, maar in Supabase: collectie `apps`, id `saleshub`,
   `{html, naam, bijgewerkt, bijgewerktDoor}`. Zo blijven vragenbank en prijsrichtlijnen achter de login.
   Een admin uploadt een nieuwe versie via de knop op de pagina.
   Cases staan in collectie `salescases` (id = case-id uit de Sales Hub), gedeeld voor heel FA.
   De Sales Hub draait ongewijzigd in een iframe (srcdoc). Een kleine shim vervangt daar localStorage
   voor de sleutel `fa-sales-hub-v1` door SH_BRIDGE, zodat lezen en schrijven via de cockpit gaat. */
(function(){
"use strict";
const $=id=>document.getElementById(id);
const H=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const msg=t=>{try{toast(t)}catch(e){}};
const nowIso=()=>new Date().toISOString();
const KEY="fa-sales-hub-v1";
const SECT=["data","answers","evidence","scores","gate","flags","checkpoints"];
const X={cases:[],app:null,last:{},pending:null,tmr:null,actief:"",geladen:false,appGeladen:false,open:false};
try{X.actief=localStorage.getItem("fa-sh-actief")||""}catch(e){}

function db(){return (typeof S!=="undefined"&&S.db)?S.db:null}
function meNaam(){return (typeof S!=="undefined"&&S.meName)||""}
function isAdmin(){return typeof S!=="undefined"&&!!S.canEdit}
const zuiver=c=>{const o={id:String(c.id)};SECT.forEach(k=>o[k]=c[k]&&typeof c[k]==="object"?c[k]:{});return o};

/* ---------- Brug voor de Sales Hub in de iframe ---------- */
window.SH_BRIDGE={
  load(){const cases=X.cases.map(zuiver);X.last={};cases.forEach(c=>X.last[c.id]=JSON.stringify(c));
    const active=cases.some(c=>c.id===X.actief)?X.actief:"";return JSON.stringify({version:1,active,cases})},
  save(raw,uitkomst){let st;try{st=JSON.parse(raw)}catch(e){return}
    X.actief=st.active||"";try{localStorage.setItem("fa-sh-actief",X.actief)}catch(e){}
    X.pending={st,uitkomst};clearTimeout(X.tmr);X.tmr=setTimeout(schrijf,800)}
};
async function schrijf(){const p=X.pending;X.pending=null;if(!p||!db())return;const {st,uitkomst}=p;
  const ids=new Set();
  for(const c of (st.cases||[])){const z=zuiver(c);ids.add(z.id);const js=JSON.stringify(z);
    const oud=X.cases.find(x=>x.id===z.id)||{};
    const meta={...(oud.meta||{})};
    if(!meta.aangemaaktDoor){meta.aangemaaktDoor=meNaam();meta.aangemaakt=nowIso()}
    if(z.id===st.active&&uitkomst&&meta.uitkomst!==uitkomst){meta.uitkomst=uitkomst}
    else if(X.last[z.id]===js)continue;
    meta.bijgewerkt=nowIso();meta.bijgewerktDoor=meNaam();
    try{await db().collection("salescases").doc(z.id).set({...z,meta});X.last[z.id]=js;
      const i=X.cases.findIndex(x=>x.id===z.id);const n={...z,meta};if(i<0)X.cases.push(n);else X.cases[i]=n}
    catch(e){msg(e.code==="not_granted"?"Je hebt geen schrijfrechten voor de Sales Hub.":"Opslaan mislukt. Probeer het opnieuw.");}
  }
  for(const id of Object.keys(X.last))if(!ids.has(id)){
    try{await db().collection("salescases").doc(id).delete();delete X.last[id];X.cases=X.cases.filter(x=>x.id!==id);msg("Klantcase verwijderd.")}
    catch(e){msg("Alleen admins kunnen een klantcase verwijderen. De case blijft bewaard.")}
  }
  renderLijst()}
window.addEventListener("beforeunload",()=>{if(X.pending)schrijf()});

/* Shim die in de iframe vóór de Sales Hub draait */
const SHIM=`<script>(function(){var B=parent.SH_BRIDGE,K=${JSON.stringify(KEY)},m={};
var st={getItem:function(k){return k===K?B.load():(k in m?m[k]:null)},
setItem:function(k,v){if(k!==K){m[k]=String(v);return}var u=null;try{if(typeof preview==="function"&&!preview()&&typeof readiness==="function")u=readiness().label}catch(e){}B.save(String(v),u)},
removeItem:function(k){delete m[k]},clear:function(){m={}},key:function(){return null},get length(){return 0}};
try{Object.defineProperty(window,"localStorage",{value:st,configurable:true})}catch(e){}})();<\/script>`;
function bouwHtml(html){
  let h=String(html||"");
  h=h.replace("Cases worden in deze browser bij dit HTML-bestand bewaard.","Cases worden in de cockpit bewaard en zijn zichtbaar voor heel FA.")
     .split("Opgeslagen in deze browser.").join("Opgeslagen in de cockpit.")
     .replace("verwijderen uit deze browser?","verwijderen uit de cockpit?")
     .replace("'Lokale klantcases'","'Klantcases'");
  const m=h.match(/<meta charset[^>]*>/i);h=m?h.replace(m[0],m[0]+SHIM):SHIM+h;
  /* Cockpit-stijl: kleuren uit de cockpit zelf (licht of donker), na de eigen CSS van de Sales Hub */
  const css=stijl();const e=h.lastIndexOf("</style>");h=e>=0?h.slice(0,e+8)+css+h.slice(e+8):css+h;
  /* Ontbrekende veldnamen (type, route, stage) netjes in het Nederlands */
  const fix=`<script>try{if(typeof fields==="object"){fields.type=fields.type||"Type onderneming";fields.route=fields.route||"Route";fields.stage=fields.stage||"Fase";render()}}catch(e){}<\/script>`;
  const b=h.lastIndexOf("</body>");return b>=0?h.slice(0,b)+fix+h.slice(b):h+fix}
function stijl(){const cs=getComputedStyle(document.documentElement);const v=k=>(cs.getPropertyValue(k)||"").trim();
  const bg=v("--bg")||"#F4F8FB",card=v("--card")||"#fff",fg=v("--fg")||"#1E2A33",mut=v("--muted")||"#5F6B75",soft=v("--soft")||"#EEF6FB",line=v("--line")||"#D6E3EC",donker=(cs.colorScheme||"").includes("dark")||v("color-scheme")==="dark";
  return `<style>
:root{color-scheme:${donker?"dark":"light"};--ink:${fg};--muted:${mut};--line:${line};--pale:${soft};--accent:#279FDA}
body{background:transparent;color:${fg};font-size:14px}
.shell{grid-template-columns:236px minmax(0,1fr);gap:18px;min-height:0}
aside{background:#0D1B26;border:1px solid #21384B;border-radius:14px;height:calc(100vh - 2px);top:0}
aside .brand-logo{width:150px;margin:4px auto 18px}
aside button{border-radius:10px;font-size:14px;font-weight:500;color:#A9BBC9}
aside button:hover,aside button[aria-current]{background:#13283A;color:#fff}
aside select{background:#13283A;color:#fff;border-color:#21384B}
main{padding:0 4px 24px;max-width:none}
h1{font-size:26px;letter-spacing:-.02em;color:${fg}}h2{font-size:17px;color:${fg}}h3{font-size:15px;color:${fg}}
.panel,details,.metric,.preview-note{background:${card};border:1px solid ${line};border-radius:14px;box-shadow:0 1px 2px rgba(13,27,38,.05),0 6px 20px rgba(13,27,38,.05);color:${fg}}
input:not([type=checkbox]),textarea,select{background:${bg};color:${fg};border:1px solid ${line};border-radius:10px;padding:9px 11px;font-size:14px}
main button{background:${card};color:${fg};border:1px solid ${line};border-radius:10px;font-size:13px;font-weight:600}
main button:hover{background:${soft}}
button.primary{background:#279FDA;color:#fff;border-color:#279FDA}button.primary:hover{background:#1f8cc2;border-color:#1f8cc2}
.tag{background:${soft};color:${fg};border-color:${line}}
.warning{background:${soft};color:${fg}}
.crumb,.status{color:${fg}}
.question{border-top-color:${line}}hr{border-top-color:${line}}
</style>`}

/* ---------- Overzicht ---------- */
const UIT={"Aanbod gereed":"good","Discovery open":"warn","Haalbaarheid toetsen":"bad"};
const pill=u=>u?`<span class="pill ${UIT[u]||"none"}">${H(u)}</span>`:'<span class="pill none">Nog niet bepaald</span>';
const datum=s=>s?new Date(s).toLocaleDateString("nl-NL",{day:"numeric",month:"short"}):"";
function renderLijst(){const el=$("sh-lijst");if(!el)return;
  if(!db()){el.innerHTML='<p class="muted">Log in om de Sales Hub te zien.</p>';return}
  if(!X.geladen){el.innerHTML='<p class="muted">Cases laden…</p>';return}
  const q=($("sh-zoek")&&$("sh-zoek").value||"").trim().toLowerCase();
  const rows=X.cases.filter(c=>!q||[c.data&&c.data.name,c.data&&c.data.company,c.data&&c.data.owner].join(" ").toLowerCase().includes(q))
    .sort((a,b)=>String((b.meta||{}).bijgewerkt||"").localeCompare(String((a.meta||{}).bijgewerkt||"")));
  if(!rows.length){el.innerHTML=`<p class="muted" style="margin:6px 0">${q?"Geen case gevonden.":"Nog geen klantcases. Maak de eerste aan in de Sales Hub hieronder met Nieuwe klantcase."}</p>`;return}
  const av=n=>n?`<span class="sh-p"><span class="sh-av">${H(n.trim().charAt(0).toUpperCase())}</span>${H(n)}</span>`:'<span class="muted">–</span>';
  el.innerHTML=`<table class="ds-tb sh-tb"><thead><tr><th>Klant</th><th>Route</th><th>Fase</th><th>Uitkomst</th><th>Eigenaar</th><th>Bijgewerkt</th></tr></thead><tbody>${rows.map(c=>{const d=c.data||{},m=c.meta||{};
    return `<tr data-sh="${H(c.id)}"${c.id===X.actief?' aria-current="true"':""}><td><div class="sh-k">${H(d.name||"Naamloos")}</div>${d.company?`<div class="sh-s">${H(d.company)}</div>`:""}</td><td><span class="sh-tag">${H(d.route&&d.route!=="Onbekend"?d.route:"Nog onbekend")}</span></td><td>${H(d.stage||"Kwalificatie")}</td><td>${pill(m.uitkomst)}</td><td>${av(d.owner||m.aangemaaktDoor||"")}</td><td>${H(datum(m.bijgewerkt))}${m.bijgewerktDoor?`<div class="sh-s">door ${H(m.bijgewerktDoor)}</div>`:""}</td></tr>`}).join("")}</tbody></table>`}

/* ---------- De app zelf ---------- */
function renderApp(){const el=$("sh-app");if(!el)return;const up=$("sh-upload-wrap");if(up)up.hidden=!isAdmin();
  const info=$("sh-versie");if(info)info.textContent=X.app&&X.app.bijgewerkt?`Versie geüpload ${datum(X.app.bijgewerkt)}${X.app.bijgewerktDoor?" door "+X.app.bijgewerktDoor:""}`:"";
  if(!db()||!X.appGeladen||!X.geladen){el.innerHTML='<p class="muted" style="padding:14px">Laden…</p>';return}
  if(!X.app||!X.app.html){el.innerHTML=`<div class="card ds-note">De Sales Hub is nog niet geüpload. ${isAdmin()?"Gebruik de knop Nieuwe versie uploaden rechtsboven en kies het bestand FA Sales Hub v1.html.":"Vraag een admin om hem te uploaden."}</div>`;return}
  const f=document.createElement("iframe");f.id="sh-frame";f.title="Sales Hub";
  f.style.cssText="width:100%;border:0;height:calc(100vh - 140px);min-height:760px;background:transparent";f.setAttribute("allowtransparency","true");
  f.srcdoc=bouwHtml(X.app.html);el.innerHTML="";el.appendChild(f);X.open=true}
function openCase(id){if(X.pending){clearTimeout(X.tmr);schrijf()}X.actief=id;try{localStorage.setItem("fa-sh-actief",id)}catch(e){}renderLijst();renderApp();
  const el=$("sh-app");if(el)el.scrollIntoView({behavior:"smooth",block:"start"})}

async function upload(file){if(!file||!db())return;if(!isAdmin()){msg("Alleen admins kunnen een nieuwe versie uploaden.");return}
  if(file.size>5e6){msg("Dit bestand is te groot.");return}
  const html=await file.text();
  if(!/fa-sales-hub-v1/.test(html)){msg("Dit lijkt geen Sales Hub-bestand. Er is niets gewijzigd.");return}
  try{await db().collection("apps").doc("saleshub").set({html,naam:file.name,bijgewerkt:nowIso(),bijgewerktDoor:meNaam()});msg("Nieuwe versie van de Sales Hub staat klaar.")}
  catch(e){msg("Uploaden mislukt: "+(e.message||""))}}

document.addEventListener("click",e=>{const r=e.target.closest("tr[data-sh]");if(r){openCase(r.dataset.sh);return}
  if(e.target.closest("#sh-upload-btn")){const i=$("sh-upload");if(i)i.click()}});

/* Wisselt de cockpit van licht naar donker, dan de Sales Hub opnieuw opbouwen in de nieuwe kleuren */
try{new MutationObserver(()=>{if(X.open&&S&&S.tab==="saleshub"){if(X.pending){clearTimeout(X.tmr);schrijf()}renderApp()}}).observe(document.documentElement,{attributes:true,attributeFilter:["data-theme"]})}catch(e){}
function init(){const z=$("sh-zoek");if(z)z.addEventListener("input",renderLijst);
  const u=$("sh-upload");if(u)u.addEventListener("change",async()=>{await upload(u.files[0]);u.value=""});
  const wacht=()=>{if(!db()){renderLijst();renderApp();setTimeout(wacht,700);return}
    db().collection("salescases").onSnapshot(snap=>{X.cases=snap.docs.map(d=>({...d.data(),id:d.id}));const eerste=!X.geladen;X.geladen=true;renderLijst();if(eerste)renderApp()},()=>{});
    db().collection("apps").onSnapshot(async snap=>{const d=snap.docs.find(x=>x.id==="saleshub");let nieuw=d?d.data():null;
      /* Realtime kan grote rijen zonder inhoud doorgeven: dan de rij zelf opnieuw ophalen. */
      if(d&&(!nieuw||!nieuw.html)&&typeof sb!=="undefined"){try{const r=await sb.from("docs").select("data").eq("collection","apps").eq("id","saleshub").maybeSingle();nieuw=r.data?r.data.data:null}catch(e){}}
      const anders=!X.appGeladen||(nieuw&&X.app&&nieuw.bijgewerkt!==X.app.bijgewerkt)||(!!nieuw!==!!X.app);X.app=nieuw;X.appGeladen=true;if(anders)renderApp()},()=>{});};
  wacht()}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();
