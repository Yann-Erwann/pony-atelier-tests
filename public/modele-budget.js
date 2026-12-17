'use strict'

// Reproduction du modèle de budget.py. Montants en centimes, mois numérotés de 1 à 18.
// Les valeurs nulles des postes sans offre restent identifiables dans l'interface et l'export.
const ModeleBudget=(()=>{
 const villes=[{lot:100,debut:7,demande:270},{lot:100,debut:13,demande:230},{lot:80,debut:15,demande:200}]
 const initial={prix:270,part:40,demande:100,paiement:'dossier',commission:12,
  facture:null,serveurs:4,stockage:100,heures:100,audit:500000,
  garde:null,licences:null,secours:null}
 const scenarios=[
  {bloc:''},{bloc:'R'},{bloc:'RE'},{bloc:'RET'},
  {bloc:'',paiement:'public'},{bloc:'RE',paiement:'public'},
  {bloc:'RE',demande:80},{bloc:'RE',part:45}
 ].map(x=>({...initial,...x}))
 // Python arrondit les demi-trajets au pair, contrairement à Math.round.
 function arrondiTrajets(centiemes){
  const entier=Math.floor(centiemes/100)
  return centiemes%100===50?entier+entier%2:Math.round(centiemes/100)
 }
 function calculer(p,pleineCapacite=false){
  const renfort=p.bloc.includes('R'), exploitation=p.bloc.includes('E')
  const ttc=Math.round(p.prix*120/100)
  const carte=25+Math.round(ttc*15/1000)
  const commission=p.paiement==='public'?carte:p.paiement==='dossier'?12:p.commission
  const support=Math.max(25000,Math.round((p.facture??0)/10))
  // Standard multi-zone, 0,00001917 €/Gio/h. Instance d2-4, 0,0206 €/h.
  const copie=Math.round(p.stockage*730*1917/1000000)
  const banc=Math.round(p.heures*206/100)
  const astreinte=16000*p.serveurs
  const postes={socle:0,ouvertures:0,local:0,adopteurs:0,cartes:0,renforts:0,interne:0,
   support:0,copie:0,banc:0,audit:0,astreinte:0,tournee:0,garde:null,licences:null,secours:null}
  const mois=[]
  let cumul=0,due=0,credit=0,besoin=0,quand=0,ventes=0,couts=0,trajets=0
  for(let m=1;m<=18;m++){
   let parc=0,volume=0,ouvertures=0,local=0,tva=0,ajouts=0
   for(const v of villes){
    if(m===v.debut-1){
     ouvertures+=800000+5000*v.lot
     tva+=120000
    }
    if(m<v.debut)continue
    parc+=v.lot
    local+=150000+4500*v.lot
    const jours=Math.min(30,18+6*(m-v.debut))
    const plafond=v.lot*250
    volume+=arrondiTrajets((pleineCapacite?plafond:Math.min(v.demande*p.demande,plafond))*jours)
    tva+=180*v.lot
   }
   const net=volume*p.prix, encaisse=volume*ttc
   const socle=120000+(m<=6?400000:0),adopteurs=Math.round(net*p.part/100),cartes=volume*commission
   const base=socle+ouvertures+local+adopteurs+cartes
   for(const [k,valeur] of Object.entries({socle,ouvertures,local,adopteurs,cartes}))postes[k]+=valeur
   function ajouter(k,cout,externe=false){
    if(cout===null)return
    postes[k]=(postes[k]??0)+cout
    ajouts+=cout
    if(externe)tva+=Math.round(cout/5)
   }
   const lancement=[6,12,14].includes(m)
   if(renfort&&lancement)ajouter('renforts',m===6?120000:280000)
   if(exploitation&&m>=4){
    ajouter('interne',25000,true)
    ajouter('support',support,true)
    ajouter('copie',copie,true)
    if(m===4)ajouter('interne',80000)
    if(m===5){
     ajouter('audit',p.audit,true)
     ajouter('interne',120000)
    }
    if(lancement){
     ajouter('banc',banc,true)
     ajouter('interne',80000)
    }
    if(m>=7){
     ajouter('astreinte',astreinte,true)
     ajouter('interne',40000)
    }
   }
   if(p.bloc.includes('T')&&m>=11)ajouter('tournee',m===11?174400:4800)
   // Surcharges distinctes, exclusivement au-delà du périmètre déjà couvert.
   if(m>=4){
    ajouter('licences',p.licences,true)
    ajouter('secours',p.secours,true)
   }
   if(m>=7)ajouter('garde',p.garde,true)
   const sortie=base+ajouts+tva+due
   cumul+=encaisse-sortie
   const soldeTVA=credit+encaisse-net-tva
   due=Math.max(0,soldeTVA)
   credit=Math.min(0,soldeTVA)
   if(cumul < -besoin){besoin=-cumul;quand=m}
   ventes+=net
   couts+=base+ajouts
   trajets+=volume
   mois.push({m,parc,volume,net,base,ajouts,encaisse,sortie,cumul,due,credit})
  }
  return {mois,postes,ventes,couts,solde:ventes-couts,besoin,quand,trajets,cumul,due,credit,
   commission,carte,ttc,support,copie,banc,astreinte}
 }
 return {scenarios,calculer}
})()
