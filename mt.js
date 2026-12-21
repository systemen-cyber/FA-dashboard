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
  renderKW();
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
/* ---------- Kwartaaloverleg: dezelfde blokken als Maandoverleg, per kwartaal ----------
   Kwartaal = het kwartaal van de maand bovenin. Vóór KPI_LIVE_VANAF komen leads, intakes, voortrajecten en bruto marge
   uit kpi_maand (maandpresentaties), net als de trends op Overzicht; daarna rekent de cockpit zelf.
   Bruto marge per verkoper vóór KPI_LIVE_VANAF: kpi_maand.margePer {naam: bedrag} (uit de maandpresentaties). */
const KW={fp:"q"},KACT=[];
const kwKey=m=>m.slice(0,4)+"-Q"+Math.ceil(+m.slice(5)/3);
const kwMnd=k=>{const y=k.slice(0,4),q=+k.slice(6);return [1,2,3].map(i=>y+"-"+String((q-1)*3+i).padStart(2,"0"))};
const kwLang=k=>"Q"+k.slice(6)+" "+k.slice(0,4),kwKort=k=>"Q"+k.slice(6)+" '"+k.slice(2,4);
function kwVal(m,f,calc){const K=S.kpi||{};const d=S.land==="alle"?K[m]:null;if(d&&d[f]!=null&&d[f]!=="")return +d[f];return m>=KPI_LIVE_VANAF?calc(stats(m)):null}
function kwTgt(m,f,tf){const T=S.targets[m]||{};if(T[tf])return +T[tf];const d=(S.kpi||{})[m];return d&&d[f+"T"]!=null&&d[f+"T"]!==""?+d[f+"T"]:null}
const som=a=>{const v=a.filter(x=>x!=null);return v.length?v.reduce((x,y)=>x+y,0):null};
function kwJudge(k){const qm=kwMnd(k),cur=curMonth(),lopend=qm.includes(cur);
  const fq=lopend?(qm.indexOf(cur)+frac(cur))/3:qm[0]>cur?0:1;
  return {lopend,fq,j:(v,t,m,money)=>{if(!t)return {cls:"none",label:"Geen target",lines:[]};const fm=money?eurK:(x=>fmtN(x));
    if(v>=t)return {cls:"good",label:"Target gehaald",lines:[],hit:true};
    if(!lopend)return {cls:"bad",label:`${fm(t-v)} tekort`,lines:[],left:t-v};
    const exp=t*fq,diff=v-exp,minor=money?Math.abs(diff)<Math.max(500,t*.02):Math.abs(diff)<.5,ratio=exp?v/exp:1;
    return {cls:minor||diff>=0?"good":ratio>=.8?"warn":"bad",label:minor?"Op schema":diff>0?`${fm(diff)} voor`:`${fm(Math.ceil(-diff-.0001))} achter`,lines:[],left:t-v}}}}
const kwKlik=(fn,html)=>{KACT.push(fn);return `<div class="card" data-kw="${KACT.length-1}" title="Klik voor de lijst" style="cursor:pointer">${html}</div>`};
const PRES={timo:"Timo",cach:"Cacharel",lars:"Lars",kevin:"Kevin",stijn:"Stijn"};

function renderKW(){
  const el=document.getElementById("kw-main");if(!el)return;
  if(!(FIN.open&&S.canEdit)||!S.month){el.innerHTML="";return}
  KACT.length=0;
  const k=kwKey(S.month),qm=kwMnd(k),cur=curMonth(),act=qm.filter(m=>m<=cur),kl=kwLang(k),y=k.slice(0,4);
  const {lopend,fq,j:QJ}=kwJudge(k);
  const sub=document.getElementById("kw-sub");if(sub)sub.textContent=`${kl}: ${MONTHS[+qm[0].slice(5)-1]} t/m ${MONTHS[+qm[2].slice(5)-1]} ${y}${lopend?" (loopt nog)":""}. Kies een maand in het kwartaal bovenin. Klik op een getal voor de lijst.`;
  const ST=act.map(m=>stats(m)),L=ST.flatMap(x=>x.L),I=ST.flatMap(x=>x.I),M=ST.flatMap(x=>x.M);
  const oud=act.filter(m=>m<KPI_LIVE_VANAF);
  const oudNoot=oud.length?`<p class="muted" style="font-size:12px;margin:8px 0 0">${oud.map(m=>MONTHS[+m.slice(5)-1]).join(", ")}: totalen uit de maandpresentaties. Lijsten en uitsplitsingen bestaan pas vanaf ${monthLabel(KPI_LIVE_VANAF)}.</p>`:"";

  // 1. Funnel
  const R=[["Leads","leads","fa_leads",s=>s.leads,false,()=>openDetail("Leads",`${kl} · ${L.length} leads in de cockpit.`,leadLijst(L,true))],
    ["Intakes","intakes","fa_intakes",s=>s.intakes,false,()=>openDetail("Intakes",`${kl} · ${I.length} intakes in de cockpit.`,intakeLijst(I))],
    ["Voortrajecten","voortrajecten","fa_voortrajecten",s=>s.voortrajecten,false,()=>{const V=M.filter(x=>x.soort==="Voortraject");openDetail("Voortrajecten",`${kl} · ${V.length} deals in de cockpit.`,dealLijst(V))}],
    ["Bruto marge","marge","fa_bruto",s=>s.bruto,true,()=>openDetail("Bruto marge",`${kl} · ${M.length} deals in de cockpit.`,dealLijst(M))]];
  const h1=R.map(([n,f,tf,c,money,fn])=>{const v=som(act.map(m=>kwVal(m,f,c)))||0,t=som(qm.map(m=>kwTgt(m,f,tf)));const j=QJ(v,t,null,money);
    return kwKlik(fn,stat(n,money?eur(v):fmtN(v),t?`van ${money?eur(t):fmtN(t)} · ${st(j)}`:"nog geen target"))}).join("");

  // 2. Trend per kwartaal (kwartalen waarvan elke verstreken maand cijfers heeft)
  const KS=[];{let m=trendMaanden()[0]||cur;const q0=kwKey(m);for(let q=q0;q<=kwKey(cur);q=kwKey(mAdd(kwMnd(q)[2],1))){KS.push(q);if(KS.length>12)break}}
  const kwOk=q=>kwMnd(q).filter(m=>m<=cur).every(m=>kwVal(m,"leads",s=>s.leads)!=null);
  const KQ=KS.filter(kwOk);
  const lab={kort:kwKort,lang:kwLang},flab={kort:q=>"Q"+q.slice(6),lang:kwLang};
  const h2=KQ.length<2?`<div class="empty">Nog te weinig kwartalen voor een trend.</div>`:`<div class="fin-ch kpi4">${R.map(([n,f,tf,c,money])=>trendLijn(n==="Leads"?"Leads (incl. offerteaanvragen)":n==="Bruto marge"?"Bruto marge verkocht":n,KQ,KQ.map(q=>som(kwMnd(q).filter(m=>m<=cur).map(m=>kwVal(m,f,c)))),KQ.map(q=>som(kwMnd(q).map(m=>kwTgt(m,f,tf)))),money?eurK:fmtAantal,lab)).join("")}</div>`;

  // 3. Leads per soort (uit de cockpit)
  const tOf=som(qm.map(m=>+((S.targets[m]||{}).fa_offertes)||(m>=KPI_LIVE_VANAF?25:null)));
  const h3=[["Offerteaanvragen",l=>l.type==="Offerteaanvraag",tOf],["Softleads",l=>l.type==="E-book",null],["Overige aanvragen",l=>l.type!=="E-book"&&l.type!=="Offerteaanvraag",null]].map(([n,f,t])=>{const LL=L.filter(f);const j=QJ(LL.length,t,null,false);
    return kwKlik(()=>openDetail(n,`${kl} · ${LL.length} ${LL.length===1?"lead":"leads"}.`,leadLijst(LL,true)),stat(n,fmtN(LL.length),t?`van ${t} · ${st(j)}`:n==="Softleads"?"e-books":"bellen, mail, netwerk, social"))}).join("");

  // 4. Targets per persoon (kaarten als Overzicht), targets opgeteld over het kwartaal
  const Tq={};qm.forEach(m=>{const T=S.targets[m]||{};Object.keys(T).forEach(x=>{const v=+T[x];if(v)Tq[x]=(Tq[x]||0)+v})});
  const per={};const addP=(p,v)=>{if(!p||!v)return;per[p]=(per[p]||0)+v};
  ST.forEach(s=>Object.entries(s.brutoBy).forEach(([p,v])=>addP(p,v)));
  const imp={};oud.forEach(m=>{const mp=((S.kpi||{})[m]||{}).margePer;if(mp)Object.entries(mp).forEach(([p,v])=>{addP(p,+v);imp[p]=(imp[p]||0)+(+v||0)})});
  const sQ={T:Tq,lopend,intakesBy:{},brutoBy:per,voortrajectenStijn:ST.reduce((a,s)=>a+s.voortrajectenStijn,0)};
  ST.forEach(s=>Object.entries(s.intakesBy).forEach(([p,v])=>sQ.intakesBy[p]=(sQ.intakesBy[p]||0)+v));
  const h4=peopleHtml(qm[2],sQ,QJ,fq);

  // 5. Bruto marge per persoon per soort; vóór oktober zonder soort, uit de presentaties
  const ps=[...new Set([...M.map(x=>x.persoon||"Onbekend"),...Object.keys(imp)])].sort((a,b)=>(per[b]||0)-(per[a]||0));
  const srt=[...new Set(M.map(x=>x.soort||"Geen soort"))];const heeftImp=Object.keys(imp).length>0;
  const cel=(MM,extra,titel)=>{const v=MM.reduce((a,x)=>a+(+x.bedrag||0),0)+(extra||0);if(!v)return `<td class="r num muted">–</td>`;
    if(!MM.length)return `<td class="r num">${eur(v)}</td>`;KACT.push(()=>openDetail(titel,`${kl} · ${MM.length} ${MM.length===1?"deal":"deals"} in de cockpit.`,dealLijst(MM)));
    return `<td class="r num"><a href="#" style="color:var(--fg);text-decoration:none;border-bottom:1px dashed var(--line)" data-kw="${KACT.length-1}">${eur(v)}</a></td>`};
  const pf=p=>x=>(x.persoon||"Onbekend")===p,sf=q=>x=>(x.soort||"Geen soort")===q;
  const impT=Object.values(imp).reduce((a,b)=>a+b,0);
  const h5=(M.length||heeftImp)?`<div class="tbl"><table><thead><tr><th>Persoon</th>${srt.map(q=>`<th class="r">${esc(q)}</th>`).join("")}${heeftImp?'<th class="r">Uit maandpresentatie</th>':""}<th class="r">Totaal</th></tr></thead><tbody>
    ${ps.map(p=>`<tr><td><b>${esc(p)}</b></td>${srt.map(q=>cel(M.filter(x=>pf(p)(x)&&sf(q)(x)),0,p+" · "+q)).join("")}${heeftImp?cel([],imp[p]||0):""}${cel(M.filter(pf(p)),imp[p]||0,p+" · bruto marge")}</tr>`).join("")}
    <tr style="border-top:2px solid var(--line)"><td><b>Totaal FA</b></td>${srt.map(q=>cel(M.filter(sf(q)),0,q)).join("")}${heeftImp?cel([],impT):""}${cel(M,impT,"Bruto marge")}</tr></tbody></table></div>
    ${heeftImp?'<p class="muted" style="font-size:12px;margin:8px 0 0">Uit maandpresentatie = bruto marge per verkoper van vóór de cockpit, zonder soort.</p>':""}`:`<div class="empty">Nog geen bruto marge per persoon in ${esc(kl)}.</div>`;

  // 6. Orderportefeuille: laatste weekstand t/m einde kwartaal
  const eind=qm[2]+"-31",W=ordersAll().filter(x=>String(x.datum)<=eind).sort((a,b)=>String(b.datum).localeCompare(String(a.datum))||String(b.createdAt||"").localeCompare(String(a.createdAt||"")));
  const o=W[0];let h6;
  if(!o)h6=`<div class="card"><div class="empty">Nog geen stand van de orderportefeuille.</div></div>`;
  else{const lop=ordLop(o),hold=ordHold(o),tot=+o.bedrag||(lop+(hold||0));const RW=W.filter(x=>qm.includes(ym(x.datum)));const rows=RW.length?RW:[o];
    const lijst=`<div class="tbl"><table><thead><tr><th>Stand per</th><th class="r">Lopend</th><th class="r">On hold</th><th class="r">Totaal</th><th>Door</th></tr></thead><tbody>${rows.map(x=>`<tr><td class="num">${dLabel(x.datum)}</td><td class="r num">${eur(ordLop(x))}</td><td class="r num">${ordHold(x)==null?"–":eur(ordHold(x))}</td><td class="r num"><b>${eur(+x.bedrag||ordLop(x))}</b></td><td>${esc(x.door||"")}</td></tr>`).join("")}</tbody></table></div>`;
    h6=`<div class="grid3c">${[["Lopend",eur(lop)],["On hold",hold==null?"–":eur(hold)],["Totaal",eur(tot)]].map(([n,v])=>kwKlik(()=>openDetail("Orderportefeuille",`Weekstanden in ${kl}.`,lijst),stat(n,v,"stand per "+dLabel(o.datum)))).join("")}</div>`}

  // 7. Gerealiseerd tegenover begroting: kwartaal | YTD
  const bud=["50k","100k"].filter(b=>FIN.docs.some(d=>d.soort==="begroting-"+b));
  const qW=qm.filter(m=>finHas("werkelijk",m)),ytdM=[...Array(+qm[2].slice(5))].map((_,i)=>y+"-"+String(i+1).padStart(2,"0")).filter(m=>finHas("werkelijk",m));
  let h7;
  if(!qW.length)h7=`<div class="empty">Nog geen gerealiseerde cijfers in ${esc(kl)}. Vul ze in bij Cijfers &amp; begroting.</div>`;
  else{const mnd=KW.fp==="ytd"?ytdM:qW;const Wr=finSom("werkelijk",mnd),B=bud.map(b=>finSom("begroting-"+b,mnd));
    const RG=[["omzet","Netto-omzet",1],["kostprijs","Kostprijs van de omzet",-1],["bruto","Brutomarge",1,"sub"],...FIN_KOSTEN.map(q=>[q,FIN_REGELS.find(r=>r[0]===q)[1],-1]),["kosten","Som der bedrijfskosten",-1,"sub"],["bedr","Bedrijfsresultaat",1],["rente","Rentelasten en soortgelijke kosten",-1],["res","Resultaat uit gewone bedrijfsuitoefening",1,"sub"],["ebitda","EBITDA",1]];
    const bo=(x,c)=>c==="sub"?`<b>${x}</b>`:x;
    const c2=(w,b,sg,c)=>{const d=w-b,kc=Math.abs(d)<1?"muted":d*sg>=0?"good":"bad";return `<td class="r num">${bo(eur(b),c)}</td><td class="r num" style="color:var(--${kc})">${bo(Math.abs(d)<1?"–":(d>0?"+":"−")+eur(Math.abs(d)),c)}</td>`};
    const ml=a=>a.length>1?MONTHS[+a[0].slice(5)-1].slice(0,3)+" t/m "+MONTHS[+a[a.length-1].slice(5)-1].slice(0,3):MONTHS[+a[0].slice(5)-1].slice(0,3);
    h7=`<div class="seg" id="kw-fp" style="margin:0 0 12px"><button type="button" data-fp="q" aria-pressed="${KW.fp!=="ytd"}">${esc(kl)} (${esc(ml(qW))})</button><button type="button" data-fp="ytd" aria-pressed="${KW.fp==="ytd"}">YTD (${esc(ml(ytdM))})</button></div>
      <div class="tbl"><table class="fin-tb"><thead><tr><th>Resultatenrekening</th><th class="r">Gerealiseerd</th>${bud.map(b=>`<th class="r">Begroting ${b}</th><th class="r">Afwijking</th>`).join("")}</tr></thead><tbody>
      ${RG.map(([q,l,sg,c])=>`<tr class="${c||""}"><td>${bo(esc(l),c)}</td><td class="r num">${bo(eur(Wr[q]),c)}</td>${B.map(b=>c2(Wr[q],b[q],sg,c)).join("")}</tr>`).join("")}</tbody></table></div>
      <p class="muted" style="font-size:12px;margin:8px 0 0">Alleen maanden met gerealiseerde cijfers tellen mee. Afwijking groen = beter dan begroot.</p>`}

  // 8. Financiële trends per kwartaal (lopend jaar)
  const FQ=[1,2,3,4].map(q=>y+"-Q"+q).filter(q=>kwMnd(q).some(m=>finHas("werkelijk",m)));
  const h8=!FQ.length?`<div class="empty">Nog geen gerealiseerde cijfers in ${y}.</div>`:bud.map(b=>{const A=FQ.map(q=>{const mm=kwMnd(q).filter(m=>finHas("werkelijk",m));return finSom("werkelijk",mm)}),P=FQ.map(q=>{const mm=kwMnd(q).filter(m=>finHas("werkelijk",m));return finSom("begroting-"+b,mm)});
    return `<h4 style="margin:14px 0 6px">Begroting ${b}</h4><div class="fin-ch">${finChart("Netto-omzet",A.map(a=>a.omzet),P.map(p=>p.omzet),FQ,flab)}${finChart("Brutomarge",A.map(a=>a.bruto),P.map(p=>p.bruto),FQ,flab)}${finChart("Resultaat uit gewone bedrijfsuitoefening",A.map(a=>a.res),P.map(p=>p.res),FQ,flab)}</div>`}).join("")+
    `<div class="row" style="gap:14px;margin-top:12px;font-size:12px"><span><b style="display:inline-block;width:16px;border-top:2px solid var(--fg);vertical-align:middle"></b> Gerealiseerd</span><span><b style="display:inline-block;width:16px;border-top:2px dashed var(--muted);vertical-align:middle"></b> Prognose</span></div><p class="muted" style="font-size:12px;margin:6px 0 0">Per kwartaal tellen alleen maanden met gerealiseerde cijfers; de prognose over dezelfde maanden.</p>`;

  const leg=`<div class="row" style="gap:14px;margin:6px 0 4px;font-size:12px"><span><b style="display:inline-block;width:16px;border-top:2px solid var(--fg);vertical-align:middle"></b> Gerealiseerd</span><span><b style="display:inline-block;width:16px;border-top:2px dashed var(--muted);vertical-align:middle"></b> Target</span></div>`;
  el.innerHTML=`<h3 style="margin:4px 0 10px">Funnel</h3><div class="grid4">${h1}</div>${oudNoot}
    <div class="card" style="margin-top:16px"><h3>Trend per kwartaal</h3>${leg}${h2}</div>
    <h3 style="margin:22px 0 10px">Leads per soort</h3><div class="grid3c">${h3}</div>${oud.length?'<p class="muted" style="font-size:12px;margin:8px 0 0">Uitsplitsing uit de leads in de cockpit (Odoo). Vóór oktober kan het totaal afwijken van de maandpresentaties.</p>':""}
    <div class="ph" style="margin:22px 0 12px"><div><h3 style="margin:0">Targets per persoon</h3></div><span class="muted" style="font-size:12px">Targets opgeteld over het kwartaal${lopend?". Streepje = waar je vandaag zou moeten staan":""}</span></div><div class="people">${h4}</div>
    <div class="card"><h3>Bruto marge per persoon en soort</h3><div style="margin-top:10px">${h5}</div></div>
    <h3 style="margin:22px 0 10px">Orderportefeuille</h3>${h6}
    <div class="card" style="margin-top:22px"><h3>Gerealiseerd tegenover begroting</h3><div style="margin-top:10px">${h7}</div></div>
    <div class="card"><h3>Financiële trends ${y} per kwartaal</h3>${h8}</div>`;
}
window.renderKW=renderKW;
/* Downloaden: printvenster met alleen deze pagina (printstijl in index.html), kies daar Opslaan als PDF. */
document.addEventListener("click",e=>{if(!e.target.closest("[data-mt-dl]"))return;
  const t0=document.title,kw=S.tab==="kwartaaloverleg";
  document.title="FA "+(kw?"Kwartaaloverleg "+kwLang(kwKey(S.month)):"Maandoverleg "+monthLabel(S.month));
  document.querySelectorAll(".reveal").forEach(x=>x.classList.add("in"));
  const terug=()=>{document.title=t0;window.removeEventListener("afterprint",terug)};window.addEventListener("afterprint",terug);
  window.print()});
document.addEventListener("click",e=>{const b=e.target.closest("#kw-fp button");if(b){KW.fp=b.dataset.fp;renderKW();return}
  const c=e.target.closest("#kw-main [data-kw]");if(!c)return;e.preventDefault();const f=KACT[+c.dataset.kw];if(f)f()});

document.addEventListener("click",e=>{const b=e.target.closest("#mo-fp button");if(b){MO.fp=b.dataset.fp;renderMT();return}if(e.target.closest("#mo-naar-fin")){e.preventDefault();FIN.per=MO.fp==="ytd"?"ytd":S.month;showTab("financieel",true);renderFin();return}});
document.addEventListener("click",e=>{const c=e.target.closest("#mo-main [data-mo]");if(!c)return;e.preventDefault();const f=ACT[+c.dataset.mo];if(f)f()});
})();
