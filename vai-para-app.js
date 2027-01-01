// Entre — quem chega na página inicial e na verdade quer o app vai direto para /app/ (21/12/2026, chat 4).
// A página de vendas (do Codex) carrega este arquivo PRIMEIRO no <head>, antes de qualquer outro script:
//   <script src="/vai-para-app.js"></script>
// Vai para /app/ quando:
//   • a pessoa já está logada neste aparelho (a sessão do Supabase fica no localStorage);
//   • abriu pelo ícone da tela de início (modo app);
//   • chegou por link de e-mail do login (#access_token, #type=recovery, #error) ou de cadastro (?code=);
//   • voltou do Mercado Pago (?assinatura=voltou).
// Leva junto o ?... e o #... para o login e a volta do pagamento continuarem funcionando.
// Para ver a página de vendas mesmo logado: useentre.com.br/?site
// 23/12/2026: navegadores guardaram o endereço antigo /#planos e abriam direto nos preços. Quem chega de fora começa do início.
// Os botões "Planos" da própria página não passam por aqui; os das outras páginas do site (ramos, ajuda, guias, termos) vão para os planos (01/01/2027).
if (location.hash === '#planos' && !/^https:\/\/useentre\.com\.br\/[^?#]/.test(document.referrer)) history.replaceState(null, '', location.pathname + location.search);
(function () {
  try {
    var h = location.hash || '', q = location.search || '';
    if (/(^|[?&])site(=|&|$)/.test(q)) return;
    var link = /(access_token|refresh_token|type=recovery|type=signup|type=magiclink|error_description|error=)/.test(h)
      || /(^|[?&])(code|assinatura|token_hash)=/.test(q);
    var app = window.matchMedia && (matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true);
    var logado = false;
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i);
      if (/^sb-.*-auth-token$/.test(k) && localStorage.getItem(k)) { logado = true; break; }
    }
    if (link || app || logado) location.replace('/app/' + q + h);
  } catch (e) { /* sem localStorage: fica na página de vendas */ }
})();
