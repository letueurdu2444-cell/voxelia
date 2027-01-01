'use strict';
// Le contenu des pages est dans contenu.json. Ce fichier le dessine. Le panneau admin (admin.html) modifie contenu.json.
const APERCU=new URLSearchParams(location.search).has('apercu')&&parent!==window;
let SITE=null,VERSIONS=[],AUTRES=null,MEDIAS={},MODS=null;const lit=f=>fetch(f+'?t='+Date.now()).then(r=>{if(!r.ok)throw Error(r.status);return r.json()});
const el=(n,a={},...e)=>{const x=document.createElement(n);for(const[k,v]of Object.entries(a)){if(v==null||v===false)continue;if(k==='class')x.className=v;else if(k.startsWith('on'))x.addEventListener(k.slice(2),v);else x.setAttribute(k,v===true?'':v)}x.append(...e.flat().filter(y=>y!=null&&y!==''));return x};
/** Adresse d'un lien : une autre page du site (#nom), un site https ou un mail. Tout le reste est refuse. */
function lien(u){u=String(u||'').trim();if(!u)return null;if(u[0]==='#')return '?p='+encodeURIComponent(u.slice(1));if(/^(https:\/\/|mailto:)/i.test(u))return u;if(/^[\w.-]+\.(zip|exe|pdf|png|jpe?g|webp|gif|mp4|webm)$/i.test(u)||/^(medias|images)\/[\w./-]+$/i.test(u))return u;return null}
const media=s=>{s=String(s||'');if(MEDIAS[s])return MEDIAS[s];return /^https:\/\//i.test(s)||/^(medias|images)\/[\w./-]+$/i.test(s)?s:''};
/** Petit langage : **gras**, *italique*, [texte](lien), lignes « - » pour une liste. Aucun HTML n'est accepte. */
function riche(t){
  const ligne=s=>{const o=[];let r=/\*\*(.+?)\*\*|\*(.+?)\*|\[(.+?)\]\((.+?)\)/g,i=0,m;while(m=r.exec(s)){if(m.index>i)o.push(s.slice(i,m.index));if(m[1])o.push(el('strong',{},m[1]));else if(m[2])o.push(el('em',{},m[2]));else{const h=lien(m[4]);o.push(h?el('a',{href:h,...(/^https/.test(h)?{target:'_blank',rel:'noopener'}:{})},m[3]):m[3])}i=r.lastIndex}if(i<s.length)o.push(s.slice(i));return o};
  return String(t||'').replace(/\r/g,'').split(/\n{2,}/).filter(p=>p.trim()).flatMap(p=>{const l=p.split('\n'),o=[];let ul=null,par=null;for(const x of l){if(/^\s*[-•] /.test(x)){par=null;if(!ul)o.push(ul=el('ul'));ul.append(el('li',{},ligne(x.replace(/^\s*[-•] /,''))))}else{ul=null;if(!par)o.push(par=el('p'));else par.append(el('br'));par.append(...ligne(x))}}return o});
}
const im=(s,alt,a={})=>{const u=media(s);return u?el('img',{src:u,alt:alt||'',loading:'lazy',...a}):APERCU?el('div',{class:'vide'},'Choisis une image'):null};
function video(s){
  const y=String(s||'').match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/),v=String(s||'').match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if(y||v)return el('div',{class:'lecteur'},el('iframe',{src:y?'https://www.youtube-nocookie.com/embed/'+y[1]:'https://player.vimeo.com/video/'+v[1],title:'Vidéo',allowfullscreen:true,loading:'lazy',allow:'fullscreen; picture-in-picture',referrerpolicy:'strict-origin-when-cross-origin'}));
  const u=media(s);return u?el('video',{src:u,controls:true,preload:'metadata',playsinline:true}):APERCU?el('div',{class:'vide'},'Choisis une vidéo, ou colle un lien YouTube'):null;
}
const h2=t=>t?el('h2',{},t):null;
// Telecharger ouvre une fenetre ou le joueur choisit son ordinateur. Celui qu'on reconnait est marque « Ton ordinateur ».
const TEL=[['Windows','Voxelia_Lanceur.exe','Windows 10 ou 11'],['Mac','Voxelia_Mac.zip','macOS 11 ou plus récent'],['Linux','Voxelia_Linux.tar.gz','']],ICI=(()=>{const u=navigator.userAgent;return /Android|iPhone|iPad|CrOS/.test(u)||/Mac OS X/.test(u)&&navigator.maxTouchPoints>1?'':/Mac OS X/.test(u)?'Mac':/Linux/.test(u)?'Linux':'Windows'})();
const LANCEUR=/^(\.\/)?(Voxelia_Lanceur\.exe|Voxelia\.zip)$/i,SUITE={
  Windows:['Ouvre **Voxelia_Lanceur.exe** dans tes téléchargements.','Crée ton profil.','Clique sur **Installer**.'],
  Mac:['Ouvre **Voxelia_Mac.zip**, puis glisse **Voxelia** dans tes Applications.','Ouvre Voxelia. La première fois, le Mac le bloque, car le jeu n\'est pas passé par Apple.','Va dans **Réglages Système**, puis **Confidentialité et sécurité**. Tout en bas, clique sur **Ouvrir quand même**.','Crée ton profil, puis clique sur **Installer**.'],
  Linux:['Ouvre **Voxelia_Linux.tar.gz** et sors le dossier.','Lance **Voxelia_Lanceur** et crée ton profil.','Clique sur **Installer**.']};
/** Petits dessins en pixels : un ordinateur de bureau et un portable. */
const PIX={b:'#0c0e2a',g:'#8f9ad8',f:'#5b67ad',c:'#7fd4ff',v:'#6cc84a',w:'#fff',j:'#ffcf52'},DESSINS={
  Windows:['.bbbbbbbbbbbbbb.','.bggggggggggggb.','.bgccccccccccgb.','.bgcwwcccccjcgb.','.bgccccccccccgb.','.bgcccccvccccgb.','.bgccvvvvvvccgb.','.bgvvvvvvvvvvgb.','.bggggggggggggb.','.bbbbbbbbbbbbbb.','......bffb......','....bbbffbbb....','....bffffffb....','....bbbbbbbb....'],
  Mac:['................','..bbbbbbbbbbbb..','..bggggggggggb..','..bgccccccccgb..','..bgcwwcccjcgb..','..bgccccccccgb..','..bgccccvcccgb..','..bgcvvvvvvcgb..','..bgvvvvvvvvgb..','..bggggggggggb..','.bbbbbbbbbbbbbb.','bggggggffggggggb','bffffffffffffffb','bbbbbbbbbbbbbbbb']};
function dessinPC(n){const N='http://www.w3.org/2000/svg',s=document.createElementNS(N,'svg');s.setAttribute('viewBox','0 0 16 14');s.setAttribute('shape-rendering','crispEdges');s.setAttribute('aria-hidden','true');DESSINS[n].forEach((l,y)=>[...l].forEach((c,x)=>{if(!PIX[c])return;const r=document.createElementNS(N,'rect');for(const[k,v]of Object.entries({x,y,width:1,height:1,fill:PIX[c]}))r.setAttribute(k,v);s.append(r)}));return s}
function choixPC(){
  if(document.querySelector('dialog.choix'))return;
  const d=el('dialog',{class:'aide choix','aria-labelledby':'choix-t',onclose:()=>d.remove(),onclick:e=>{if(e.target===d)d.close()}}),ferme=()=>el('button',{type:'button',class:'fermer','aria-label':'Fermer',onclick:()=>d.close()},'×');
  const pris=([n,f])=>{const t=el('h3',{id:'choix-t',tabindex:'-1'},'Et maintenant ?');d.replaceChildren(ferme(),t,el('p',{},`Le lanceur pour ${n} se télécharge.`),el('ol',{},SUITE[n].map(x=>el('li',{},riche(x)))),el('p',{class:'petit'},'Rien ne se passe ? ',el('a',{href:f,download:true},'Télécharger encore'),' ou ',el('a',{href:'#',onclick:e=>{e.preventDefault();choix()}},'choisir un autre ordinateur'),'.'));t.focus()};
  const lienTel=(t,a,...e)=>el('a',{href:t[1],download:true,onclick:()=>setTimeout(()=>pris(t),150),...a},...e);
  const choix=()=>d.replaceChildren(ferme(),el('h3',{id:'choix-t'},'Tu joues sur quel ordinateur ?'),
    ICI?'':el('p',{},'Voxelia se joue sur un ordinateur, pas sur un téléphone ou une tablette.'),
    el('div',{class:'ordis'},TEL.slice(0,2).map(t=>{const ok=t[0]==='Windows'||AUTRES,c=[dessinPC(t[0]),el('strong',{},t[0]),el('span',{class:'petit'},ok?t[2]:'Bientôt disponible'),ICI===t[0]?el('span',{class:'moi'},'Ton ordinateur'):null].filter(Boolean);return ok?lienTel(t,{class:'ordi'+(ICI===t[0]?' ici':'')},...c):el('div',{class:'ordi non'},...c)})),
    AUTRES?el('p',{class:'petit'},'Tu es sur Linux ? ',lienTel(TEL[2],{},'Prends la version Linux'),'.'):'');
  choix();document.body.append(d);d.showModal();
}
// tous les liens du site vers le lanceur ouvrent le choix (boutons, cartes et textes)
if(!APERCU)addEventListener('click',e=>{const a=e.target.closest?.('a[href]');if(!a||a.closest('dialog.choix')||e.ctrlKey||e.metaKey||e.shiftKey||!LANCEUR.test(a.getAttribute('href')))return;e.preventDefault();choixPC()});
function bouton(t,l){const h=lien(l);return t&&(h||APERCU)?el('a',{class:'bouton',href:h||'#',...(/\.(exe|zip|gz)$/i.test(h||'')?{download:true}:{}),...(/^https/.test(h||'')?{target:'_blank',rel:'noopener'}:{})},t):null}
const BLOCS={
  entete(b){const p=b.taille==='petite',s=el('header',{class:'entete'+(p?' petite':'')}),c=el('canvas',{'aria-hidden':'true'}),d=VERSIONS.find(v=>v.fichier);
    s.append(c,el('div',{class:'avant'},b.logo?el('h1',{},el('img',{class:'logo',src:'images/logo.png',alt:SITE.nom})):b.titre?el('h1',{},b.titre):null,b.texte?el('p',{},b.texte):null,bouton(b.bouton,b.lien),b.version&&d?el('p',{class:'infos',role:'status'},`Version ${d.version}, gratuit, pour ${AUTRES?'Windows, Mac et Linux':'Windows'}`):null));
    requestAnimationFrame(()=>decor(c,s,b.decor==='nuit',!p));return s},
  texte:b=>el('section',{class:'bloc'},el('div',{class:'texte'+(b.cote==='milieu'?' milieu':'')},h2(b.titre),riche(b.texte))),
  image:b=>el('section',{class:'bloc'},h2(b.titre),el('figure',{class:'media '+(b.taille||'grande')},im(b.src,b.alt),b.legende?el('figcaption',{},b.legende):null)),
  video:b=>el('section',{class:'bloc'},h2(b.titre),el('figure',{class:'media '+(b.taille||'moyenne')},video(b.src),b.legende?el('figcaption',{},b.legende):null)),
  duo:b=>el('section',{class:'bloc duo'+(b.cote==='droite'?' droite':'')},el('div',{},im(b.src,b.alt)),el('div',{},h2(b.titre),riche(b.texte),b.bouton?el('p',{style:'margin-top:24px'},bouton(b.bouton,b.lien)):null)),
  cartes:b=>el('section',{class:'bloc'},h2(b.titre),el('div',{class:'cartes'},(b.liste||[]).map(c=>{const h=lien(c.lien);return el(h?'a':'div',{class:'carte',href:h},im(c.src,c.alt),el('div',{},c.titre?el('h3',{},c.titre):null,h?el('p',{},c.texte||''):riche(c.texte)))}))),
  galerie:b=>el('section',{class:'bloc'},h2(b.titre),el('div',{class:'galerie'},(b.liste||[]).map(c=>media(c.src)?el('button',{type:'button','aria-label':'Agrandir : '+(c.alt||'image'),onclick:()=>{if(APERCU)return;const d=el('dialog',{class:'zoom',onclick:()=>d.close(),onclose:()=>d.remove()},el('img',{src:media(c.src),alt:c.alt||''}));document.body.append(d);d.showModal()}},im(c.src,c.alt)):im('')))),
  etapes:b=>el('section',{class:'bloc'},h2(b.titre),el('ol',{class:'etapes'},(b.liste||[]).map(c=>el('li',{},el('h3',{},c.titre||''),riche(c.texte)))),b.texte?el('div',{class:'texte',style:'margin-top:30px;opacity:.8'},riche(b.texte)):null),
  bouton:b=>el('section',{class:'bloc',style:b.cote==='gauche'?null:'text-align:center'},bouton(b.texte,b.lien)),
  nouveautes:b=>el('section',{class:'bloc'},h2(b.titre),VERSIONS.slice(0,+b.nombre||99).map(v=>el('div',{class:'version'},el('h3',{},'Version '+v.version),String(v.notes||'').replace(/^- /gm,'• ')))),
  questions:b=>el('section',{class:'bloc'},h2(b.titre),(b.liste||[]).map(c=>el('details',{open:APERCU},el('summary',{},c.titre||'...'),el('div',{},riche(c.texte))))),
  mods:b=>{const s=el('section',{class:'bloc'},h2(b.titre),b.texte?el('div',{class:'texte'},riche(b.texte)):null),z=el('div',{},'Chargement des mods...');s.append(z);(MODS?Promise.resolve(MODS):lit('mods/catalogue.json').then(x=>x.mods).catch(()=>[])).then(l=>{MODS=l;montreMods(z,l)});return s},
  troupe:()=>el('section',{class:'bloc troupe','aria-hidden':'true'},[...Array(8).keys()].map(i=>el('i',{style:`background-position-x:${-112*i}px`}))),
  // le code du createur est isole : il ne peut pas lire le reste du site
  html:b=>el('section',{class:'bloc'},h2(b.titre),el('iframe',{class:'cadre-html',sandbox:'allow-scripts allow-popups allow-forms',srcdoc:b.code||'',style:`height:${Math.min(3000,Math.max(40,+b.hauteur||300))}px`,title:b.titre||'Contenu',loading:'lazy'})),
};
const chemin=(u,x)=>/^mods\/[\w.-]+$/.test(u||'')&&u.endsWith(x)?u:'',NOMS={cinematiques:['cinématique','cinématiques'],tenues:['réglage de main','réglages de main'],blocs:['bloc','blocs'],minerais:['minerai','minerais'],objets:['objet','objets'],outils:['objet','objets'],pack:['image de texture','images de textures'],recettes:['recette','recettes'],monstres:['monstre','monstres'],collection:['monture ou tenue','montures ou tenues'],vivres:['nourriture','nourritures'],classes:['classe','classes'],personnages:['personnage','personnages'],quetes:['quête','quêtes'],poissons:['poisson','poissons'],donjons:['donjon','donjons'],biomes:['zone','zones'],evenements:['événement','événements'],sons:['son','sons']};
function montreMods(z,l){
  if(!l.length){z.replaceChildren(el('p',{},'Aucun mod publié pour l\'instant. Le premier sera peut-être le tien !'));return}
  const g=el('div',{class:'cartes mods'}),q=el('input',{type:'search',placeholder:'Chercher un mod ou un auteur','aria-label':'Chercher un mod',oninput:()=>dessin()}),rien=el('p',{hidden:true},'Aucun mod ne correspond.');
  const dessin=()=>{const t=q.value.trim().toLowerCase(),v=l.filter(m=>!t||[m.nom,m.auteur,m.description].join(' ').toLowerCase().includes(t));rien.hidden=!!v.length;g.replaceChildren(...v.map(m=>{const i=chemin(m.image,'.jpg'),f=chemin(m.fichier,'.zip'),c=Object.entries(m.contenu||{}).filter(([k,n])=>NOMS[k]&&n>0).map(([k,n])=>`${n} ${NOMS[k][n>1?1:0]}`).join(', ');
    return el('article',{class:'carte'},i?el('img',{src:i,alt:'',loading:'lazy'}):null,el('div',{},el('h3',{},m.nom),el('p',{class:'petit'},`par ${m.auteur}, version ${m.version}`),el('p',{},m.description),c?el('p',{class:'petit'},c):null,f?el('p',{class:'installe'},el('button',{type:'button',class:'bouton mini',onclick:()=>{if(APERCU)return;const d=el('dialog',{class:'aide',onclose:()=>d.remove()},el('h3',{},'Installer « '+m.nom+' »'),el('ol',{},el('li',{},'Ouvre Voxelia, puis clique sur ',el('strong',{},'Mods'),'.'),el('li',{},'Dans ',el('strong',{},'Mods des joueurs'),', cherche ',el('strong',{},m.nom),'.'),el('li',{},'Clique sur ',el('strong',{},'Installer'),'. Pour l\'enlever, clique sur ',el('strong',{},'Désinstaller'),' au même endroit.')),el('p',{class:'petit'},'Tu peux aussi ',el('a',{href:f,download:m.id+'.zip'},'télécharger le fichier'),' et le glisser dans l\'Atelier du jeu.'),el('button',{type:'button',class:'bouton mini',onclick:()=>d.close()},'Compris'));document.body.append(d);d.showModal()}},'Installer')):null))}))};
  z.replaceChildren(l.length>6?q:'',g,rien);dessin();
}
let page=null;
function dessine(id){
  const s=SITE,p=s.pages.find(x=>x.id===id)||(id?null:s.pages[0]);for(const k of['fond','titre','texte','bouton'])if(/^#[0-9a-f]{6}$/i.test(s.couleurs?.[k]||''))document.documentElement.style.setProperty('--'+k,s.couleurs[k]);
  page=p?.id;document.title=p?(p===s.pages[0]?`${s.nom}, ${s.slogan||''}`.replace(/, $/,''):`${p.nom} - ${s.nom}`):'Page introuvable - '+s.nom;
  const va=(h,i)=>({href:h,onclick:e=>{if(e.ctrlKey||e.metaKey||e.shiftKey)return;e.preventDefault();if(APERCU)return parent.postMessage({aller:i},location.origin);history.pushState(null,'',h);dessine(i);scrollTo(0,0)}});
  const u=i=>i===s.pages[0].id?'./':'?p='+encodeURIComponent(i);
  document.getElementById('menu').replaceChildren(el('a',{class:'marque',...va(u(s.pages[0].id),s.pages[0].id)},el('img',{src:'images/logo_petit.png',alt:s.nom+', accueil'})),...s.pages.filter(x=>!x.cache).map(x=>el('a',{class:'lien','aria-current':x.id===page?'page':null,...va(u(x.id),x.id)},x.nom)));
  arrete();document.getElementById('page').replaceChildren(...(p?p.blocs.map((b,i)=>{let n;try{n=BLOCS[b.type]?.(b)}catch(e){console.error(e)}if(n)n.dataset.i=i;return n||''}):[el('section',{class:'bloc'},h2('Page introuvable'),el('p',{},'Cette page n\'existe pas ou plus.'))]));
  document.getElementById('pied').textContent=s.pied||'';
}
// ---------- decor anime
const FONDS={"jour":{"nuages":[[-13,82,167,62,0,0],[160,98,95,38,0,62],[325,68,154,66,0,100],[412,100,135,54,0,166],[-47,25,134,59,1,220],[365,5,147,63,1,279],[203,27,69,27,1,342]],"iles":[[182,98,204,117,2,47],[317,103,334,123,2,47]]},"nuit":{"nuages":[[-13,82,167,62,0,0],[160,98,95,38,0,62],[325,68,154,66,0,100],[412,100,135,54,0,166],[-47,39,134,59,1,220],[394,53,124,53,1,279]],"iles":[[182,98,204,117,2,47],[317,103,334,123,2,47]]}};
const images={},charge=n=>images[n]??=new Promise((ok,non)=>{const i=new Image;i.onload=()=>ok(i);i.onerror=non;i.src=`images/${n}.png`});let marche=0;const arrete=()=>marche++;
async function decor(cv,boite,nuit,heros){
  const moi=marche,j=nuit?'nuit':'jour',F=FONDS[j],x=cv.getContext('2d'),noms=['ciel','nuages','loin','eau','pres','ile0','ile1','chute0','chute1'],l=await Promise.all([...noms.map(n=>charge(j+'_'+n)),charge('heros'),charge('dragonnet')]).catch(()=>null);if(!l)return;
  const I=Object.fromEntries([...noms,'heros','dragonnet'].map((n,i)=>[n,l[i]]));let W=480;const H=270;
  const taille=()=>{const h=heros?boite.clientHeight:Math.max(boite.clientHeight*1.5,360);W=Math.ceil(Math.max(boite.clientWidth/h*270,200));cv.width=W;cv.height=H;cv.style.width=W*h/270+'px';cv.style.height=h+'px'};
  const dessin=ms=>{const t=ms/1000,ox=Math.round((480-W)*(W<480?.77:.5));x.imageSmoothingEnabled=false;
    const large=(i,y,sy,h)=>{for(let m=-3;m<=3;m++){const X=m*480-ox;if(X>=W||X+480<=0)continue;if(m%2){x.save();x.translate(X+480,0);x.scale(-1,1);x.drawImage(i,0,sy,480,h,0,y,480,h);x.restore()}else x.drawImage(i,0,sy,480,h,X,y,480,h)}},resp=(i,X,b,c,q)=>{const d=Math.sin(q*2.4)>0?1:0,y=b-i.height,w=i.width;x.drawImage(i,0,c,w,i.height-c,X,y+c,w,i.height-c);x.drawImage(i,0,0,w,c,X,y+d,w,c)};
    large(I.ciel,0,0,270);for(const p of[0,1])for(const n of F.nuages)if(n[4]===p){const T=Math.max(W,480)+180;let X=(n[0]-ox+t*(p?2.6:1.1)+170)%T;if(X<0)X+=T;x.drawImage(I.nuages,0,n[5],n[2],n[3],Math.round(X-170),n[1],n[2],n[3])}
    large(I.loin,0,0,270);F.iles.forEach((q,i)=>{const b=Math.round(Math.sin(t*.9+i*2)*1.6);x.drawImage(I['ile'+i],q[0]-ox,q[1]+b);x.drawImage(I['chute'+i],(Math.floor(t*11+i)%6)*q[4],0,q[4],q[5],q[2]-ox,q[3]+b,q[4],q[5])});
    large(I.eau,184,(Math.floor(t*5)%8)*86,86);large(I.pres,0,0,270);if(heros){resp(I.heros,353-ox,209,26,t);resp(I.dragonnet,389-ox,197-Math.round(Math.max(0,Math.sin(t*.8)*9-6)),12,t*1.5+.7)}};
  const calme=matchMedia('(prefers-reduced-motion:reduce)').matches;taille();dessin(calme?0:performance.now());new ResizeObserver(()=>{if(moi===marche){taille();dessin(calme?0:performance.now())}}).observe(boite);let vu=0;
  if(!calme){const f=ms=>{if(moi!==marche)return;const r=boite.getBoundingClientRect();if(ms-vu>30&&r.bottom>0&&r.top<innerHeight){vu=ms;dessin(ms)}requestAnimationFrame(f)};requestAnimationFrame(f)}
}
// ---------- depart
if(APERCU){
  document.body.classList.add('apercu');let choisi=-1;const montre=()=>document.querySelectorAll('[data-i]').forEach(n=>n.classList.toggle('choisi',+n.dataset.i===choisi));
  addEventListener('message',e=>{if(e.origin!==location.origin||e.source!==parent||!e.data?.site)return;const y=scrollY,meme=page===e.data.page;SITE=e.data.site;VERSIONS=e.data.versions;MEDIAS=e.data.medias;AUTRES=e.data.autres||null;MODS=e.data.mods||[];dessine(e.data.page);if(choisi!==e.data.bloc){choisi=e.data.bloc;montre();const n=document.querySelector(`[data-i="${choisi}"]`);if(n){const r=n.getBoundingClientRect();scrollTo({top:Math.max(0,scrollY+r.top-Math.max(70,(innerHeight-r.height)/2)),behavior:'instant'})}}else{montre();if(meme)scrollTo({top:y,behavior:'instant'})}});
  addEventListener('click',e=>{if(e.target.closest('#menu'))return;e.preventDefault();const n=e.target.closest('[data-i]');if(n)parent.postMessage({bloc:+n.dataset.i},location.origin)},true);
  parent.postMessage({pret:1},location.origin);
}else{
  Promise.all([lit('contenu.json'),lit('version.json').catch(()=>({versions:[]}))]).then(([s,v])=>{SITE=s;VERSIONS=v.versions;const d=VERSIONS.find(x=>x.fichier);AUTRES=v.autres&&d&&d.code===v.autres.code?v.autres:null;const va=()=>dessine(new URLSearchParams(location.search).get('p'));va();addEventListener('popstate',va)}).catch(()=>{document.getElementById('page').textContent='Le site ne se charge pas pour le moment. Réessaie dans une minute.'});
}
