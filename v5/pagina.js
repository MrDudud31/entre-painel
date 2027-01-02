'use strict';
// Partes novas da V5. A demonstração do topo e o cadastro continuam em v4/entre.js, sem alteração.
(()=>{
const um=s=>document.querySelector(s), todos=(s,p=document)=>[...p.querySelectorAll(s)];
const parado=matchMedia('(prefers-reduced-motion: reduce)'), celular=matchMedia('(max-width:760px)');
const temOlho='IntersectionObserver' in window;
const reais=n=>'R$\u00a0'+n.toLocaleString('pt-BR');

// ---------- Tela inicial ----------
// Balão "digitando" no celular do topo
const presenca=um('#presence'), conversa=um('#talk'), vagas=um('#slots');
const digita=()=>conversa.classList.toggle('digitando',presenca.textContent!=='online');
new MutationObserver(digita).observe(presenca,{childList:true,characterData:true,subtree:true});
digita();

// A frase grande acompanha a demonstração: chama, responde, entra na agenda, confirmado
const trio=todos('.trio li');
function marcaTrio(){
 const n=vagas.querySelector('.booked')?4:vagas.querySelector('.pending')?3:conversa.querySelectorAll('.msg').length>1?2:1;
 trio.forEach((li,i)=>li.classList.toggle('agora',i===n-1));
}
const olhaDemo=new MutationObserver(marcaTrio);
olhaDemo.observe(conversa,{childList:true});olhaDemo.observe(vagas,{childList:true});
marcaTrio();

// Leitor de tela: a demonstração não interrompe a leitura; só anuncia depois que a pessoa mexe nela
const anuncia=()=>conversa.setAttribute('aria-live','polite');
['pointerdown','keydown'].forEach(t=>um('.pair').addEventListener(t,anuncia,{once:true}));

// Celular com animação desligada: mostra a cena do topo já no final, com o horário confirmado
function cenaPronta(){
 if(!parado.matches||!celular.matches||vagas.querySelector('.booked'))return;
 const agenda=um('.agenda');agenda.scrollIntoView=()=>{};
 um('#choices button')?.click();um('.slot.pending button')?.click();
 delete agenda.scrollIntoView;
}
cenaPronta();celular.addEventListener('change',cenaPronta);

// Celular: a barra do navegador combina com a foto enquanto ela está na tela
if(temOlho)new IntersectionObserver(([e])=>{um('meta[name=theme-color][media]').content=e.isIntersecting?'#07130d':'#fdfbf6'}).observe(um('.foto'));

// Celular: a barra do Pro aparece depois da tela inicial e some onde já existe um botão de plano à vista
if(temOlho){
 const aVista=new Set(), barra=um('.fixa');
 const vigiaBarra=new IntersectionObserver(l=>{l.forEach(e=>aVista[e.isIntersecting?'add':'delete'](e.target));barra.classList.toggle('sobe',aVista.size===0)});
 ['.introMain','.fichario','.max','.menores','#quiz','.end','footer'].forEach(s=>vigiaBarra.observe(um(s)));
}

// ---------- Vídeo ----------
// data-t: segundo em que cada parte começa. data-pula="de,até de,até": trechos que não aparecem
const filme=um('#filme'), partes=todos('.partes button'), tocar=um('.tocar'), dor=um('.dor');
const pulos=(filme.dataset.pula||'').split(' ').map(p=>p.split(',').map(Number));
function confereVideo(){
 const t=filme.currentTime, pulo=pulos.find(([de,ate])=>t>=de&&t<ate-.02);
 if(pulo){filme.currentTime=pulo[1];return}
 let atual=0;partes.forEach((b,i)=>{if(t>=+b.dataset.t-.05)atual=i});
 partes.forEach((b,i)=>b.classList.toggle('agora',i===atual));
}
(function acompanha(){
 if(!filme.paused)confereVideo();
 if(!filme.paused||filme.dataset.viu)requestAnimationFrame(acompanha);
 else filme.addEventListener('play',()=>{filme.dataset.viu=1;tocar.hidden=true;acompanha()},{once:true});
})();
filme.addEventListener('seeking',confereVideo);
const poeCapa=()=>{if(!filme.poster)filme.poster=filme.dataset.capa};
// Antes de tocar aparecem só a capa e o botão; os controles entram junto com o vídeo
filme.controls=false;
const tocaDe=t=>{poeCapa();filme.controls=true;filme.currentTime=t;filme.play().catch(()=>{})};
filme.addEventListener('click',()=>{if(!filme.controls)tocaDe(0)});
tocar.onclick=()=>{tocaDe(0);filme.focus()};
partes.forEach(b=>b.onclick=()=>tocaDe(+b.dataset.t));
// A capa só é baixada quando o vídeo está chegando na tela
if(temOlho)new IntersectionObserver(([e],eu)=>{if(e.isIntersecting){poeCapa();eu.disconnect()}},{rootMargin:'500px'}).observe(dor);else poeCapa();

// Celular: o vídeo abre por cima da página e devolve o foco ao fechar
const verVideo=um('.verVideo'), atras=[um('header'),um('footer'),um('.fixa'),...todos('main>section')].filter(e=>e!==dor);
function video(abre){
 document.body.classList.toggle('vendo',abre);atras.forEach(e=>e.inert=abre);
 if(abre){tocaDe(0);um('.fechaVideo').focus()}else{filme.pause();verVideo.focus({preventScroll:true})}
}
const vendo=()=>document.body.classList.contains('vendo');
verVideo.onclick=()=>video(true);um('.fechaVideo').onclick=()=>video(false);
addEventListener('keydown',e=>{if(e.key==='Escape'&&vendo())video(false)});
celular.addEventListener('change',()=>{if(!celular.matches&&vendo())video(false)});

// ---------- Cenas que tocam uma vez, quando aparecem ----------
function conta(dd){
 const fim=+dd.dataset.conta, antes=dd.dataset.antes||'', inicio=performance.now(), vez=dd.vez=(dd.vez||0)+1;
 (function passo(agora){
  if(dd.vez!==vez)return;
  const p=Math.min(1,Math.max(0,(agora-inicio)/900));
  dd.textContent=antes+Math.round(fim*(1-(1-p)**3)).toLocaleString('pt-BR');
  if(p<1)requestAnimationFrame(passo);
 })(inicio);
}
function toca(cena){
 cena.classList.add('on');
 if(!parado.matches)todos('[data-conta]',cena).forEach(conta);
}
// Número de teste: cada dígito vira uma peça para "discar" (o texto para leitor de tela fica à parte)
const disca=um('.disca');
disca.replaceChildren(...[...disca.textContent].map((c,i)=>{const s=document.createElement('span');s.textContent=c;s.style.setProperty('--n',i);return s}));

if(temOlho&&!parado.matches){
 document.documentElement.classList.add('anima');
 const olho=new IntersectionObserver(lista=>lista.forEach(e=>{
  if(!e.isIntersecting)return;
  olho.unobserve(e.target);toca(e.target);
 }),{rootMargin:'0px 0px -28% 0px'});
 todos('[data-cena]').forEach(c=>olho.observe(c));
 // O celular recebe uma versão mais leve: só as cenas, sem os títulos e listas entrando em sequência
 if(!celular.matches){
  // Títulos: as palavras sobem uma a uma (o texto continua inteiro para leitor de tela e busca)
  todos('main h2').forEach(t=>{
   const palavras=t.textContent.split(' ');
   t.replaceChildren(...palavras.flatMap((p,i)=>{const s=document.createElement('span');s.className='palavra';s.textContent=p;s.style.setProperty('--n',i);return i?[' ',s]:[s]}));
   olho.observe(t);
  });
  // Listas: os itens entram em sequência, cada tipo do seu jeito
  [['.partes li','direita',.1],['.conta li','esquerda',.16],['.contas .grupo','estoura',.25],['.passo','esquerda',.05],['tbody tr','sobe',.05],['.faq details','sobe',.05],['.aoVivo','sobe',0],['.menu .fala','direita',0]].forEach(([sel,jeito,passo])=>{
   const itens=todos(sel);
   itens.forEach((el,i)=>{el.classList.add('vem',jeito);el.style.setProperty('--e',(i*passo).toFixed(2)+'s')});
   const vigia=new IntersectionObserver(([e])=>{if(!e.isIntersecting)return;vigia.disconnect();itens.forEach(el=>el.classList.add('veio'))},{rootMargin:'0px 0px -18% 0px'});
   vigia.observe(itens[0]);
  });
 }
 const repetir=um('.repetir'), cenas=todos('.cena');
 repetir.hidden=false;
 repetir.onclick=()=>{cenas.forEach(c=>c.classList.remove('on'));void cenas[0].offsetWidth;cenas.forEach(c=>c.classList.add('on'));um('.mesa').scrollIntoView({block:'nearest'})};
}

// ---------- Como você usa ----------
// Seis telas que passam sozinhas, como histórias. Quando a pessoa toca em algo, ela assume o controle.
const itens=todos('.passo'), telas=todos('.tela'), trechos=todos('.trechos i'), guia=um('.guia'), visor=um('.visor'), fone=um('.fone');
const volta=um('#gVolta'), vai=um('#gVai'), pausa=um('#gPausa'), contador=um('#gConta');
let passoAtual=0, sozinho=false;
function abre(n){
 passoAtual=n;
 itens.forEach((li,i)=>{li.classList.toggle('aberto',i===n);li.firstElementChild.setAttribute('aria-expanded',i===n)});
 telas.forEach((t,i)=>t.classList.toggle('on',i===n));
 trechos.forEach((t,i)=>{t.classList.toggle('feito',i<n);t.classList.toggle('agora',i===n)});
 contador.textContent=(n+1)+' de '+itens.length;
 volta.disabled=n===0;vai.disabled=n===itens.length-1;
}
function anda(liga){
 sozinho=liga;guia.classList.toggle('sozinho',liga);
 contador.setAttribute('aria-live',liga?'off':'polite');
 pausa.setAttribute('aria-label',liga?'Pausar as telas':'Voltar a passar as telas');
 pausa.querySelector('use').setAttribute('href',liga?'#pausa':'#segue');
}
const escolhe=n=>{if(n<0||n>=itens.length)return;anda(false);abre(n)};
itens.forEach((li,i)=>li.firstElementChild.onclick=()=>escolhe(i));
volta.onclick=()=>escolhe(passoAtual-1);vai.onclick=()=>escolhe(passoAtual+1);
pausa.onclick=()=>{if(!sozinho&&passoAtual===itens.length-1)abre(0);anda(!sozinho)};
um('.roteiro').addEventListener('focusin',e=>{if(e.target.matches(':focus-visible'))anda(false)});
// Quando a linha de progresso termina de encher, passa para a próxima tela
guia.addEventListener('animationend',e=>{
 if(e.animationName!=='enche'||!sozinho)return;
 if(passoAtual<itens.length-1)abre(passoAtual+1);else anda(false);
});
// No celular dá para arrastar para o lado ou tocar nas metades da tela, como nas histórias
let xInicio=null;
fone.addEventListener('pointerdown',e=>{xInicio=e.clientX});
fone.addEventListener('pointercancel',()=>{xInicio=null});
fone.addEventListener('pointerup',e=>{
 if(xInicio===null)return;
 const dx=e.clientX-xInicio, r=fone.getBoundingClientRect();xInicio=null;
 escolhe(passoAtual+(Math.abs(dx)>36?(dx<0?1:-1):e.clientX>r.left+r.width/2?1:-1));
});
um('.roteiro').classList.add('vivo');
abre(0);
if(temOlho&&!parado.matches){
 let comecou=false;pausa.hidden=false;
 new IntersectionObserver(([e])=>{
  guia.classList.toggle('espera',!e.isIntersecting);
  if(e.isIntersecting&&!comecou){comecou=true;if(passoAtual===0)anda(true)}
 },{threshold:.35}).observe(visor);
}

// ---------- Planos ----------
// A conta usa só os números que a pessoa escolhe. No celular ela é com o Pro, a aba que já vem aberta; no computador, com o Max
const cPreco=um('#cPreco'), cPerde=um('#cPerde'), total=um('#cTotal'), paga=um('#cPaga'), doPlano=um('.max1');
function calcula(){
 const [plano,mes]=celular.matches?['Pro',149]:['Max',229];
 const preco=+cPreco.value, soma=preco*cPerde.value*4, maior=Math.max(soma,mes), n=Math.ceil(mes/preco);
 um('#oPreco').textContent=reais(preco);um('#oPerde').textContent=cPerde.value;
 cPreco.setAttribute('aria-valuetext',preco+' reais');
 total.vez=(total.vez||0)+1;total.dataset.conta=soma;total.textContent=reais(soma);
 um('#cBarra').style.setProperty('--q',soma/maior);um('#cBarraMax').style.setProperty('--q',mes/maior);
 doPlano.firstChild.textContent=reais(mes);doPlano.lastChild.data=' é o mês inteiro do '+plano;
 const frase=n===1?'1 atendimento de '+reais(preco)+' já paga o '+plano+' no mês.':n+' atendimentos de '+reais(preco)+' já pagam o '+plano+' no mês.';
 if(paga.textContent!==frase)paga.textContent=frase;
}
function desliza(i,muda){
 const pinta=()=>i.style.setProperty('--p',(i.value-i.min)/(i.max-i.min)*100+'%');
 pinta();i.addEventListener('input',()=>{pinta();muda()});
 // No iPhone a bolinha só anda se o dedo cair em cima dela. Aqui vale tocar ou arrastar em qualquer ponto da linha.
 // Se o gesto era para rolar a página, o número volta ao que estava
 let x0=null, antes;
 const poe=v=>{if(v!==i.value){i.value=v;i.dispatchEvent(new Event('input'))}};
 const leva=e=>{
  const r=i.getBoundingClientRect(), passo=+i.step||1, p=Math.min(1,Math.max(0,(e.clientX-r.left-16)/(r.width-32)));
  const v=String(+i.min+Math.round(p*(i.max-i.min)/passo)*passo);
  poe(v);
 };
 i.addEventListener('pointerdown',e=>{antes=i.value;x0=e.pointerType==='touch'?e.clientX:null});
 i.addEventListener('pointermove',e=>{if(x0!==null&&Math.abs(e.clientX-x0)>6)leva(e)});
 i.addEventListener('pointerup',e=>{if(x0!==null)leva(e);x0=null});
 i.addEventListener('pointercancel',()=>{x0=null;poe(antes)});
}
[cPreco,cPerde].forEach(i=>desliza(i,calcula));
if(celular.matches)calcula();celular.addEventListener('change',calcula);

// Pro e Start: quanto dura cada plano em um mês de 30 dias, com o mesmo movimento todo dia
const cDia=um('#cDia'), folhas=todos('.folha'), cMes=um('#cMes');
folhas.forEach(f=>f.querySelector('.dias').append(...Array.from({length:30},(_,i)=>{const d=document.createElement('i');d.textContent=i+1;d.style.setProperty('--i',i+1);return d})));
um('.folhas').classList.add('pronta');
function mede(){
 const n=+cDia.value;
 um('#oDia').textContent=n;cDia.setAttribute('aria-valuetext',n+' pessoas por dia');
 // Dia em que as conversas do plano acabam, ou 0 quando duram o mês todo
 const [pro,start]=folhas.map(f=>{
  const dura=f.dataset.conversas/n, fim=dura>=30?0:Math.ceil(dura);
  todos('i',f).forEach((d,i)=>{d.classList.toggle('foi',i<Math.floor(dura));d.classList.toggle('fim',i+1===fim&&fim>dura)});
  f.classList.toggle('acaba',!!fim);f.classList.toggle('cedo',fim>0&&fim<=20);
  f.style.setProperty('--fim',fim||30);f.style.setProperty('--f',dura%1*100+'%');
  f.querySelector('.ate').textContent=fim?'Acaba no dia '+fim:'Vai até o fim do mês';
  return fim;
 });
 const com='Com '+n+' pessoas por dia, ';
 const frase=!start?com+'o Start também chega ao fim do mês. No Pro ainda sobram '+(250-30*n)+' conversas para quando o movimento crescer.'
  :!pro?com+'as conversas do Start acabam no dia '+start+'. Depois disso, gente nova fica no app esperando você responder.'
  :com+'até o Pro acaba antes, no dia '+pro+'. O Max vai até o fim do mês.';
 if(cMes.textContent!==frase)cMes.textContent=frase;
}
desliza(cDia,()=>{um('.mes').classList.add('mexido');mede()});mede();
// Planos no celular: três abas e três fichas lado a lado. Dá para tocar na aba, usar as setas do teclado ou arrastar a ficha com o dedo.
// Do tablet para cima esta parte fica escondida
const abas=todos('.aba'), fichas=abas.map(a=>um('#'+a.getAttribute('aria-controls'))), trilho=um('.fichas');
let aberta=0, parou, largo=0, girou;
// Só a ficha aberta recebe foco e leitor de tela. Espera a ficha parar, para não cortar o gesto no meio
const soltaAsOutras=()=>fichas.forEach((f,n)=>f.inert=n!==aberta);
function marcaAba(n){aberta=n;abas.forEach((a,k)=>{a.setAttribute('aria-selected',k===n);a.tabIndex=k===n?0:-1})}
// A aba sobe junto com o dedo: quanto mais perto está a ficha dela, mais alta ela fica
function acompanhaDedo(){
 const folha=trilho.clientWidth;if(!folha||folha!==largo||girou)return;
 const onde=trilho.scrollLeft/folha;
 abas.forEach((a,n)=>{
  const perto=Math.max(0,1-Math.abs(onde-n));
  a.style.transform=`translateY(${(8-perto*8).toFixed(2)}px)`;a.style.zIndex=perto>.7?2:0;a.style.setProperty('--junta',Math.max(0,(perto-.7)/.3).toFixed(2));
 });
 const n=Math.min(abas.length-1,Math.max(0,Math.round(onde)));if(n!==aberta)marcaAba(n);
 clearTimeout(parou);parou=setTimeout(soltaAsOutras,140);
}
const vaiPara=(n,desliza)=>trilho.scrollTo({left:n*trilho.clientWidth,behavior:desliza&&!parado.matches?'smooth':'auto'});
trilho.addEventListener('scroll',acompanhaDedo,{passive:true});
abas.forEach((a,i)=>{
 a.onclick=()=>vaiPara(i,true);
 a.onkeydown=e=>{
  const vai={ArrowRight:i+1,ArrowLeft:i-1,Home:0,End:abas.length-1}[e.key];
  if(vai===undefined)return;
  const n=(vai+abas.length)%abas.length;
  e.preventDefault();marcaAba(n);abas[n].focus({preventScroll:true});vaiPara(n);
 };
});
// "Ver o Max" e "Ver o Pro" trocam de ficha e voltam ao começo dela
todos('[data-ver]').forEach(b=>b.onclick=()=>{const n=abas.findIndex(a=>a.id===b.dataset.ver);vaiPara(n,true);abas[n].focus({preventScroll:true});um('.fichario').scrollIntoView()});
// O aparelho girou: a ficha aberta continua aberta. O navegador também tenta encaixar uma por conta própria, então confere de novo logo depois
new ResizeObserver(()=>{
 const agora=trilho.clientWidth;if(agora===largo)return;
 largo=agora;clearTimeout(girou);girou=0;if(!agora)return;
 vaiPara(aberta);girou=setTimeout(()=>{vaiPara(aberta);girou=0;acompanhaDedo()},140);
}).observe(trilho);
marcaAba(0);acompanhaDedo();soltaAsOutras();
// Uma vez só, depois da cena: a ficha dá um passinho para o lado e mostra que tem outra ali
if(temOlho&&!parado.matches){
 let mexeuNela=false;['pointerdown','keydown'].forEach(t=>um('.fichario').addEventListener(t,()=>{mexeuNela=true},{once:true,passive:true}));
 const convite=new IntersectionObserver(([e])=>{
  if(!e.isIntersecting)return;convite.disconnect();
  setTimeout(()=>{if(!mexeuNela&&celular.matches&&trilho.scrollLeft===0)fichas.forEach(f=>f.animate([{transform:'none',easing:'cubic-bezier(.22,1,.36,1)'},{transform:'translateX(-38px)',offset:.45,easing:'cubic-bezier(.77,0,.175,1)'},{transform:'none'}],900))},3300);
 },{threshold:.7});
 convite.observe(fichas[0].querySelector('.cenario'));
}
// No celular a conta do prejuízo vem antes dos planos. No computador ela fica onde sempre esteve
const calculadora=um('.calc'), vizinha=calculadora.nextElementSibling, perda=um('.perda');
function poeCalculadora(){
 if(celular.matches)perda.firstElementChild.append(calculadora);else vizinha.before(calculadora);
 perda.classList.toggle('com',celular.matches);
}
poeCalculadora();celular.addEventListener('change',poeCalculadora);
// iPhone: só com um ouvinte de toque na página o botão responde enquanto o dedo está nele
addEventListener('touchstart',()=>{},{passive:true});
// O nome da seção, para leitor de tela, é o título que está aparecendo
const tituloDosPlanos=()=>um('#planos').setAttribute('aria-labelledby',celular.matches?'t-planosCel':'t-planos');
tituloDosPlanos();celular.addEventListener('change',tituloDosPlanos);
const compara=um('.compara');
compara.onclick=()=>compara.setAttribute('aria-expanded',um('#tudo').classList.toggle('aberto'));
const maisDuvidas=um('.maisDuvidas');
maisDuvidas.onclick=()=>{
 const proxima=todos('.faq details').find(d=>!d.getClientRects().length);
 um('.faq').classList.add('todas');maisDuvidas.hidden=true;proxima?.firstElementChild.focus({preventScroll:true});
};

// ---------- Quiz de 3 perguntas ----------
// Não pode ser <form>: o entre.js usa o primeiro formulário da página como cadastro.
const quiz=um('#perguntas'), passos=todos('fieldset',quiz), achou=um('#achou'), voltar=um('#qVoltar'), texto=um('#qPasso');
const MENSAL={Start:79,Pro:149,Max:229}, ATE3='O Start vai só até 3 pessoas por dia. Por R$\u00a02,33 a mais por dia, o Pro vai até 8 e avisa cada pedido no seu celular.';
let atual=0;
function mostra(n,foco){
 atual=n;
 passos.forEach((f,i)=>{f.hidden=i!==n;f.classList.toggle('entra',i===n&&foco)});
 achou.hidden=n<3;achou.classList.toggle('entra',n===3);
 quiz.dataset.passo=n;
 voltar.hidden=n===0;voltar.textContent=n===3?'Refazer':'Voltar';
 texto.textContent=n<3?'Pergunta '+(n+1)+' de 3':'Pronto';
 if(!foco)return;
 if(n===3)achou.focus({preventScroll:true});
 else(passos[n].querySelector(':checked')||passos[n].querySelector('input')).focus({preventScroll:true});
}
function resultado(){
 const [volume,aviso,equipe]=passos.map(f=>f.querySelector(':checked').value).map((v,i)=>i===1?v==='sim':+v);
 const nome=equipe>3||volume===16?'Max':'Pro';
 const motivos=[];
 if(volume===16)motivos.push('dá conta de cerca de 16 pessoas por dia');
 if(aviso)motivos.push('manda notificação no celular a cada pedido');
 if(equipe>3)motivos.push('aceita quantos profissionais você tiver');
 um('#qNome').textContent=nome;um('#qPreco').textContent=reais(MENSAL[nome])+'/mês';
 um('#qPorque').textContent=nome==='Max'
  ?'O Max '+motivos.join(motivos.length===3?', ':' e ').replace(/, (?=[^,]*$)/,' e ')+'.'
  :volume===3&&equipe===1?ATE3:equipe===3?'O Pro aceita até 3 profissionais e cerca de 8 pessoas por dia'+(aviso?', e o celular avisa cada pedido.':'.'):'São 250 conversas por mês, o bastante para cerca de 8 pessoas por dia'+(aviso?', e o celular avisa cada pedido.':'.');
 // Quando o quiz indica o Pro, o Max aparece logo abaixo. Quem atende sozinho e recebe pouca gente também vê o Start
 um('#qSubir').hidden=nome==='Max';um('#qStart').hidden=nome==='Max'||volume!==3||equipe!==1;
 const ir=um('#qIr');ir.dataset.plan=nome;
 if(ir.textContent!=='Abrir meu teste')ir.textContent='Testar o '+nome;
}
quiz.classList.add('passos');
function avanca(){
 if(!passos[atual]?.querySelector(':checked'))return;
 if(atual===2)resultado();
 mostra(atual+1,true);
}
// Toque ou clique avança. No teclado, as setas só escolhem e Enter ou espaço avança.
passos.forEach(f=>{
 f.addEventListener('click',e=>{if(e.target.matches('input')&&e.detail>0)avanca()});
 f.addEventListener('keydown',e=>{
  if((e.key!=='Enter'&&e.key!==' ')||!e.target.matches('input'))return;
  e.preventDefault();e.target.checked=true;avanca();
 });
});
voltar.onclick=()=>{if(atual===3)todos('input',quiz).forEach(i=>i.checked=false);mostra(atual===3?0:atual-1,true)};
mostra(0,false);

// ---------- Cadastro ----------
// O entre.js abre a janela e envia. Aqui: plano marcado, preço depois do teste, ver a senha e campo certo em foco.
const caixa=um('dialog'), opcoes=todos('.qualPlano input'), depois=um('#depois');
function mostraPreco(){
 const p=opcoes.find(i=>i.checked).dataset.plan;
 // O teste começa no plano marcado aqui. O cartão só entra depois, no app, se a pessoa quiser assinar
 depois.textContent=p==='Max'?'Sem cartão. Com o Max, você testa tudo. Se assinar depois, são '+reais(229)+' por mês.'
  :p==='Start'?'Sem cartão. Se assinar depois, são '+reais(79)+' por mês. Por R$\u00a02,33 a mais por dia, o Pro tem 250 conversas e avisa no celular.'
  :'Sem cartão. Se assinar depois, são '+reais(MENSAL[p])+' por mês.'+(celular.matches?'':' A equipe toda no app e o resumo das 20h só entram no Max.');
}
opcoes.forEach(i=>i.addEventListener('change',mostraPreco));
// Fora de useentre.com.br não dá para criar conta: em vez do formulário, a janela leva para o site oficial
if(!um('#local').hidden)um('.agree').hidden=um('#send').hidden=true;
function marca(){
 const p=(um('#plan').textContent.match(/Plano (Max|Pro|Start)/)||[])[1];
 // Botão sem plano ("Testar 7 dias grátis"): começa pelo Max, e a pessoa pode trocar ali mesmo
 if(p)opcoes.find(i=>i.dataset.plan===p).checked=true;else opcoes[0].click();
 mostraPreco();
}
new MutationObserver(()=>{
 if(!caixa.open)return;
 marca();
 (celular.matches?um('#title'):caixa.querySelector('#live:not([hidden]) input,#local:not([hidden]) a')).focus();
}).observe(caixa,{attributes:true,attributeFilter:['open']});
const olhoSenha=um('.olho'), senha=um('input[name=senha]');
const mostraSenha=v=>{senha.type=v?'text':'password';olhoSenha.textContent=v?'Esconder':'Mostrar';olhoSenha.setAttribute('aria-label',v?'Esconder a senha':'Mostrar a senha')};
olhoSenha.onclick=()=>mostraSenha(senha.type==='password');
um('#send').addEventListener('click',()=>mostraSenha(false));
caixa.addEventListener('close',()=>mostraSenha(false));
// Cada regra da senha acende quando a pessoa cumpre. São as mesmas que o servidor cobra
const regras=todos('.regras span'), pede=[/.{10}/,/[A-Z]/,/[a-z]/,/[0-9]/];
const confereSenha=()=>regras.forEach((r,i)=>r.classList.toggle('tem',pede[i].test(senha.value)));
senha.addEventListener('input',confereSenha);
// O entre.js limpa os campos depois de criar a conta: o plano escolhido continua marcado
um('#cadastro').addEventListener('reset',()=>setTimeout(()=>{confereSenha();if(caixa.open)marca()}));
// A resposta do servidor fica embaixo do botão: erro tem outra cor, e a mensagem sempre aparece na tela
const resposta=um('#result');
new MutationObserver(()=>{
 confereSenha();
 resposta.classList.toggle('deuErro',/^(Não|Informe|Este|Esse|A senha|Espere)/.test(resposta.textContent));
 if(resposta.textContent)caixa.scrollTop=caixa.scrollHeight;
}).observe(resposta,{childList:true});
// No celular, o botão que não diz o plano ("Testar 7 dias grátis") abre o cadastro com o Pro marcado, a aba que já vem aberta. No computador continua no Max
const semPlano=todos('[data-plan=""]'), planoGeral=()=>semPlano.forEach(b=>b.dataset.plan=celular.matches?'Pro':'');
planoGeral();celular.addEventListener('change',planoGeral);
// As páginas por ramo, os guias e a ajuda mandam para /#criar-conta: o cadastro já abre. O endereço volta ao normal para não reabrir sozinho
function pedeConta(){if(location.hash!=='#criar-conta')return;history.replaceState(null,'',location.pathname+location.search);um('.introMain [data-plan]').click()}
pedeConta();addEventListener('hashchange',pedeConta);
// ---------- Velocidade ----------
// As partes de baixo são montadas aos poucos, com o aparelho livre: a primeira tela abre mais rápido
const livre=window.requestIdleCallback||(f=>setTimeout(f,150));
let mexeu=false;
['wheel','touchstart','keydown','pointerdown'].forEach(t=>addEventListener(t,()=>{mexeu=true},{once:true,passive:true}));
function monta(){
 const espera=todos('main>section,footer');
 (function uma(){
  const s=espera.shift();
  if(s){s.style.contentVisibility='visible';livre(uma)}
  else if(location.hash.length>1&&!mexeu)document.getElementById(location.hash.slice(1))?.scrollIntoView();
 })();
}
document.readyState==='complete'?livre(monta):addEventListener('load',()=>livre(monta));
})();
