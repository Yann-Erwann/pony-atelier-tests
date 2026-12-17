'use strict'

function sidePanel(){
 return `<aside class="card side" aria-label="Choisir un script">
  <div class="cardHead"><h2>Scripts Python</h2><span class="count">${keys.length}</span></div>
  <div class="scriptList">${keys.map(k=>`<button class="script" data-act="pick" data-key="${k}" aria-pressed="${selected===k}">${ico(k)}<span><b>${scripts[k].name}</b><small>${k}.py</small></span>${I('ChevronRight','arrow')}</button>`).join('')}</div>
  <label class="mobilePick">${ico(selected)}<span><small>Choisir un script · ${keys.indexOf(selected)+1} sur ${keys.length}</small><strong>${script().name}</strong></span>${I('ChevronDown')}<select id="mobileSelect" aria-label="Choisir un script">${keys.map(k=>`<option value="${k}" ${selected===k?'selected':''}>${scripts[k].name} · ${k}.py</option>`).join('')}</select></label></aside>`
}

function runtime(){
 if(checking)return '<span class="flag">Connexion à Python…</span>'
 if(!server)return `<span class="flag">${I('Info')}Consultation seule</span>`
 const host=server.host==='Vercel'?'Vercel':'En local'
 return `<span class="flag" title="${host} · SQLite ${esc(server.sqlite)}">
 ${server.locked?I('LockKeyhole'):'<span class="statusDot"></span>'}Python ${esc(server.python)}
 <span class="sep">·</span><span class="where">${host}</span></span>`
}
function runNotice(){
 if(busy)return block(`<b>${scripts[busy.script].name}</b> · <span id="timer">${timerText()}</span><br>
 ${busy.script==='charge'?'Trois séries de 60 secondes. ':''}Gardez cet onglet ouvert. Vous pouvez explorer les résultats précédents.`,'RefreshCcw','running')
 if(errors[selected])return block(esc(errors[selected])+' Aucun nouveau résultat enregistré.','CircleX','bad')
 if(!server&&!checking)return block(`${esc(connectError||'Le moteur Python est indisponible.')} Les archives restent consultables.
 ${labelButton('reconnect','Réessayer','RefreshCcw','textBtn')}`)
 if(selected==='charge'&&server&&!server.longRun)return block('Ce test de trois minutes est réservé aux accès protégés. Le kit permet de le lancer sur votre ordinateur.','LockKeyhole')
 return ''
}
function dateTime(iso){
 return new Date(iso).toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'medium'})
}
function liveStatus(run){
 return block(`<b>Exécution terminée en ${num(run.elapsed,3)} s</b> · ${esc(dateTime(run.utc))}<br>
 ${selected==='rapprocher'?'Deux campagnes':'Campagne source · '+names[run.campaign]} · ${esc(run.system)} · SQLite ${esc(run.sqlite)}.
 ${labelButton('log','Lire le journal','Terminal','textBtn')}`,'Check','ok')
}
function draw(){
 const s=script(), run=recent[selected], live=source==='live'&&run
 const choices=selected==='rapprocher'?[['reference','Archives']]:campaigns.map(k=>[k,names[k]])
 if(run)choices.push(['live','Mon essai'])
 const waiting=busy&&busy.script===selected
 const localOnly=(!checking&&!server)||(selected==='charge'&&server&&!server.longRun)
 const button=waiting?'En cours…':localOnly?'Exécuter en local':run?'Relancer le script':'Exécuter le script'
 $('#work').innerHTML=`<div class="layout">${sidePanel()}<article class="card detail" aria-labelledby="scriptTitle">
 <div class="row"><h2 id="scriptTitle">${s.title}</h2>${labelButton('code',`Code<span class="codeLong"> source</span>`,'CodeXml','btn small source')}</div>
 <p class="intro">${s.desc}</p>
 ${selected==='budget'?'<a class="nextLink adjust" href="#budget">Ajuster le budget et consulter les sources →</a>':''}
 <div class="controls">
 ${labelButton(localOnly?'local':'run',button,waiting?'RefreshCcw':localOnly?'Laptop':'Play','btn primary',busy||checking?'disabled':'')}
 ${runtime()}</div>${runNotice()}
 <div class="results">
 <div class="resultsTitle"><h3>${live?'Mon exécution':'Résultats enregistrés'}</h3>
 ${choices.length>1?tabs(choices,source,'group','Campagne affichée'):'<span class="pill">Deux campagnes</span>'}</div>
 ${mkMetrics()}${live?liveStatus(run):''}
 <div class="subRow"><p class="meta">${s.note}</p></div>
 </div>
 <div class="tools">${labelButton('details',s.details,'FileText','textBtn')}${labelButton('export',live?'Télécharger le rapport':'Exporter les résultats','Download','btn')}</div>
 </article></div>`
}
function comparisonRows(data){
 const b=data['bilan.json'], c=data['charge.json'].series, m=data['carte.json'], t=data['scenarios.csv'].slice(1)
 return [
  ['Contrôles conformes',`${b.nombre-b.echecs} / ${b.nombre}`,'verifier','Les paires concurrentes sont déjà incluses.'],
  ['Doubles attributions',data['concurrence.csv'].slice(1).filter(r=>+r[2]+ +r[4]>1).length,'verifier','Deux demandes sur le même vélo.'],
  ['Erreurs sur la frontière corrigée',data['ST-04.json'][1].erreurs,'verifier','Cinq cas de bordure.'],
  ...c.map(s=>[`P95 · ${s.parc} véhicules · essai ${s.essai}`,num(s.p95_ms,4)+' ms','charge','Attente et lecture SQLite.']),
  ['Volume de carte économisé',num(m.pourcentage,1)+' %','carte',`${m.visibles} véhicules visibles sur ${m.points}.`],
  ['Solde HT de base',eur(t[0][4]),'budget','Hypothèses sur 18 mois.'],
  ['Solde HT renforcé',eur(t[2][4]),'budget','Prestations complémentaires comprises.'],
  ['Besoin maximal renforcé',eur(t[2][5]).replace('+',''),'budget',`À la fin du mois ${t[2][6]}.`]
 ]
}
function compare(){
 const first=comparisonRows(D.arch.reference), second=comparisonRows(D.arch.repetition)
 const useRun=comparison==='live'
 const available=keys.filter(k=>recent[k])
 const calc=available.filter(k=>Object.keys(recent[k].data).length)
 const rows=first.map(([title,v,k,note],i)=>{
  let w=second[i][1]
  if(useRun)w=calc.includes(k)?comparisonRows({...D.arch[recent[k].campaign],...recent[k].data})[i][1]:'Non exécuté'
  return [title,v,w,note]
 })
 const headers=['Indicateur','Référence',useRun?'Mon essai':'Répétition','Périmètre']
 $('#work').innerHTML=`<section class="view card">
 <div class="row"><h2 class="bigTitle">Comparer les résultats</h2>${labelButton('compareExport','Exporter en CSV','Download','btn')}</div>
 <p class="intro">${useRun?'Chaque ligne reprend le dernier calcul du script dans cet onglet. Une ligne sans mesure indique le test à lancer.':'Les deux campagnes du 16 décembre portent sur les mêmes cas. Les chronomètres peuvent varier.'}</p>
 ${tabs([['archives','Deux campagnes'],['live','Mes essais'] ],comparison,'compareGroup','Mode de comparaison')}
 ${useRun&&!calc.length?block('Exécutez un test métier, de charge, de carte ou de budget pour ajouter une mesure. <a class="nextLink" href="#scripts">Voir les scripts</a>'):''}
 ${table(headers,rows,'compare')}
 ${useRun&&available.length?`<h3>Exécutions de cet onglet</h3>${table(['Script','Campagne source','Début','Rapport'],available.map(k=>[scripts[k].name,k==='rapprocher'?'Les deux':names[recent[k].campaign],dateTime(recent[k].utc),Object.keys(recent[k].data).length?'Mesures produites':'Archive contrôlée']))}`:''}
 ${block('Ces mesures décrivent un modèle local sur données fictives. Deux essais identiques ne valident ni la production ni la disponibilité du financement.')}
 </section>`
 return [headers,...rows]
}
function localSteps(){
 const cmd=osName==='Windows'?'py -3.12 -B rapprocher.py':'python3 -B rapprocher.py'
 return `<p>Téléchargez le kit, décompressez-le puis conservez une copie intacte. Ouvrez un terminal dans la copie, à côté de <code>rapprocher.py</code>. Python 3.12 suffit.</p>
 <div class="sourceHead foot">${tabs([['macOS / Linux','macOS / Linux'],['Windows','Windows']],osName,'os','Système d’exploitation')}${labelButton('kit','Télécharger le kit','Download','btn small')}</div>
 <h3>1. Contrôler les archives</h3>${command(cmd)}
 ${selected!=='rapprocher'?`<h3>2. Lancer ${esc(selected)}.py</h3><p>${selected==='integrite'?'Ce contrôle lit les fichiers de la campagne choisie.':'La commande remplace les sorties dans la copie. Pour contrôler le lot d’origine, repartez de la copie intacte.'}</p>
 ${command('cd '+group)}${command(cmd.replace('rapprocher',selected))}`:''}
 <p class="tableNote">${selected==='charge'?'Comptez environ trois minutes. ':''}Le guide <code>LISEZ_MOI.md</code> décrit le protocole et les fichiers à examiner.</p>`
}
function command(cmd){
 return `<div class="cmd"><code>${esc(cmd)}</code>${labelButton('copyCmd','Copier','Copy','textBtn','aria-label="Copier la commande"')}</div>`
}
function guide(){
 $('#work').innerHTML=`<section class="view card">
 <h2 class="bigTitle">Votre premier essai</h2>
 <p>Pour découvrir le fonctionnement, commencez par les règles métier.</p>
 <div class="guideGrid">
 <article>${ico('verifier')}<h3>1. Choisir un script</h3><p>Ouvrez « Règles métier ». Vérifiez le nombre de contrôles et les départs simultanés de la campagne de référence.</p>${labelButton('start','Voir les règles métier','ChevronRight','btn small')}</article>
 <article>${ico('integrite')}<h3>2. Exécuter</h3><p>Choisissez « Exécuter le script ». Si un code est demandé, utilisez celui de l’organisateur. Vous pouvez aussi travailler sur votre ordinateur.</p>${labelButton('local','Exécuter en local','Laptop','btn small')}</article>
 <article>${ico('rapprocher')}<h3>3. Lire et conserver</h3><p>Ouvrez « Mon essai », lisez le journal et téléchargez le rapport avant de quitter la page ou de relancer le même script.</p><a class="btn small" href="#comparer">${I('Columns2')}Comparer les résultats</a></article>
 </div>
 <p>Pour simuler le coût des paiements et de l’exploitation, ouvrez le <a class="nextLink" href="#budget">budget sur 18 mois</a>. Les ajustements restent indépendants des tests Python.</p>
 <h3>Quel script choisir ?</h3>
 ${keys.map(k=>`<details><summary>${scripts[k].title}</summary><p>${scripts[k].desc} ${scripts[k].scope}</p>${labelButton('openScript',`Ouvrir ${k}.py`,'ChevronRight','textBtn',`data-key="${k}"`)}</details>`).join('')}
 ${block('Chaque exécution travaille sur une copie neuve. Les contrôles d’intégrité et de rapprochement examinent toujours le lot initial, même après un nouvel essai.')}
 </section>`
}
function render(){
 for(const link of document.querySelectorAll('nav a'))link.removeAttribute('aria-current')
 $('#nav-'+page()).setAttribute('aria-current','page')
 const finance=page()==='budget'
 for(const node of document.querySelectorAll('.hero,#work,main>footer'))node.hidden=finance
 $('#finance').hidden=!finance
 document.title=finance?'PONY · Budget sur 18 mois':'PONY · Atelier de tests'
 if(finance)afficherBudget()
 else if(page()==='comparer')compare()
 else if(page()==='guide')guide()
 else draw()
}
