
'use strict'
const modal=$('#modal')
function show(title,body){
 $('#mtitle').textContent=title
 $('#mbody').innerHTML=body
 if(!modal.open)modal.showModal()
 modal.scrollTop=0
}
function showCode(){
 show(`${selected}.py`,`<div class="sourceHead"><span class="pill">${I('FileCode2')}Script du kit</span>
 ${labelButton('downloadCode','Télécharger le script','Download','btn small')}</div>
 <p class="meta">Le kit complet contient les entrées, les autres scripts et les journaux utiles à l’exécution.</p>
 <pre tabindex="0">${esc(D.code[selected])}</pre>`)
}
function showMethod(){
 show('Méthode et limites',`<p>Les deux campagnes du 16 décembre 2026 ont été exécutées sur le même poste, sous Python ${esc(D.arch.reference['charge.json'].python)} et SQLite ${esc(D.arch.reference['charge.json'].sqlite)}. Elles utilisent des données fictives.</p>
 <h3>${script().name}</h3><p>${script().scope}</p>
 <h3>Ce que vérifie un nouvel essai</h3>
 <p>Les calculs utilisent une copie du kit. Les vérifications d’intégrité et de rapprochement contrôlent les archives initiales. Aucun essai ne communique avec le service PONY.</p>
 <p>Les mesures de temps varient selon le système. Les montants simulés restent à confirmer par devis.</p>
 <h3>Empreinte SHA-256 du kit</h3><code>${esc(D.sha)}</code>
 <p class="tableNote">Dossier de travail · pages ${esc(script().refs)}.</p>`)
}
function caseTable(cases){
 const fmt=v=>typeof v==='string'?v:JSON.stringify(v)
 return table(['Contrôle','Entrées','Attendu','Obtenu','Conforme'],cases.map(r=>[r.controle,fmt(r.entrees),fmt(r.attendu),fmt(r.obtenu),r.conforme?'Oui':'Non']),'compact')
}
function checks(d){
 const b=d['bilan.json'], st=d['ST-04.json']
 return `<h3>Contrôles par famille</h3><label class="field">Filtrer les résultats
 <select id="family"><option value="">Tous les contrôles (${b.nombre})</option>
 ${Object.entries(b.groupes).map(([k,n])=>`<option value="${esc(k)}">${esc(k)} (${n})</option>`).join('')}</select></label>
 <div id="caseTable">${caseTable(b.cas)}</div>
 <details><summary>Départs simultanés · ${d['concurrence.csv'].length-1} paires</summary>
 <p>Deux demandes lisent le même état. Une seule doit démarrer le trajet.</p>
 ${table(['Paire','État A','Succès A','État B','Succès B','Trajets actifs'],d['concurrence.csv'].slice(1))}</details>
 <details><summary>ST-04 · Erreurs à la frontière</summary>
 <p>La variante volontairement incorrecte sert à vérifier que les tests détectent une régression.</p>
 ${table(['Règle','Cas','Erreurs'],st.map(x=>[x.version,x.observations.length,x.erreurs]))}</details>
 <details><summary>Reprise après incident</summary><p>Le contrôle compare la copie à l’état après une écriture supplémentaire. Écart à rapprocher dans le modèle · <code>${esc(b.ecarts_a_rapprocher.join(', '))}</code>.</p>
 ${table(['Opération','Durée'],[['Repli local',num(b.repli_ms,4)+' ms'],['Restauration et rapprochement',num(b.restauration_et_rapprochement_ms,4)+' ms']])}</details>`
}
function loadTest(d){
 const c=d['charge.json']
 return `<p class="tableNote">${esc(c.protocole)}</p>
 ${table(['Véhicules · essai','Écritures','Lectures','P95 global','P95 SQL','File initiale','Seuils locaux'],c.series.map(x=>[`${x.parc} · ${x.essai}`,num(x.commits),num(x.lectures),num(x.p95_ms,4)+' ms',num(x.p95_requete_ms,4)+' ms',num(x.duree_file_s,5)+' s',x.limite_locale_ok?'Respectés':'Écart']))}
 <p class="tableNote">Le P95 global inclut l’attente avant la requête. Le P95 SQL mesure la requête seule. Les journaux détaillés figurent dans le kit ou dans le rapport de votre essai.</p>`
}
function mapSize(d){
 const m=d['carte.json']
 return `<h3>Effet du filtrage</h3>
 ${table(['Mesure','Avant','Après','Économie'],[['Un affichage',... [m.octets_complets,m.octets_filtres,m.ecart].map(v=>num(v)+' o')],['60 affichages estimés',...m.total_60.map(v=>num(v)+' o')]])}
 <p class="tableNote">Le modèle conserve les points de la zone 4 ≤ x &lt; 12 et 3 ≤ y &lt; 8. Le second calcul multiplie la taille par 60.</p>
 <details><summary>Véhicules visibles dans la fenêtre</summary>
 ${table(['Identifiant','x','y','Batterie'],d['carte_fenetre.json'].map(r=>[r.id,r.x,r.y,r.b+' %']))}</details>`
}
function monthly(d,name){
 return table(['Mois','Parc','Trajets','Ventes HT','Sorties TTC','Trésorerie cumulée'],d['budget_18_mois.csv'].slice(1).filter(r=>r[0]===name).map(r=>[r[1],r[2],num(r[3]),r[4],r[8],r[9]]))
}
function budget(d){
 const t=d['scenarios.csv'].slice(1), costs=d['couts_ajoutes.csv'].slice(1)
 return `<h3>Solde sur 18 mois et financement</h3>
 <p>Un solde final positif peut masquer un manque de trésorerie en cours de projet. Le besoin est mesuré en fin de mois.</p>
 ${table(['Scénario','Solde HT','Besoin maximal','Point bas'],t.map(r=>[r[0],eur(r[4]),eur(r[5]).replace('+',''),'M'+r[6]]))}
 <details><summary>Coûts supplémentaires par poste</summary><p>R · Ressources, E · Prestations complémentaires, T · Option de tournée RE2.</p>
 ${table(['Bloc','Poste','Mois facturés','Total HT (€)'],costs.map(r=>[r[0],r[1],r[3],r[4]]))}</details>
 <details><summary>Trésorerie mensuelle en euros</summary>
 <label class="field">Scénario<select id="scenario">${t.map(r=>`<option>${esc(r[0])}</option>`).join('')}</select></label>
 <div id="monthly">${monthly(d,t[0][0])}</div></details>`
}
function showDetail(){
 const d=dialogData=rawData()
 const live=source==='live'?recent[selected]:null
 const title=selected==='rapprocher'?'Les deux campagnes':names[live?live.campaign:group]
 const body={
  verifier:checks,charge:loadTest,carte:mapSize,budget,
  integrite:v=>`<h3>Empreintes SHA-256 attendues</h3>${table(['Fichier','Empreinte'],Object.entries(v['empreintes.json']),'hashes')}`,
  rapprocher:()=>`<h3>Contrôles croisés du lot initial</h3>
  ${table(['Élément','Méthode'],[['50 empreintes','Chaque fichier du manifeste est relu.'],['144 flux mensuels','Recalcul indépendant en centimes sur les huit scénarios.'],['6 séries de charge','Relecture des journaux des deux campagnes.'],['Carte','Comparaison des objets visibles des deux jeux.']])}
  <details><summary>Manifeste complet</summary>${table(['Fichier','Empreinte SHA-256'],Object.entries(D.manifest),'hashes')}</details>`
 }[selected](d)
 show(script().details,`<p class="pill">${live?'Mon essai':'Archives'} · ${esc(title)}</p>
 ${live&&['integrite','rapprocher'].includes(selected)?`<h3>Journal de vérification</h3><pre tabindex="0">${esc(live.log)}</pre>`:''}
 ${body}${block(script().scope)}`)
}
$('#mbody').addEventListener('change',e=>{
 const v=e.target.value
 if(e.target.id==='scenario')$('#monthly').innerHTML=monthly(dialogData,v)
 if(e.target.id==='family')$('#caseTable').innerHTML=caseTable(dialogData['bilan.json'].cas.filter(r=>!v||r.controle===v))
})
