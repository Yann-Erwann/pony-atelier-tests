
'use strict'
const $=s=>document.querySelector(s)
const esc=v=>String(v??'').replace(/[<>"'&]/g,x=>({'<':'&lt;','>':'&gt;','&':'&amp;',"'":'&#39;','"':'&quot;'}[x]))
const I=(name,cl='')=>`<svg class="ic ${cl}" aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="${name==='Play'?'currentColor':'none'}" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">${icons[name]||''}</svg>`
document.querySelectorAll('i[data-i]').forEach(x=>x.outerHTML=I(x.dataset.i))
const num=(n,dec=0)=>Number(n).toLocaleString('fr-FR',{minimumFractionDigits:dec,maximumFractionDigits:dec})
const eur=s=>{let n=Number(String(s).replace(',','.'));return (n>0?'+':'')+num(n,n%1?2:0).replace('-','−')+' €'}
const scripts={
 verifier:{name:'Règles métier',icon:'ListChecks',title:'Vérifier les règles métier',desc:'Vérifiez qu’un vélo ne peut pas être loué deux fois en même temps et que les retours respectent les zones de stationnement.',note:'Les 100 essais de départ simultané sont inclus dans les 161 contrôles.',details:'Détail des contrôles',refs:'60 et 85–86',scope:'Le modèle vérifie des règles logiques avec SQLite. Le verrou réel, le GPS et les autorisations des agents restent à tester.'},
 charge:{name:'Test de charge',icon:'Activity',title:'Mesurer la charge',desc:'Mesurez les temps de lecture et d’écriture de SQLite avec deux séries de 280 véhicules et une série de 450 véhicules.',note:'Le P95 est le délai que respectent au moins 95 % des lectures, attente comprise. La synthèse retient le plus élevé des trois essais.',details:'Détail des mesures',refs:'86 et 88',scope:'Chaque série dure 60 secondes. Les temps dépendent du poste et de la charge du serveur. Aucun appel mobile ou réseau réel n’est inclus.'},
 carte:{name:'Filtrage de la carte',icon:'MapPinned',title:'Alléger la carte',desc:'Comparez le volume de données avant et après filtrage. Vérifiez que les véhicules visibles sont identiques dans les deux réponses.',note:'Le calcul porte sur la taille du JSON avant compression, hors fond de carte et réseau.',details:'Comparer les volumes',refs:'59 et 86',scope:'Les coordonnées sont fictives. L’économie de données mesurée ne suffit pas à estimer la consommation énergétique.'},
 budget:{name:'Budget prévisionnel',icon:'Calculator',title:'Évaluer le budget',desc:'Comparez huit scénarios sur 18 mois pour identifier les dépenses qui font basculer le projet en déficit.',note:'Le scénario renforcé inclut l’assistance, l’audit et la reprise. Les tarifs restent à confirmer par devis.',details:'Voir les 8 scénarios',refs:'9–21 et 86',scope:'Les données restent des hypothèses. Le solde HT et le besoin maximal de trésorerie répondent à deux questions différentes.'},
 integrite:{name:'Intégrité des fichiers',icon:'ShieldCheck',title:'Vérifier les fichiers',desc:'Comparez les fichiers d’une campagne à leurs empreintes SHA-256 et recalculez les indicateurs à partir des journaux.',note:'Le script travaille sur les fichiers archivés de la campagne choisie, sans les modifier.',details:'Examiner les empreintes',refs:'86',scope:'Une empreinte signale un changement par rapport au manifeste. Elle ne prouve pas l’identité de l’auteur.'},
 rapprocher:{name:'Rapprochement',icon:'GitCompareArrows',title:'Rapprocher les campagnes',desc:'Contrôlez les deux campagnes ensemble et recalculez chaque flux mensuel en centimes, indépendamment du script de budget.',note:'Ce contrôle porte sur les deux campagnes archivées. Les durées de lecture peuvent varier entre les essais.',details:'Voir le rapprochement',refs:'85–88',scope:'La répétition utilise les mêmes données et le même poste. Elle vérifie la reproductibilité du modèle pour les cas retenus.'}
}
const keys=Object.keys(scripts), campaigns=['reference','repetition']
let selected='verifier', group='reference', source='reference', server=null, checking=location.protocol.startsWith('http')&&!location.hostname.endsWith('.github.io')
let busy=null, recent={}, errors={}, osName=/Win/.test(navigator.platform)?'Windows':'macOS / Linux',interval=0
let noticeTime, comparison='archives', dialogData, connectError=''
const script=()=>scripts[selected], names={reference:'Référence',repetition:'Répétition',live:'Mon essai'}
function labelButton(action,label,ic,cls='btn',attr=''){
 return `<button type="button" class="${cls}" data-act="${action}" ${attr}>${ic?I(ic):''}${label}</button>`
}
function ico(k){return `<span class="iconBox tone-${k}">${I(scripts[k].icon)}</span>`}
function block(msg,ic='Info',css=''){return `<div class="callout ${css}">${I(ic)}<div>${msg}</div></div>`}
function tabs(options,current,action,label){
 return `<div class="subnav" role="group" aria-label="${esc(label)}">${options.map(([k,t])=>labelButton(action,t,null,'choice',`aria-pressed="${current===k}" data-key="${esc(k)}"`)).join('')}</div>`
}
function tell(msg){clearTimeout(noticeTime);$('#toast').textContent=msg;noticeTime=setTimeout(()=>$('#toast').textContent='',3500)}
function choiceName(){return selected==='rapprocher'?'Les deux campagnes':names[group]}
function page(){return ['budget','comparer','guide'].includes(location.hash.slice(1))?location.hash.slice(1):'scripts'}
function rawData(){
 const r=recent[selected]
 if(source==='live'&&r)return {...D.arch[r.campaign],...r.data}
 return D.arch[group]
}
function mkMetrics(){
 const data=rawData(), b=data['bilan.json'], c=data['charge.json'].series, m=data['carte.json'], t=data['scenarios.csv'].slice(1)
 const pairs=data['concurrence.csv'].slice(1)
 const matrix={
 verifier:[[`${num(b.nombre-b.echecs)} / ${b.nombre}`,'Contrôles conformes'],[pairs.length,'Essais simultanés'],[pairs.filter(r=>Number(r[2])+Number(r[4])>1).length,'Double attribution']],
 charge:[[c.length,'Séries de 60 s'],[num(c.reduce((a,b)=>a+b.commits,0)),'Écritures'],[num(Math.max(...c.map(s=>s.p95_ms)),4)+' ms','P95 maximal']],
 carte:[[num(m.pourcentage,1)+' %','Volume économisé'],[m.visibles,'Véhicules visibles'],[num(m.octets_filtres)+' o','Après filtrage']],
 budget:[[t.length,'Scénarios'],[eur(t[0][4]),'Solde de base'],[eur(t[2][4]),'Solde renforcé']],
 integrite:[[Object.keys(data['empreintes.json']).length,'Fichiers du lot'],[b.nombre,'Contrôles consignés'],[t.length,'Budgets comparés']],
 rapprocher:[[Object.keys(D.manifest).length,'Empreintes du lot'],[data['budget_18_mois.csv'].length-1,'Flux mensuels'],[campaigns.reduce((n,k)=>n+D.arch[k]['charge.json'].series.length,0),'Séries de charge']]
 }
 return `<div class="metrics stats-${selected}">${matrix[selected].map(([value,label],i)=>{
 const prefix=selected==='verifier'&&!b.echecs?`<span class="ring">${I('Check')}</span>`:ico(selected)
 const cl=String(value).length>9?'wide':String(value).length>8?'smaller':''
 return `<div class="metric">${i===0?prefix:''}<div><strong class="${cl} ${String(value).startsWith('−')?'negative':String(value).startsWith('+')?'good':''}">${esc(value)}</strong><p>${esc(label)}</p></div></div>`
 }).join('')}</div>`
}
function save(bytes,name,type='application/octet-stream'){
 const url=URL.createObjectURL(new Blob([bytes],{type})),a=document.createElement('a')
 a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),20000)
}
function decode(s){return Uint8Array.from(atob(s.trim()),c=>c.charCodeAt(0))}
async function digest(bytes){
 if(!globalThis.crypto?.subtle)return null
 const buf=await crypto.subtle.digest('SHA-256',bytes)
 return [...new Uint8Array(buf)].map(n=>n.toString(16).padStart(2,'0')).join('')===D.sha
}
function table(fields,rows,css=''){
 return `<div class="scroller" role="region" aria-label="Tableau des résultats" tabindex="0"><table class="${css}"><thead><tr>${fields.map(f=>`<th scope="col">${esc(f)}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(cell=>`<td>${esc(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
}
