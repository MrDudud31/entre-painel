// Endereço e chave PÚBLICA do Supabase (projeto "Entre").
// A chave publishable pode ficar no navegador: quem protege os dados são as regras (RLS) do banco.
// Nunca coloque aqui a chave "service_role" / "secret".
window.ENTRE_CONFIG = {
  url: 'https://tvumbtuqctziivvfmbvg.supabase.co',
  key: 'sb_publishable_ITJ4goTDVp2dG8igHN_dSw_Gb9GhQ05',
  // Chave PÚBLICA das notificações no celular (17/12). Vazia = notificação desligada; a privada fica só nos segredos do Supabase.
  vapid: 'BJLRF7n3OTViAMvXZ3ui6NTG82VwBxtqGxeL7xhT8rEh2dckgOyJosvdmmc9AG8CNkj-SxWtgdlFLG3oIw5RPz4',
};
