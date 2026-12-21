/* FA COCKPIT: Medewerkers (kennisbibliotheek).
   Pagina's in collectie `kennis` (id = willekeurig): {hoofdstuk (1-5), titel, wat, hoe, niet, links:[{label,url}],
   volgorde, start (positie in Start hier, leeg = niet), bijgewerkt, bijgewerktDoor}.
   Iedereen leest. Bewerken, toevoegen en verwijderen alleen admins (MT) in de interface.
   Tekst: lege regel = nieuwe alinea, regel met "- " = opsomming, [tekst](https://...) of [tekst](#pagina) = link. */
(function(){
"use strict";
const $=id=>document.getElementById(id);
const H=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const msg=t=>{try{toast(t)}catch(e){}};
const nowIso=()=>new Date().toISOString();
const rid=()=>Array.from(crypto.getRandomValues(new Uint8Array(10)),b=>"abcdefghijklmnopqrstuvwxyz0123456789"[b%36]).join("");
const HFD=[[1,"Wie zijn wij"],[2,"Past deze klant bij ons?"],[3,"Ons proces van lead tot oplevering"],[4,"Odoo en systemen"],[5,"Praktisch"]];
const K={list:[],geladen:false,cur:null,edit:false,zoek:"",uitZoek:false,open:new Set()};
try{(JSON.parse(localStorage.getItem("fa-mw-hfd"))||[]).forEach(n=>K.open.add(+n))}catch(e){}
const bewaarOpen=()=>{try{localStorage.setItem("fa-mw-hfd",JSON.stringify([...K.open]))}catch(e){}};
function db(){return (typeof S!=="undefined"&&S.db)?S.db:null}
function meNaam(){return (typeof S!=="undefined"&&S.meName)||""}
function isMT(){return typeof S!=="undefined"&&!!S.canEdit}
const datum=s=>s?new Date(s).toLocaleDateString("nl-NL",{day:"numeric",month:"long",year:"numeric"}):"";

/* Eenvoudige opmaak, altijd eerst escapen */
function opmaak(t){const regels=String(t||"").replace(/\r/g,"").split("\n");let out="",lijst=false,par=[];
  const inl=s=>H(s).replace(/\[([^\]]+)\]\((https:\/\/[^\s)]+|#[a-z0-9\/_-]+)\)/gi,(m,a,u)=>`<a href="${u}"${u.startsWith("#")?"":' target="_blank" rel="noopener"'}>${a}</a>`).replace(/\*\*([^*]+)\*\*/g,"<b>$1</b>");
  const sluitPar=()=>{if(par.length){out+=`<p>${par.map(inl).join("<br>")}</p>`;par=[]}};
  for(const r of regels){const m=r.match(/^\s*[-•]\s+(.*)$/);
    if(m){sluitPar();if(!lijst){out+="<ul>";lijst=true}out+=`<li>${inl(m[1])}</li>`;continue}
    if(lijst){out+="</ul>";lijst=false}
    if(!r.trim()){sluitPar();continue}par.push(r)}
  sluitPar();if(lijst)out+="</ul>";return out||'<p class="muted">Nog niet ingevuld.</p>'}

/* ---------- Basisopzet (alleen te plaatsen door MT, als er nog niets staat) ---------- */
/* Lege pagina's: alleen titels, hoofdstukken en de route Start hier. Het MT vult de inhoud. */
const BASIS=[
 [1,"Wie zijn wij",1],[1,"Wie doet wat",2],
 [2,"Lead kwalificeren met de Sales Hub",3],[2,"Haalbaarheid bespreken met de klant",null],
 [3,"Van lead tot oplevering",4],
 [4,"Odoo",5],[4,"De cockpit",null],
 [5,"Wachtwoorden",6],[5,"Verlof, ziek melden en onkosten",null]
].map(([hoofdstuk,titel,start])=>({hoofdstuk,titel,start,wat:"",hoe:"",niet:""}));
async function plaatsBasis(){if(!isMT()||!db())return;if(K.list.length){msg("Er staan al pagina's.");return}
  let i=0;for(const p of BASIS){i++;try{await db().collection("kennis").doc(rid()).set({...p,links:[],volgorde:i,bijgewerkt:nowIso(),bijgewerktDoor:meNaam()})}catch(e){msg("Plaatsen mislukt: "+(e.message||""));return}}
  msg("Basisopzet geplaatst.")}

/* ---------- Weergave ---------- */
const sorteer=a=>a.slice().sort((x,y)=>(x.volgorde||0)-(y.volgorde||0)||String(x.titel).localeCompare(String(y.titel)));
const woorden=q=>q.toLowerCase().split(/\s+/).filter(Boolean);
const tekstVan=p=>[p.titel,p.wat,p.hoe,p.niet,...(p.links||[]).map(l=>l&&l.label)].join(" ");
function treffer(p,q){const w=woorden(q);if(!w.length)return true;const t=tekstVan(p).toLowerCase();return w.every(x=>t.includes(x))}
const reEsc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
/* Markeer zoekwoorden: eerst splitsen, dan elk stuk escapen */
function markeer(t,w){if(!w.length)return H(t);const re=new RegExp("("+w.map(reEsc).join("|")+")","gi");return String(t).split(re).map((d,i)=>i%2?`<mark>${H(d)}</mark>`:H(d)).join("")}
function fragment(p,w){const t=[p.wat,p.hoe,p.niet].map(x=>String(x||"").replace(/^\s*[-•]\s+/gm,"")).join(" ").replace(/\[([^\]]+)\]\([^)]*\)/g,"$1").replace(/\*\*/g,"").replace(/^\s*[-•]\s+/gm,"").replace(/\s+/g," ").trim();
  if(!t)return"";const l=t.toLowerCase();let i=-1;for(const x of w){const j=l.indexOf(x);if(j>=0&&(i<0||j<i))i=j}
  if(i<0)return t.length>160?t.slice(0,160)+"…":t;const a=Math.max(0,i-60),b=Math.min(t.length,i+120);return (a?"…":"")+t.slice(a,b)+(b<t.length?"…":"")}
function zoekHtml(q){const w=woorden(q);const res=sorteer(K.list.filter(p=>treffer(p,q))).sort((a,b)=>(+a.hoofdstuk||9)-(+b.hoofdstuk||9));
  const tel=res.length===1?"1 pagina":res.length+" pagina's";
  return `<div class="card mw-page"><div class="eyebrow">Zoeken</div><h2>${res.length?tel+" met "+H(q.trim()):"Niets gevonden"}</h2>${res.length?`<div class="mw-res">${res.map(p=>{const f=fragment(p,w);return `<button type="button" class="mw-r" data-mw="${H(p.id)}"><span class="mw-rh">${H((HFD.find(h=>h[0]===+p.hoofdstuk)||[,""])[1])}</span><b>${markeer(p.titel||"Naamloos",w)}</b>${f?`<span class="mw-rf">${markeer(f,w)}</span>`:""}</button>`}).join("")}</div>`:`<p class="muted">Geen pagina bevat ${w.length>1?"al deze woorden":"dit woord"}. Probeer een ander of korter woord.</p>`}</div>`}
function render(){const nav=$("mw-nav"),body=$("mw-body");if(!nav||!body)return;
  const tools=$("mw-tools");if(tools)tools.hidden=!isMT();
  if(!db()){body.innerHTML='<p class="muted">Log in om de pagina\'s te zien.</p>';nav.innerHTML="";return}
  if(!K.geladen){body.innerHTML='<p class="muted">Laden…</p>';return}
  const q=K.zoek.trim().toLowerCase();
  const start=sorteer(K.list.filter(p=>p.start)).sort((a,b)=>a.start-b.start);
  nav.innerHTML=`${start.length?`<button type="button" class="mw-l mw-start" data-mw="__start"${K.cur==="__start"?' aria-current="page"':""}>Start hier</button>`:""}`+
    HFD.map(([n,t])=>{const ps=sorteer(K.list.filter(p=>+p.hoofdstuk===n&&treffer(p,q)));if(q&&!ps.length)return"";
      const open=!!q||K.open.has(n);
      return `<button type="button" class="mw-h" data-hfd="${n}" aria-expanded="${open}"><span>${n}</span>${H(t)}<i class="chev"></i></button>${!open?"":(ps.map(p=>`<button type="button" class="mw-l" data-mw="${H(p.id)}"${K.cur===p.id?' aria-current="page"':""}>${H(p.titel||"Naamloos")}</button>`).join("")||'<div class="mw-leeg">Nog geen pagina\'s</div>')}`}).join("");
  if(!K.list.length){body.innerHTML=`<div class="card"><h3>Nog geen pagina's</h3><p class="muted">${isMT()?"Plaats de basisopzet: vijf hoofdstukken met lege pagina's en de route Start hier. Daarna vul je ze per pagina in.":"Het MT zet hier binnenkort de eerste pagina's neer."}</p>${isMT()?'<button type="button" class="btn primary" id="mw-basis">Basisopzet plaatsen</button>':""}</div>`;return}
  if(!K.cur||(K.cur!=="__start"&&!K.list.some(p=>p.id===K.cur)))K.cur=start.length?"__start":sorteer(K.list)[0].id;
  if(q&&!K.uitZoek){body.innerHTML=zoekHtml(K.zoek);return}
  if(K.cur==="__start"){body.innerHTML=`<div class="card mw-page"><div class="eyebrow">Nieuw bij FA?</div><h2>Start hier</h2><p class="muted">Lees deze pagina's in deze volgorde. Daarna weet je hoe we werken.</p><ol class="mw-route">${start.map(p=>`<li><button type="button" class="mw-a" data-mw="${H(p.id)}">${H(p.titel)}</button><span class="muted">${H((HFD.find(h=>h[0]===+p.hoofdstuk)||[,""])[1])}</span></li>`).join("")}</ol></div>`;return}
  const p=K.list.find(x=>x.id===K.cur);if(!p)return;
  if(K.edit&&isMT()){body.innerHTML=bewerkHtml(p);return}
  const links=(p.links||[]).filter(l=>l&&l.url&&/^(https:\/\/|#)/.test(l.url));
  const terug=(start.length||q)?`<div class="row mw-terug" style="gap:8px">${start.length?'<button type="button" class="btn ghost" id="mw-start">&larr; Start hier</button>':""}${q?'<button type="button" class="btn ghost" id="mw-terug">Terug naar zoekresultaten</button>':""}</div>`:"";
  body.innerHTML=`${terug}<div class="card mw-page"><div class="row between" style="align-items:flex-start"><div><div class="eyebrow">${H((HFD.find(h=>h[0]===+p.hoofdstuk)||[,""])[1])}</div><h2>${H(p.titel)}</h2></div>${isMT()?'<button type="button" class="btn ghost" id="mw-edit">Bewerken</button>':""}</div>
    <div class="mw-blok"><h4>Wat het is</h4>${opmaak(p.wat)}</div>
    <div class="mw-blok"><h4>Hoe we het doen</h4>${opmaak(p.hoe)}</div>
    <div class="mw-blok mw-niet"><h4>Wat juist niet</h4>${opmaak(p.niet)}</div>
    ${links.length?`<div class="mw-blok"><h4>Links en bestanden</h4><ul>${links.map(l=>`<li><a href="${H(l.url)}"${l.url.startsWith("#")?"":' target="_blank" rel="noopener"'}>${H(l.label||l.url)}</a></li>`).join("")}</ul></div>`:""}
    <p class="muted mw-meta">${p.bijgewerkt?`Bijgewerkt op ${H(datum(p.bijgewerkt))}${p.bijgewerktDoor?" door "+H(p.bijgewerktDoor):""}`:""}</p></div>`}

function bewerkHtml(p){const links=(p.links||[]).map(l=>`${l.label||""} | ${l.url||""}`).join("\n");
  return `<form class="card f mw-page" id="mw-form"><div class="row between"><h2 style="margin:0">Pagina bewerken</h2><div class="row" style="gap:8px"><button type="button" class="btn ghost" id="mw-cancel">Annuleren</button><button type="submit" class="btn primary">Opslaan</button></div></div>
   <label class="full">Titel<input name="titel" required value="${H(p.titel)}"></label>
   <label>Hoofdstuk<select name="hoofdstuk">${HFD.map(([n,t])=>`<option value="${n}"${+p.hoofdstuk===n?" selected":""}>${n}. ${H(t)}</option>`).join("")}</select></label>
   <label>Volgorde binnen hoofdstuk<input name="volgorde" type="number" value="${H(p.volgorde??"")}"></label>
   <label>Positie in Start hier (leeg = niet)<input name="start" type="number" min="1" value="${H(p.start??"")}"></label>
   <label class="full">Wat het is<textarea name="wat" rows="4">${H(p.wat)}</textarea></label>
   <label class="full">Hoe we het doen<textarea name="hoe" rows="8">${H(p.hoe)}</textarea></label>
   <label class="full">Wat juist niet<textarea name="niet" rows="5">${H(p.niet)}</textarea></label>
   <label class="full">Links en bestanden (één per regel: naam | https://...)<textarea name="links" rows="3" placeholder="Werkinstructie offerte | https://...">${H(links)}</textarea></label>
   <p class="muted full" style="font-size:12px;margin:0">Tip: begin een regel met "- " voor een opsomming. Link in de tekst: [tekst](https://...). Zet hier geen wachtwoorden of klantgegevens.</p>
   <div class="full row between"><button type="button" class="btn ghost mw-del" id="mw-del">Pagina verwijderen</button></div></form>`}

/* ---------- Acties ---------- */
async function opslaan(f){const p=K.list.find(x=>x.id===K.cur);if(!p||!db())return;const v=n=>f.elements[n].value;
  const getal=x=>x===""?null:+x;
  const links=v("links").split("\n").map(r=>{const i=r.lastIndexOf("|");return i<0?{label:"",url:r.trim()}:{label:r.slice(0,i).trim(),url:r.slice(i+1).trim()}}).filter(l=>/^(https:\/\/|#)/.test(l.url));
  const d={hoofdstuk:+v("hoofdstuk"),titel:v("titel").trim(),wat:v("wat"),hoe:v("hoe"),niet:v("niet"),links,volgorde:getal(v("volgorde")),start:getal(v("start")),bijgewerkt:nowIso(),bijgewerktDoor:meNaam()};
  try{await db().collection("kennis").doc(p.id).set(d);K.edit=false;msg("Pagina opgeslagen.");render()}catch(e){msg(e.code==="not_granted"?"Je hebt geen schrijfrechten.":"Opslaan mislukt.")}}
async function nieuwePagina(){if(!isMT()||!db())return;const id=rid();
  const h=K.cur&&K.cur!=="__start"?(+(K.list.find(p=>p.id===K.cur)||{}).hoofdstuk||1):1;
  const max=Math.max(0,...K.list.filter(p=>+p.hoofdstuk===h).map(p=>+p.volgorde||0));
  try{await db().collection("kennis").doc(id).set({hoofdstuk:h,titel:"Nieuwe pagina",wat:"",hoe:"",niet:"",links:[],volgorde:max+1,start:null,bijgewerkt:nowIso(),bijgewerktDoor:meNaam()});K.cur=id;K.edit=true;render()}catch(e){msg("Aanmaken mislukt.")}}

document.addEventListener("click",e=>{const a=e.target.closest("section[data-p=medewerkers] a[href^='#']");if(!a)return;const h=a.getAttribute("href").slice(1);
  if(typeof TABS!=="undefined"&&TABS.includes(h)){e.preventDefault();try{showTab(h,true)}catch(x){}}});
document.addEventListener("click",async e=>{const t=e.target.closest("button");if(!t||!t.closest("section[data-p=medewerkers]"))return;
  if(t.dataset.hfd){const n=+t.dataset.hfd;if(K.open.has(n))K.open.delete(n);else K.open.add(n);bewaarOpen();render();return}
  if(t.id==="mw-start"){K.cur="__start";K.edit=false;K.uitZoek=!!K.zoek.trim();render();return}
  if(t.dataset.mw){const pp=K.list.find(x=>x.id===t.dataset.mw);if(pp&&!K.open.has(+pp.hoofdstuk)){K.open.add(+pp.hoofdstuk);bewaarOpen()}K.cur=t.dataset.mw;K.edit=false;K.uitZoek=!!K.zoek.trim();render();const b=$("mw-body");if(b&&matchMedia("(max-width:900px)").matches)b.scrollIntoView({behavior:"smooth"});return}
  if(t.id==="mw-terug"){K.uitZoek=false;K.edit=false;render();return}
  if(t.id==="mw-edit"){K.edit=true;render();return}
  if(t.id==="mw-cancel"){K.edit=false;render();return}
  if(t.id==="mw-new"){nieuwePagina();return}
  if(t.id==="mw-basis"){t.disabled=true;await plaatsBasis();return}
  if(t.id==="mw-del"){if(t.dataset.arm!=="1"){t.dataset.arm="1";t.textContent="Zeker weten? Klik nogmaals";setTimeout(()=>{t.dataset.arm="";t.textContent="Pagina verwijderen"},3000);return}
    try{await db().collection("kennis").doc(K.cur).delete();K.cur=null;K.edit=false;msg("Pagina verwijderd.");render()}catch(err){msg("Verwijderen mislukt. Alleen admins kunnen verwijderen.")}}});
document.addEventListener("submit",e=>{if(e.target.id==="mw-form"){e.preventDefault();opslaan(e.target)}});

function init(){const z=$("mw-zoek");if(z)z.addEventListener("input",()=>{K.zoek=z.value;K.uitZoek=false;render()});
  const wacht=()=>{if(!db()){render();setTimeout(wacht,700);return}
    db().collection("kennis").onSnapshot(snap=>{K.list=snap.docs.map(d=>({...d.data(),id:d.id}));K.geladen=true;if(!K.edit)render()},()=>{});};
  wacht()}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();
