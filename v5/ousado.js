'use strict';
// Animações ousadas. Ficam só aqui e no ousado.css: tirar as duas linhas do index.html volta à página calma.
(()=>{const tela=matchMedia("(min-width:761px)");let foi=false;const entra=()=>{if(foi||!tela.matches)return;foi=true;ousa()};
const ousa=()=>{
if(matchMedia('(prefers-reduced-motion: reduce)').matches||!('IntersectionObserver' in window)||!Element.prototype.animate)return;
const um=(s,p=document)=>p.querySelector(s), todos=(s,p=document)=>[...p.querySelectorAll(s)];
const raiz=document.documentElement, largo=matchMedia('(min-width:961px) and (min-height:600px)'), celular=matchMedia('(max-width:760px)');
const entre=(a,v,b)=>Math.min(b,Math.max(a,v)), sorte=(a,b)=>a+Math.random()*(b-a);
const peca=(tag,classe,pai)=>{const e=document.createElement(tag);e.className=classe;e.setAttribute('aria-hidden','true');pai?.append(e);return e};

// Para desligar uma animação, apague o nome dela desta lista. "noite" e "saltam" dependem de "filme"
const LIGADAS=['chuva','filme','noite','saltam','portas','giro','impacto','mascote','festa','mes'];
const liga=n=>LIGADAS.includes(n);
raiz.classList.add('ousado',...LIGADAS.map(n=>'com-'+n));

// Um único relógio para tudo o que segue a rolagem
const quadros=[];let pedido=0;
const agenda=()=>{if(!pedido)pedido=requestAnimationFrame(t=>{pedido=0;quadros.forEach(f=>f(t))})};
addEventListener('scroll',agenda,{passive:true});addEventListener('resize',agenda);
const tremer=(el,forca)=>el.animate([0,1,-.8,.6,-.4,.2,0].map((k,i)=>({translate:(i%2?-k:k)*forca*.5+'px '+k*forca+'px'})),{duration:380,easing:'linear'});

// ---------- 1. Chuva de mensagens na abertura ----------
const FALAS=['Tem horário amanhã?','Quanto é a escova?','Oi! Abre sábado?','Atende hoje ainda?','Faz pé e mão?','Dá pra encaixar às 15h?','Quanto fica corte e barba?','Aceita cachorro grande?','Tem vaga sexta?','Oi, tudo bem?','Consigo remarcar?','Qual o endereço?','Faz sobrancelha?','Vocês abrem às 9h?','Tem horário à noite?','Pode ser quinta?','Oi! Alguém aí?','Quanto é a limpeza de pele?','Tem hoje às 18h?','Oiii'];
let chuvaFim=()=>{};
function chuva(){
 const palco=um('.stage'), alvo=celular.matches?um('.foto'):um('.whatsapp'), camada=peca('div','chuva',palco);
 const P=palco.getBoundingClientRect(), A=alvo.getBoundingClientRect(), L=P.width, H=Math.min(P.height,innerHeight);
 const cx=A.left-P.left+A.width*(celular.matches?.46:.5), cy=A.top-P.top+A.height*(celular.matches?.42:.5), total=celular.matches?13:26;
 let engolidas=0;
 for(let i=0;i<total;i++){
  const b=peca('div','gota',camada);b.textContent=FALAS[i%FALAS.length];
  // Ninguém passa por cima do texto: no computador vêm da direita, no celular vêm de cima
  const lado=(celular.matches?-Math.PI+(i*.37%1)*Math.PI:((i*.37%1)-.5)*Math.PI*1.1), longe=Math.max(L,H)*.75, perto=Math.min(L,H)*(celular.matches?.34:.42);
  const x0=L/2+Math.cos(lado)*longe, y0=H/2+Math.sin(lado)*longe, x1=entre(celular.matches?80:A.left-P.left+90,cx+Math.cos(lado*1.8)*perto*sorte(.7,1.25),L-90), y1=entre(celular.matches?92:40,cy+Math.sin(lado*1.8)*perto*sorte(.6,.95),celular.matches?A.bottom-P.top-90:H), giro=sorte(-38,38);
  const em=(x,y,z,r)=>`translate(${x}px,${y}px) translate(-50%,-50%) scale(${z}) rotate(${r}deg)`;
  b.animate([
   {transform:em(x0,y0,2.4,giro),opacity:0,easing:'cubic-bezier(.16,.8,.3,1)'},
   {opacity:1,offset:.16},
   {transform:em(x1,y1,1.06,giro*.22),opacity:1,offset:.52,easing:'cubic-bezier(.4,0,.9,.4)'},
   {transform:em(cx+(x1-cx)*.86,cy+(y1-cy)*.86-14,1.1,giro*-.1),opacity:1,offset:.7,easing:'cubic-bezier(.6,0,1,.6)'},
   {transform:em(cx,cy,.05,giro*4),opacity:.9}
  ],{duration:sorte(1500,1900),delay:200+i*(celular.matches?110:72),fill:'both'}).finished.then(()=>{
   b.remove();
   if(!celular.matches)alvo.animate([{scale:1},{scale:1.022},{scale:1}],{duration:150});
   if(++engolidas<total)return;
   for(let k=0;k<3;k++)peca('i','onda',camada).animate([{transform:`translate(${cx}px,${cy}px) scale(0)`,opacity:.9},{transform:`translate(${cx}px,${cy}px) scale(${7+k*3})`,opacity:0}],{duration:900+k*160,delay:k*90,easing:'cubic-bezier(.1,.7,.3,1)',fill:'both'});
   tremer(um('.heroi'),9);if(celular.matches)um('.foto img').animate([{scale:1},{scale:1.09},{scale:.985},{scale:1}],{duration:620,easing:'ease-out'});
   setTimeout(()=>camada.remove(),1400);chuvaFim();
   if(um('#pause:not([hidden])'))um('#replay').click();
  }).catch(()=>{});
 }
}
// No computador, a demonstração acompanha o mouse em 3D
function inclina(){
 const palco=um('.stage'), demo=um('#demo');let alvoX=0,alvoY=0,x=0,y=0,rodando=false;
 const passo=()=>{x+=(alvoX-x)*.09;y+=(alvoY-y)*.09;demo.style.transform=`perspective(1300px) rotateY(${x}deg) rotateX(${y}deg)`;if(Math.abs(alvoX-x)+Math.abs(alvoY-y)>.02)requestAnimationFrame(passo);else rodando=false};
 const vai=(a,b)=>{alvoX=a;alvoY=b;if(!rodando){rodando=true;requestAnimationFrame(passo)}};
 palco.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'&&largo.matches)vai((e.clientX/innerWidth-.5)*13,(e.clientY/innerHeight-.5)*-9)});
 palco.addEventListener('pointerleave',()=>vai(0,0));
}
if(liga('chuva')){if(scrollY<200&&!location.hash)document.fonts.ready.then(()=>setTimeout(chuva,250));inclina()}

// ---------- 2. Vídeo que começa sozinho quando a noite enche a tela ----------
const dor=um('.dor'), filme=um('#filme'), AMANHECE=17.7;
if(liga('filme')){
 const barra=document.createElement('div');barra.className='comandos';barra.hidden=true;barra.setAttribute('role','group');barra.setAttribute('aria-label','Comandos do vídeo');
 barra.innerHTML='<button type="button" class="para"><svg aria-hidden="true"><use href="#pausa"/></svg></button><button type="button" class="som">Ligar o som</button>';um('.film').append(barra);
 const para=barra.firstChild, som=barra.lastChild, lua=peca('i','astro lua',dor), sol=peca('i','astro sol',dor), titulo=um('.dorGrade h2');
 // mudo: toca sem som, com os comandos daqui. Com som, valem os controles do próprio vídeo
 let mudo=false, comecou=false, pausei=false, saiu=false;
 const mostra=()=>{
  const fim=filme.ended;para.hidden=fim;som.textContent=fim?'Ver de novo':'Ligar o som';
  para.setAttribute('aria-label',filme.paused?'Continuar o vídeo':'Pausar o vídeo');um('use',para).setAttribute('href',filme.paused?'#segue':'#pausa');
 };
 const comeca=()=>{
  if(!comecou){comecou=mudo=true;filme.muted=true}
  if(filme.ended)filme.currentTime=0;
  pausei=saiu=false;
  filme.play().then(()=>{barra.hidden=!mudo}).catch(e=>{if(e.name==='NotAllowedError'){mudo=false;filme.muted=false;dor.classList.add('manual')}});
 };
 para.onclick=()=>{pausei=false;filme.paused?filme.play():filme.pause()};
 som.onclick=()=>{
  if(filme.ended)return comeca();
  mudo=filme.muted=false;barra.hidden=true;filme.controls=true;filme.play();filme.focus({preventScroll:true});
 };
 um('.tocar').addEventListener('click',()=>{comecou=true});
 todos('.partes button').forEach(b=>b.addEventListener('click',()=>{if(mudo)filme.controls=false;else if(!comecou){comecou=true}}));
 um('.film').addEventListener('click',e=>{if(mudo&&e.target===filme){e.stopPropagation();para.click()}},true);
 ['play','pause','ended','seeked'].forEach(n=>filme.addEventListener(n,mostra));
 let pinta=()=>{};
 const ceu=()=>{
  const r=dor.getBoundingClientRect(), fora=!largo.matches||r.top>innerHeight||r.bottom<0;lua.style.visibility=sol.style.visibility=fora?'hidden':'';if(fora)return;
  const t=filme.currentTime, claro=t>=AMANHECE, teto=Math.max(76,r.top), faixa=titulo.getBoundingClientRect().top-teto, z=entre(0,(faixa-22)/84,1), livre=Math.max(0,faixa-84*z-12);
  dor.classList.toggle('noite',liga('noite')&&!claro&&r.top<innerHeight*.35);dor.classList.toggle('dia',liga('noite')&&claro);pinta(t);
  const poe=(e,q,y)=>{e.style.transform=`translate(${46+q*44}vw,${teto+6+livre*y-42*(1-z)}px) scale(${z<.4?0:z})`};
  const l=Math.min(1,t/AMANHECE), s=entre(0,(t-AMANHECE)/((filme.duration||28)-AMANHECE),1);poe(lua,l,.85-Math.sin(l*Math.PI)*.75);poe(sol,s,.9-s*.8);
 };
 // As mensagens saltam do vídeo, a secretária responde e cada uma encaixa no horário, no mesmo segundo em que isso acontece no vídeo
 if(liga('saltam')){
  // hora, nome, serviço, mensagem, resposta, [segundo em que salta, é respondida, encaixa, é confirmada], posição solta: x, y, giro
  const PEDIDOS=[
   ['9h','Bia','Escova','Tem escova amanhã cedo?','Tenho às 9h.',[3.7,9.6,15,20.9],-26,-4,-4],
   ['10h','Carla','Corte','Oi! Tem horário amanhã?','Tenho às 10h ou 14h.',[2.7,8.9,14.1,22],58,-8,4],
   ['11h','Dani','Unhas','Faz unha amanhã?','Faço, às 11h.',[4.8,11,16,21.2],-14,4,-3],
   ['14h','Rosa','Hidratação','E hidratação à tarde?','Tenho às 14h.',[4.3,10.3,15.5,22.9],66,-2,5],
   ['16h','Júlia','Corte','Quanto é o corte?','R$ 80. Tenho às 16h.',[5.3,11.7,16.6,23.3],2,8,-5]
  ];
  const agenda=peca('div','noturna',um('.dorGrade>div:last-child')), topo=document.createElement('p'), dia=document.createElement('b'), conta=document.createElement('span'), lista=document.createElement('ul');
  topo.append(dia,conta);agenda.append(topo,lista);dor.classList.add('agendado');
  const faz=(classe,texto,tag='span')=>{const e=document.createElement(tag);e.className=classe;if(texto)e.textContent=texto;return e};
  const linhas=PEDIDOS.map(([hora,nome,servico,fala,resposta,,x,y,g])=>{
   const li=document.createElement('li'), vaga=faz('vaga','Livre'), marcado=faz('marcado'), recado=faz('recado'), solto=faz('solto'), nota=faz('pergunta',fala);
   marcado.append(faz('',nome,'b'),servico,faz('estado'));nota.prepend(faz('',nome,'b'));const volta=faz('resposta',resposta);volta.prepend(faz('','Resposta para '+nome,'b'));solto.append(nota,volta);recado.append(solto);
   recado.style.cssText=`--x:${x}px;--y:${y}px;--r:${g}deg`;const caixa=faz('caixa');caixa.append(vaga,marcado,recado);li.append(faz('quando',hora),caixa);li.dataset.f=0;lista.append(li);return li;
  });
  const voa=li=>{
   const r=um('.caixa',li).getBoundingClientRect(), v=um('.film').getBoundingClientRect(), e=um('.recado',li), dx=v.left+v.width*.5-r.left-110, dy=v.top+v.height*.5-r.top-26, pose='translate(var(--x),var(--y)) rotate(var(--r))';
   e.animate([{transform:`translate(${dx}px,${dy}px) scale(.12) rotate(-50deg)`,opacity:0,easing:'cubic-bezier(.2,.7,.4,1)'},{transform:`translate(${dx*.42}px,${dy*.4-90}px) scale(1.5) rotate(14deg)`,opacity:1,offset:.5,easing:'cubic-bezier(.5,0,.5,1)'},{transform:pose+' scale(.94)',offset:.86},{transform:pose}],{duration:980,fill:'backwards'});
   um('.film').animate([{scale:1},{scale:1.018},{scale:1}],{duration:260,easing:'ease-out'});
  };
  const encaixa=li=>{
   um('.marcado',li).animate([{transform:'scale(1.3)',opacity:0},{transform:'scale(1.3)',opacity:0,offset:.45},{transform:'scale(.96)',opacity:1,offset:.75},{transform:'none'}],{duration:760,easing:'ease-out',fill:'backwards'});
   agenda.animate([],{duration:1,delay:430}).finished.then(()=>{
    tremer(agenda,4);const c=um('.caixa',li);
    for(let k=0;k<9;k++){const g=peca('i','faisca',c), a=sorte(-Math.PI,Math.PI), d=sorte(40,120), x=c.offsetWidth*sorte(.1,.9), y=c.offsetHeight/2;
     g.animate([{transform:`translate(${x}px,${y}px) scale(1.2)`,opacity:1},{transform:`translate(${x+Math.cos(a)*d}px,${y+Math.sin(a)*d*.7}px) scale(0)`,opacity:0}],{duration:sorte(420,760),easing:'cubic-bezier(.1,.8,.4,1)',fill:'both'}).finished.then(()=>g.remove())}
   });
  };
  let foi=0;
  pinta=t=>{
   const seguido=t>=foi&&t-foi<.7&&!filme.paused;foi=t;
   let livres=0, novos=0;
   PEDIDOS.forEach((p,i)=>{
    const li=linhas[i], f=p[5].filter(s=>t>=s).length, era=+li.dataset.f;
    if(f<3)livres++;else if(f===3)novos++;
    if(f===era)return;li.dataset.f=f;um('.estado',li).textContent=f===4?'Confirmado':'Pedido novo';
    if(!seguido)return;
    if(f===1)voa(li);else if(f===3)encaixa(li);else if(f===4)um('.marcado',li).animate([{transform:'none'},{transform:'scale(1.05)'},{transform:'none'}],{duration:340,easing:'ease-out'});
   });
   const d=t>=AMANHECE?'Hoje':'Amanhã', c=t>=AMANHECE?(novos?novos+(novos>1?' pedidos novos':' pedido novo'):'Tudo confirmado'):livres?livres+(livres>1?' horários livres':' horário livre'):'Agenda cheia';
   if(dia.textContent!==d)dia.textContent=d;if(conta.textContent!==c)conta.textContent=c;
  };
  ['play','pause'].forEach(n=>filme.addEventListener(n,()=>agenda.classList.toggle('parada',filme.paused)));pinta(0);
 }
 filme.addEventListener('play',()=>{const anda=()=>{ceu();if(!filme.paused)requestAnimationFrame(anda)};anda()});filme.addEventListener('seeked',ceu);
 quadros.push(()=>{
  ceu();if(!largo.matches)return;
  const r=dor.getBoundingClientRect(), H=innerHeight;
  // Fora da tela ele descansa; ao voltar, continua de onde parou
  if(r.top>H*.9||r.bottom<H*.12){saiu=true;if(!filme.paused){pausei=true;filme.pause()}return}
  if(filme.paused&&r.top<=H*.14&&r.bottom>H*.6&&!dor.classList.contains('manual')&&(!comecou||pausei||(filme.ended&&saiu&&mudo)))comeca();
 });
 const prepara=()=>{
  dor.classList.toggle('pino',largo.matches);
  if(!largo.matches&&comecou){filme.pause();mudo=comecou=pausei=filme.muted=false;barra.hidden=true;filme.controls=true;filme.currentTime=0;dor.classList.remove('noite','dia')}
 };
 prepara();largo.addEventListener('change',prepara);
 new IntersectionObserver(([e],eu)=>{if(!e.isIntersecting||!largo.matches)return;eu.disconnect();const baixa=()=>{filme.addEventListener('loadeddata',()=>{if(!comecou)filme.removeAttribute('poster')},{once:true});filme.preload='auto'};document.readyState==='complete'?baixa():addEventListener('load',baixa,{once:true})},{rootMargin:'500px'}).observe(dor);
}
// ---------- 3. Os dois celulares entram girando em 3D ----------
if(liga('portas')){
 const fones=um('.fones'), dois=todos('.mini',fones);
 quadros.push(()=>{
  const r=fones.getBoundingClientRect();if(r.top>innerHeight*1.3||r.bottom<-200)return;
  const e=entre(0,(r.top-innerHeight*.3)/(innerHeight*.62),1), k=e*e*(3-2*e), abre=celular.matches?40:150;
  dois.forEach((m,i)=>{const s=i?1:-1;m.style.transform=k<.002?'':`perspective(1000px) translate3d(${s*k*abre}px,${k*70}px,${k*-260}px) rotateY(${s*k*-78}deg) rotateZ(${s*k*7}deg)`});
 });
}

// ---------- 4. O celular dá uma volta no ar a cada passo ----------
if(liga('giro')){
 const visor=um('.visor'), fone=um('.fone'), telas=todos('.tela',fone);let antes=0;
 new MutationObserver(()=>{
  const agora=telas.findIndex(t=>t.classList.contains('on'));if(agora===antes||agora<0)return;
  const s=agora>antes?1:-1, r=fone.getBoundingClientRect(), v=visor.getBoundingClientRect(), velha=fone.cloneNode(false);
  velha.append(telas[antes].cloneNode(true));velha.firstChild.className='tela on';velha.classList.add('virando');
  Object.assign(velha.style,{top:r.top-v.top+'px',left:r.left-v.left+'px',width:r.width+'px'});visor.append(velha);antes=agora;
  velha.animate([{transform:'perspective(1100px) rotateY(0)'},{transform:`perspective(1100px) translate3d(0,-34px,-160px) rotateY(${s*90}deg)`}],{duration:270,easing:'cubic-bezier(.5,0,1,.7)',fill:'forwards'}).finished.then(()=>velha.remove());
  fone.animate([{transform:`perspective(1100px) translate3d(0,-34px,-160px) rotateY(${s*-90}deg)`,opacity:1},{transform:`perspective(1100px) rotateY(${s*9}deg)`,offset:.7},{transform:'perspective(1100px) rotateY(0)'}],{duration:620,delay:265,easing:'cubic-bezier(.15,.7,.3,1)',fill:'backwards'});
 }).observe(fone,{subtree:true,attributes:true,attributeFilter:['class']});
}

// ---------- 5. Max: cada letra cai do céu e a tela treme ----------
let maxPronto=false;
if(liga('impacto')){
 const max=um('.max'), nome=um('.max h3'), letras=[...nome.textContent].map(c=>{const l=peca('span','letra');l.textContent=c;return l});
 const lido=document.createElement('span');lido.className='so-leitor';lido.textContent=nome.textContent;nome.replaceChildren(lido,...letras);
 const fone=um('.maxFone'), janela=document.createElement('div');janela.className='janela';fone.before(janela);janela.append(fone);
 const cai=()=>{
  const cel=celular.matches;maxPronto=false;max.classList.remove('segura');
  letras.forEach((l,i)=>{
   const d=240+i*330;
   l.animate([{transform:`translateY(${cel?-420:-170}%) rotate(${[-24,18,-30][i]}deg) scale(1.25)`,opacity:1,easing:'cubic-bezier(.6,0,1,.75)'},{transform:'none',offset:.42,easing:'ease-out'},{transform:'translateY(5%) scale(1.13,.8)',offset:.52,easing:'ease-out'},{transform:'translateY(-7%) scale(.95,1.07)',offset:.7,easing:'ease-in-out'},{transform:'none'}],{duration:900,delay:d,fill:'backwards'});
   max.animate([],{duration:1,delay:d+900*.42}).finished.then(()=>{
    tremer(max,cel?15:20);if(cel)tremer(um('.verde .aviso.soCel'),9);
    const r={left:l.offsetLeft,width:l.offsetWidth,bottom:l.offsetTop+l.offsetHeight};
    if(cel)peca('i','choque',max).animate([{transform:`translate(${r.left+r.width/2}px,${r.bottom}px) scale(.2,.06)`,opacity:1},{transform:`translate(${r.left+r.width/2}px,${r.bottom}px) scale(5,1.3)`,opacity:0}],{duration:620,easing:'cubic-bezier(.1,.7,.3,1)',fill:'both'}).finished.then(a=>a.effect.target.remove());
    for(let k=0;k<(cel?14:16);k++){const f=peca('i','fagulha',max), a=sorte(-Math.PI,0), v=sorte(90,cel?250:380), x=r.left+r.width*sorte(.1,.9), y=r.bottom-10, t=sorte(.5,1.7);
     f.animate([{transform:`translate(${x}px,${y}px) scale(${t})`,opacity:1},{transform:`translate(${x+Math.cos(a)*v}px,${y+Math.sin(a)*v}px) scale(${t}) rotate(200deg)`,opacity:1,offset:.45,easing:'ease-in'},{transform:`translate(${x+Math.cos(a)*v*1.5}px,${y+110}px) scale(0) rotate(420deg)`,opacity:0}],{duration:sorte(700,1200),easing:'cubic-bezier(.1,.8,.4,1)',fill:'both'}).finished.then(()=>f.remove())}
   });
  });
  fone.animate([{transform:'perspective(1200px) translateY(105%) rotateY(-86deg) rotateZ(14deg) scale(.7)',opacity:1},{transform:'perspective(1200px) translateY(-4%) rotateY(14deg) scale(1)',offset:.8},{transform:'perspective(1200px) rotateY(0)'}],{duration:1500,delay:1150,easing:'cubic-bezier(.15,.75,.3,1)',fill:'backwards'});
  max.animate([],{duration:1,delay:1700}).finished.then(()=>{maxPronto=true;agenda()});
 };
 // No celular o nome espera chegar no meio da tela para cair; antes ele caía cedo demais e ninguém via
 const vaiCair=()=>{
  if(!celular.matches)return cai();
  max.classList.add('segura');const olha=()=>{const r=nome.getBoundingClientRect();if(max.classList.contains('segura')&&r.height&&r.top<innerHeight*.46)cai()};quadros.push(olha);olha();
 };
 if(max.classList.contains('on'))vaiCair();else new MutationObserver((_,eu)=>{if(max.classList.contains('on')){eu.disconnect();vaiCair()}}).observe(max,{attributes:true,attributeFilter:['class']});
}else maxPronto=true;

// ---------- 6. O personagem viaja pela página e pousa em cada parte ----------
let festejar=()=>{};
if(liga('mascote')){
 const boneco=peca('div','mascote',document.body), corpo=peca('div','corpo',boneco);
 for(const c of ['sorri','pisca','feliz']){const i=new Image();i.src='v5/balao-'+c+'.webp';i.alt='';i.className=c;corpo.append(i)}
 const cara=c=>{corpo.dataset.cara=c};cara('sorri');
 let engoliu=!liga('chuva')||scrollY>200||!!location.hash;chuvaFim=()=>{engoliu=true;feliz(1300);agenda()};
 let felizAte=0;const feliz=ms=>{felizAte=performance.now()+ms;cara('feliz');setTimeout(()=>{if(performance.now()>=felizAte-20)cara('sorri')},ms)};
 (function pisca(){setTimeout(()=>{if(corpo.dataset.cara==='sorri'){cara('pisca');setTimeout(()=>{if(corpo.dataset.cara==='pisca')cara('sorri')},130)}pisca()},sorte(2200,5200))})();
 // Cada pouso: parte da página, peça onde ele senta, posição na peça (0 a 1), tamanho no computador e no celular, quando pode, posição no celular, solto (não senta na borda)
 // O texto muda de tamanho com a tela, e ele nunca pousa em cima. Abaixo do parágrafo, no tablet; ao lado do título do final e, se o título enche a coluna (monitor grande), ao lado do botão
 const abaixo=(q,f,senta=0)=>(r,tam)=>Math.max(f,(um(q).nextElementSibling.getBoundingClientRect().bottom+tam*(.44+senta)-r.top)/r.height);
 const lado=(r,tam)=>{const g=document.createRange();g.selectNodeContents(um('#t-fim'));const x=g.getBoundingClientRect().right+tam*.46;return x+tam*.46<r.right+30?(x-r.left)/r.width:0};
 const POUSOS=[
  ['.stage',()=>celular.matches?um('#demo'):um('.agenda'),.5,(r,tam)=>1+tam*.43/r.height,164,74,()=>engoliu,[.9,-.01],true],
  ['#comparar',()=>um('.fones'),.5,0,124,74,null,[.5,.88]],
  ['#como',()=>celular.matches?um('.guia'):um('.fone'),.9,abaixo('#t-como',0,.3),122,80,null,[.88,.03]],
  ['.planosCel',()=>um('.chegada h2'),.94,0,0,72,null,[.94,r=>innerWidth<340||r.height<50?-32/r.height:1-18/r.height]],
  ['.max',()=>todos('.max .letra')[1]||um('.max h3'),celular.matches?1.1:.5,.27,190,86,()=>maxPronto],
  ['.pro',()=>um('.pro h3'),.76,.55,140,88,null,[.8,.5],true],
  ['.resto',()=>um('.calc'),.93,0,120,0],
  ['#quiz',()=>um('#t-quiz'),.36,abaixo('#t-quiz',4.5),240,84,null,[.9,.02],true],
  ['#duvidas',()=>um('#t-duvidas'),.42,abaixo('#t-duvidas',3.1),240,72,null,[.92,.2],true],
  ['#testar',()=>um('#t-fim'),(r,tam)=>Math.max(.82,lado(r,tam)),(r,tam)=>lado(r,tam)?.3:abaixo('#t-fim',0)(r,tam),196,104,null,[.86,.28],true]
 ];
 const secoes=POUSOS.map(p=>um(p[0]));
 let x=innerWidth/2,y=-300,vx=0,vy=0,t=0,vt=0,atual=-1,rodando=false,antes=0,sumido=true;
 const alvo=()=>{
  const meio=innerHeight*.55;let i=secoes.findIndex(s=>{const r=s.getBoundingClientRect();const a=r.height?r:s.firstElementChild.getBoundingClientRect();return a.height&&a.top<=meio&&(r.height?r.bottom:um('.compara').getBoundingClientRect().bottom)>meio});
  const naDor=dor.getBoundingClientRect();if(naDor.height&&naDor.top<=meio&&naDor.bottom>meio)i=-2;
  if(i<0||(POUSOS[i][6]&&!POUSOS[i][6]()))return {i,some:true};
  const p=POUSOS[i], cel=celular.matches, tam=(cel?p[5]:p[4])*(cel?1:entre(.72,innerWidth/1440,1.15)), r=p[1]().getBoundingClientRect(), coluna=cel&&p[7]?p[7][0]:p[2], fx=typeof coluna==='function'?coluna(r,tam):coluna, lugar=cel&&p[7]?p[7][1]:p[3], fy=typeof lugar==='function'?lugar(r,tam):lugar;
  if(!tam||r.bottom<-200||r.top>innerHeight+200)return {i,some:true};
  const cheio=p[8]||(cel&&p[7]);
  return {i,tam,x:entre(tam*.5+4,r.left+r.width*fx,innerWidth-tam*.5-4),y:r.top+r.height*fy-(cheio?0:tam*.3)};
 };
 const passo=agora=>{
  // O relógio do quadro pode vir atrasado quando o aparelho engasga: o tempo nunca anda para trás nem dá salto
  const dt=entre(0,(agora-antes)/1000,.034);antes=Math.max(antes,agora);const a=alvo();
  if(a.some){vt+=((0-t)*160-vt*20)*dt;t=Math.max(0,t+vt*dt)}
  else{
   if(a.i!==atual){if(sumido){x=a.x;y=a.y}atual=a.i;feliz(900);if(a.i===POUSOS.length-1)festejar()}
   sumido=false;const longe=Math.hypot(a.x-x,a.y-y), k=longe>innerHeight*.5?52:120, am=longe>innerHeight*.5?9.5:15;
   vx+=((a.x-x)*k-vx*am)*dt;vy+=((a.y-y)*k-vy*am)*dt;x+=vx*dt;y+=vy*dt;vt+=((a.tam-t)*140-vt*15)*dt;t=entre(0,t+vt*dt,a.tam*1.4);
  }
  if(t<1){sumido=true;boneco.style.visibility='hidden'}else boneco.style.visibility='visible';
  const v=Math.hypot(vx,vy), e=Math.min(.32,v/5200), dir=Math.atan2(vy,vx);
  boneco.style.transform=`translate(${x}px,${y}px) scale(${t/210}) rotate(${dir}rad) scale(${1+e},${1-e*.7}) rotate(${-dir}rad) rotate(${entre(-26,vx*.012,26)}deg)`;
  if(v>2||Math.abs(vt)>.5||(a.some?t>0:Math.hypot(a.x-x,a.y-y)>.4||Math.abs(a.tam-t)>.4))requestAnimationFrame(passo);else rodando=false;
 };
 const acorda=()=>{if(!rodando){rodando=true;antes=performance.now();requestAnimationFrame(passo)}};
 quadros.push(acorda);
 // A agenda cresce, uma dúvida abre: ele acompanha
 const cresce=new ResizeObserver(acorda);cresce.observe(document.body);POUSOS.forEach(p=>{const e=p[1]();if(e)cresce.observe(e)});
}

// ---------- 7. Festa de balões no final ----------
if(liga('festa')){
 const fim=um('.end');let ultima=0;
 festejar=()=>{
  if(performance.now()-ultima<4000)return;ultima=performance.now();
  const r=fim.getBoundingClientRect(), b=um('.btn',fim).getBoundingClientRect(), x0=b.left-r.left+b.width/2, y0=b.top-r.top+b.height/2;
  for(let i=0;i<(celular.matches?20:46);i++){const f=peca('i','balao',fim), a=sorte(-Math.PI*.95,-Math.PI*.05), v=sorte(160,celular.matches?420:820), z=sorte(.4,1.5);f.dataset.cor=i%4;
   f.animate([{transform:`translate(${x0}px,${y0}px) scale(0)`},{transform:`translate(${x0+Math.cos(a)*v}px,${y0+Math.sin(a)*v*.75}px) scale(${z}) rotate(${sorte(-60,60)}deg)`,offset:.4,easing:'cubic-bezier(.4,0,.8,.6)'},{transform:`translate(${x0+Math.cos(a)*v*1.25}px,${r.height+60}px) scale(${z}) rotate(${sorte(-300,300)}deg)`}],{duration:sorte(1700,2900),delay:sorte(0,240),easing:'cubic-bezier(.1,.7,.3,1)',fill:'both'}).finished.then(()=>f.remove())}
 };
 if(!liga('mascote'))new IntersectionObserver(([e])=>{if(e.isIntersecting)festejar()},{threshold:.6}).observe(fim);
}

// ---------- Botões que puxam o mouse ----------
if(largo.matches)todos('main .btn').forEach(b=>{
 b.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse')return;const r=b.getBoundingClientRect();b.style.translate=(e.clientX-r.left-r.width/2)*.16+'px '+(e.clientY-r.top-r.height/2)*.28+'px'});
 b.addEventListener('pointerleave',()=>{b.style.translate=''});
});
agenda();
};
entra();tela.addEventListener("change",entra);
})();
