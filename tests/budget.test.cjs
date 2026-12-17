'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const vm=require('node:vm')
const fs=require('node:fs')
const path=require('node:path')
function charger(nom,variable){
 const code=fs.readFileSync(path.join(__dirname,'..','public',nom),'utf8')
 return vm.runInNewContext(code+'\n'+variable)
}
const {scenarios,calculer}=charger('modele-budget.js','ModeleBudget')
const archives=charger('donnees.js','D.arch')
const cents=s=>Math.round(Number(s.replace(',','.'))*100)||0

for(const [campagne,archive] of Object.entries(archives)){
 const synthese=archive['scenarios.csv'].slice(1)
 const detail=archive['budget_18_mois.csv'].slice(1)
 test(campagne+' · soldes, besoins, TVA et 144 flux mensuels du kit Python',()=>{
  assert.equal(synthese.length,scenarios.length)
  assert.equal(detail.length,144)
  for(const [i,p] of scenarios.entries()){
   const r=calculer(p),[nom,n,v,c,s,b,m,t,d]=synthese[i]
   assert.deepEqual([r.trajets,r.ventes,r.couts,r.solde,r.besoin,r.quand,r.cumul,r.due],
    [+n,cents(v),cents(c),cents(s),cents(b),+m,cents(t),cents(d)],nom)
   assert.equal(r.mois.length,18)
   r.mois.forEach((f,j)=>{
    const [tag,mois,parc,volume,...euros]=detail[18*i+j]
    assert.equal(tag,nom)
    assert.deepEqual([f.m,f.parc,f.volume,f.net,f.base,f.ajouts,f.encaisse,f.sortie,f.cumul,f.due,f.credit],
     [+mois,+parc,+volume,...euros.map(cents)],nom+' M'+mois)
   })
  }
 })
}
test('Le barème public ne remplace pas le tarif du dossier dans les archives',()=>{
 const r=calculer(scenarios[5]), d=calculer(scenarios[2])
 assert.equal(r.ttc,324)
 assert.equal(r.commission,30)
 assert.equal(r.postes.cartes,4294800)
 assert.equal(d.solde-r.solde,2576880)
 assert.equal(calculer({...scenarios[0],paiement:'saisie',commission:14}).solde,-12320)
 assert.equal(calculer({...scenarios[5],prix:400}).commission,32)
})
test('Les prix dépendent des quantités et du minimum de facturation',()=>{
 const r=calculer(scenarios[5])
 assert.equal(r.postes.support+r.postes.copie+r.postes.banc+r.postes.audit+r.postes.astreinte,1645718)
 assert.equal(r.postes.interne,1295000)
 assert.equal(r.postes.banc,618)
 assert.equal(r.postes.copie,2100)
 assert.equal(calculer({...scenarios[5],facture:400000}).postes.support,600000)
 assert.equal(calculer({...scenarios[5],serveurs:2}).postes.astreinte,384000)
})
test('Les postes non chiffrés restent distincts des ajouts HT saisis',()=>{
 const p=scenarios[5], initial=calculer(p), r=calculer({...p,licences:10000,secours:20000,garde:30000})
 assert.equal(initial.postes.garde,null)
 assert.equal(initial.postes.secours,null)
 assert.equal(initial.postes.licences,null)
 assert.equal(initial.solde-r.solde,15*30000+12*30000)
 assert.equal(r.mois[2].sortie-initial.mois[2].sortie,0)
 assert.equal(r.mois[3].sortie-initial.mois[3].sortie,36000)
 assert.equal(r.mois[6].sortie-initial.mois[6].sortie,72000)
})
test('Le calendrier et le plafond de service bornent les recettes',()=>{
 const plein=calculer(scenarios[5],true)
 assert.equal(plein.trajets,(100*(12-.6)+100*(6-.6)+80*(4-.6))*30*2.5)
 assert.equal(plein.trajets,146400)
 assert.equal(plein.solde,-5495918)
 assert.equal(calculer({...scenarios[5],demande:200}).solde,plein.solde)
 assert.equal(calculer(scenarios[0],true).solde,760000)
})
test('Le volume est plafonné et les flux de TVA se rapprochent au centime',()=>{
 for(const demande of [0,1,25,77,100,150,200]){
  const r=calculer({...scenarios[5],demande,prix:257,part:47,licences:1101})
  assert.equal(r.solde,r.cumul-r.due-r.credit)
  assert.equal(Object.values(r.postes).reduce((a,b)=>a+(b??0),0),r.couts)
  assert.ok(r.mois.every(x=>x.volume<=x.parc*75))
  if(!demande)assert.equal(r.ventes,0)
 }
})
