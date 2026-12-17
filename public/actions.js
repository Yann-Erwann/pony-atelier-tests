
'use strict'
const api='/api/atelier'
function paint(focus){
 render()
 if(focus)$(focus)?.focus({preventScroll:true})
}
function selectScript(k,mobile=false){
 if(!keys.includes(k))return
 selected=k
 if(selected==='rapprocher')group='reference'
 else if(recent[k])group=recent[k].campaign
 source=recent[k]?'live':group
 if(page()!=='scripts')location.hash='scripts'
 else paint(mobile?'#mobileSelect':`[data-act="pick"][data-key="${k}"]`)
 $('#status').textContent=script().title
}
async function request(options,seconds){
 const controller=new AbortController()
 const timeout=setTimeout(()=>controller.abort(),seconds*1000)
 try{
  const res=await fetch(api,{...options,signal:controller.signal,cache:'no-store',credentials:'same-origin'})
  const json=await res.json().catch(()=>null)
  if(!res.ok||!json)throw new Error(json?.error||`Le serveur n’a pas répondu correctement (HTTP ${res.status}).`)
  return json
 }catch(err){
  if(err.name==='AbortError')throw new Error('Délai dépassé. Le calcul peut se poursuivre sur le serveur.')
  if(err instanceof TypeError)throw new Error('Connexion au moteur Python impossible.')
  throw err
 }finally{clearTimeout(timeout)}
}
async function connect(){
 checking=true
 server=null
 connectError=''
 render()
 try{
  const status=await request({},15)
  if(status.service!=='pony-v1'||status.kit!==D.sha)throw new Error('Le kit sur le serveur ne correspond pas à cette page. Rechargez-la.')
  server=status
 }catch(e){connectError=e.message}
 finally{checking=false;render()}
}
function timerText(){
 const seconds=Math.floor((Date.now()-busy.start)/1000)
 return `${Math.floor(seconds/60)} min ${String(seconds%60).padStart(2,'0')} s écoulées`
}
function announce(k,message){
 if(page()==='scripts'&&selected===k&&!modal.open)$('#status').textContent=message
 else tell(message)
}
function runPrompt(){
 if(!server||busy)return
 if(selected!=='charge'&&!server.locked&&!recent[selected])return execute('')
 const long=selected==='charge'
 show(script().title,`<p>Source · ${esc(choiceName())}. Une copie isolée sera utilisée.</p>
 ${long?block('Trois séries de 60 secondes seront lancées. Gardez cet onglet ouvert pendant environ trois minutes.','Activity'):''}
 ${recent[selected]?block('Une réussite remplacera votre dernier essai pour ce script. Téléchargez son rapport avant de continuer si vous souhaitez le garder.') :''}
 ${server.locked?`<label class="field">Code d’accès<input type="password" maxlength="180" id="runKey" autocomplete="off" spellcheck="false"></label><p class="micro">Ce code est envoyé uniquement à l’API du site pour cet essai. Il n’est pas enregistré par l’application.</p>`:''}
 <div class="sourceHead foot">${labelButton('close','Annuler',null,'btn')}${labelButton('confirmRun','Démarrer','Play','btn primary')}</div>`)
 $('#runKey')?.focus()
}
async function execute(key){
 if(busy||!server)return
 const k=selected, campaign=group
 busy={script:k,start:Date.now()}
 delete errors[k]
 render()
 $('#status').textContent='Exécution en cours · '+scripts[k].name
 interval=setInterval(()=>{if($('#timer'))$('#timer').textContent=timerText()},1000)
 try{
  const headers={'Content-Type':'application/json'}
  if(key)headers['X-Pony-Key']=key
  const result=await request({method:'POST',headers,body:JSON.stringify({script:k,campaign})},k==='charge'?295:50)
  if(result.script!==k||result.campaign!==campaign||result.sha256_kit!==D.sha||!result.zip||!result.data||
     !Number.isFinite(result.elapsed))throw new Error('Le rapport ne correspond pas à la demande.')
  recent[k]=result
  if(k===selected&&!modal.open){group=campaign;source='live'}
  announce(k,`${scripts[k].name} · essai terminé. Rapport disponible dans « Mon essai ».`)
 }catch(e){
  errors[k]=e.message
  announce(k,`${scripts[k].name} · ${e.message}`)
 }finally{
  clearInterval(interval)
  busy=null
  paint(page()==='scripts'&&selected===k&&!modal.open?'[data-act="run"]':null)
 }
}
async function downloadKit(){
 try{
  if(location.protocol==='file:'){
   const a=document.createElement('a')
   a.href='pony.zip';a.download='PONY_Preuves_et_calculs.zip';a.click()
   return
  }
  const resp=await fetch('pony.zip',{cache:'no-store'})
  if(!resp.ok)throw new Error('Téléchargement impossible. Vérifiez la présence de pony.zip.')
  const bytes=await resp.arrayBuffer()
  if(await digest(bytes)===false)throw new Error('Empreinte incorrecte. Téléchargement interrompu.')
  save(bytes,'PONY_Preuves_et_calculs.zip','application/zip')
 }catch(e){show('Kit indisponible',block(esc(e.message),'CircleX','bad'))}
}
function exportResult(){
 if(source==='live'){
  const r=recent[selected]
  save(decode(r.zip),`PONY_${selected}_${r.utc.slice(0,19).replaceAll(':','-')}Z.zip`,'application/zip')
  return
 }
 const list={
  verifier:['bilan.json','concurrence.csv','ST-04.json'],charge:['charge.json'],
  budget:['scenarios.csv','budget_18_mois.csv','couts_ajoutes.csv'],
  carte:['carte.json','carte_ensemble.json','carte_fenetre.json'],integrite:['empreintes.json']
 }
 const both=selected==='rapprocher'
 const data=both?{manifest:D.manifest,campagnes:D.arch}:Object.fromEntries(list[selected].map(k=>[k,D.arch[group][k]]))
 const summary={type:'extrait des archives',script:selected,source:both?'reference + repetition':group,sha256_kit:D.sha,data}
 save(JSON.stringify(summary,null,2),`PONY_${selected}_${both?'archives':group}.json`,'application/json')
}
function exportComparison(){
 const csv=compare().map(row=>row.map(cell=>'"'+String(cell).replaceAll('"','""')+'"').join(';')).join('\r\n')
 save('\ufeff'+csv+'\r\n',`PONY_comparaison_${comparison}.csv`,'text/csv;charset=utf-8')
}
async function copyCommand(button){
 const code=button.previousElementSibling
 try{
  await navigator.clipboard.writeText(code.textContent)
  button.innerHTML=I('Check')+'Copié'
  setTimeout(()=>button.innerHTML=I('Copy')+'Copier',2200)
 }catch{
  const range=document.createRange()
  range.selectNodeContents(code)
  const sel=window.getSelection()
  sel.removeAllRanges()
  sel.addRange(range)
  button.innerHTML=I('Info')+'Ctrl/Cmd + C'
 }
}
const actions={
 pick:el=>selectScript(el.dataset.key),
 openScript:el=>selectScript(el.dataset.key),
 start:()=>selectScript('verifier'),
 group:el=>{
  source=el.dataset.key
  group=source==='live'?recent[selected].campaign:source
  paint(`[data-act="group"][data-key="${source}"]`)
 },
 compareGroup:el=>{
  comparison=el.dataset.key
  paint(`[data-act="compareGroup"][data-key="${comparison}"]`)
 },
 os:el=>{
  osName=el.dataset.key
  show('Exécuter en local',localSteps())
  $('#mbody [aria-pressed=true]')?.focus()
 },
 run:runPrompt,
 confirmRun:()=>{
  const input=$('#runKey')
  if(input&&!input.value){input.focus();input.placeholder='Saisissez le code';return}
  const key=input?.value||''
  if(input)input.value=''
  modal.close()
  execute(key)
 },
 close:()=>modal.close(),
 local:()=>show('Exécuter en local',localSteps()),
 kit:downloadKit,
 code:showCode,
 downloadCode:()=>save(D.code[selected],selected+'.py','text/plain;charset=utf-8'),
 details:showDetail,
 method:showMethod,
 log:()=>show(`Journal · ${selected}.py`,`<pre tabindex="0">${esc(recent[selected].log)}</pre>`),
 export:exportResult,
 compareExport:exportComparison,
 copyCmd:copyCommand,
 reconnect:connect
}
document.addEventListener('click',event=>{
 const button=event.target.closest('button[data-act]')
 if(button&&!button.disabled)actions[button.dataset.act]?.(button)
 if(event.target.closest('a.skip')){
  event.preventDefault()
  $('#principal').focus()
 }
})
document.addEventListener('change',e=>{
 if(e.target.id==='mobileSelect')selectScript(e.target.value,true)
})
modal.addEventListener('close',()=>{$('#mbody').replaceChildren();dialogData=null})
modal.addEventListener('keydown',e=>{
 if(e.key==='Enter'&&e.target.id==='runKey')actions.confirmRun()
})
window.addEventListener('hashchange',()=>{
 if(modal.open)modal.close()
 render()
 window.scrollTo(0,0)
 $('#principal').focus({preventScroll:true})
})
if(checking)connect()
else render()
