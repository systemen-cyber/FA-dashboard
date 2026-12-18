/* FA COCKPIT: Ontwikkeling (tools voor de groei van medewerkers, zoals de DISC-test).
   Collectie `ontwikkeling` (id = willekeurig): {naam, uitleg, url (alleen https), volgorde, bijgewerkt, bijgewerktDoor}.
   Iedereen ziet de kaarten, Openen = nieuw tabblad. Toevoegen, bewerken en verwijderen alleen admins (MT) in de interface. */
(function(){
"use strict";
const $=id=>document.getElementById(id);
const H=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const msg=t=>{try{toast(t)}catch(e){}};
const rid=()=>Array.from(crypto.getRandomValues(new Uint8Array(10)),b=>"abcdefghijklmnopqrstuvwxyz0123456789"[b%36]).join("");
const O={list:[],geladen:false,edit:null};
function db(){return (typeof S!=="undefined"&&S.db)?S.db:null}
function meNaam(){return (typeof S!=="undefined"&&S.meName)||""}
function isMT(){return typeof S!=="undefined"&&!!S.canEdit}
const okUrl=u=>/^https:\/\/[^\s"'<>]+$/i.test(String(u||"").trim());
const DISC={naam:"DISC-test",uitleg:"Ontdek je gedragsstijl: hoe je communiceert, samenwerkt en beslissingen neemt. Handig om elkaar beter te begrijpen.",url:"https://disc-profiel.netlify.app"};
const sorteer=a=>a.slice().sort((x,y)=>(+x.volgorde||0)-(+y.volgorde||0)||String(x.naam).localeCompare(String(y.naam)));

function formHtml(t){return `<form class="card f ow-kaart" id="ow-form"><h3 style="margin:0 0 4px">${t.id?"Tool bewerken":"Nieuwe tool"}</h3>
  <label class="full">Naam<input name="naam" required value="${H(t.naam)}"></label>
  <label class="full">Korte uitleg<textarea name="uitleg" rows="3">${H(t.uitleg)}</textarea></label>
  <label class="full">Link (https://...)<input name="url" required value="${H(t.url)}" placeholder="https://"></label>
  <label>Volgorde<input name="volgorde" type="number" value="${H(t.volgorde??"")}"></label>
  <div class="full row between">${t.id?'<button type="button" class="btn ghost ow-del" id="ow-del">Verwijderen</button>':"<span></span>"}<div class="row" style="gap:8px"><button type="button" class="btn ghost" id="ow-cancel">Annuleren</button><button type="submit" class="btn primary">Opslaan</button></div></div></form>`}

function render(){const body=$("ow-body");if(!body)return;const tools=$("ow-tools");if(tools)tools.hidden=!isMT();
  if(!db()){body.innerHTML='<p class="muted">Log in om de tools te zien.</p>';return}
  if(!O.geladen){body.innerHTML='<p class="muted">Laden…</p>';return}
  const ls=sorteer(O.list);let h="";
  if(O.edit==="__nieuw")h+=formHtml({naam:"",uitleg:"",url:"",volgorde:(ls.length?Math.max(...ls.map(t=>+t.volgorde||0))+1:1)});
  h+=ls.map(t=>O.edit===t.id?formHtml(t):`<div class="card ow-kaart"><h3>${H(t.naam||"Naamloos")}</h3><p class="muted">${H(t.uitleg)}</p>
    <div class="row between" style="margin-top:auto">${okUrl(t.url)?`<a class="btn primary" href="${H(t.url.trim())}" target="_blank" rel="noopener">Openen</a>`:'<span class="muted">Geen geldige link</span>'}${isMT()?`<button type="button" class="btn ghost" data-ow="${H(t.id)}">Bewerken</button>`:""}</div></div>`).join("");
  if(!ls.length&&O.edit!=="__nieuw")h=`<div class="card"><h3>Nog geen tools</h3><p class="muted">${isMT()?"Plaats de DISC-test als eerste tool, of voeg zelf een tool toe met Nieuwe tool.":"Het MT zet hier binnenkort de eerste tools neer."}</p>${isMT()?'<button type="button" class="btn primary" id="ow-disc">DISC-test plaatsen</button>':""}</div>`;
  body.innerHTML=`<div class="ow-grid">${h}</div>`}

async function bewaar(id,d){try{await db().collection("ontwikkeling").doc(id).set({...d,bijgewerkt:new Date().toISOString(),bijgewerktDoor:meNaam()});O.edit=null;msg("Opgeslagen.");render()}catch(e){msg("Opslaan mislukt.")}}

document.addEventListener("click",async e=>{const t=e.target.closest("button");if(!t||!t.closest("section[data-p=ontwikkeling]"))return;
  if(t.id==="ow-new"){O.edit="__nieuw";render();return}
  if(t.id==="ow-cancel"){O.edit=null;render();return}
  if(t.dataset.ow){O.edit=t.dataset.ow;render();return}
  if(t.id==="ow-disc"){if(!isMT()||O.list.length)return;t.disabled=true;await bewaar(rid(),{...DISC,volgorde:1});return}
  if(t.id==="ow-del"){if(t.dataset.arm!=="1"){t.dataset.arm="1";t.textContent="Zeker weten? Klik nogmaals";setTimeout(()=>{t.dataset.arm="";t.textContent="Verwijderen"},3000);return}
    try{await db().collection("ontwikkeling").doc(O.edit).delete();O.edit=null;msg("Verwijderd.");render()}catch(err){msg("Verwijderen mislukt. Alleen admins kunnen verwijderen.")}}});
document.addEventListener("submit",e=>{if(e.target.id!=="ow-form")return;e.preventDefault();if(!isMT())return;const f=e.target,v=n=>f.elements[n].value;
  const url=v("url").trim();if(!okUrl(url)){msg("De link moet beginnen met https://");return}
  bewaar(O.edit==="__nieuw"?rid():O.edit,{naam:v("naam").trim(),uitleg:v("uitleg").trim(),url,volgorde:v("volgorde")===""?null:+v("volgorde")})});

function init(){const wacht=()=>{if(!db()){render();setTimeout(wacht,700);return}
    db().collection("ontwikkeling").onSnapshot(snap=>{O.list=snap.docs.map(d=>({...d.data(),id:d.id}));O.geladen=true;if(!O.edit)render()},()=>{})};
  wacht()}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();
