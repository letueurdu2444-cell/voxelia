'use strict';
// Panneau d'admin de Voxelia. Il n'y a pas de serveur : c'est GitHub qui verifie la cle et qui refuse tous les autres.
// La cle est chiffree avec le mot de passe (PBKDF2 + AES-GCM) et ne quitte jamais cet ordinateur, sauf vers api.github.com.
const LOCAL=location.hostname==='127.0.0.1',API=LOCAL?location.origin+'/api':'https://api.github.com';
const DEPOT=(()=>{const h=location.hostname.split('.'),p=location.pathname.split('/').filter(Boolean);return location.hostname.endsWith('.github.io')?`${h[0]}/${p.length>1?p[0]:location.hostname}`:'letueurdu2444-cell/voxelia'})(),[PROPRIO,PROJET]=DEPOT.split('/');
const CLE='voxelia-admin:'+DEPOT,BROU='voxelia-brouillon:'+DEPOT;
const $=s=>document.querySelector(s);
const el=(n,a={},...e)=>{const x=document.createElement(n);for(const[k,v]of Object.entries(a)){if(v==null||v===false)continue;if(k==='class')x.className=v;else if(k==='value'||k==='checked')x[k]=v;else if(k.startsWith('on'))x.addEventListener(k.slice(2),v);else x.setAttribute(k,v===true?'':v)}x.append(...e.flat().filter(y=>y!=null&&y!==''));return x};
const b=(t,f,c='',a={})=>el('button',{type:'button',class:c,onclick:f,...a},t);
let jeton=null,branche='main',tete=null,publie=null,S=null,V=[],fichiers=[],attente=new Map,suppr=new Set,onglet='Pages',pageId=null,bloc=-1,passe=[],futur=[],verrou;
function dit(t,mal){let x=$('#toast');if(!x)document.body.append(x=el('div',{id:'toast',role:'status'}));x.textContent=t;x.className=mal?'mal':'';clearTimeout(x.t);x.t=setTimeout(()=>x.textContent='',mal?9000:4500)}

// ------------------------------------------------------------ coffre
const b64=u=>{let s='';for(const c of new Uint8Array(u))s+=String.fromCharCode(c);return btoa(s)},de64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
async function derive(mdp,sel){const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(mdp),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:sel,iterations:600000},k,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
async function range(mdp,t){const sel=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),c=await crypto.subtle.encrypt({name:'AES-GCM',iv},await derive(mdp,sel),new TextEncoder().encode(t));localStorage.setItem(CLE,JSON.stringify({sel:b64(sel),iv:b64(iv),c:b64(c)}))}
async function ouvre(mdp){const o=JSON.parse(localStorage.getItem(CLE));return new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:de64(o.iv)},await derive(mdp,de64(o.sel)),de64(o.c)))}

// ------------------------------------------------------------ GitHub
class Refus extends Error{constructor(s,m){super(m);this.code=s}}
async function gh(chemin,o={}){
  let r;try{r=await fetch(`${API}/repos/${DEPOT}${chemin}`,{method:o.m||'GET',cache:'no-store',headers:{Authorization:'Bearer '+jeton,Accept:o.brut?'application/vnd.github.raw+json':'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'},body:o.corps?JSON.stringify(o.corps):undefined})}catch{throw new Refus(0,'Pas de connexion à GitHub. Vérifie ton internet.')}
  if(!r.ok)throw new Refus(r.status,r.status===401?'GitHub refuse ta clé : elle a expiré ou a été supprimée. Fais-en une nouvelle.':r.status===403?'Cette clé n\'a pas le droit de modifier le site.':r.status===404?'GitHub ne trouve pas : '+(chemin||'le projet'):`GitHub a répondu ${r.status}. Réessaie dans un moment.`);
  return o.brut?r.text():r.status===204?null:r.json();
}
async function verifie(){const d=await gh('');if(!d.permissions?.push)throw new Refus(403,'Cette clé n\'a pas le droit de modifier le site.');branche=d.default_branch}
async function etatDistant(){const r=await gh('/git/ref/heads/'+branche),c=await gh('/git/commits/'+r.object.sha),a=await gh('/git/trees/'+c.tree.sha+'?recursive=1');return{commit:r.object.sha,arbre:c.tree.sha,liste:a.tree.filter(x=>x.type==='blob')}}
const shaDe=(e,f)=>e.liste.find(x=>x.path===f)?.sha;
async function lisJson(f,def){try{return JSON.parse(await gh('/contents/'+f+'?ref='+branche,{brut:true}))}catch(e){if(e.code===404&&def!==undefined)return def;throw e}}
async function recharge(){tete=await etatDistant();fichiers=tete.liste.filter(x=>/^(images|medias)\//.test(x.path));publie=await lisJson('contenu.json');V=(await lisJson('version.json',{versions:[]})).versions}

// ------------------------------------------------------------ medias en attente (gardes si on recharge la page)
const bd=()=>new Promise((ok,non)=>{const r=indexedDB.open('voxelia-admin',1);r.onupgradeneeded=()=>r.result.createObjectStore('f');r.onsuccess=()=>ok(r.result);r.onerror=()=>non(r.error)});
async function garde(){try{const d=await bd(),t=d.transaction('f','readwrite').objectStore('f');t.put([...attente].map(([k,v])=>[k,v.blob]),'attente');t.put([...suppr],'suppr')}catch{}}
async function retrouve(){try{const d=await bd(),l=k=>new Promise(ok=>{const r=d.transaction('f').objectStore('f').get(k);r.onsuccess=()=>ok(r.result);r.onerror=()=>ok()});for(const[k,x]of await l('attente')||[])attente.set(k,{blob:x,url:URL.createObjectURL(x)});suppr=new Set(await l('suppr')||[])}catch{}}
const adresse=p=>attente.get(p)?.url||(tete?.liste.some(x=>x.path===p)?`https://raw.githubusercontent.com/${DEPOT}/${branche}/${p}`:p);
const montrable=p=>LOCAL&&!attente.has(p)?p:adresse(p);
const estVideo=p=>/\.(mp4|webm)$/i.test(p);
async function ajouteFichiers(l){
  const o=[];for(const f of l){
    let blob=f,ext=(f.name.split('.').pop()||'').toLowerCase();
    if(!/^(png|jpe?g|webp|gif|mp4|webm)$/.test(ext)){dit(`${f.name} : choisis une image (png, jpg, webp, gif) ou une vidéo (mp4, webm)`,true);continue}
    if(estVideo(f.name)){if(f.size>45e6){dit(`${f.name} est trop lourde (45 Mo au plus). Mets-la sur YouTube et colle le lien.`,true);continue}}
    else if(ext!=='gif'){ // plus legere, et sans les infos cachees dans les photos (lieu, appareil)
      try{const i=await createImageBitmap(f),k=Math.min(1,1920/Math.max(i.width,i.height)),c=el('canvas');c.width=Math.round(i.width*k);c.height=Math.round(i.height*k);c.getContext('2d').drawImage(i,0,0,c.width,c.height);const petit=i.width<=512&&ext==='png',n=await new Promise(ok=>c.toBlob(ok,petit?'image/png':'image/webp',.88));if(n){blob=n;ext=n.type==='image/webp'?'webp':'png'}}catch{dit(f.name+' : cette image ne s\'ouvre pas',true);continue}
    }else if(f.size>15e6){dit(f.name+' est trop lourd (15 Mo au plus)',true);continue}
    const base=f.name.replace(/\.[^.]*$/,'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,40)||'media';let n=1,p;do{p=`medias/${base}${n>1?'-'+n:''}.${ext}`;n++}while(attente.has(p)||fichiers.some(x=>x.path===p));
    attente.set(p,{blob,url:URL.createObjectURL(blob)});o.push(p);
  }
  await garde();maj();return o;
}
const tousMedias=()=>[...attente.keys()].filter(p=>p.startsWith('medias/')).concat(fichiers.map(x=>x.path).filter(p=>!suppr.has(p)&&!attente.has(p)&&/\.(png|jpe?g|webp|gif|mp4|webm)$/i.test(p)&&(p.startsWith('medias/')||/\.jpg$/.test(p)||/\/(logo|heros|dragonnet)\.png$/.test(p))));

// ------------------------------------------------------------ modifications
const copie=x=>JSON.parse(JSON.stringify(x));let dernierPas='';
function modifie(f,cle){const av=JSON.stringify(S);f();if(JSON.stringify(S)===av)return;if(!cle||cle!==dernierPas){passe.push(av);if(passe.length>80)passe.shift()}dernierPas=cle||'';futur=[];sauve();maj()}
function sauve(){try{localStorage.setItem(BROU,JSON.stringify({s:S,base:shaDe(tete,'contenu.json')}))}catch{}}
function annule(de,vers){if(!de.length)return;vers.push(JSON.stringify(S));S=JSON.parse(de.pop());dernierPas='';if(!S.pages.some(p=>p.id===pageId))pageId=S.pages[0].id;bloc=-1;sauve();tout()}
const nbChange=()=>(JSON.stringify(S)!==JSON.stringify(publie)?1:0)+attente.size+suppr.size;
const page=()=>S.pages.find(p=>p.id===pageId)||S.pages[0];
function maj(){ // apercu et etat, sans refaire le formulaire
  const n=nbChange(),e=$('#etat');if(e)e.textContent=n?'Des changements ne sont pas encore publiés':'Tout est publié';if($('#pub'))$('#pub').disabled=!n;if($('#an'))$('#an').disabled=!passe.length;if($('#re'))$('#re').disabled=!futur.length;
  const f=$('#droite iframe');if(f?.pret)f.contentWindow.postMessage({site:S,versions:V,medias:Object.fromEntries(fichiers.filter(x=>x.path.startsWith('medias/')).map(x=>[x.path,montrable(x.path)]).concat([...attente].map(([k,v])=>[k,v.url]))),page:page().id,bloc},location.origin);
}

// ------------------------------------------------------------ description des blocs
const DECOR=['Décor',{jour:'Lever de soleil',nuit:'Nuit'}],TAILLE=['Taille',{petite:'Petite',moyenne:'Moyenne',grande:'Grande'}];
const TYPES={
  entete:{n:'En-tête',d:'Le grand décor animé avec un titre et un bouton',f:{logo:['Montrer le logo Voxelia','coche'],titre:['Titre (si pas de logo)'],texte:['Phrase'],bouton:['Texte du bouton'],lien:['Le bouton mène à','lien'],version:['Montrer la version du jeu','coche'],decor:DECOR,taille:['Taille',{grande:'Grande',petite:'Petite'}]},v:{logo:false,titre:'Mon titre',texte:'',bouton:'',lien:'',version:false,decor:'jour',taille:'petite'}},
  texte:{n:'Texte',d:'Un titre et des paragraphes',f:{titre:['Titre'],texte:['Texte','long'],cote:['Position',{gauche:'À gauche',milieu:'Au milieu'}]},v:{titre:'Un titre',texte:'Écris ton texte ici.',cote:'gauche'}},
  image:{n:'Image',d:'Une seule image, avec une légende',f:{titre:['Titre'],src:['Image','image'],alt:['Description (pour les aveugles)'],legende:['Légende'],taille:TAILLE},v:{titre:'',src:'',alt:'',legende:'',taille:'grande'}},
  video:{n:'Vidéo',d:'YouTube, Vimeo ou ton propre fichier',f:{titre:['Titre'],src:['Vidéo','video'],legende:['Légende'],taille:TAILLE},v:{titre:'',src:'',legende:'',taille:'moyenne'}},
  duo:{n:'Image et texte',d:'Une image à côté d\'un texte',f:{src:['Image','image'],alt:['Description de l\'image'],titre:['Titre'],texte:['Texte','long'],bouton:['Texte du bouton'],lien:['Le bouton mène à','lien'],cote:['Image',{gauche:'À gauche',droite:'À droite'}]},v:{src:'',alt:'',titre:'Un titre',texte:'Ton texte.',bouton:'',lien:'',cote:'gauche'}},
  cartes:{n:'Cartes',d:'Plusieurs cases avec image, titre et texte',f:{titre:['Titre']},l:{n:'Carte',f:{src:['Image','image'],alt:['Description de l\'image'],titre:['Titre'],texte:['Texte','long'],lien:['La carte mène à','lien']},v:{src:'',alt:'',titre:'Nouvelle carte',texte:'',lien:''}},v:{titre:'',liste:[]}},
  galerie:{n:'Galerie',d:'Des photos qu\'on agrandit en cliquant',f:{titre:['Titre']},l:{n:'Photo',f:{src:['Image','image'],alt:['Description']},v:{src:'',alt:''}},v:{titre:'Photos',liste:[]}},
  etapes:{n:'Étapes',d:'Une liste numérotée : 1, 2, 3...',f:{titre:['Titre'],texte:['Texte en dessous','long']},l:{n:'Étape',f:{titre:['Titre'],texte:['Texte','long']},v:{titre:'Étape',texte:''}},v:{titre:'',texte:'',liste:[]}},
  questions:{n:'Questions',d:'Des questions qu\'on ouvre pour lire la réponse',f:{titre:['Titre']},l:{n:'Question',f:{titre:['Question'],texte:['Réponse','long']},v:{titre:'Une question ?',texte:''}},v:{titre:'Questions',liste:[]}},
  bouton:{n:'Bouton',d:'Un gros bouton',f:{texte:['Texte'],lien:['Il mène à','lien'],cote:['Position',{milieu:'Au milieu',gauche:'À gauche'}]},v:{texte:'Clique ici',lien:'',cote:'milieu'}},
  nouveautes:{n:'Nouveautés du jeu',d:'La liste des versions, remplie toute seule',f:{titre:['Titre'],nombre:['Combien (0 = toutes)','nombre']},v:{titre:'Nouveautés',nombre:0}},
  troupe:{n:'Les 8 personnages',d:'La bande de héros en pixel art',f:{},v:{}},
  html:{n:'Code HTML',d:'Pour les experts. Le code est isolé du reste du site.',f:{titre:['Titre'],code:['Code HTML','code'],hauteur:['Hauteur en pixels','nombre']},v:{titre:'',code:'<p style="color:white">Bonjour</p>',hauteur:200}},
};
let num=0;
function champ(o,k,def,refait){
  const[t,g='ligne']=def,cle='c'+num++,met=(v,c)=>modifie(()=>o[k]=v,c||null),lab=(...x)=>el('label',{class:'ch'},el('span',{},t),...x);
  if(g==='coche')return el('label',{class:'ch'},el('input',{type:'checkbox',checked:!!o[k],onchange:e=>met(e.target.checked)}),t);
  if(typeof g==='object')return lab(el('select',{onchange:e=>met(e.target.value)},Object.entries(g).map(([v,n])=>el('option',{value:v,selected:o[k]===v},n))));
  if(g==='nombre')return lab(el('input',{type:'number',min:0,value:o[k]??0,oninput:e=>met(+e.target.value||0,cle)}));
  if(g==='couleur')return lab(el('input',{type:'color',value:o[k],oninput:e=>met(e.target.value,cle)}));
  if(g==='code')return lab(el('textarea',{style:'font-family:monospace;min-height:180px',spellcheck:'false',value:o[k]||'',oninput:e=>met(e.target.value,cle)}));
  if(g==='long'){const x=el('textarea',{value:o[k]||'',oninput:e=>met(e.target.value,cle)}),en=(a,z,d)=>()=>{const i=x.selectionStart,j=x.selectionEnd,s=x.value.slice(i,j)||d;x.setRangeText(a+s+z,i,j,'select');met(x.value);x.focus()};
    return el('div',{class:'ch',style:'margin-bottom:14px'},el('span',{class:'doux'},t),el('div',{class:'outils'},b('Gras',en('**','**','gras')),b('Italique',en('*','*','italique')),b('Liste',en('\n- ','','un élément')),b('Lien',()=>{const u=prompt('Adresse du lien (https://...) ou #page :','https://');if(u)en('[',`](${u})`,'texte du lien')()})),x)}
  if(g==='lien'){const jeu='Voxelia_Lanceur.exe',v=o[k]||'',pg=S.pages.some(p=>'#'+p.id===v),mode=!v?'':v===jeu||pg?v:'web',x=el('input',{type:'url',placeholder:'https://...',value:mode==='web'?v:'',oninput:e=>met(e.target.value.trim(),cle)});x.hidden=mode!=='web';
    return lab(el('select',{onchange:e=>{const m=e.target.value;x.hidden=m!=='web';met(m==='web'?x.value||'https://':m);if(m==='web'){x.value=o[k];x.focus()}}},[['','Nulle part'],[jeu,'Télécharger le jeu'],...S.pages.map(p=>['#'+p.id,'Page : '+p.nom]),['web','Un autre site...']].map(([a,n])=>el('option',{value:a,selected:a===mode},n))),x)}
  if(g==='image'||g==='video'){const u=o[k],m=u&&!/^https/.test(u);return el('div',{class:'ch',style:'margin-bottom:14px'},el('span',{class:'doux'},t),m?(estVideo(u)?el('video',{class:'vig',src:montrable(u),controls:true}):el('img',{class:'vig',src:montrable(u),alt:''})):null,el('div',{class:'barre',style:'margin:4px 0'},b(u?'Changer':'Choisir',async()=>{const p=await choisir(g);if(p){met(p);refait()}},'or'),u?b('Enlever',()=>{met('');refait()}):null),g==='video'?el('input',{placeholder:'ou colle un lien YouTube',value:/^https/.test(u||'')?u:'',oninput:e=>met(e.target.value.trim(),cle)}):null)}
  return lab(el('input',{value:o[k]||'',oninput:e=>met(e.target.value,cle)}));
}
const bouge=(l,i,d)=>{const[x]=l.splice(i,1);l.splice(i+d,0,x)};
const fleches=(l,i,apres)=>[b('↑',()=>{modifie(()=>bouge(l,i,-1));apres(i-1)},'mini',{disabled:!i,'aria-label':'Monter'}),b('↓',()=>{modifie(()=>bouge(l,i,1));apres(i+1)},'mini',{disabled:i===l.length-1,'aria-label':'Descendre'})];
function formBloc(x){
  const T=TYPES[x.type];if(!T)return el('p',{},'Bloc inconnu');const f=Object.entries(T.f).map(([k,d])=>champ(x,k,d,volet));
  if(T.l)f.push(...(x.liste??=[]).map((c,i)=>el('div',{class:'elem'},el('div',{class:'tete'},el('b',{},`${T.l.n} ${i+1}`),...fleches(x.liste,i,volet),b('✕',()=>{modifie(()=>x.liste.splice(i,1));volet()},'mini rouge',{'aria-label':'Supprimer'})),Object.entries(T.l.f).map(([k,d])=>champ(c,k,d,volet)))),b('+ '+T.l.n,()=>{modifie(()=>x.liste.push(copie(T.l.v)));volet()}));
  return f.length?f:el('p',{class:'doux'},'Rien à régler ici.');
}
function boite(titre,...c){const d=el('dialog',{onclose:()=>d.remove()},el('div',{style:'display:flex;justify-content:space-between'},el('h2',{},titre),b('Fermer',()=>d.close(),'mini')),...c);document.body.append(d);d.showModal();return d}
function carteMedia(p,o={}){return el('figure',{class:o.clic?'pris':'',onclick:o.clic},estVideo(p)?el('video',{src:montrable(p),preload:'metadata',muted:true}):el('img',{src:montrable(p),alt:'',loading:'lazy'}),el('figcaption',{title:p},p.split('/').pop()+(attente.has(p)?' (à publier)':'')),o.pied)}
function depotFichiers(apres){const i=el('input',{type:'file',multiple:true,accept:'image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm',hidden:true,onchange:async()=>apres(await ajouteFichiers(i.files))}),z=el('div',{class:'depot',ondragover:e=>{e.preventDefault();z.classList.add('sur')},ondragleave:()=>z.classList.remove('sur'),ondrop:async e=>{e.preventDefault();z.classList.remove('sur');apres(await ajouteFichiers(e.dataTransfer.files))}},el('p',{},'Glisse tes images ou tes vidéos ici'),el('div',{class:'barre',style:'justify-content:center;margin-bottom:0'},b('Choisir sur mon PC',()=>i.click(),'or')),i);return z}
function choisir(genre){return new Promise(ok=>{const l=tousMedias().filter(p=>estVideo(p)===(genre==='video'));let r=null;const d=boite(genre==='video'?'Choisis une vidéo':'Choisis une image',depotFichiers(n=>{const p=n.find(p=>estVideo(p)===(genre==='video'));if(p){r=p;d.close()}}),el('div',{class:'grille'},l.map(p=>carteMedia(p,{clic:()=>{r=p;d.close()}}))));d.addEventListener('close',()=>ok(r))})}

// ------------------------------------------------------------ onglets
const VOLETS={
  Pages(){
    const p=page(),o=[el('h2',{},'Pages')];
    S.pages.forEach((q,i)=>o.push(el('div',{class:'ligne'+(q===p?' choisi':'')},b([q.nom+' ',el('small',{},i?q.cache?'(cachée du menu)':'':'(accueil)')],()=>{pageId=q.id;bloc=-1;tout()},'nom'),...fleches(S.pages,i,volet))));
    o.push(el('div',{class:'barre'},b('+ Nouvelle page',()=>{const n=prompt('Nom de la nouvelle page :');if(!n?.trim())return;const base=n.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'page';let id=base,k=2;while(S.pages.some(x=>x.id===id))id=base+'-'+k++;modifie(()=>S.pages.push({id,nom:n.trim().slice(0,40),cache:false,blocs:[{type:'entete',...copie(TYPES.entete.v),titre:n.trim()},{type:'texte',...copie(TYPES.texte.v)}]}));pageId=id;bloc=1;tout()},'or')));
    o.push(el('h2',{style:'margin-top:22px'},'Page : '+p.nom),champ(p,'nom',['Nom dans le menu'],volet),champ(p,'cache',['Cacher du menu','coche'],volet));
    p.blocs.forEach((x,i)=>{const T=TYPES[x.type],titre=x.titre||(x.logo?'Logo':'')||(x.type==='bouton'&&x.texte)||'';o.push(el('div',{class:'ligne'+(i===bloc?' choisi':''),id:'b'+i},b([T?.n||x.type,titre?el('small',{},' '+titre):''],()=>{bloc=bloc===i?-1:i;volet();maj()},'nom',{'aria-expanded':i===bloc}),...fleches(p.blocs,i,j=>{bloc=j;volet();maj()}),b('Copier',()=>{modifie(()=>p.blocs.splice(i+1,0,copie(x)));bloc=i+1;volet();maj()},'mini'),b('✕',()=>{modifie(()=>p.blocs.splice(i,1));bloc=-1;volet();maj();dit('Bloc supprimé. « Annuler » pour le remettre.')},'mini rouge',{'aria-label':'Supprimer'})));if(i===bloc)o.push(el('div',{class:'corps'},formBloc(x)))});
    o.push(el('div',{class:'barre'},b('+ Ajouter un bloc',()=>{const d=boite('Ajouter un bloc',el('div',{class:'types'},Object.entries(TYPES).map(([k,T])=>b([T.n,el('small',{},T.d)],()=>{const i=bloc>=0?bloc+1:p.blocs.length;modifie(()=>p.blocs.splice(i,0,{type:k,...copie(T.v)}));bloc=i;d.close();volet();maj()}))))},'or'),b('Supprimer la page',()=>{if(S.pages.length<2)return dit('Il faut garder au moins une page',true);if(!confirm(`Supprimer la page « ${p.nom} » ?`))return;modifie(()=>S.pages.splice(S.pages.indexOf(p),1));pageId=S.pages[0].id;bloc=-1;tout()},'rouge')));
    return o},
  Médias(){const sert=p=>JSON.stringify(S).includes(JSON.stringify(p));return[el('h2',{},'Images et vidéos'),depotFichiers(l=>{if(l.length)dit(l.length+' fichier(s) ajouté(s)');tout()}),el('p',{class:'doux'},'Les images sont réduites automatiquement, et les infos cachées dans les photos (comme le lieu) sont enlevées.'),el('p',{class:'doux'},'Pour une longue vidéo, mets-la sur YouTube et colle le lien dans un bloc Vidéo.'),el('p',{class:'doux'},'Tout le monde pourra voir ces fichiers : ne mets pas de photo de quelqu\'un sans son accord.')].concat(el('div',{class:'grille',style:'padding:14px 0'},tousMedias().map(p=>carteMedia(p,{pied:/^images\/.*\.png$/.test(p)?el('small',{class:'doux'},'Image du décor'):b('Supprimer',async()=>{if(sert(p))return dit('Ce fichier est utilisé dans une page. Enlève-le d\'abord de la page.',true);if(!confirm('Supprimer '+p.split('/').pop()+' ?'))return;if(attente.has(p)){URL.revokeObjectURL(attente.get(p).url);attente.delete(p)}else suppr.add(p);await garde();tout()},'mini rouge')}))))},
  Jeu(){const e=attente.get('Voxelia.zip'),zone=el('div',{}),notes=el('textarea',{placeholder:'- Ce qui est nouveau'}),i=el('input',{type:'file',accept:'.zip',hidden:true,onchange:()=>lire(i.files[0])});
    const lire=async f=>{if(!f)return;try{dit('Lecture du zip...');const z=await lisZip(f),v=new TextDecoder().decode(await z('version.txt')).trim(),l=await z('Voxelia_Lanceur.exe');await z('voxelia.exe',true);if(!/^\d+(\.\d+)*$/.test(v))throw Error('Le numéro de version du zip est illisible');if(f.size>95e6)throw Error('Le zip est trop lourd pour GitHub (95 Mo au plus)');
        zone.replaceChildren(el('div',{class:'elem'},el('h3',{},'Version '+v),el('p',{class:'doux'},(f.size/1e6).toFixed(1)+' Mo'),V[0]&&!plusRecent(v,V.find(x=>x.fichier)?.version||'0')?el('p',{class:'err'},`Le site a déjà la version ${V.find(x=>x.fichier)?.version}. Les joueurs ne verront pas celle-ci comme une mise à jour.`):null,el('label',{class:'ch',style:'margin-top:10px'},el('span',{},'Nouveautés, affichées sur le site et dans le lanceur'),notes),b('Préparer cette version',async()=>{const buf=await f.arrayBuffer(),sha=[...new Uint8Array(await crypto.subtle.digest('SHA-256',buf))].map(x=>x.toString(16).padStart(2,'0')).join('');V=[{version:v,notes:notes.value.trim(),fichier:'Voxelia.zip',taille:f.size,sha256:sha},...V.filter(x=>x.version!==v).map(({version,notes})=>({version,notes}))];const met=(n,x)=>attente.set(n,{blob:x,url:''});met('Voxelia.zip',new Blob([buf]));met('Voxelia_Lanceur.exe',new Blob([l]));met('version.json',new Blob([JSON.stringify({versions:V},null,1)]));await garde();tout();dit('Version '+v+' prête. Clique sur Publier pour l\'envoyer aux joueurs.')},'or')))}catch(x){dit(x.message||'Ce zip ne s\'ouvre pas',true)}};
    return[el('h2',{},'Version du jeu'),el('p',{},'En ligne : version '+(tete&&V.find(x=>x.fichier)&&!e?V.find(x=>x.fichier).version:(e?'(une nouvelle attend d\'être publiée)':'aucune'))),el('p',{class:'doux',style:'margin:8px 0 14px'},'Choisis le nouveau Voxelia.zip. Le panneau prépare tout, puis chaque lanceur proposera la mise à jour.'),el('div',{class:'barre'},b('Choisir Voxelia.zip',()=>i.click(),'or'),e?b('Annuler cette version',async()=>{for(const n of['Voxelia.zip','Voxelia_Lanceur.exe','version.json'])attente.delete(n);V=(await lisJson('version.json',{versions:[]})).versions;await garde();tout()}):null),i,zone]},
  Réglages(){return[el('h2',{},'Réglages du site'),champ(S,'nom',['Nom du site']),champ(S,'slogan',['Petite phrase (titre de l\'onglet)']),champ(S,'pied',['Texte tout en bas']),el('h2',{style:'margin-top:20px'},'Couleurs'),...[['fond','Fond'],['titre','Titres et liens'],['texte','Texte'],['bouton','Boutons']].map(([k,n])=>champ(S.couleurs,k,[n,'couleur'])),b('Couleurs d\'origine',()=>{modifie(()=>S.couleurs={fond:'#14163c',titre:'#ffcf52',texte:'#dfe5ff',bouton:'#ffcf52'});volet()}),el('h2',{style:'margin-top:26px'},'Connexion'),el('p',{class:'doux'},'Ta clé est chiffrée avec ton mot de passe, sur cet ordinateur seulement.'),el('div',{class:'barre'},b('Oublier cet ordinateur',()=>{if(!confirm('Effacer la connexion de cet ordinateur ? Il faudra une nouvelle clé pour revenir.'))return;localStorage.removeItem(CLE);location.reload()},'rouge'),el('a',{class:'btn',href:'https://github.com/settings/personal-access-tokens',target:'_blank',rel:'noopener'},'Voir mes clés GitHub'))]},
  Historique(){const z=el('div',{},'Chargement...');gh('/commits?path=contenu.json&per_page=20&sha='+branche).then(l=>z.replaceChildren(...l.map((c,i)=>el('div',{class:'ligne'},el('span',{style:'flex:1'},new Date(c.commit.committer.date).toLocaleString('fr-FR',{dateStyle:'medium',timeStyle:'short'}),el('br'),el('small',{},c.commit.message.split('\n')[0])),i?b('Reprendre',async()=>{try{const s=JSON.parse(await gh('/contents/contenu.json?ref='+c.sha,{brut:true}));modifie(()=>S=s);pageId=S.pages[0].id;bloc=-1;onglet='Pages';tout();dit('Ancienne version chargée. Regarde l\'aperçu, puis clique sur Publier.')}catch(e){dit(e.message,true)}},'mini'):el('small',{},'en ligne'))))).catch(e=>z.textContent=e.message);return[el('h2',{},'Historique'),el('p',{class:'doux',style:'margin-bottom:12px'},'Tu as cassé quelque chose ? Reprends une ancienne version du site.'),z]},
};
const plusRecent=(a,z)=>{const n=v=>v.split('.').map(Number),x=n(a),y=n(z);for(let i=0;i<Math.max(x.length,y.length);i++)if((x[i]||0)!==(y[i]||0))return(x[i]||0)>(y[i]||0);return false};
async function lisZip(f){
  const u=new DataView(await f.arrayBuffer()),o=new Uint8Array(u.buffer);let i=o.length-22;while(i>=0&&u.getUint32(i,true)!==0x06054b50)i--;if(i<0)throw Error('Ce fichier n\'est pas un zip');const n=u.getUint16(i+10,true);let p=u.getUint32(i+16,true);const m={};
  for(let k=0;k<n;k++){const a=u.getUint16(p+28,true),b=u.getUint16(p+30,true),c=u.getUint16(p+32,true);m[new TextDecoder().decode(o.subarray(p+46,p+46+a))]={meth:u.getUint16(p+10,true),t:u.getUint32(p+20,true),d:u.getUint32(p+42,true)};p+=46+a+b+c}
  return async(nom,juste)=>{const e=m['Voxelia/'+nom];if(!e)throw Error(`Ce zip n'est pas le bon : il n'y a pas ${nom} dans le dossier Voxelia`);if(juste)return;const s=e.d+30+u.getUint16(e.d+26,true)+u.getUint16(e.d+28,true),x=o.subarray(s,s+e.t);return e.meth===0?x:new Uint8Array(await new Response(new Blob([x]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer())}
}

// ------------------------------------------------------------ publication : un seul envoi, tout ou rien
const enB64=x=>new Promise((ok,non)=>{const r=new FileReader;r.onload=()=>ok(r.result.split(',')[1]||'');r.onerror=()=>non(r.error);r.readAsDataURL(x)});
async function publier(){
  const x=$('#pub');x.disabled=true;const dire=t=>$('#etat').textContent=t;
  try{
    dire('Vérification...');const e=await etatDistant();if(shaDe(e,'contenu.json')!==shaDe(tete,'contenu.json')&&JSON.stringify(S)!==JSON.stringify(publie)&&!confirm('Le site a été modifié ailleurs depuis que tu as ouvert ce panneau. Remplacer par ta version ? (L\'autre reste dans l\'historique.)')){maj();return}
    const arbre=[],l=[...attente];for(const[i,[p,v]]of l.entries()){dire(`Envoi ${i+1} sur ${l.length} : ${p.split('/').pop()}`);const r=await gh('/git/blobs',{m:'POST',corps:{content:await enB64(v.blob),encoding:'base64'}});arbre.push({path:p,mode:'100644',type:'blob',sha:r.sha})}
    if(JSON.stringify(S)!==JSON.stringify(publie))arbre.push({path:'contenu.json',mode:'100644',type:'blob',content:JSON.stringify(S,null,1)});for(const p of suppr)if(shaDe(e,p))arbre.push({path:p,mode:'100644',type:'blob',sha:null});
    if(arbre.length){dire('Publication...');const a=await gh('/git/trees',{m:'POST',corps:{base_tree:e.arbre,tree:arbre}}),v=attente.has('version.json')?'Version '+V[0].version+' du jeu':'Site modifié',c=await gh('/git/commits',{m:'POST',corps:{message:v,tree:a.sha,parents:[e.commit]}});await gh('/git/refs/heads/'+branche,{m:'PATCH',corps:{sha:c.sha,force:false}})}
    attente.clear();suppr.clear();await garde();localStorage.removeItem(BROU);const garder=copie(S);await recharge();S=garder;publie=copie(S);tout();dit('Publié ! Le site change dans 1 à 3 minutes. Recharge-le avec Ctrl + F5.');
  }catch(e){maj();dit((e.code===409||e.code===422)?'Le site a changé pendant l\'envoi. Clique encore sur Publier.':e.message||'La publication a échoué',true)}
}

// ------------------------------------------------------------ ecran
function volet(){num=0;dernierPas='';const v=$('#volet'),h=v.scrollTop;v.replaceChildren(...VOLETS[onglet]());v.scrollTop=h}
function tout(){
  $('#onglets').replaceChildren(...Object.keys(VOLETS).map(n=>b(n,()=>{onglet=n;$('#volet').scrollTop=0;tout()},'',{'aria-current':n===onglet})));volet();
  const d=$('#droite');if(!d.firstChild){const f=el('iframe',{src:'index.html?apercu=1',title:'Aperçu du site'});d.append(f)}maj();
}
addEventListener('message',e=>{const f=$('#droite iframe');if(e.origin!==location.origin||!f||e.source!==f.contentWindow)return;const d=e.data;if(d.pret){f.pret=true;maj()}else if(d.aller!=null){pageId=d.aller;bloc=-1;onglet='Pages';tout()}else if(d.bloc!=null){onglet='Pages';bloc=d.bloc;tout();const n=$('#b'+bloc),v=$('#volet');if(n)v.scrollTop+=n.getBoundingClientRect().top-v.getBoundingClientRect().top-8}});
addEventListener('beforeunload',e=>{if(jeton&&$('#pub')?.disabled===false)e.preventDefault()});
addEventListener('keydown',e=>{if(!jeton||!(e.ctrlKey||e.metaKey)||/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName))return;const k=e.key.toLowerCase();if(k==='z'&&!e.shiftKey){e.preventDefault();annule(passe,futur)}else if(k==='y'||k==='z'){e.preventDefault();annule(futur,passe)}});
function veille(){clearTimeout(verrou);if(jeton)verrou=setTimeout(()=>ferme('Panneau verrouillé après 30 minutes sans rien faire. Tes changements sont gardés.'),18e5)}for(const n of['pointerdown','keydown'])addEventListener(n,veille);
function ferme(m){jeton=null;clearTimeout(verrou);document.querySelectorAll('dialog').forEach(d=>d.close());connexion(m)}
async function entrer(){
  await verifie();await recharge();await retrouve();S=copie(publie);let vieux=null;try{vieux=JSON.parse(localStorage.getItem(BROU))}catch{}if(vieux?.s?.pages?.length)S=vieux.s;const vj=attente.get('version.json');if(vj)V=JSON.parse(await vj.blob.text()).versions;
  passe=[];futur=[];pageId=S.pages[0].id;bloc=-1;$('#app').replaceChildren(el('div',{id:'admin'},el('div',{id:'haut'},el('img',{src:'images/logo_petit.png',alt:'Voxelia'}),el('span',{id:'etat',role:'status'}),b('Annuler',()=>annule(passe,futur),'',{id:'an'}),b('Refaire',()=>annule(futur,passe),'',{id:'re'}),el('a',{class:'btn',href:'./',target:'_blank'},'Voir le site'),b('Publier',publier,'or',{id:'pub'}),b('Verrouiller',()=>ferme(''))),el('div',{id:'onglets',role:'navigation'}),el('div',{id:'volet'}),el('div',{id:'droite'})));tout();veille();if(vieux?.s&&nbChange())dit('Tes changements non publiés sont toujours là.');
}
let rates=0;
function connexion(m=''){
  const err=el('p',{class:'err',role:'alert'},m),a=localStorage.getItem(CLE),mdp=el('input',{type:'password',autocomplete:a?'current-password':'new-password'}),ch=(t,x)=>el('label',{class:'ch'},el('span',{},t),x);let c;
  const essaie=async f=>{const x=c.querySelector('button.or');x.disabled=true;err.textContent='Un instant...';try{await f()}catch(e){jeton=null;err.textContent=e.message;x.disabled=false}};
  if(a){c=el('form',{class:'boite',onsubmit:e=>{e.preventDefault();essaie(async()=>{let t;await new Promise(r=>setTimeout(r,Math.min(8000,rates*700)));try{t=await ouvre(mdp.value)}catch{rates++;mdp.value='';throw Error('Mot de passe incorrect')}rates=0;jeton=t;await entrer()})}},el('h1',{},'Admin Voxelia'),ch('Mot de passe',mdp),err,el('button',{class:'or'},'Entrer'),el('p',{class:'doux',style:'margin-top:16px'},'Mot de passe oublié ? ',el('a',{href:'#',onclick:e=>{e.preventDefault();if(confirm('Effacer la connexion de cet ordinateur et recommencer avec une nouvelle clé ?')){localStorage.removeItem(CLE);connexion()}}},'Recommencer avec une nouvelle clé')))}
  else{
    const cle=el('input',{type:'password',autocomplete:'off',placeholder:'github_pat_...',spellcheck:'false'}),mdp2=el('input',{type:'password',autocomplete:'new-password'}),u='https://github.com/settings/personal-access-tokens/new?'+new URLSearchParams({name:'Admin '+PROJET,description:'Panneau admin du site '+PROJET,target_name:PROPRIO,expires_in:'366',contents:'write'});
    c=el('form',{class:'boite',onsubmit:e=>{e.preventDefault();essaie(async()=>{const t=cle.value.trim();if(!/^(github_pat_|ghp_)\w{20,}$/.test(t))throw Error('La clé doit commencer par github_pat_');if(mdp.value.length<8)throw Error('Choisis un mot de passe d\'au moins 8 caractères');if(mdp.value!==mdp2.value)throw Error('Les deux mots de passe sont différents');jeton=t;await verifie();await range(mdp.value,t);cle.value='';await entrer()})}},
      el('h1',{},'Première connexion'),el('p',{},'Seul le propriétaire du projet GitHub peut fabriquer la clé de ce panneau. Tu le fais une fois sur cet ordinateur.'),
      el('ol',{},el('li',{},el('a',{href:u,target:'_blank',rel:'noopener'},'Ouvre cette page GitHub'),' : elle est déjà presque remplie.'),el('li',{},'Dans ',el('b',{},'Repository access'),', choisis ',el('b',{},'Only select repositories'),', puis ',el('b',{},PROJET),'.'),el('li',{},'Dans ',el('b',{},'Permissions'),', vérifie que ',el('b',{},'Contents'),' est sur ',el('b',{},'Read and write'),'.'),el('li',{},'Clique sur ',el('b',{},'Generate token'),', copie la clé et colle-la ici.')),
      ch('Clé GitHub',cle),ch('Choisis un mot de passe pour ce panneau',mdp),ch('Encore une fois',mdp2),err,el('button',{class:'or'},'Ouvrir le panneau'),el('p',{class:'doux',style:'margin-top:16px'},'Ne donne jamais cette clé à personne, et ne l\'écris pas dans une discussion.'));
  }
  $('#app').replaceChildren(el('div',{id:'entree'},c));(a?mdp:c.querySelector('input')).focus();
}
if(top!==self)document.body.textContent='Ouvre ce panneau dans son propre onglet.';else if(!crypto.subtle)document.body.textContent='Ouvre ce panneau avec une adresse en https.';else connexion();
