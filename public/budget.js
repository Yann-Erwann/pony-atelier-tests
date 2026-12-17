'use strict'
const preuvesBudget={
 angers:['PONY · Angers','https://getapony.com/cities/angers','1 € au déverrouillage puis 0,26 € par minute.'],
 tours:['PONY · Tours','https://getapony.com/cities/tours','1 € au déverrouillage puis 0,19 € par minute.'],
 usage:['Angers Loire Métropole · bilan 2025, p. 49','https://www.angersloiremetropole.fr/fileadmin/user_upload/bilan_complet_ate_2025_vf_web.pdf#page=49','Environ 200 vélos et 600 trottinettes pour 1 500 à 2 200 trajets par jour.'],
 boucau:['Ville de Boucau · 4 juin 2026, délibération 5','https://www.boucau.fr/wp-content/uploads/2026/06/05-Service-velo-en-libre-service-et-fixation-de-la-redevance.pdf#page=2','20 € par vélo et par an. Implantation de 20 vélos envisagée.'],
 partage:['PONY · rémunération, 8 avril 2025','https://pony.crisp.help/fr/article/comment-est-calculee-la-remuneration-que-me-doit-pony-1wtyg0j/','Rémunération variable sur le prix HT selon le taux convenu à l’adoption.'],
 credit:['PONY · crédit et prélèvement, 12 juillet 2023','https://pony.crisp.help/fr/article/pourquoi-dois-je-payer-avant-mon-trajet-fgovse/','Un crédit suffisant peut couvrir une course sans prélèvement bancaire.'],
 stripe:['Stripe · cartes standard EEE','https://stripe.com/fr/payments/pricing','1,5 % du paiement + 0,25 € par transaction. Exemple de marché, fournisseur de PONY inconnu.'],
 ovh:['OVHcloud · support Business','https://www.ovhcloud.com/fr/support-levels/business/','10 % de la facture mensuelle des services, minimum 250 € HT par mois.'],
 cloud:['OVHcloud · Public Cloud','https://www.ovhcloud.com/fr/public-cloud/prices/','Standard Multi Zone, première tranche à 0,00001917 €/Gio/h. Instance d2-4 à 0,0206 €/h.'],
 aocsi:['AOCSI · grille du 6 octobre 2026','https://aocsi.fr/tarifs','Audit d’architecture de sécurité à partir de 5 000 € HT. Périmètre et corrections à préciser.'],
 rdem:['RDEM Systems · astreinte seule','https://managed-services.rdem-systems.com/astreinte/astreinte-informatique-24-7.html','160 € HT par serveur et par mois. Intervention en 1 h, supervision fournie par le client.']
}

function afficherBudget(){
 const root=$('#finance')
 if(root.childElementCount)return
 const find=s=>root.querySelector(s)
 const {scenarios,calculer}=ModeleBudget
 const archives=D.arch.reference['scenarios.csv'].slice(1)
 const base=calculer(scenarios[0])
 const montant=c=>num(c/100,2).replace('-','−')+' €'
 const ecart=c=>(c>0?'+':'')+montant(c)
 const lien=(ref,titre=preuvesBudget[ref][0])=>`<a href="${preuvesBudget[ref][1]}" target="_blank" rel="noopener noreferrer">${titre} <span aria-hidden="true">↗</span></a>`
 const options=archives.map(([nom],i)=>`<option value="${i}">${esc(nom)}</option>`).join('')
 const postes={
  socle:'Pilotage et développement',ouvertures:'Ouvertures',local:'Exploitation locale',adopteurs:'Part des adopteurs',
  cartes:'Paiement',renforts:'Renforts',interne:'Infrastructure et travail interne',
  support:'Support hébergeur',copie:'Copie secondaire',banc:'Banc de restauration',audit:'Audit externe',
  astreinte:'Astreinte infrastructure',tournee:'Tournée RE2',garde:'Permanence applicative rapide',
  licences:'Licences supplémentaires',secours:'Secours à pleine capacité'
 }
 const champs={
  demande:['Demande du dossier','%',0,200],part:['Part adopteurs','%',0,100],
  prix:['Prix moyen HT','€',0.01,100],commission:['Commission par trajet','€',0,100],
  facture:['Facture cloud HT / mois','€',0,1000000,'Plancher seul'],
  audit:['Audit externe HT','€',0,1000000],serveurs:['Serveurs suivis','unités',1,4],
  stockage:['Stockage secondaire','Gio',1,51200],heures:['Banc par essai','h',1,730],
  garde:[postes.garde,'€',0.01,1000000,'À chiffrer'],licences:[postes.licences,'€',0.01,1000000,'À chiffrer'],
  secours:[postes.secours,'€',0.01,1000000,'À chiffrer']
 }
 const argent=k=>champs[k]?.[1]==='€'
 function champ(k){
  const [titre,unite,min,max,attente]=champs[k]
  return `<label class="bf-label" data-champ="${k}">${titre}
   <span class="bf-input"><input id="bf-${k}" name="${k}" type="number" inputmode="${argent(k)?'decimal':'numeric'}"
   min="${min}" max="${max}" step="${argent(k)?'0.01':'1'}" ${attente?`placeholder="${attente}"`:'required'}><span>${unite}</span></span></label>`
 }

 root.innerHTML=`
  <div class="bf-title">
   <div><p class="bf-over">PILOTAGE FINANCIER &nbsp; / &nbsp; VILLES A, B ET C</p>
   <h1 id="titre-budget">Budget sur 18 mois</h1>
   <p>Comparez les tarifs publics et les hypothèses du dossier. Le financement reste à justifier.</p></div>
   <div class="bf-actions">
    <button class="btn" type="button" id="bf-lire">${I('BookOpen')}Sources</button>
    <button class="btn primary" type="button" id="bf-export">${I('Download')}Exporter en CSV</button>
   </div>
  </div>
  <div class="bf-grid">
   <form class="card bf-controls" id="bf-form" autocomplete="off">
    <div class="bf-heading"><h2><span>1</span> Ajuster le scénario</h2>
     <button id="bf-reset" type="button" class="textBtn" title="Rétablir les valeurs du scénario sélectionné">${I('RotateCcw')}Rétablir</button></div>
    <label class="bf-label">Point de départ · archive Python<select id="bf-choix">${options}</select></label>
    <label class="bf-label">Périmètre<select name="bloc">
     <option value="">Base seule</option><option value="R">Base et renforts</option>
     <option value="RE">Renforcé · renforts et exploitation</option><option value="RET">Renforcé et tournée RE2</option>
    </select></label>
    <label class="bf-label">Frais de paiement<select name="paiement">
     <option value="public">Tarif public · carte standard EEE</option>
     <option value="dossier">Hypothèse du dossier · 0,12 €</option><option value="saisie">Coût moyen à saisir</option>
    </select></label>
    ${champ('commission')}<p class="bf-help" id="bf-formule"></p>
    <div class="bf-duo">${champ('prix')}${champ('part')}</div>
    <p class="bf-help"><b>Énoncé, p. 11</b> · 2,70 € HT et 40 % pour l’offre trottinette d’Angers d’avril 2024. Transposition aux trois villes à vérifier.</p>
    ${champ('demande')}<p class="bf-help">100 % reprend la demande simulée. La capacité limite les trajets servis.</p>
    <details id="bf-tech"><summary>Tarifs et moyens techniques</summary>
     <p class="bf-help">La facture sert à calculer le support. Son montant ne s’ajoute pas au budget. Sans facture, seul le minimum est retenu.</p>
     ${champ('facture')}${champ('audit')}${champ('serveurs')}<p class="bf-help">Au-delà de 4 serveurs, le tarif public devient dégressif.</p>
     <div class="bf-duo">${champ('stockage')}${champ('heures')}</div>
    </details>
    <details id="bf-missing"><summary>Ajouter les coûts non couverts</summary>
     <p class="bf-help">Saisissez uniquement les surcoûts HT mensuels hors contrats existants. Un champ vide reste exclu du calcul. Les montants saisis restent des hypothèses.</p>
     ${champ('garde')}<p class="bf-help">M7 à M18 · 12 mois</p>
     ${champ('licences')}${champ('secours')}<p class="bf-help">M4 à M18 · 15 mois pour chaque poste</p>
    </details>
    <p class="bf-help">Les ajustements restent dans cet onglet jusqu’au rechargement. Changer de scénario rétablit ses valeurs.</p>
    <button class="btn bf-jump" type="button" id="bf-voir">Voir les résultats ${I('ChevronDown')}</button>
   </form>
   <div class="bf-output" tabindex="-1">
    <div id="bf-erreur" role="alert" hidden></div>
    <div id="bf-valid">
     <section class="card bf-res">
      <div class="bf-heading"><h2><span>2</span> Mesurer l’impact</h2><span id="bf-etat"></span></div>
      <div id="bf-indicateurs" aria-live="polite" aria-atomic="true"></div>
      <div id="bf-delta"></div>
      <div id="bf-capacite"></div>
      <div class="bf-graph-title"><h3>Trésorerie en fin de mois</h3>
       <div class="bf-legend"><span>Base du dossier</span><span>Simulation</span></div></div>
      <div id="bf-graph"></div>
      <p class="bf-help">Trésorerie initiale nulle, avant financement. Le besoin maximal inclut le décalage de TVA. Il ne s’ajoute pas à la perte.</p>
      <details><summary>Détail des 18 mois</summary><div id="bf-mois"></div></details>
     </section>
     <section class="card bf-res">
      <h2><span>3</span> Vérifier les dépenses</h2>
      <div id="bf-depenses"></div>
      <details id="bf-postes"><summary>Voir le calcul de chaque poste</summary><div id="bf-lignes"></div></details>
      <div class="bf-alert" id="bf-decision"></div>
      <button class="textBtn" type="button" id="bf-ajouter">Renseigner les surcoûts éventuels ${I('ChevronRight')}</button>
     </section>
    </div>
   </div>
  </div>
  <details class="bf-evidence card" id="bf-preuves">
   <summary>Sources, hypothèses et justificatifs attendus</summary>
   <p class="bf-help">Consultation du 17 décembre 2026 · Aucun contrat signé ni relevé d’activité des villes A, B et C n’est disponible. Les liens ouvrent les publications d’origine.</p>
   <div class="bf-exemples">
    <article><h3>Prix d’un trajet à la minute</h3>
     <label class="bf-label">Durée de comparaison en minutes<input type="number" id="bf-minutes" min="1" max="120" value="10" required></label>
     <p id="bf-voyage" aria-live="polite"></p>
     <p>Hors forfait, déverrouillage compris. La durée est illustrative. Ces prix affichés ne donnent pas la recette moyenne HT.</p>
    </article>
    <article><h3>Fréquentation à Angers</h3>
     <p>Le bilan local rapporte 1 500 à 2 200 trajets quotidiens pour environ 800 véhicules, soit environ 1,88 à 2,75 trajets par véhicule et par jour.</p>
     <p id="bf-ratio"></p><p>Le parc et les périodes diffèrent. Aucune extrapolation automatique.</p>
    </article>
    <article><h3>Redevance à Boucau</h3>
     <p>Avec 20 vélos envisagés à 20 € par an, la redevance serait de 400 € par an. Le vote établit le prix unitaire, sans prouver le déploiement.</p>
     <p>Pas d’ajout au forfait local du modèle. La convention de chaque ville doit préciser ce qu’il couvre.</p>
    </article>
   </div>
   <h3>Repères documentés</h3>
   <div class="bf-refs">
    <div><b>Énoncé STUDI · annexe 1, p. 11</b><p>Angers, déploiement d’avril 2024. Prix moyen de 2,70 € HT et rémunération de 40 % par trajet pour l’offre présentée. Le budget étend cet exemple à une flotte mixte.</p></div>
    ${Object.entries(preuvesBudget).map(([k,v])=>`<div>${lien(k)}<p>${v[2]}</p></div>`).join('')}
   </div>
   <h3>Hypothèses conservées du dossier</h3>
   <p>Les lots A, B et C de 100, 100 et 80 véhicules démarrent en M7, M13 et M15. Les demandes de 270, 230 et 200 trajets par jour sont plafonnées à 2,5 trajets par véhicule. La montée en charge se fait sur des mois de 30 jours à 60 %, 80 % puis 100 %. Le volume de chaque ville est arrondi au trajet entier, à l’entier pair en cas d’égalité.</p>
   <p>TVA simulée de 20 % sur les ventes et les prestations externes retenues. Prix TTC arrondi par trajet, part des adopteurs arrondie mensuellement. Le solde HT est la différence entre les ventes et les charges chiffrées. La TVA nette positive est payée le mois suivant et le crédit est reporté. Le besoin correspond au cumul de trésorerie le plus bas en fin de mois, hors financement.</p>
   <p>Retrouvez le calcul de référence dans le kit, fichiers <code>budget.py</code> et <code>postes.csv</code>. Les ajustements locaux ne modifient aucune archive.</p>
   <h3>Avant d’engager les dépenses</h3>
   <ul>
    <li><b>Exploitation et villes</b> · obtenir les conventions locales, les volumes, tarifs et forfaits par type de véhicule, ainsi que les coûts d’entretien et d’ouverture.</li>
    <li><b>Finance</b> · rapprocher les trajets, les encaissements et les commissions avec un relevé du prestataire. Vérifier les contrats des adopteurs, les coûts des équipes et la disponibilité des fonds au mois critique.</li>
    <li><b>Technique et achats</b> · dès M3, obtenir devis ou preuves de couverture avant M4. Préciser fournisseur, périmètre, prix HT, validité et échéance. Contrôler les doublons, les licences, la permanence et la restauration à pleine capacité.</li>
   </ul>
   <button type="button" class="textBtn" id="bf-retour">Revenir aux hypothèses</button>
  </details>
  <div class="bf-foot"><button class="textBtn" type="button" data-act="openScript" data-key="budget">${I('Terminal')}Vérifier les huit scénarios en Python</button><span>Simulation locale · sans connexion aux comptes de PONY</span></div>`
 const form=find('#bf-form'), choix=find('#bf-choix'), exp=find('#bf-export')
 const entree=k=>form.elements.namedItem(k)
 const coutsManquants=['garde','licences','secours']
 const techniques=['facture','audit','serveurs','stockage','heures']
 function charger(){
  const initial=scenarios[choix.value]
  for(const [k,v] of Object.entries(initial)){
   entree(k).value=v===null?'':argent(k)?(v/100).toFixed(2):String(v)
  }
  actualiser()
 }
 function lire(){
  const p={bloc:entree('bloc').value,paiement:entree('paiement').value}
  const technique=p.bloc.includes('E')
  find('#bf-tech').hidden=!technique
  find('[data-champ="commission"]').hidden=p.paiement!=='saisie'
  for(const k of Object.keys(champs)){
   const input=entree(k)
   input.disabled=(!technique&&techniques.includes(k))||(k==='commission'&&p.paiement!=='saisie')
   if(input.disabled){p[k]=scenarios[choix.value][k];continue}
   p[k]=input.value===''?null:Math.round(input.valueAsNumber*(argent(k)?100:1))
  }
  return p
 }
 function graphique(r){
  const tous=[...base.mois,...r.mois].map(v=>v.cumul)
  const min=Math.min(...tous),max=Math.max(0,...tous)
  const x=m=>80+((m-1)*535/17)
  const y=c=>16+(max-c)*130/(max-min)
  const trace=q=>q.mois.map(v=>x(v.m)+','+y(v.cumul)).join(' ')
  const axe=c=>`<line x1="80" x2="615" y1="${y(c)}" y2="${y(c)}"/>
   <text x="69" y="${y(c)+4}" text-anchor="end">${Math.abs(c)>=100000000?num(c/100000000,1)+' M€':num(c/100000,1)+' k€'}</text>`
  return `<svg viewBox="0 0 640 178" role="img" aria-label="Trésorerie de la base et de la simulation. Point bas de la simulation en M${r.quand}. Valeurs dans le détail mensuel.">
   ${max/(max-min)>.16?axe(max):''}${max/(max-min)<.84?axe(min):''}
   <line class="bf-zero" x1="80" x2="615" y1="${y(0)}" y2="${y(0)}"/>
   <text x="69" y="${y(0)+4}" text-anchor="end">0 €</text>
   ${[1,4,7,10,13,16,18].map(m=>`<text x="${x(m)}" y="171" text-anchor="middle">M${m}</text>`).join('')}
   <polyline points="${trace(base)}" stroke="#8287a7" stroke-dasharray="6 5"/>
   <polyline points="${trace(r)}" stroke="#6240d2"/>
   <circle cx="${x(r.quand)}" cy="${y(-r.besoin)}" r="6" fill="#6240d2" stroke="white" stroke-width="2"/></svg>`
 }
 function decrire(p,r){
  const opt=(k,n)=>p[k]===null?'Non chiffré, hors total':`${montant(p[k])} × ${n} mois · saisie`
  return {
   socle:'1 200 € × 18 mois et 4 000 € × 6 mois · dossier',
   ouvertures:'8 000 € par ville et 50 € par véhicule · dossier',
   local:'1 500 € par ville et 45 € par véhicule chaque mois en service · dossier',
   adopteurs:`${num(p.part)} % des ventes HT · ${p.part===40?'Angers, énoncé p. 11, transposé':'saisie'}`,
   cartes:`${num(r.trajets)} trajets × ${montant(r.commission)} · ${p.paiement==='public'?'barème Stripe simulé':p.paiement==='saisie'?'saisie':'dossier'}`,
   renforts:'17 jours × 400 € · dossier',
   interne:'Infrastructure 3 750 €, reprise 2 400 €, revue 800 €, corrections 1 200 €, assistance 4 800 € · dossier',
   support:`${montant(r.support)} × 15 mois · OVHcloud Business ${p.facture===null?'au minimum':'selon facture simulée'}`,
   copie:`${num(p.stockage)} Gio × 730 h × 0,00001917 €, arrondi par mois × 15 · OVHcloud`,
   banc:`${num(p.heures)} h × 0,0206 €, arrondi par essai × 3 · OVHcloud, hors secours complet`,
   audit:p.audit===500000?'AOCSI · prix de départ pour un audit de sécurité en M5':'Montant saisi pour M5',
   astreinte:`${p.serveurs} serveur(s) × 160 € × 12 mois · RDEM, intervention en 1 h, hors permanence applicative`,
   tournee:'1 744 € en M11 et 48 € × 7 mois · dossier',
   garde:opt('garde',12),licences:opt('licences',15),secours:opt('secours',15)
  }
 }
 function lignes(p,r){
  const detail=decrire(p,r)
  return Object.entries(r.postes).map(([k,v])=>{
   const exclu=(k==='renforts'&&!p.bloc.includes('R'))||(k==='tournee'&&!p.bloc.includes('T'))||
    (['interne','support','copie','banc','audit','astreinte'].includes(k)&&!p.bloc.includes('E'))
   return [postes[k],exclu?'Hors scénario':v,exclu?'Exclu du périmètre choisi.':detail[k]]
  })
 }
 function actualiser(){
  const p=lire()
  const invalide=form.querySelector('input:invalid')
  exp.disabled=!!invalide
  find('#bf-erreur').hidden=!invalide
  find('#bf-valid').hidden=!!invalide
  if(invalide){
   const [nom,unite,min,max]=champs[invalide.name]
   find('#bf-erreur').textContent=`${nom} · indiquez une valeur entre ${num(min,min%1?2:0)} et ${num(max)} ${unite}${unite==='€'?', au centime près.':', en nombre entier.'}`
   find('#bf-formule').textContent=''
   find('#bf-ratio').textContent='Corrigez la saisie pour comparer les volumes.'
   return
  }
  const r=calculer(p),depart=scenarios[choix.value]
  const plafond=calculer(p,true)
  const modifie=Object.keys(depart).some(k=>p[k]!==depart[k])
  const initial=calculer(depart)
  const comparaison=modifie?initial:base
  const marge=r.solde-comparaison.solde
  const tech=p.bloc.includes('E')
  const s=r.postes
  const catalogue=s.support+s.copie+s.banc+s.astreinte+(p.audit===500000?s.audit:0)+(p.paiement==='public'?s.cartes:0)
  const absents=coutsManquants.filter(k=>p[k]===null).map(k=>postes[k].toLowerCase())
  find('#bf-etat').textContent=modifie?'Simulation ajustée':'Scénario archivé'
  find('#bf-formule').innerHTML=p.paiement==='public'
   ?`${lien('stripe','Stripe')} · 1,5 % de ${montant(r.ttc)} TTC + 0,25 € = <b>${montant(r.commission)}</b> après arrondi. Un débit par trajet est simulé. Le ${lien('credit','crédit PONY')} peut éviter ce débit.`
   :p.paiement==='saisie'?'Coût moyen saisi par trajet, tous moyens de paiement confondus.':'Le dossier retient un débit par trajet à 0,12 €. Le contrat de paiement reste inconnu.'
  find('#bf-indicateurs').innerHTML=`
   <div><p>Solde partiel HT</p><strong class="${r.solde<0?'bf-loss':''}">${ecart(r.solde)}</strong><small>Sur les postes chiffrés</small></div>
   <div><p>Besoin de trésorerie</p><strong>${montant(r.besoin)}</strong><small>Point bas à la fin de M${r.quand}</small></div>`
  const effet=(r.commission-12)*r.trajets
  find('#bf-delta').innerHTML=`<b>${ecart(marge)}</b> sur le solde par rapport ${modifie?'au scénario choisi':'à la base du dossier'} (${ecart(comparaison.solde)}).
   ${effet?`À volume égal, les frais de paiement varient de <b>${ecart(effet)}</b> par rapport à 0,12 € par trajet.`:''}`
  const verdict=r.solde>=0?'Le solde couvre les seules charges chiffrées.':
   plafond.solde<0?'Augmenter la demande ne suffit pas à équilibrer le budget.':'Une demande plus forte pourrait couvrir les charges chiffrées.'
  find('#bf-capacite').innerHTML=`<b>${verdict}</b><p>Avec ${num(r.trajets)} trajets simulés sur un maximum de ${num(plafond.trajets)}, le solde à pleine capacité serait de <b>${ecart(plafond.solde)}</b> à tarifs et calendrier constants.</p>`
  find('#bf-graph').innerHTML=graphique(r)
  find('#bf-mois').innerHTML=table(['Mois','Parc','Trajets','Ventes HT','Charges HT','Entrées TTC','Sorties TTC','Trésorerie','TVA nette à reporter'],
   r.mois.map(f=>['M'+f.m,num(f.parc),num(f.volume),...[f.net,f.base+f.ajouts,f.encaisse,f.sortie,f.cumul,f.due+f.credit].map(montant)]),'bf-table')
  find('#bf-ratio').textContent=`Simulation sur les jours de service · ${num(r.trajets/r.mois.reduce((n,f)=>n+30*f.parc,0),2)} trajets par véhicule et par jour.`
  find('#bf-depenses').innerHTML=`
   <dl>
    <div><dt>Ventes HT · ${num(r.trajets)} trajets</dt><dd>${montant(r.ventes)}</dd></div>
    <div><dt>Charges HT chiffrées</dt><dd>${montant(r.couts)}</dd></div>
    <div><dt>Dont calculées aux tarifs publics</dt><dd>${montant(catalogue)}</dd></div>
   </dl>
   <p class="bf-help">${catalogue?'Les quantités et la durée sont simulées. Les prix de départ peuvent être dépassés.':'Aucun tarif fournisseur public appliqué à ces charges.'}
   ${tech?'Le banc de restauration couvre trois essais sur un jeu réduit.':'Le coût du support, de l’audit et de la reprise est exclu de ce périmètre.'}</p>`
  find('#bf-lignes').innerHTML=`<div class="bf-list">${lignes(p,r).map(([nom,v,detail])=>`<div><b>${nom}</b><strong>${v===null?'À chiffrer':typeof v==='string'?v:montant(v)}</strong><p>${esc(detail)}</p></div>`).join('')}</div>`
  find('#bf-decision').innerHTML=`<b>Faisabilité financière non démontrée</b>
   <p>${r.solde<0?`Il manque ${montant(-r.solde)} pour équilibrer les postes chiffrés.`:'Le solde calculé ne prouve pas la disponibilité des fonds.'}
   ${absents.length?'Postes exclus du total en attente d’un devis ou d’une preuve de couverture contractuelle — '+absents.join(', ')+'.':'Les montants ajoutés restent à vérifier par devis.'}
   Faire confirmer le financement de M${r.quand} et les conditions du prestataire de paiement.</p>`
 }
 function exporter(){
  const p=lire()
  if(!form.reportValidity())return
  const r=calculer(p)
  const plafond=calculer(p,true)
  const euros=v=>(v/100).toFixed(2).replace('.',',')
  const rows=[
   ['PONY · Prévision partielle sur 18 mois','Hypothèses et tarifs publics, hors comptes réels'],
   ['Tarifs consultés le','17/12/2026'],['Scénario de départ',archives[choix.value][0]],
   ['Périmètre',entree('bloc').selectedOptions[0].textContent],['Paiement',entree('paiement').selectedOptions[0].textContent],
   ['Commission simulée par trajet en euros',euros(r.commission)],
   ['Ventes HT',euros(r.ventes)],['Charges chiffrées HT',euros(r.couts)],['Solde partiel HT',euros(r.solde)],
   ['Trajets simulés',r.trajets],['Capacité maximale simulée en trajets',plafond.trajets],['Solde HT à pleine capacité',euros(plafond.solde)],
   ['Écart de solde avec la base HT',euros(r.solde-base.solde)],['Besoin de trésorerie',euros(r.besoin)],['Mois du point bas',r.quand],
   ['Décision','Financement et conditions locales non démontrés. Toute saisie reste une hypothèse.'],
   [],['Paramètre','Valeur','Unité'],
   ...Object.keys(champs).filter(k=>!entree(k).disabled).map(k=>[champs[k][0],p[k]===null?(k==='facture'?'Minimum de support seul':'Non chiffré'):argent(k)?euros(p[k]):p[k],champs[k][1]]),
   [],['Poste','Montant HT en euros','Mode de calcul si retenu'],
   ...lignes(p,r).map(([label,v,d])=>[label,v===null?'Non chiffré, hors total':typeof v==='string'?v:euros(v),d]),
   [],['Mois','Parc','Trajets','Ventes HT','Base HT','Ajouts HT','Entrées TTC','Sorties TTC','Cumul','TVA due M+1','Crédit signé'],
   ...r.mois.map(f=>[f.m,f.parc,f.volume,...[f.net,f.base,f.ajouts,f.encaisse,f.sortie,f.cumul,f.due,f.credit].map(euros)]),
   [],['Référence','Source','Portée'],
   ['Énoncé STUDI','Annexe 1 p. 11','Offre Angers, avril 2024. Prix moyen 2,70 € HT et 40 % pour cette offre uniquement.'],
   ['Modèle','Kit Python · budget.py et postes.csv','Demande, volumes, effectifs, TVA et calendrier simulés. Aucune preuve de facturation.'],
   ...Object.values(preuvesBudget)
  ]
  const csv=rows.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(';')).join('\r\n')
  save('\uFEFF'+csv,'PONY-budget-simulation.csv','text/csv;charset=utf-8')
 }
 function comparerPrix(){
  const minutes=find('#bf-minutes')
  find('#bf-voyage').textContent=minutes.validity.valid?
   `Angers ${montant(100+26*minutes.valueAsNumber)} · Tours ${montant(100+19*minutes.valueAsNumber)}`:'Choisissez une durée entière entre 1 et 120 minutes.'
 }
 function ouvrir(id,cible){
  const node=find(id)
  node.open=true
  node.scrollIntoView({block:'start'})
  node.querySelector(cible).focus({preventScroll:true})
 }
 find('#bf-lire').onclick=()=>ouvrir('#bf-preuves','summary')
 find('#bf-ajouter').onclick=()=>ouvrir('#bf-missing','input')
 find('#bf-retour').onclick=()=>{form.scrollIntoView();choix.focus({preventScroll:true})}
 find('#bf-voir').onclick=()=>{find('.bf-output').focus();find('.bf-output').scrollIntoView()}
 find('#bf-minutes').oninput=comparerPrix
 find('#bf-reset').onclick=charger
 exp.onclick=exporter
 form.onsubmit=e=>e.preventDefault()
 form.oninput=e=>e.target===choix?charger():actualiser()
 choix.value='5'
 charger()
 comparerPrix()
}
