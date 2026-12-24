/* FA COCKPIT: Doorverwezen leads (menu Data, Sales; alleen zichtbaar voor admins).
   Vervangt het tabblad 'Doorverwezen leads' uit de Google Sheet DASHBOARD FA 2026: zelfde kolommen, direct in de cel bewerken.
   Collectie `doorverwijzingen` (id = willekeurig): {klant, bedrijf, datum, leverancier, order, status, ontvangen, commissie, opmerking,
   volgorde, bijgewerkt, bijgewerktDoor}. Alle velden behalve volgorde zijn tekst, zoals in de Sheet.
   Commissie: bedrag, percentage (dan percentage x ordergrootte) of tekst zoals 'nnb' (telt niet mee).
   Deze repo is publiek: klantgegevens nooit in de code zetten, alleen via de knop Plakken uit Google Sheets. */
(function(){
"use strict";
const $=id=>document.getElementById(id);
const H=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const msg=t=>{try{toast(t)}catch(e){}};
const rid=()=>Array.from(crypto.getRandomValues(new Uint8Array(10)),b=>"abcdefghijklmnopqrstuvwxyz0123456789"[b%36]).join("");
const KOL=[["klant","Klantnaam",120],["bedrijf","Bedrijf",120],["datum","Datum overdracht",100],["leverancier","Leverancier",130],["order","Verwachte ordergrootte",110],["status","Status",125],["ontvangen","Commissie ontvangen",90],["commissie","Bedrag / % commissie",110],["opmerking","Opmerkingen / afspraak",150]];
const KEUZE={status:["Open","Akkoord","Niet doorgegaan"],ontvangen:["Ja","Nee"]};
const KLEUR={Akkoord:"good",Ja:"good",Open:"warn","Niet doorgegaan":"bad",Nee:"bad"};
const D={list:[],geladen:false,fout:"",zoek:"",plak:false,wacht:false,rij:Promise.resolve()};
function db(){return (typeof S!=="undefined"&&S.db)?S.db:null}
function mag(){return typeof S!=="undefined"&&!!S.canEdit}
const meNaam=()=>(typeof S!=="undefined"&&S.meName)||"";

/* ---------- Rekenen ---------- */
function getal(v){let s=String(v??"").replace(/[€\s\u00a0]/g,"");if(!/^-?[\d.,]+$/.test(s)||!/\d/.test(s))return null;
  if(s.includes(","))s=s.replace(/\./g,"").replace(",",".");else if(/^-?\d{1,3}(\.\d{3})+$/.test(s))s=s.replace(/\./g,"");
  const n=Number(s);return Number.isFinite(n)?n:null}
const euro=n=>"€ "+n.toLocaleString("nl-NL",{minimumFractionDigits:2,maximumFractionDigits:2});
function pct(v){const m=String(v??"").trim().match(/^([\d.,]+)\s*%$/);return m?getal(m[1]):null}
function commissie(r){const p=pct(r.commissie);if(p!=null){const o=getal(r.order);return o==null?null:Math.round(o*p)/100}return getal(r.commissie)}
const soort=r=>r.ontvangen==="Ja"?"ontvangen":r.status==="Akkoord"?"akkoord":r.status==="Open"?"open":"";
function netjes(k,v){v=String(v??"").trim();if(k==="order"||k==="commissie"){const n=getal(v);if(n!=null)return euro(n)}return v}
const sorteer=a=>a.slice().sort((x,y)=>(+x.volgorde||0)-(+y.volgorde||0)||x.id.localeCompare(y.id));
const leeg=r=>!KOL.some(([k])=>r[k]);

/* ---------- Weergave ---------- */
function cel(r,[k,label]){const v=r[k]||"";
  if(KEUZE[k]){const opt=KEUZE[k].includes(v)||!v?KEUZE[k]:[...KEUZE[k],v];
    return `<select data-k="${k}" aria-label="${H(label)}" class="dv-s ${KLEUR[v]||""}"><option value=""></option>${opt.map(o=>`<option${o===v?" selected":""}>${H(o)}</option>`).join("")}</select>`}
  const b=k==="commissie"&&pct(v)!=null?commissie(r):null;
  return `<input data-k="${k}" aria-label="${H(label)}" value="${H(v)}"${k==="order"||k==="commissie"?' class="dv-r"':""}>${b!=null?`<div class="dv-c">= ${euro(b)}</div>`:""}`}
function totalen(){const t={ontvangen:[0,0,0],akkoord:[0,0,0],open:[0,0,0]};
  for(const r of D.list){const s=soort(r);if(!s)continue;const c=commissie(r);t[s][1]++;if(c==null)t[s][2]++;else t[s][0]+=c}return t}
function renderSom(){const el=$("dv-som");if(!el)return;const t=totalen();
  el.innerHTML=[["ontvangen","Commissie ontvangen"],["akkoord","Akkoord, nog te ontvangen"],["open","Open"]].map(([k,l])=>
    `<div class="card"><div class="muted" style="font-size:12px">${l}</div><div class="dv-g">${euro(t[k][0])}</div><div class="muted" style="font-size:12px">${t[k][1]} ${t[k][1]===1?"lead":"leads"}${t[k][2]?`, waarvan ${t[k][2]} zonder bedrag`:""}</div></div>`).join("");
  const per=new Map();for(const r of D.list){if(leeg(r))continue;const n=(r.leverancier||"").trim()||"Geen leverancier",key=n.toLowerCase();
    const p=per.get(key)||{n,a:0,ontvangen:0,akkoord:0,open:0};p.a++;const s=soort(r),c=commissie(r);if(s&&c!=null)p[s]+=c;per.set(key,p)}
  $("dv-lev").innerHTML=`<table class="ds-tb"><thead><tr><th>Leverancier</th><th class="r">Leads</th><th class="r">Ontvangen</th><th class="r">Akkoord, nog te ontvangen</th><th class="r">Open</th></tr></thead><tbody>${[...per.values()].sort((a,b)=>b.a-a.a||a.n.localeCompare(b.n)).map(p=>`<tr><td>${H(p.n)}</td><td class="r">${p.a}</td><td class="r">${euro(p.ontvangen)}</td><td class="r">${euro(p.akkoord)}</td><td class="r">${euro(p.open)}</td></tr>`).join("")||'<tr><td colspan="5" class="muted">Nog geen leads.</td></tr>'}</tbody></table>`}
function renderTabel(){const el=$("dv-tb");if(!el)return;const q=D.zoek.trim().toLowerCase();
  const rows=sorteer(D.list).filter(r=>!q||KOL.some(([k])=>String(r[k]||"").toLowerCase().includes(q)));
  const x=el.scrollLeft;
  el.innerHTML=`<table class="ds-tb dv-tb"><thead><tr>${KOL.map(([,l,w])=>`<th style="min-width:${w}px">${l}</th>`).join("")}<th></th></tr></thead><tbody>${rows.map(r=>`<tr data-id="${H(r.id)}">${KOL.map(c=>`<td>${cel(r,c)}</td>`).join("")}<td><button type="button" class="dv-del" aria-label="Regel verwijderen" title="Regel verwijderen">×</button></td></tr>`).join("")||`<tr><td colspan="10" class="muted">${q?"Niets gevonden.":"Nog geen leads. Voeg een regel toe of plak ze uit Google Sheets."}</td></tr>`}</tbody></table>`;
  el.scrollLeft=x}
function render(){const m=$("dv-main"),n=$("dv-melding");if(!m)return;
  const t=!mag()?"Deze pagina is alleen voor Stijn, Sil, Timo en Jeroen.":D.fout?D.fout:!D.geladen?"Laden…":"";
  n.textContent=t;n.hidden=!t;m.hidden=!!t;if(t)return;
  renderSom();
  /* Niet onder iemands handen vandaan verversen */
  if($("dv-tb").contains(document.activeElement)&&document.activeElement!==document.body){D.wacht=true;return}
  D.wacht=false;renderTabel()}

/* ---------- Opslaan: alleen het gewijzigde veld, bovenop de laatste stand ---------- */
const foutTekst=e=>e&&e.code==="not_granted"?"Je hebt hier geen schrijfrechten voor.":"Opslaan mislukt. Probeer het opnieuw.";
async function schrijf(id,d){const {id:_,...rest}=d;await db().collection("doorverwijzingen").doc(id).set({...rest,bijgewerkt:new Date().toISOString(),bijgewerktDoor:meNaam()})}
const volgende=()=>D.list.reduce((m,r)=>Math.max(m,+r.volgorde||0),0)+1;
async function wijzig(inp){const tr=inp.closest("tr[data-id]"),r=tr&&D.list.find(x=>x.id===tr.dataset.id);if(!r||!mag())return;
  const k=inp.dataset.k,v=netjes(k,inp.value),oud=r[k]||"";if(v===oud){inp.value=v;return}
  inp.value=v;if(KEUZE[k])inp.className="dv-s "+(KLEUR[v]||"");
  /* Na elkaar wegschrijven, steeds bovenop de laatste stand: snel twee cellen wijzigen overschrijft elkaar dan niet */
  const taak=D.rij.then(()=>new Promise(k=>setTimeout(k,0))).then(()=>{const nu=D.list.find(x=>x.id===r.id);if(nu)return schrijf(r.id,{...nu,[k]:v})});
  D.rij=taak.catch(()=>{});D.wacht=true;
  try{await taak}catch(e){inp.value=oud;if(KEUZE[k])inp.className="dv-s "+(KLEUR[oud]||"");msg(foutTekst(e))}}

/* ---------- Plakken uit Google Sheets ---------- */
function tsv(t){const out=[];let row=[],c="",q=false;t=t.replace(/\r\n?/g,"\n");
  for(let i=0;i<t.length;i++){const ch=t[i];
    if(q){if(ch==='"'){if(t[i+1]==='"'){c+='"';i++}else q=false}else c+=ch}
    else if(ch==='"'&&c==="")q=true;else if(ch==="\t"){row.push(c);c=""}else if(ch==="\n"){row.push(c);out.push(row);row=[];c=""}else c+=ch}
  row.push(c);out.push(row);return out.map(r=>r.map(x=>x.replace(/\s+/g," ").trim()))}
function lees(t){let rows=tsv(t).filter(r=>r.some(Boolean));const kop=rows.findIndex(r=>r.some(c=>/^klantnaam$/i.test(c)));let start=0;
  if(kop>=0){start=rows[kop].findIndex(c=>/^klantnaam$/i.test(c));rows=rows.slice(kop+1)}
  else{rows=rows.filter(r=>r.filter(Boolean).length>1);if(rows.length&&rows.every(r=>!r[0]))start=1}
  const sleutel=r=>[r.klant,r.leverancier,r.datum].map(x=>String(x||"").trim().toLowerCase()).join("|");
  const al=new Set(D.list.map(sleutel));let dubbel=0;const nieuw=[];
  for(const c of rows){const r={};KOL.forEach(([k],i)=>r[k]=netjes(k,c[start+i]));if(!r.klant&&!r.bedrijf)continue;
    if(al.has(sleutel(r))){dubbel++;continue}nieuw.push(r)}
  return {nieuw,dubbel}}
function plakInfo(){const {nieuw,dubbel}=lees($("dv-plak-in").value);$("dv-plak-ok").disabled=!nieuw.length;
  $("dv-plak-info").textContent=$("dv-plak-in").value.trim()?`${nieuw.length} ${nieuw.length===1?"regel":"regels"} om over te nemen${dubbel?`, ${dubbel} staan er al in`:""}.`:""}
async function neemOver(){const {nieuw}=lees($("dv-plak-in").value);if(!nieuw.length||!mag())return;const b=$("dv-plak-ok");b.disabled=true;let v=volgende(),n=0;
  try{for(const r of nieuw){await schrijf(rid(),{...r,volgorde:v++});n++}
    $("dv-plak-in").value="";$("dv-plak").hidden=true;plakInfo();msg(`${n} ${n===1?"regel":"regels"} overgenomen.`)}
  catch(e){msg(`${n} van ${nieuw.length} overgenomen. ${foutTekst(e)}`);plakInfo()}}

/* ---------- Bediening ---------- */
document.addEventListener("click",async e=>{const t=e.target.closest("button");if(!t||!t.closest("section[data-p=doorverwezen]")||!mag()||!db())return;
  if(t.id==="dv-new"){t.disabled=true;const id=rid();D.zoek="";$("dv-zoek").value="";
    try{await schrijf(id,{klant:"",bedrijf:"",datum:new Date().toLocaleDateString("nl-NL",{day:"2-digit",month:"2-digit",year:"numeric"}),leverancier:"",order:"",status:"Open",ontvangen:"Nee",commissie:"",opmerking:"",volgorde:volgende()});
      renderTabel();const i=document.querySelector(`#dv-tb tr[data-id="${id}"] input`);if(i){i.scrollIntoView({block:"center"});i.focus()}}
    catch(x){msg(foutTekst(x))}t.disabled=false;return}
  if(t.id==="dv-plak-btn"){$("dv-plak").hidden=!$("dv-plak").hidden;if(!$("dv-plak").hidden)$("dv-plak-in").focus();return}
  if(t.id==="dv-plak-ok"){neemOver();return}
  if(t.classList.contains("dv-del")){if(t.dataset.arm!=="1"){t.dataset.arm="1";t.textContent="Zeker?";setTimeout(()=>{t.dataset.arm="";t.textContent="×"},3000);return}
    const id=t.closest("tr").dataset.id;t.blur();try{await db().collection("doorverwijzingen").doc(id).delete();msg("Regel verwijderd.")}catch(x){msg("Verwijderen mislukt.")}}});
function init(){const tb=$("dv-tb");if(!tb)return;
  tb.addEventListener("change",e=>{if(e.target.dataset.k)wijzig(e.target)});
  tb.addEventListener("keydown",e=>{if(e.key!=="Enter"||e.target.tagName!=="INPUT")return;e.preventDefault();const tr=e.target.closest("tr"),n=e.shiftKey?tr.previousElementSibling:tr.nextElementSibling;const i=n&&n.querySelector(`[data-k="${e.target.dataset.k}"]`);if(i)i.focus();else e.target.blur()});
  tb.addEventListener("focusout",()=>setTimeout(()=>{if(D.wacht&&!tb.contains(document.activeElement))render()},0));
  $("dv-zoek").addEventListener("input",e=>{D.zoek=e.target.value;renderTabel()});
  $("dv-plak-in").addEventListener("input",plakInfo);
  const wacht=()=>{if(!db()||!S.meId){render();setTimeout(wacht,700);return}
    if(!mag()){render();return}
    db().collection("doorverwijzingen").onSnapshot(snap=>{D.list=snap.docs.map(d=>({...d.data(),id:d.id}));D.geladen=true;D.fout="";render()},()=>{D.fout="Laden mislukt. Ververs de pagina.";render()})};
  wacht()}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();
