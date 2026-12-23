/* FA COCKPIT: Afdelingen (werkwijze per afdeling), onderdeel van de pagina Medewerkers.
   Elke afdeling heeft hetzelfde skelet van vijf mappen. Zo is de opzet te kopiëren naar een ander bedrijf.
   Collectie `werkwijze`: id `_opzet` {bedrijf, afdelingen:[{id,naam,zin}]}; verder pagina's (vaste id's)
   {afd, map (waarom|wie|proces|template), titel, vraag, tekst, klaar (regel per punt), links:[{label,url}], volgorde,
    start (positie in Start hier van de afdeling), status (vast|concept), bron, bijgewerkt, bijgewerktDoor}.
   De vijfde map, Klaar is klaar, wordt opgebouwd uit `klaar` van de processen. {{bedrijf}} in tekst = naam uit _opzet.
   De inhoud staat bewust NIET in deze publieke repo: admins lezen hem in met de knop Inhoud inlezen. */
(function(){
"use strict";
const $=id=>document.getElementById(id);
const H=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const msg=t=>{try{toast(t)}catch(e){}};
const nu=()=>new Date().toISOString();
const COL="werkwijze";
const MAPPEN=[["waarom","Wat we doen en waarom"],["wie","Wie doet wat"],["proces","Zo werken we, stap voor stap"],["template","Templates en scripts"],["klaar","Klaar is klaar"]];
const mapNaam=k=>(MAPPEN.find(m=>m[0]===k)||[,""])[1];
const A={list:[],opzet:null,geladen:false,afd:"",cur:null,edit:false,zoek:""};
const db=()=>(typeof S!=="undefined"&&S.db)?S.db:null;
const isMT=()=>typeof S!=="undefined"&&!!S.canEdit;
const ik=()=>(typeof S!=="undefined"&&S.meName)||"";
const lees=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}};
const bewaar=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const datum=s=>s?new Date(s).toLocaleDateString("nl-NL",{day:"numeric",month:"long",year:"numeric"}):"";
const vul=t=>String(t??"").replace(/\{\{bedrijf\}\}/g,(A.opzet&&A.opzet.bedrijf)||"ons bedrijf");
const afds=()=>(A.opzet&&Array.isArray(A.opzet.afdelingen))?A.opzet.afdelingen:[];
const sorteer=a=>a.slice().sort((x,y)=>(x.volgorde||0)-(y.volgorde||0)||String(x.titel).localeCompare(String(y.titel)));
const regels=t=>vul(t).split("\n").map(r=>r.replace(/^\s*[-•]\s+/,"").trim()).filter(Boolean);

/* Opmaak, altijd eerst escapen: '## ' kop, '- ' opsomming, '1. ' genummerd, '| a | b |' tabel, **vet**, [tekst](https://…) */
function opmaak(t){const inl=s=>H(s).replace(/\[([^\]]+)\]\((https:\/\/[^\s)]+|#[a-z0-9\/_-]+)\)/gi,(m,a,u)=>`<a href="${u}"${u[0]==="#"?"":' target="_blank" rel="noopener"'}>${a}</a>`).replace(/\*\*([^*]+)\*\*/g,"<b>$1</b>");
  let out="",blok=null,buf=[];
  const sluit=()=>{if(!buf.length){blok=null;return}
    if(blok==="ul"||blok==="ol")out+=`<${blok}>${buf.map(x=>`<li>${inl(x)}</li>`).join("")}</${blok}>`;
    else if(blok==="tab"){const c=buf.map(r=>r.replace(/^\s*\||\|\s*$/g,"").split("|").map(x=>x.trim()));out+=`<div class="af-tab"><table><thead><tr>${c[0].map(x=>`<th>${inl(x)}</th>`).join("")}</tr></thead><tbody>${c.slice(1).map(r=>`<tr>${r.map(x=>`<td>${inl(x)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`}
    else out+=`<p>${buf.map(inl).join("<br>")}</p>`;buf=[];blok=null};
  const naar=b=>{if(blok!==b){sluit();blok=b}};
  for(const r of vul(t).replace(/\r/g,"").split("\n")){let m;
    if(!r.trim()){sluit();continue}
    if((m=r.match(/^##\s+(.*)$/))){sluit();out+=`<h4>${inl(m[1])}</h4>`;continue}
    if(/^\s*\|.*\|\s*$/.test(r)){naar("tab");buf.push(r);continue}
    if((m=r.match(/^\s*[-•]\s+(.*)$/))){naar("ul");buf.push(m[1]);continue}
    if((m=r.match(/^\s*\d+\.\s+(.*)$/))){naar("ol");buf.push(m[1]);continue}
    naar("p");buf.push(r)}
  sluit();return out}

const label=p=>p.status==="concept"?'<span class="af-concept">Concept</span>':"";
const knop=p=>`<button type="button" class="af-rij" data-af="${H(p.id)}"><b>${H(vul(p.titel)||"Naamloos")}</b>${label(p)}</button>`;
function checklist(p){const r=regels(p.klaar);if(!r.length)return"";const v=lees("fa-af-vink-"+p.id,[]);
  return `<div class="af-klaar"><div class="row between"><h4>Klaar als</h4><button type="button" class="af-link" data-wis="${H(p.id)}">Vinkjes wissen</button></div>${r.map((t,i)=>`<label><input type="checkbox" data-vink="${H(p.id)}" value="${i}"${v.includes(i)?" checked":""}><span>${H(t)}</span></label>`).join("")}</div>`}

function tabs(){const n=$("af-tabs");if(!n)return;
  n.innerHTML=afds().length?[["","Algemeen"],...afds().map(a=>[a.id,a.naam])].map(([id,t])=>`<button type="button" data-afd="${H(id)}" aria-pressed="${A.afd===id}">${H(t)}</button>`).join(""):"";
  n.hidden=!afds().length;
  const alg=!A.afd;for(const id of ["mw-algemeen","mw-kop"]){const e=$(id);if(e)e.hidden=!alg}
  const v=$("af-view");if(v)v.hidden=alg;
  const b=$("af-beheer");if(b)b.hidden=!isMT()}

function render(){tabs();const v=$("af-view");if(!v||!A.afd)return;const a=afds().find(x=>x.id===A.afd);if(!a){A.afd="";tabs();return}
  const ps=sorteer(A.list.filter(p=>p.afd===a.id));
  const zoek=`<div class="row between af-kop"><div><h2>${H(a.naam)}</h2><p class="muted">${H(vul(a.zin))}</p></div><input id="af-zoek" type="search" value="${H(A.zoek)}" placeholder="Zoek in alle afdelingen" aria-label="Zoek in alle afdelingen"></div>`;
  let h="";const p=A.list.find(x=>x.id===A.cur);
  if(A.edit&&p&&isMT())h=formulier(p);
  else if(A.zoek.trim())h='<div id="af-res"></div>';
  else if(A.cur==="klaar"){const k=ps.filter(x=>regels(x.klaar).length);
    h=`<button type="button" class="btn ghost" data-af="">&larr; ${H(a.naam)}</button><div class="card mw-page af-page"><h2>Klaar is klaar</h2><p class="muted">Pas door naar de volgende stap als alles hieronder af is. Vinkjes zie alleen jij, op dit apparaat.</p>${k.map(x=>`<h3><button type="button" class="af-link" data-af="${H(x.id)}">${H(vul(x.titel))}</button></h3>${checklist(x)}`).join("")||'<p class="muted">Nog geen checklists.</p>'}</div>`}
  else if(p&&p.afd===a.id){const links=(p.links||[]).filter(l=>l&&/^(https:\/\/|#)/.test(l.url||""));
    h=`<button type="button" class="btn ghost" data-af="">&larr; ${H(a.naam)}</button><div class="card mw-page af-page"><div class="row between" style="align-items:flex-start"><div><div class="muted">${H(mapNaam(p.map))}</div><h2>${H(vul(p.titel))} ${label(p)}</h2></div><div class="row" style="gap:8px">${p.map==="template"&&p.tekst?`<button type="button" class="btn ghost" data-kopie="${H(p.id)}">Kopieer tekst</button>`:""}${isMT()?'<button type="button" class="btn ghost" id="af-edit">Bewerken</button>':""}</div></div>
     ${p.tekst?opmaak(p.tekst):`<p class="muted">Nog in te vullen. ${H(vul(p.vraag))}</p>`}${checklist(p)}
     ${links.length?`<h4>Links</h4><ul>${links.map(l=>`<li><a href="${H(l.url)}"${l.url[0]==="#"?"":' target="_blank" rel="noopener"'}>${H(l.label||l.url)}</a></li>`).join("")}</ul>`:""}
     <p class="muted mw-meta">${[p.bijgewerkt?`Bijgewerkt op ${H(datum(p.bijgewerkt))}${p.bijgewerktDoor?" door "+H(p.bijgewerktDoor):""}`:"",p.bron?"Bron: "+H(p.bron):""].filter(Boolean).join(" · ")}</p></div>`}
  else{A.cur=null;const st=ps.filter(x=>x.start).sort((x,y)=>x.start-y.start);
    h=`${st.length?`<div class="card af-start"><h3>Nieuw bij ${H(a.naam)}? Lees dit eerst, in deze volgorde</h3><ol>${st.map(x=>`<li><button type="button" class="af-link" data-af="${H(x.id)}">${H(vul(x.titel).replace(/^\d+\.\s+/,""))}</button></li>`).join("")}</ol></div>`:""}
     <div class="af-mappen">${MAPPEN.map(([k,t])=>{const in_=k==="klaar"?[]:ps.filter(x=>x.map===k);const n=ps.filter(x=>regels(x.klaar).length).length;
      return `<section class="card"><h3>${H(t)}</h3>${k==="klaar"?`<p class="muted">Per proces: wat af moet zijn voordat je doorgaat.</p><button type="button" class="af-rij" data-af="klaar"><b>${n===1?"1 checklist":n+" checklists"} bekijken</b></button>`:(in_.map(knop).join("")||'<p class="muted">Nog geen pagina\'s</p>')}${isMT()&&k!=="klaar"?`<button type="button" class="af-link af-plus" data-nieuw="${k}">Pagina toevoegen</button>`:""}</section>`}).join("")}</div>`}
  v.innerHTML=zoek+h;if($("af-res"))resultaten()}
function resultaten(){const w=A.zoek.toLowerCase().split(/\s+/).filter(Boolean);const r=sorteer(A.list.filter(p=>{const t=vul([p.titel,p.tekst,p.klaar].join(" ")).toLowerCase();return w.every(x=>t.includes(x))}));
  $("af-res").innerHTML=`<div class="card"><h3>${r.length?(r.length===1?"1 pagina":r.length+" pagina's")+" gevonden":"Niets gevonden"}</h3>${r.map(p=>`<button type="button" class="af-rij" data-af="${H(p.id)}"><b>${H(vul(p.titel))}</b><span class="muted">${H((afds().find(a=>a.id===p.afd)||{}).naam||"")}</span></button>`).join("")}</div>`}

function formulier(p){return `<form class="card f mw-page" id="af-form"><div class="row between full"><h2 style="margin:0">Pagina bewerken</h2><div class="row" style="gap:8px"><button type="button" class="btn ghost" id="af-stop">Annuleren</button><button type="submit" class="btn primary">Opslaan</button></div></div>
  <label class="full">Titel<input name="titel" required value="${H(p.titel)}"></label>
  <label>Map<select name="map">${MAPPEN.filter(m=>m[0]!=="klaar").map(([k,t])=>`<option value="${k}"${p.map===k?" selected":""}>${H(t)}</option>`).join("")}</select></label>
  <label>Status<select name="status"><option value="vast"${p.status!=="concept"?" selected":""}>Vastgesteld</option><option value="concept"${p.status==="concept"?" selected":""}>Concept</option></select></label>
  <label>Volgorde in de map<input name="volgorde" type="number" value="${H(p.volgorde??"")}"></label><label>Positie in de leesroute (leeg = niet)<input name="start" type="number" min="1" value="${H(p.start??"")}"></label>
  <label class="full">Tekst<textarea name="tekst" rows="16">${H(p.tekst)}</textarea></label>
  <label class="full">Klaar als (één punt per regel)<textarea name="klaar" rows="6">${H(p.klaar)}</textarea></label>
  <label class="full">Links (één per regel: naam | https://...)<textarea name="links" rows="3">${H((p.links||[]).map(l=>`${l.label||""} | ${l.url||""}`).join("\n"))}</textarea></label>
  <p class="muted full" style="font-size:12px;margin:0">Opmaak: "## " voor een kop, "- " voor een opsomming, "1. " voor stappen, "| a | b |" voor een tabel. {{bedrijf}} wordt de bedrijfsnaam. Geen wachtwoorden of klantgegevens.</p>
  <div class="full"><button type="button" class="btn ghost mw-del" id="af-del">Pagina verwijderen</button></div></form>`}
async function opslaan(f){const p=A.list.find(x=>x.id===A.cur);if(!p||!db())return;const v=n=>f.elements[n].value,g=x=>x===""?null:+x;const {id,...oud}=p;
  const links=v("links").split("\n").map(r=>{const i=r.lastIndexOf("|");return i<0?{label:"",url:r.trim()}:{label:r.slice(0,i).trim(),url:r.slice(i+1).trim()}}).filter(l=>/^(https:\/\/|#)/.test(l.url));
  try{A.edit=false;await db().collection(COL).doc(id).set({...oud,titel:v("titel").trim(),map:v("map"),status:v("status"),volgorde:g(v("volgorde")),start:g(v("start")),tekst:v("tekst"),klaar:v("klaar"),links,bijgewerkt:nu(),bijgewerktDoor:ik()});msg("Pagina opgeslagen.")}
  catch(e){A.edit=true;msg("Opslaan mislukt. Je tekst staat er nog.")}}

/* ---------- Meenemen naar een ander bedrijf ---------- */
function download(leeg){const o={soort:"werkwijze",versie:1,opzet:{bedrijf:leeg?"":(A.opzet||{}).bedrijf||"",afdelingen:afds()},paginas:A.list.map(p=>{const q={...p};delete q.bijgewerkt;delete q.bijgewerktDoor;if(leeg){q.tekst="";q.klaar="";q.links=[];q.status="concept";delete q.bron}return q})};
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify(o,null,1)],{type:"application/json"}));a.download=leeg?"werkwijze-leeg-skelet.json":"werkwijze-compleet.json";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
/* Voegt alleen toe wat er nog niet staat: bestaande pagina's worden nooit overschreven. */
async function inlezen(file){if(!isMT()||!db())return;if(!A.geladen){msg("Nog even laden, probeer het zo opnieuw.");return}let o;try{o=JSON.parse(await file.text())}catch(e){msg("Dit bestand is niet te lezen.");return}
  const goed=o&&o.soort==="werkwijze"&&o.opzet&&Array.isArray(o.opzet.afdelingen)&&Array.isArray(o.paginas)&&o.paginas.every(p=>p&&/^[a-z0-9-]+$/.test(p.id||"")&&p.afd&&p.titel&&["waarom","wie","proces","template"].includes(p.map));
  if(!goed){msg("Dit is geen geldig werkwijze-bestand.");return}
  const er=new Set(A.list.map(p=>p.id)),nieuw=o.paginas.filter(p=>!er.has(p.id));let n=0;
  try{for(const p of nieuw){const {id,...d}=p;await db().collection(COL).doc(id).set({...d,bijgewerkt:nu(),bijgewerktDoor:ik()});n++}
    if(!A.opzet)await db().collection(COL).doc("_opzet").set({...o.opzet,bijgewerkt:nu(),bijgewerktDoor:ik()});
    msg(`${n} pagina's toegevoegd${er.size?`, ${o.paginas.length-n} stonden er al`:""}.`)}
  catch(e){msg(`Gestopt na ${n} pagina's. Lees het bestand opnieuw in, dan gaat hij verder.`)}}

/* ---------- Acties ---------- */
document.addEventListener("click",async e=>{const t=e.target.closest("button,a");if(!t||!t.closest("section[data-p=medewerkers]"))return;const d=t.dataset;
  if(d.afd!==undefined){if(A.edit){msg("Sla eerst op of klik Annuleren.");return}A.afd=d.afd;A.cur=null;A.zoek="";bewaar("fa-af-afd",A.afd);render();return}
  if(d.af!==undefined){const p=A.list.find(x=>x.id===d.af);if(p)A.afd=p.afd;A.cur=d.af||null;A.zoek="";render();$("af-tabs").scrollIntoView({block:"start"});return}
  if(d.wis){bewaar("fa-af-vink-"+d.wis,[]);render();return}
  if(d.kopie){const p=A.list.find(x=>x.id===d.kopie);try{await navigator.clipboard.writeText(vul(p.tekst).replace(/^## /gm,"").replace(/\*\*/g,""));msg("Gekopieerd.")}catch(x){msg("Kopiëren lukt niet in deze browser.")}return}
  if(d.nieuw&&isMT()&&db()){const id=A.afd+"-"+Date.now().toString(36);const v=Math.max(0,...A.list.filter(p=>p.afd===A.afd&&p.map===d.nieuw).map(p=>+p.volgorde||0))+1;
    const n={afd:A.afd,map:d.nieuw,titel:"Nieuwe pagina",vraag:"",tekst:"",klaar:"",links:[],volgorde:v,start:null,status:"concept",bijgewerkt:nu(),bijgewerktDoor:ik()};
    try{await db().collection(COL).doc(id).set(n);A.cur=id;A.edit=true;render()}catch(x){msg("Aanmaken mislukt.")}return}
  if(t.id==="af-edit"){A.edit=true;render()}
  else if(t.id==="af-stop"){A.edit=false;render()}
  else if(t.id==="af-lees")$("af-file").click();
  else if(t.id==="af-leeg")download(true);
  else if(t.id==="af-alles")download(false);
  else if(t.id==="af-del"){if(d.arm!=="1"){d.arm="1";t.textContent="Zeker weten? Klik nogmaals";setTimeout(()=>{d.arm="";t.textContent="Pagina verwijderen"},3000);return}
    try{await db().collection(COL).doc(A.cur).delete();A.cur=null;A.edit=false;msg("Pagina verwijderd.");render()}catch(x){msg("Verwijderen mislukt.")}}});
document.addEventListener("change",e=>{const t=e.target;if(t.dataset&&t.dataset.vink){const k="fa-af-vink-"+t.dataset.vink,s=new Set(lees(k,[]));t.checked?s.add(+t.value):s.delete(+t.value);bewaar(k,[...s])}
  if(t.id==="af-file"&&t.files[0]){inlezen(t.files[0]);t.value=""}});
document.addEventListener("input",e=>{if(e.target.id!=="af-zoek")return;const had=!!A.zoek.trim();A.zoek=e.target.value;if(had&&A.zoek.trim())resultaten();else{const p=e.target.selectionStart;render();const z=$("af-zoek");z.focus();try{z.setSelectionRange(p,p)}catch(x){}}});
document.addEventListener("submit",e=>{if(e.target.id==="af-form"){e.preventDefault();opslaan(e.target)}});

function init(){A.afd=lees("fa-af-afd","")||"";const wacht=()=>{if(!db()){setTimeout(wacht,700);return}
    db().collection(COL).onSnapshot(s=>{const alle=s.docs.map(d=>({...d.data(),id:d.id}));A.opzet=alle.find(d=>d.id==="_opzet")||null;A.list=alle.filter(d=>d.id!=="_opzet");A.geladen=true;if(!A.edit)render()},()=>{})};wacht()}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();
