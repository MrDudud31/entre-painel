'use strict';
const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)];
const types=[
 ['Studio Bela','escova','uma escova','SB'],
 ['Barbearia Central','corte','um corte','BC'],
 ['Espaço Bia','manicure','manicure','EB']
];
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
let automatic=false,observer;
function whenVisible(next){
 observer?.disconnect();
 observer=new IntersectionObserver(([entry])=>{
  if(!automatic||!entry.isIntersecting||entry.intersectionRatio<0.38)return;
  observer.disconnect();
  timer=setTimeout(next,2300);
 },{threshold:[0,.38]});
 observer.observe($('.agenda'));
}
function stop(){
 automatic=false;observer?.disconnect();clearTimeout(timer);$('#pause').hidden=true;
}
function service(){return profile?.mode===mode&&profile.service||types[mode][1]}
let mode=0, chosen='', stage='',timer,profile;
const tomorrow=new Date();tomorrow.setDate(tomorrow.getDate()+1);
$('#date').textContent='Amanhã, '+tomorrow.toLocaleDateString('pt-BR',{day:'numeric',month:'long'});
function button(parent,label,callback){
 const btn=document.createElement('button');btn.textContent=label;
 btn.onclick=e=>{stop();callback();if(e.detail===0&&!btn.isConnected)($('#slots button')||$('#choices button')||$('#replay')).focus({preventScroll:true})};
 parent.append(btn);
}
function message(text,outgoing=false){
 const el=document.createElement('div');
 el.className=outgoing?'msg sent':'msg';el.textContent=text;
 const time=document.createElement('small');time.textContent='14:0'+(2+$('#talk').children.length)+(outgoing?' ✓✓':'');el.append(time);
 $('#talk').append(el);
}
function slots(){
 const box=$('#slots');box.replaceChildren();
 for(const hour of ['09h','10h','13h','15h']){
  const row=document.createElement('div'),detail=document.createElement('div');
  row.className='slot';row.append(hour,detail);
  if(hour===chosen){
   row.classList.add(stage);
   detail.textContent='Lívia · '+service();
   const state=document.createElement('small');state.textContent=stage==='pending'?'Novo pedido':'Confirmado';
   detail.append(state);
   if(stage==='pending'){
    button(detail,'Confirmar',()=>selectTime(chosen,'booked'));
    button(detail,'Outro horário',()=>reset(true));
   }
  }else if(hour==='09h'||hour==='13h'){
   detail.textContent=(hour==='09h'?'Dani':'Alex')+' · '+service();
  }else{detail.textContent='Horário livre';row.classList.add('free')}
  box.append(row);
 }
}
function selectTime(h,status){
 clearTimeout(timer);chosen=h;stage=status;
 $('#talk').replaceChildren();$('#choices').replaceChildren();
 message('Tenho às 10h e às 15h. Qual fica melhor pra você?',true);
 message('Pode ser às '+h+'! Aqui é a Lívia.');
 message(status==='pending'?'Lívia, enviei seu pedido de '+service()+' para amanhã às '+h+'. Só falta a confirmação.':'Tudo certo, Lívia! Seu horário de amanhã às '+h+' está confirmado.',true);
 if(status==='pending')button($('#choices'),'Trocar horário',()=>reset(true));
 else{
  button($('#choices'),'Remarcar',()=>reset(true));
  button($('#choices'),'Cancelar horário',()=>{
   chosen='';stage='';slots();$('#talk').replaceChildren();$('#choices').replaceChildren();
   message('Preciso cancelar, por favor.');message('Pronto, Lívia. Seu horário foi cancelado.',true);
   button($('#choices'),'Marcar de novo',()=>reset(true));
  });
 }
 slots();$('.sync').classList.remove('go');void $('.sync').offsetWidth;$('.sync').classList.add('go');
 if(!automatic&&innerWidth<=760&&status==='pending')$('.agenda').scrollIntoView({block:'nearest'});
}
function reset(immediate=false){
 observer?.disconnect();automatic=!immediate&&!reduce.matches;
 $('#pause').hidden=!automatic;
 clearTimeout(timer);chosen='';stage='';
 const t=types[mode];$('#shop').textContent=profile?.mode===mode?profile.name:t[0];$('.avatar').textContent=profile?.mode===mode?profile.name.substring(0,2).toUpperCase():t[3];
 all('.modes button').forEach((b,i)=>b.setAttribute('aria-pressed',i===mode));
 $('#talk').replaceChildren();$('#choices').replaceChildren();slots();
 message('Oi! Tem horário pra '+(profile?.mode===mode&&profile.service||t[2])+' amanhã?');
 $('#presence').textContent='digitando…';
 const respond=()=>{
  message('Oi! Tenho às 10h e às 15h. Qual fica melhor pra você?',true);
  $('#presence').textContent='online';
  const hint=document.createElement('span');hint.textContent='Escolha um horário';$('#choices').append(hint);
  if(automatic)whenVisible(()=>{
   selectTime('10h','pending');
   timer=setTimeout(()=>{selectTime('10h','booked');stop()},3300);
  });
  for(const h of ['10h','15h'])button($('#choices'),h,()=>selectTime(h,'pending'));
 };
 if(immediate||reduce.matches)respond();else timer=setTimeout(respond,1100);
}
all('.modes button').forEach((btn,i)=>btn.onclick=()=>{mode=i;reset(true)});
$('#replay').onclick=()=>reset();
$('#previewReset').onclick=()=>{localStorage.removeItem(key);location.reload()};
$('#pause').onclick=()=>{if(!$('#choices button'))reset(true);stop()};
$('.pair').addEventListener('focusin',()=>{if(automatic)stop()});
$('.try').onclick=()=>reset(true);
reduce.addEventListener('change',()=>reset(true));
const clips=[['video-barbeiro.mp4','barba'],['v4/unhas.mp4','unhas'],['v4/studio.mp4','studio']];
all('#clips button').forEach((b,i)=>b.onclick=()=>{
 const player=$('#movie');
 all('#clips button').forEach(btn=>btn.setAttribute('aria-pressed',btn===b));
 player.src=clips[i][0];player.poster='v4/'+clips[i][1]+'.jpg';
 player.setAttribute('aria-label',b.textContent);
 player.play().catch(()=>{});
 if(innerWidth<=760)player.scrollIntoView({block:'nearest'});
});
all('video').forEach(v=>v.onplay=()=>all('video').filter(x=>x!==v).forEach(x=>x.pause()));
// Somente após o servidor provisionar a avaliação e a rota /app/ estar publicada.
const active=location.origin==='https://useentre.com.br' && window.ENTRE_SIGNUP_READY===true;
const dialog=$('dialog'), form=$('form'),f=form.elements,send=$('#send'),result=$('#result');
const key='entre-preview-v4';
function loadTrial(){
 try{const p=JSON.parse(localStorage.getItem(key));if(p?.end>Date.now()&&typeof p.name==='string'&&types[p.mode])return p}catch{}
 return null;
}
function paintTrial(){
 profile=active?null:loadTrial();
 if(profile){
  mode=profile.mode;$('#previewReset').hidden=false;
  $('.hint').textContent='Prévia local de '+profile.name+' · '+Math.ceil((profile.end-Date.now())/86400000)+' dia(s) restantes · Dados de demonstração';
  all('[data-plan]').forEach(b=>b.textContent='Abrir meu teste');
 }
 reset();
}
paintTrial();
$('#local').hidden=active;$('#live').hidden=!active;
f.loja.required=!active;f.email.required=f.senha.required=active;
if(!active)send.textContent='Criar perfil de teste local';
let plan;
all('[data-plan]').forEach(b=>b.onclick=()=>{
 if(profile&&!loadTrial()){location.reload();return}
 if(profile&&loadTrial()){mode=profile.mode;reset(true);$('#demo').scrollIntoView();return}
 if(!$('#choices button'))reset(true);stop();plan=b.dataset.plan;
 $('#plan').textContent=(plan?'Plano '+plan+' · ':'')+'7 dias grátis, sem fidelidade.';
 result.textContent='';dialog.showModal();
});
$('.close').onclick=()=>dialog.close();
let client,sentTo='';
// Conta criada: troca o formulário por um aviso grande. Só o texto embaixo parecia erro (21/12).
function showSent(email){
 sentTo=email||'';$('#sentTo').textContent=sentTo;
 $('#title').textContent=sentTo?'Conta criada. Falta confirmar seu e-mail':'Crie sua conta';
 form.hidden=$('#plan').hidden=!!sentTo;$('#sent').hidden=!sentTo;
 result.textContent='';if(sentTo)$('#title').focus();
}
$('#other').onclick=()=>{showSent('');f.email.focus()};
$('#again').onclick=async e=>{
 const btn=e.currentTarget;btn.disabled=true;result.textContent='Mandando…';
 const {error}=await client.auth.resend({type:'signup',email:sentTo,options:{emailRedirectTo:location.origin+'/app/'}}).catch(error=>({error}));
 result.textContent=!error?'Mandamos de novo. Olhe também a caixa de spam.':error.status===429?'Espere um minuto para pedir outro e-mail.':'Não conseguimos mandar agora. Tente de novo em instantes.';
 btn.disabled=false;
};
dialog.onclose=()=>{form.reset();showSent('')};
function loadScript(src){
 return new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=src;s.onload=resolve;s.onerror=reject;document.head.append(s)});
}
form.onsubmit=async e=>{
 e.preventDefault();if(send.disabled)return;
 if(!active){
  const name=f.loja.value.trim();
  if(!name){result.textContent='Informe o nome do negócio.';f.loja.focus();return}
  try{
   localStorage.setItem(key,JSON.stringify({name,service:f.servico.value.trim(),mode:f.ramo.selectedIndex,end:Date.now()+7*86400000}));
   paintTrial();reset(true);dialog.close();$('#demo').scrollIntoView();
  }catch{result.textContent='Este navegador não permitiu salvar o perfil local.'}
  return;
 }
 send.disabled=true;result.textContent='Criando sua conta…';
 try{
  if(!window.ENTRE_CONFIG)await loadScript('/config.js');
  if(!window.supabase)await loadScript('/pecas/supabase-2.49.4.js');
  const {url,key}=window.ENTRE_CONFIG;
  client??=window.supabase.createClient(url,key);
  const email=f.email.value.trim();
  const {data,error}=await client.auth.signUp({email,password:f.senha.value,options:{emailRedirectTo:location.origin+'/app/',data:{requested_plan:plan.toLowerCase()||null,termos_de:'2026-12-30',privacidade_de:'2026-12-30',aceitou_em:new Date().toISOString(),...origem()}}});
  if(error)throw error;
  f.senha.value='';
  if(data.session){location.assign('/app/');return}
  // E-mail que já tem conta: o Supabase responde sem erro, mas com identities vazio.
  if(data.user?.identities?.length===0){result.textContent='Esse e-mail já tem conta no Entre. Toque em "Já tenho conta" para entrar.';return}
  form.reset();showSent(email);
 }catch(err){result.textContent=err?.code==='weak_password'?'A senha precisa ter letra maiúscula, letra minúscula e número. Crie outra e tente de novo.':err?.status===429||/rate limit|security purposes|too many/i.test(err?.message)?'Foram muitas tentativas seguidas. O que você escreveu continua aqui: espere alguns minutos e toque de novo.':navigator.onLine===false||err?.type==='error'||/fetch|networkerror|load failed/i.test(err?.message)?'Sem internet. O que você escreveu continua aqui: tente de novo.':'Não conseguimos concluir o cadastro. Confira os dados ou tente entrar pelo app.'}
 finally{send.disabled=false}
};
// 28/12: de qual anúncio a pessoa veio, para gravar junto do cadastro. Sem cookie e sem avisar ninguém de fora: fica só na aba aberta. Só o que o próprio endereço do anúncio traz.
function origem(){
 const o={},q=new URLSearchParams(location.search);for(const c of ['utm_source','utm_campaign','utm_term','utm_content','gclid']){const v=q.get(c);if(v)o[c]=v.slice(0,200)}
 try{if(Object.keys(o).length)sessionStorage.setItem('entre-origem',JSON.stringify(o));else return JSON.parse(sessionStorage.getItem('entre-origem'))||{}}catch{/* navegador sem armazenamento: vale o endereço */}
 return o;
}
origem();
