'use strict';
// Página do celular. O cadastro continua em v4/entre.js e v5/pagina.js, sem alteração
(()=>{
const um=(s,p=document)=>p.querySelector(s), todos=(s,p=document)=>[...p.querySelectorAll(s)];
const celular=matchMedia('(max-width:760px)'), parado=matchMedia('(prefers-reduced-motion: reduce)');
let ligado=false;
function comeca(){if(ligado||!celular.matches)return;ligado=true;liga()}
function liga(){
const prende=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));

// ---------- A noite vira manhã ----------
// t vai de 0 (22h41) a 1 (8h). Cada peça da cena diz em data-de e data-ate quando aparece (de 0 a 1000)
const noite=um('.c-noite'), cena=um('.c-cena'), pecas=todos('[data-de]',noite), hora=um('.c-hora'), regua=um('.c-trilho input'), trilho=um('.c-trilho'), pausa=um('.c-pausa');
const lua=um('.c-lua'), manha=um('.c-manha'), vagas=todos('.c-vagas li[data-de]'), titulo=um('.c-amanha b');
let t=0, alvo=0, sozinho=false, arrasta=null, quadro=0, antes=0, naTela=true;
const pula=()=>{if(parado.matches)return;lua.classList.remove('pula');void lua.offsetWidth;lua.classList.add('pula')};
function pinta(){
 noite.style.setProperty('--t',t.toFixed(4));
 const k=t*1000, min=Math.round((22*60+41+t*559)/1)%1440, h=String(Math.floor(min/60)).padStart(2,'0'), m=String(min%60).padStart(2,'0');
 hora.textContent=h+':'+m;const dia='Sua agenda de '+(min>720?'amanhã':'hoje');if(titulo.textContent!==dia)titulo.textContent=dia;
 for(const p of pecas){
  const on=k>=+p.dataset.de&&k<(+p.dataset.ate||2000);
  if(on===p.classList.contains('on'))continue;
  p.classList.toggle('on',on);
  if(on&&vagas.includes(p))pula();
 }
 if(k<860&&manha.classList.contains('feito'))confirma(false);
 const v=String(Math.round(k/10)*10);if(regua.value!==v)regua.value=v;
 regua.setAttribute('aria-valuetext',h+'h'+m);
}
function passo(agora){
 quadro=0;const dt=Math.min(.05,(agora-antes)/1000||.016);antes=agora;
 if(sozinho&&naTela&&!arrasta){alvo=Math.min(1,alvo+dt/12.5);if(alvo===1)anda(false)}
 t=arrasta||parado.matches?alvo:t+(alvo-t)*(1-Math.exp(-dt*13));
 if(Math.abs(alvo-t)<.0006)t=alvo;
 pinta();
 if(sozinho&&naTela||t!==alvo)pede();
}
const pede=()=>{if(!quadro){if(!antes||performance.now()-antes>80)antes=performance.now();quadro=requestAnimationFrame(passo)}};
function anda(sim){
 sozinho=sim;
 const acabou=!sim&&alvo===1;
 pausa.setAttribute('aria-label',sim?'Pausar a cena':acabou?'Ver a noite de novo':'Continuar a cena');
 um('use',pausa).setAttribute('href',sim?'#pausa':acabou?'#denovo':'#segue');
 if(sim)pede();
}
pausa.onclick=()=>{if(!sozinho&&alvo===1){alvo=t=0;pinta()}anda(!sozinho)};
function confirma(sim){
 manha.classList.toggle('feito',sim);vagas.forEach((v,i)=>setTimeout(()=>v.classList.toggle('feito',sim&&manha.classList.contains('feito')),sim&&!parado.matches?i*110:0));
 um('.c-bomdia span').textContent=sim?'Os três estão confirmados e já foram avisados no WhatsApp.':'Chegaram três pedidos.';
 if(sim)pula();
}
um('.c-sim').onclick=()=>{anda(false);confirma(true)};
// Arrastar vale em qualquer ponto da cena; o dedo leva o relógio junto, 1 para 1
const curso=()=>trilho.clientWidth-86;
new ResizeObserver(()=>trilho.style.setProperty('--w',trilho.clientWidth+'px')).observe(trilho);
cena.addEventListener('pointerdown',e=>{
 if(e.target.closest('button')||e.button)return;
 arrasta={x:e.clientX,y:e.clientY,t0:t,vai:!!e.target.closest('.c-trilho')&&e.pointerType==='mouse',hist:[[e.timeStamp,e.clientX]],trilho:!!e.target.closest('.c-trilho')};
 if(arrasta.trilho)anda(false);
});
addEventListener('pointermove',e=>{
 if(!arrasta)return;
 const dx=e.clientX-arrasta.x, dy=e.clientY-arrasta.y;
 if(!arrasta.vai){if(Math.abs(dx)<7||Math.abs(dx)<Math.abs(dy))return;arrasta.vai=true;arrasta.x=e.clientX;arrasta.t0=t;anda(false);return}
 alvo=prende(arrasta.t0+(e.clientX-arrasta.x)/curso());
 arrasta.hist.push([e.timeStamp,e.clientX]);if(arrasta.hist.length>5)arrasta.hist.shift();
 pede();
},{passive:true});
function solta(e){
 if(!arrasta)return;const a=arrasta;arrasta=null;
 if(!a.vai||Math.abs(e.clientX-a.x)<4&&a.hist.length<3){
  // Toque simples no trilho: a noite vai até ali
  if(a.trilho&&e.type==='pointerup'){const r=trilho.getBoundingClientRect();alvo=prende((e.clientX-r.left-43)/curso());pede()}
  return;
 }
 const [h0,x0]=a.hist[0], vel=(e.clientX-x0)/Math.max(16,e.timeStamp-h0);
 alvo=prende(alvo+vel*110/curso());if(alvo>.84)alvo=1;
 if(alvo===1)anda(false);pede();
}
addEventListener('pointerup',solta);addEventListener('pointercancel',solta);
regua.addEventListener('input',()=>{anda(false);alvo=regua.value/1000;pede()});
new IntersectionObserver(([e])=>{naTela=e.isIntersecting;if(naTela&&sozinho)pede()},{threshold:.25}).observe(cena);
if(parado.matches){alvo=t=1}
pinta();anda(false);
if(!parado.matches)setTimeout(()=>{if(alvo===0&&!arrasta)anda(true)},900);

// ---------- Falar com ela ----------
const fichas=todos('.c-fichas button'), msg=um('#c-msg'), manda=um('#c-manda');
fichas.forEach(f=>f.onclick=()=>{
 fichas.forEach(x=>x.setAttribute('aria-pressed',x===f));
 msg.textContent=f.textContent;manda.href='https://wa.me/551152960915?text='+encodeURIComponent(f.textContent);
 msg.classList.remove('vai');void msg.offsetWidth;msg.classList.add('vai');
 const faixa=f.parentNode;faixa.scrollTo({left:f.offsetLeft-faixa.offsetLeft-(faixa.clientWidth-f.offsetWidth)/2,behavior:parado.matches?'auto':'smooth'});
});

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

// ---------- Cartões do dia ----------
const cartoes=um('.c-cartoes'), cada=todos('li',cartoes), pontos=todos('.c-pontos i');
function mexeCartoes(){
 const passoC=cada[1].offsetLeft-cada[0].offsetLeft, onde=cartoes.scrollLeft/passoC, fim=cartoes.scrollLeft>=cartoes.scrollWidth-cartoes.clientWidth-4;
 cada.forEach((c,i)=>c.style.setProperty('--d',fim&&i===cada.length-1?0:prende(i-onde,0,1).toFixed(3)));
 const n=fim?cada.length-1:Math.round(onde);pontos.forEach((p,i)=>p.classList.toggle('on',i===n));
}
cartoes.addEventListener('scroll',mexeCartoes,{passive:true});mexeCartoes();

// ---------- Planos ----------
const seg=um('.c-seg'), abas=todos('button',seg), fila=um('.c-fila'), planos=todos('.c-plano'), testar=um('.c-barra button');
let aberto=0, largo=0, para;
const largura=()=>planos[1].offsetLeft-planos[0].offsetLeft;
function marca(n){aberto=n;abas.forEach((a,i)=>{a.setAttribute('aria-selected',i===n);a.tabIndex=i===n?0:-1});testar.dataset.plan=['Pro','Max','Start'][n];if(mostrou)planos[n].classList.add('viu')}
let mostrou=false;
function mexePlanos(){
 if(fila.clientWidth!==largo)return;
 const onde=prende(fila.scrollLeft/largura(),0,2);seg.style.setProperty('--s',onde.toFixed(3));
 const n=Math.round(onde);if(n!==aberto)marca(n);
 clearTimeout(para);para=setTimeout(()=>planos.forEach((p,i)=>p.inert=i!==aberto),140);
}
const vai=(n,suave=true)=>fila.scrollTo({left:n*largura(),behavior:suave&&!parado.matches?'smooth':'auto'});
fila.addEventListener('scroll',mexePlanos,{passive:true});
abas.forEach((a,i)=>{a.onclick=()=>vai(i);a.onkeydown=e=>{const k={ArrowRight:i+1,ArrowLeft:i+2,Home:0,End:2}[e.key];if(k===undefined)return;e.preventDefault();marca(k%3);abas[k%3].focus({preventScroll:true});vai(k%3,false)}});
new ResizeObserver(()=>{if(!fila.clientWidth||fila.clientWidth===largo)return;const n=aberto;largo=-1;setTimeout(()=>{largo=fila.clientWidth;vai(n,false);mexePlanos()},80)}).observe(fila);
new IntersectionObserver(([e],o)=>{if(e.isIntersecting){o.disconnect();mostrou=true;planos[aberto].classList.add('viu')}},{threshold:.9}).observe(um('.c-avisos'));
marca(0);

// ---------- Dúvidas ----------
const chat=um('.c-chat'), duvidas=todos('details',chat);
duvidas.forEach(d=>um('summary',d).addEventListener('click',()=>{d.classList.add('chega')}));
um('.c-mais').onclick=()=>{chat.classList.add('todas');um('.c-resto summary').focus({preventScroll:true})};

// ---------- Menu de baixo ----------
// A marca do menu anda junto com a rolagem
const barra=um('.c-barra'), links=todos('a',barra), partes=links.map(a=>um(a.getAttribute('href'))), marcaAba=um('.c-marca-aba');
let topos=[], xs=[], pedido=0;
function mede(){topos=partes.map(p=>p.getBoundingClientRect().top+scrollY);xs=links.map(a=>a.offsetLeft-6);marcaAba.style.setProperty('--lg',links[0].offsetWidth+'px');segue()}
function segue(){
 pedido=0;const y=scrollY+innerHeight*.38;let i=topos.length-1;while(i>0&&topos[i]>y)i--;
 // perto da próxima parte, a marca começa a deslizar para ela
 const falta=i<topos.length-1?prende(1-(topos[i+1]-y)/180):0, f=falta*falta*(3-2*falta);
 marcaAba.style.setProperty('--x',(xs[i]+(f?(xs[i+1]-xs[i])*f:0)).toFixed(1)+'px');
 links.forEach((a,k)=>{if(k===(f>.5?i+1:i))a.setAttribute('aria-current','true');else a.removeAttribute('aria-current')});
 cor();
}
addEventListener('scroll',()=>{if(!pedido)pedido=requestAnimationFrame(segue)},{passive:true});
new ResizeObserver(mede).observe(um('#cel'));
const rola=(el,suave)=>el.scrollIntoView({behavior:suave&&!parado.matches?'smooth':'auto',block:'start'});
todos('a[href^="#c-"]').forEach(a=>a.onclick=e=>{e.preventDefault();rola(um(a.getAttribute('href')),true)});
// A barra do navegador combina com o que está no alto da tela
const meta=um('meta[name=theme-color][media]');
function cor(){const c=scrollY<um('.c-noite').offsetHeight-40?'#07130d':'#fdfbf6';if(meta.content!==c)meta.content=c}
addEventListener('load',()=>setTimeout(cor,60));
// Endereços antigos (/#planos, /#duvidas...) abrem a parte certa do celular
const mapa={'#planos':'#c-planos','#como':'#c-como','#duvidas':'#c-duvidas','#testar':'#c-falar','#demo':'#c-inicio'};
function endereco(){const q=mapa[location.hash];if(q&&celular.matches)rola(um(q))}
addEventListener('hashchange',endereco);if(mapa[location.hash]){endereco();addEventListener('load',endereco)}
mede();
// iPhone: com um ouvinte de toque, o botão responde já no dedo
addEventListener('touchstart',()=>{},{passive:true});
}
// iPhone: só no celular em pé a página vai até a beirada, para o menu desviar da barrinha de baixo. No computador a configuração é a de sempre
const janela=um('meta[name=viewport]'), padrao=janela.content;
const beirada=()=>{const c=padrao+(celular.matches?', viewport-fit=cover':'');if(janela.content!==c)janela.content=c};
beirada();celular.addEventListener('change',beirada);
comeca();celular.addEventListener('change',comeca);
})();
