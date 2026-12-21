/* FA COCKPIT: MT-map, pagina Maandoverleg.
   Alleen admins (MT), achter hetzelfde pincodeslot als Cijfers & begroting (FIN.open in index.html).
   Leest alleen data die de cockpit al heeft (leads, intakes, marge, targets, orderportefeuille) voor de maand bovenin.
   Niets opnieuw opslaan. Klik op een getal = de lijst erachter. */
(function(){
"use strict";
const ACT=[];
const MO={fp:"m"};
const klik=(fn,html,tag)=>{ACT.push(fn);return `<${tag||"div"} class="card mo-klik" data-mo="${ACT.length-1}" title="Klik voor de lijst" style="cursor:pointer">${html}</${tag||"div"}>`};
const stat=(n,v,sub)=>`<div class="eyebrow">${n}</div><div class="stat num">${v}</div><div class="muted" style="font-size:12px">${sub||""}</div>`;
const st=j=>`<span class="status ${j.cls}" style="padding:1px 8px">${j.label}</span>`;
const dealsVan=(M,f)=>M.filter(f);
const isOverig=l=>l.type!=="E-book"&&l.type!=="Offerteaanvraag";

function renderMT(){
  const el=document.getElementById("mo-main");if(!el)return;
  if(!(FIN.open&&S.canEdit)){el.innerHTML="";return}
  const sub=document.getElementById("mo-sub");
  const m=S.month;if(!m){el.innerHTML="";return}
  if(sub)sub.textContent=monthLabel(m).replace(/^./,c=>c.toUpperCase())+". Kies de maand bovenin. Klik op een getal voor de lijst.";
  ACT.length=0;
  const s=stats(m),T=s.T,mo=monthLabel(m);
  const V=s.M.filter(x=>x.soort==="Voortraject");

  // 1. Funnel
  const fun=[["Leads",s.leads,T.fa_leads,false,()=>openDetail("Leads",`${mo} · ${s.leads} leads.`,leadLijst(s.L,true))],
    ["Intakes",s.intakes,T.fa_intakes,false,()=>openDetail("Intakes",`${mo} · ${s.intakes} intakes, geteld op de datum van inplannen.`,intakeLijst(s.I))],
    ["Voortrajecten",V.length,T.fa_voortrajecten,false,()=>openDetail("Voortrajecten",`${mo} · ${V.length} deals.`,dealLijst(V))],
    ["Bruto marge",s.bruto,T.fa_bruto,true,()=>openDetail("Bruto marge",`${mo} · ${s.M.length} deals.`,dealLijst(s.M))]];
  const h1=fun.map(([n,v,t,money,fn])=>{const j=judge(v,t,m,money);return klik(fn,stat(n,money?eur(v):fmtN(v),t?`van ${money?eur(t):fmtN(t)} · ${st(j)}`:"nog geen target"))}).join("");

  // 2. Leads per soort
  const tOf=+T.fa_offertes||25;
  const soorten=[["Offerteaanvragen",l=>l.type==="Offerteaanvraag",tOf],["Softleads",l=>l.type==="E-book",null],["Overige aanvragen",isOverig,null]];
  const h2=soorten.map(([n,f,t])=>{const LL=s.L.filter(f);const j=judge(LL.length,t,m,false);
    return klik(()=>openDetail(n,`${mo} · ${LL.length} ${LL.length===1?"lead":"leads"}.`,leadLijst(LL,true)),stat(n,fmtN(LL.length),t?`van ${t} · ${st(j)}`:n==="Softleads"?"e-books":"bellen, mail, netwerk, social"))}).join("");

  // 3. Targets per persoon: dezelfde kaarten als Overzicht
  const h3=peopleHtml(m,s);

  // 4. Bruto marge per persoon per soort
  const per=[...new Set(s.M.map(x=>x.persoon||"Onbekend"))].sort((a,b)=>(s.brutoBy[b]||0)-(s.brutoBy[a]||0));
  const srt=[...new Set(s.M.map(x=>x.soort||"Geen soort"))].sort((a,b)=>(s.soortBy[b==="Geen soort"?"Onbekend":b]||0)-(s.soortBy[a==="Geen soort"?"Onbekend":a]||0));
  const cel=(f,titel)=>{const MM=s.M.filter(f);const v=MM.reduce((a,x)=>a+(+x.bedrag||0),0);if(!MM.length)return `<td class="r num muted">–</td>`;
    ACT.push(()=>openDetail(titel,`${mo} · ${MM.length} ${MM.length===1?"deal":"deals"}.`,dealLijst(MM)));return `<td class="r num"><a href="#" class="mo-cel" style="color:var(--fg);text-decoration:none;border-bottom:1px dashed var(--line)" data-mo="${ACT.length-1}">${eur(v)}</a></td>`};
  const pf=p=>x=>(x.persoon||"Onbekend")===p,sf=k=>x=>(x.soort||"Geen soort")===k;
  const h4=s.M.length?`<div class="tbl"><table><thead><tr><th>Persoon</th>${srt.map(k=>`<th class="r">${esc(k)}</th>`).join("")}<th class="r">Totaal</th></tr></thead><tbody>
    ${per.map(p=>`<tr><td><b>${esc(p)}</b></td>${srt.map(k=>cel(x=>pf(p)(x)&&sf(k)(x),p+" · "+k)).join("")}${cel(pf(p),p+" · bruto marge")}</tr>`).join("")}
    <tr style="border-top:2px solid var(--line)"><td><b>Totaal FA</b></td>${srt.map(k=>cel(sf(k),k)).join("")}${cel(()=>true,"Bruto marge")}</tr></tbody></table></div>`:`<div class="empty">Nog geen deals in ${esc(mo)}.</div>`;

  // 5. Orderportefeuille: laatste weekstand t/m het einde van de maand
  const eind=m+"-31",W=ordersAll().filter(x=>String(x.datum)<=eind).sort((a,b)=>String(b.datum).localeCompare(String(a.datum))||String(b.createdAt||"").localeCompare(String(a.createdAt||"")));
  const o=W[0];let h5;
  if(!o)h5=`<div class="card"><div class="empty">Nog geen stand van de orderportefeuille.</div></div>`;
  else{const lop=ordLop(o),hold=ordHold(o),tot=+o.bedrag||(lop+(hold||0));
    const lijst=()=>{const R=W.filter(x=>ym(x.datum)===m);const rows=R.length?R:[o];
      return `<div class="tbl"><table><thead><tr><th>Stand per</th><th class="r">Lopend</th><th class="r">On hold</th><th class="r">Totaal</th><th>Door</th></tr></thead><tbody>${rows.map(x=>`<tr><td class="num">${dLabel(x.datum)}</td><td class="r num">${eur(ordLop(x))}</td><td class="r num">${ordHold(x)==null?"–":eur(ordHold(x))}</td><td class="r num"><b>${eur(+x.bedrag||ordLop(x))}</b></td><td>${esc(x.door||"")}</td></tr>`).join("")}</tbody></table></div>${noot(o)}`};
    const noot=o=>o.notitie?`<p class="muted" style="font-size:12px;margin-top:10px">${esc(o.notitie)}</p>`:"";
    const sb=`stand per ${dLabel(o.datum)}`;
    h5=`<div class="grid3c">${[["Lopend",eur(lop)],["On hold",hold==null?"–":eur(hold)],["Totaal",eur(tot)]].map(([n,v])=>klik(()=>openDetail("Orderportefeuille",`Weekstanden in ${mo}. Bruto marge van getekende opdrachten die nog uitgevoerd moeten worden.`,lijst()),stat(n,v,sb))).join("")}</div>`}

  // 6. Gerealiseerd tegenover begroting (zelfde rekenregels als Cijfers & begroting): knoppen maand | YTD, volledige resultatenrekening
  const y=m.slice(0,4),Mn=MONTHS[+m.slice(5)-1],tm=[...Array(+m.slice(5))].map((_,i)=>y+"-"+String(i+1).padStart(2,"0")).filter(x=>finHas("werkelijk",x));
  const bud=["50k","100k"].filter(b=>FIN.docs.some(d=>d.soort==="begroting-"+b));
  const ytdL=tm.length>1?"jan t/m "+Mn.slice(0,3):"jan";
  let h6;
  if(!finHas("werkelijk",m))h6=`<div class="empty">Nog geen gerealiseerde cijfers voor ${esc(mo)}. Vul ze in bij Cijfers &amp; begroting.</div>`;
  else{
    const mnd=MO.fp==="ytd"?tm:[m];const W=finSom("werkelijk",mnd),B=bud.map(b=>finSom("begroting-"+b,mnd));
    const RG=[["omzet","Netto-omzet",1],["kostprijs","Kostprijs van de omzet",-1],["bruto","Brutomarge",1,"sub"],...FIN_KOSTEN.map(k=>[k,FIN_REGELS.find(r=>r[0]===k)[1],-1]),["kosten","Som der bedrijfskosten",-1,"sub"],["bedr","Bedrijfsresultaat",1],["rente","Rentelasten en soortgelijke kosten",-1],["res","Resultaat uit gewone bedrijfsuitoefening",1,"sub"],["ebitda","EBITDA",1]];
    const bo=(x,c)=>c==="sub"?`<b>${x}</b>`:x;
    const cel=(w,b,sg,c)=>{const d=w-b,kl=Math.abs(d)<1?"muted":d*sg>=0?"good":"bad";return `<td class="r num">${bo(eur(b),c)}</td><td class="r num" style="color:var(--${kl})">${bo(Math.abs(d)<1?"–":(d>0?"+":"−")+eur(Math.abs(d)),c)}</td>`};
    const seg=`<div class="seg" id="mo-fp" style="margin:0 0 12px"><button type="button" data-fp="m" aria-pressed="${MO.fp!=="ytd"}">${esc(Mn.charAt(0).toUpperCase()+Mn.slice(1))}</button><button type="button" data-fp="ytd" aria-pressed="${MO.fp==="ytd"}">YTD (${esc(ytdL)})</button></div>`;
    h6=seg+`<div class="tbl"><table class="fin-tb"><thead><tr><th>Resultatenrekening</th><th class="r">Gerealiseerd</th>${bud.map(b=>`<th class="r">Begroting ${b}</th><th class="r">Afwijking</th>`).join("")}</tr></thead><tbody>
      ${RG.map(([k,l,sg,c])=>`<tr class="${c||""}"><td>${bo(esc(l),c)}</td><td class="r num">${bo(eur(W[k]),c)}</td>${B.map(b=>cel(W[k],b[k],sg,c)).join("")}</tr>`).join("")}</tbody></table></div>
      <p class="muted" style="font-size:12px;margin:8px 0 0">${MO.fp==="ytd"?"YTD telt alleen maanden met gerealiseerde cijfers. ":""}Afwijking groen = beter dan begroot. <a href="#financieel" id="mo-naar-fin">Naar Cijfers &amp; begroting</a></p>`}

  // 7. Financiële trends (zelfde grafieken als Cijfers & begroting), maanden met gerealiseerde cijfers t/m de gekozen maand
  const h7=!tm.length?`<div class="empty">Nog geen gerealiseerde cijfers in ${y}.</div>`:bud.map(b=>{const A=tm.map(x=>finSom("werkelijk",[x])),P=tm.map(x=>finSom("begroting-"+b,[x]));
    return `<h4 style="margin:14px 0 6px">Begroting ${b}</h4><div class="fin-ch">${finChart("Netto-omzet",A.map(a=>a.omzet),P.map(p=>p.omzet),tm)}${finChart("Brutomarge",A.map(a=>a.bruto),P.map(p=>p.bruto),tm)}${finChart("Resultaat uit gewone bedrijfsuitoefening",A.map(a=>a.res),P.map(p=>p.res),tm)}</div>`}).join("")+
    `<div class="row" style="gap:14px;margin-top:12px;font-size:12px"><span><b style="display:inline-block;width:16px;border-top:2px solid var(--fg);vertical-align:middle"></b> Gerealiseerd</span><span><b style="display:inline-block;width:16px;border-top:2px dashed var(--muted);vertical-align:middle"></b> Prognose</span></div>`;

  el.innerHTML=`<h3 style="margin:4px 0 10px">Funnel</h3><div class="grid4">${h1}</div>
    <div class="card" style="margin-top:16px"><h3>Trend per maand</h3><div class="row" style="gap:14px;margin:6px 0 4px;font-size:12px"><span><b style="display:inline-block;width:16px;border-top:2px solid var(--fg);vertical-align:middle"></b> Gerealiseerd</span><span><b style="display:inline-block;width:16px;border-top:2px dashed var(--muted);vertical-align:middle"></b> Target</span></div><div class="fin-ch kpi4">${ovTrendsHtml()}</div></div>
    <h3 style="margin:22px 0 10px">Leads per soort</h3><div class="grid3c">${h2}</div>
    <div class="ph" style="margin:22px 0 12px"><div><h3 style="margin:0">Targets per persoon</h3></div><span class="muted" style="font-size:12px">Streepje = waar je vandaag zou moeten staan</span></div><div class="people">${h3}</div>
    <div class="card"><h3>Bruto marge per persoon en soort</h3><div style="margin-top:10px">${h4}</div></div>
    <h3 style="margin:22px 0 10px">Orderportefeuille</h3>${h5}
    <div class="card" style="margin-top:22px"><h3>Gerealiseerd tegenover begroting</h3><div style="margin-top:10px">${h6}</div></div>
    <div class="card"><h3>Financiële trends ${y}</h3>${h7}</div>`;
}
window.renderMT=renderMT;
document.addEventListener("click",e=>{const b=e.target.closest("#mo-fp button");if(b){MO.fp=b.dataset.fp;renderMT();return}if(e.target.closest("#mo-naar-fin")){e.preventDefault();FIN.per=MO.fp==="ytd"?"ytd":S.month;showTab("financieel",true);renderFin();return}});
document.addEventListener("click",e=>{const c=e.target.closest("#mo-main [data-mo]");if(!c)return;e.preventDefault();const f=ACT[+c.dataset.mo];if(f)f()});
})();
