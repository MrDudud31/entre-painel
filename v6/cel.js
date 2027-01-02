'use strict';
// Página do celular. O cadastro continua em v4/entre.js e v5/pagina.js, sem alteração
(()=>{
const um=(s,p=document)=>p.querySelector(s), todos=(s,p=document)=>[...p.querySelectorAll(s)];
const celular=matchMedia('(max-width:760px)'), parado=matchMedia('(prefers-reduced-motion: reduce)');
let ligado=false;
function comeca(){if(ligado||!celular.matches)return;ligado=true;liga()}
function liga(){
const prende=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));

// ---------- Abertura ----------
// t vai de 0 (22:41) a 1 (8:00). Anda sozinho uma vez, em menos de 5 segundos, e depois quem manda é o dedo no relógio.
// data-min = minutos depois das 22:41 em que cada pedido chega
const noite=um('.c-noite'), hora=um('.c-hora'), avisos=todos('.c-aviso',noite), relogio=um('.c-relogio'), regua=um('input',relogio), FIM=559;
let t=1, andando=0, puxa=null;
function poe(v){
 t=prende(v);const m=Math.round(t*FIM), x=(22*60+41+m)%1440, h=Math.floor(x/60), mm=String(x%60).padStart(2,'0');
 noite.style.setProperty('--t',t.toFixed(4));hora.textContent=h+':'+mm;regua.value=m;regua.setAttribute('aria-valuetext',h+'h'+mm);
 avisos.forEach(a=>a.classList.toggle('on',m>=+a.dataset.min));
 if(noite.classList.toggle('c-cedo',t>.62)!==eraCedo){eraCedo=!eraCedo;if(pronto)olha()}
}
let eraCedo=false, pronto=false;
const para=()=>{cancelAnimationFrame(andando);andando=0};
function corre8(de,ms){para();const t0=performance.now();const f=a=>{const p=prende((a-t0)/ms);poe(de+(1-de)*p);andando=p<1?requestAnimationFrame(f):0};andando=requestAnimationFrame(f)}
if(parado.matches)poe(1);else{poe(0);setTimeout(()=>{if(!puxa&&t===0)corre8(0,3500)},600)}
relogio.addEventListener('pointerdown',e=>{if(!e.button)puxa={x:e.clientX,t,vai:false}});
addEventListener('pointermove',e=>{
 if(!puxa)return;const dx=e.clientX-puxa.x;
 if(!puxa.vai){if(Math.abs(dx)<6)return;puxa.vai=true;puxa.x=e.clientX;puxa.t=t;para();return}
 poe(puxa.t+(e.clientX-puxa.x)/(relogio.offsetWidth*.8));
},{passive:true});
function solta(e){if(!puxa)return;const p=puxa;puxa=null;if(!p.vai&&e.type==='pointerup'&&!parado.matches)corre8(0,3500)}
addEventListener('pointerup',solta);addEventListener('pointercancel',solta);
regua.addEventListener('input',()=>{para();poe(regua.value/FIM)});
// Tocou num pedido: abre a conversa que gerou ele. Um por vez
const botoes=avisos.map(a=>um('button',a));
botoes.forEach(b=>b.onclick=()=>{const abre=b.getAttribute('aria-expanded')!=='true';if(abre&&andando){para();poe(1)}botoes.forEach(x=>x.setAttribute('aria-expanded',x===b&&abre))});

// ---------- Vídeo ----------
const cinema=um('#c-cinema'), filme=um('video',cinema), abre=um('.c-filme'), resto=[um('#cel'),um('.c-barra')];
function mostraFilme(sim){
 cinema.hidden=!sim;resto.forEach(e=>e.inert=sim);document.documentElement.style.overflow=sim?'hidden':'';
 if(sim){if(!filme.src)filme.src='v5/video.mp4';filme.currentTime=0;filme.play().catch(()=>{});um('button',cinema).focus()}
 else{filme.pause();abre.focus({preventScroll:true})}
}
abre.onclick=()=>mostraFilme(true);um('button',cinema).onclick=()=>mostraFilme(false);
filme.addEventListener('ended',()=>mostraFilme(false));
addEventListener('keydown',e=>{if(e.key==='Escape'&&!cinema.hidden)mostraFilme(false)});

// ---------- Uma frase por tela ----------
// O aparelho sobe e cresce um pouco enquanto entra na tela
const frases=todos('.c-frase1').map(s=>[s,um('.c-tel',s)]);
frases.forEach(([s])=>new IntersectionObserver(([e],o)=>{if(e.isIntersecting){o.disconnect();s.classList.add('viu')}},{threshold:.55}).observe(s));
function sobe(){if(parado.matches)return;const H=innerHeight;for(const [s,t] of frases){const r=s.getBoundingClientRect();if(r.bottom<0||r.top>H*1.3)continue;t.style.setProperty('--p',prende((H-r.top)/(H*.85)).toFixed(3))}}

// ---------- Dúvidas ----------
const chat=um('.c-chat'), duvidas=todos('details',chat);
duvidas.forEach(d=>um('summary',d).addEventListener('click',()=>{d.classList.add('chega')}));
um('.c-mais').onclick=()=>{chat.classList.add('todas');um('.c-resto summary').focus({preventScroll:true})};

// ---------- Menu de baixo ----------
const barra=um('.c-barra'), vidro=um('.c-vidro'), links=todos('a',barra), partes=links.map(a=>um(a.getAttribute('href'))), gota=um('.c-gota');
let topos=[], caixas=[], pedido=0, ativo=0, preso=-1, soltaPreso=0;

// A gota tem duas beiradas, cada uma com a sua mola. A da frente sai antes, a de trás vem depois: por isso ela estica e volta
const beira=[{x:0,v:0},{x:0,v:0}];let quer=[0,0], rodando=0, tempo=0;
function desenha(){
 const [a,b]=beira, largo=Math.max(20,b.x-a.x), pressa=Math.min(.16,Math.abs(a.v+b.v)/9000);
 gota.style.width=largo.toFixed(1)+'px';gota.style.transform=`translateX(${a.x.toFixed(1)}px) scaleY(${(1-pressa).toFixed(3)})`;
}
function mola(agora){
 const dt=Math.min(.032,(agora-tempo)/1000||.016);tempo=agora;rodando=0;
 const direita=quer[0]+quer[1]>beira[0].x+beira[1].x;let quieta=true;
 beira.forEach((e,i)=>{
  const frente=(i===1)===direita, k=frente?420:210, c=frente?31:25;
  for(let n=0;n<4;n++){e.v+=((quer[i]-e.x)*k-e.v*c)*dt/4;e.x+=e.v*dt/4}
  if(Math.abs(quer[i]-e.x)>.3||Math.abs(e.v)>6)quieta=false;
 });
 if(quieta)beira.forEach((e,i)=>{e.x=quer[i];e.v=0});
 desenha();if(!quieta)corre();
}
const corre=()=>{if(!rodando){if(performance.now()-tempo>60)tempo=performance.now();rodando=requestAnimationFrame(mola)}};
function leva(a,b,ja){quer=[a,b];if(ja||parado.matches){beira.forEach((e,i)=>{e.x=quer[i];e.v=0});desenha()}else corre()}
function escolhe(i,ja){
 ativo=i;links.forEach((a,k)=>{if(k===i)a.setAttribute('aria-current','true');else a.removeAttribute('aria-current')});
 if(!dedo)leva(caixas[i][0],caixas[i][1],ja);
}

// O que está atrás do vidro é claro ou escuro? Olha 15 pontos. Quem vem depois na lista fica por cima
const fundos=[['.c-noite',e=>!e.classList.contains('c-cedo')],['.c-verde',1]].flatMap(([s,f])=>todos(s).map(e=>[e,typeof f==='function'?f:()=>f]));
function olha(){
 const r=vidro.getBoundingClientRect(), perto=[];
 for(const [e,f] of fundos){const q=e.getBoundingClientRect();if(q.width&&q.bottom>r.top&&q.top<r.bottom&&q.right>r.left&&q.left<r.right)perto.push([q,!!f(e)])}
 let escuros=0;
 for(let i=0;i<5;i++)for(let k=0;k<3;k++){const x=r.left+r.width*(i+.5)/5, y=r.top+r.height*(k+.5)/3;let d=false;for(const [q,e] of perto)if(x>=q.left&&x<=q.right&&y>=q.top&&y<=q.bottom)d=e;if(d)escuros++}
 barra.classList.toggle('c-claro',escuros<13);
}
const luz=x=>vidro.style.setProperty('--lx',x.toFixed(1)+'%');
function mede(){
 topos=partes.map(p=>p.getBoundingClientRect().top+scrollY);
 const novas=links.map(a=>[a.offsetLeft,a.offsetLeft+a.offsetWidth]), mudou=String(novas)!==String(caixas);caixas=novas;
 if(mudou)escolhe(ativo,!rodando);
 segue();
}
function segue(){
 pedido=0;const y=scrollY+innerHeight*.38;let i=topos.length-1;while(i>0&&topos[i]>y)i--;
 if(preso>=0)i=preso;
 if(i!==ativo)escolhe(i);
 barra.style.setProperty('--g',(scrollY*.22%360).toFixed(1));
 if(!dedo)luz(50+42*Math.sin(scrollY/240-.9));
 olha();cor();sobe();
}
addEventListener('scroll',()=>{if(!pedido)pedido=requestAnimationFrame(segue);if(preso>=0){clearTimeout(soltaPreso);soltaPreso=setTimeout(()=>{preso=-1;soUm();segue()},160)}},{passive:true});
const rola=(el,suave)=>el.scrollIntoView({behavior:suave&&!parado.matches?'smooth':'auto',block:'start'});
// Tocou num link: a gota vai direto para ele, sem parar nas partes do caminho
function visita(i){preso=i;escolhe(i);clearTimeout(soltaPreso);soltaPreso=setTimeout(()=>{preso=-1;soUm();segue()},700);rola(partes[i],true)}
links.forEach((a,i)=>a.onclick=e=>{e.preventDefault();visita(i)});
um('.c-marca').onclick=e=>{e.preventDefault();visita(0)};

// Segurar e arrastar: a gota acompanha o dedo e cai no link mais perto
let dedo=null;
const onde=e=>e.clientX-vidro.getBoundingClientRect().left;
vidro.addEventListener('pointerdown',e=>{if(e.button)return;dedo={x:e.clientX,anda:false};vidro.classList.add('c-toque');luz(onde(e)/vidro.offsetWidth*100)});
addEventListener('pointermove',e=>{
 if(!dedo)return;if(!dedo.anda&&Math.abs(e.clientX-dedo.x)<8)return;
 dedo.anda=true;const meio=(caixas[0][1]-caixas[0][0])/2, x=prende(onde(e),caixas[0][0]+meio,caixas[3][1]-meio);
 luz(onde(e)/vidro.offsetWidth*100);leva(x-meio-3,x+meio+3);
},{passive:true});
function larga(e){
 if(!dedo)return;const d=dedo;dedo=null;vidro.classList.remove('c-toque');
 if(d.anda&&e.type==='pointerup'){const x=onde(e), i=caixas.reduce((m,c,k)=>Math.abs((c[0]+c[1])/2-x)<Math.abs((caixas[m][0]+caixas[m][1])/2-x)?k:m,0);visita(i)}
 else leva(caixas[ativo][0],caixas[ativo][1]);
}
addEventListener('pointerup',larga);addEventListener('pointercancel',larga);

// Um botão de teste por vez: o da barra só entra quando nenhum outro aparece na tela
const naVista=new Set(), soUm=()=>{if(preso<0)barra.classList.toggle('c-so',naVista.size>0)};
const vigia=new IntersectionObserver(l=>{l.forEach(e=>e.isIntersecting?naVista.add(e.target):naVista.delete(e.target));soUm()},{rootMargin:'0px 0px -84px 0px',threshold:.6});
todos('.telinha [data-plan]').forEach(b=>vigia.observe(b));

new ResizeObserver(mede).observe(um('#cel'));
new ResizeObserver(mede).observe(vidro);
// A barra do navegador combina com o que está no alto da tela
const meta=um('meta[name=theme-color][media]');
function cor(){const c=scrollY<noite.offsetHeight-40?(noite.classList.contains('c-cedo')?'#080d0b':'#040605'):'#ffffff';if(meta.content!==c)meta.content=c}
addEventListener('load',()=>setTimeout(cor,60));
// Endereços antigos (/#planos, /#duvidas...) abrem a parte certa do celular
const mapa={'#planos':'#c-planos','#como':'#c-como','#duvidas':'#c-duvidas','#testar':'#c-falar','#demo':'#c-inicio'};
function endereco(){const q=mapa[location.hash];if(q&&celular.matches)rola(um(q))}
addEventListener('hashchange',endereco);if(mapa[location.hash]){endereco();addEventListener('load',endereco)}
mede();pronto=true;
// iPhone: com um ouvinte de toque, o botão responde já no dedo
addEventListener('touchstart',()=>{},{passive:true});
}
// iPhone: só no celular em pé a página vai até a beirada, para o menu desviar da barrinha de baixo. No computador a configuração é a de sempre
const janela=um('meta[name=viewport]'), padrao=janela.content;
const beirada=()=>{const c=padrao+(celular.matches?', viewport-fit=cover':'');if(janela.content!==c)janela.content=c};
beirada();celular.addEventListener('change',beirada);
comeca();celular.addEventListener('change',comeca);
})();
