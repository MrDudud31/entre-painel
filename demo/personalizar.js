/* Troca o "Studio Bela" da demonstração pelo negócio de quem vai receber o vídeo (window.PERFIL).
   Roda antes do app: pega o banco de mentira assim que o supabase-falso.js o cria. Não muda nenhum arquivo do site.
   Regra: só dados públicos do próprio negócio. Sem preço público -> preço vazio; sem duração publicada -> 60 min só
   por dentro (capturar2.js apaga a duração das telas). */
(() => {
  const P = window.PERFIL; if (!P) return;
  const cents = (r) => (r == null ? null : Math.round(r * 100));
  const reais = (c) => 'R$ ' + (c / 100).toFixed(c % 100 ? 2 : 0).replace('.', ',');
  const lower = (s) => s.charAt(0).toLowerCase() + s.slice(1);
  const H = 3600e3, D = 24 * H;
  const WD = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  const semana = (P.horario && P.horario.semana) || { 0: ['09:00', '19:00'], 1: ['09:00', '19:00'], 2: ['09:00', '19:00'], 3: ['09:00', '19:00'], 4: ['09:00', '19:00'], 5: ['09:00', '19:00'], 6: ['09:00', '19:00'] };
  const hm = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
  const spNow = new Date(Date.now() - 3 * H);
  const horaD = (P.destaque && P.destaque.hora) || 14;
  let off = 1;
  for (; off < 9; off++) { const wd = new Date(spNow.getTime() + off * D).getUTCDay(); const j = semana[wd]; if (j && hm(j[0]) <= horaD * 60 && horaD * 60 + 60 <= hm(j[1])) break; }
  const wdD = new Date(spNow.getTime() + off * D).getUTCDay();
  const quando = off === 1 ? 'amanhã' : WD[wdD];
  window.PERFIL_QUANDO = { off, quando, hora: horaD };
  let _db;
  function aplicar(db) {
    const b = db.businesses[0];
    Object.assign(b, { name: P.nome, owner_name: P.dona || '', kind: P.tipo || b.kind, health_business: /^(estetica|clinica|dentista|pet|academia|spa|terapia|outro)$/.test(P.tipo || b.kind), address: P.endereco || b.address, booking_slug: P.slug, pix_key: 'pix@' + P.slug + '.com.br' });
    const old = db.staff.slice(); const n = P.equipe.length;
    const keep = P.equipe.map((e, i) => old[i] || { id: 'st-' + i, business_id: b.id, name: '', active: true, commission_pct: null });
    keep.forEach((s, i) => { s.name = P.equipe[i].nome; s.commission_pct = i === 0 ? null : (s.commission_pct || 40); });
    const staffMap = Object.fromEntries(old.map((s, i) => [s.id, keep[i % n].id]));
    db.staff = keep;
    const staffId = (nome) => (keep.find((s) => s.name === nome) || keep[0]).id;
    const oldSv = db.services.slice(); const m = P.servicos.length;
    const newSv = P.servicos.map((x, i) => oldSv[i] || { ...oldSv[0], id: 'sv-' + i });
    newSv.forEach((s, i) => { const x = P.servicos[i]; Object.assign(s, { name: x.nome, price_cents: cents(x.preco), duration_min: x.min || 60, return_days: x.retorno || s.return_days || 30, active: true }); });
    const svMap = Object.fromEntries(oldSv.map((s, i) => [s.id, newSv[i % m].id]));
    db.services = newSv;
    db.staff_services = newSv.flatMap((s, i) => (P.servicos[i].quem && P.servicos[i].quem.length ? P.servicos[i].quem : P.equipe.map((e) => e.nome)).map((nm) => ({ staff_id: staffId(nm), service_id: s.id })));
    const svOf = (id) => newSv.find((s) => s.id === id);
    for (const bk of db.bookings) {
      if (bk.staff_id) bk.staff_id = staffMap[bk.staff_id] || bk.staff_id;
      if (bk.service_id) { bk.service_id = svMap[bk.service_id] || bk.service_id; const s = svOf(bk.service_id); // sem preço público: o serviço fica sem preço, mas o caixa de demonstração mantém valores fictícios (selo no vídeo)
        if (s.price_cents != null) { bk.price_cents = s.price_cents; if (bk.paid_cents != null) bk.paid_cents = s.price_cents; }
        bk.ends_at = new Date(new Date(bk.starts_at).getTime() + s.duration_min * 60e3).toISOString(); }
    }
    const fazem = (sid) => db.staff_services.filter((x) => x.service_id === sid).map((x) => x.staff_id);
    for (const bk of db.bookings) { if (!bk.service_id || !bk.staff_id) continue; const f = fazem(bk.service_id); if (f.length && !f.includes(bk.staff_id)) bk.staff_id = f[bk.starts_at.charCodeAt(12) % f.length]; }
    for (const w of db.waitlist) { if (w.staff_id) w.staff_id = staffMap[w.staff_id]; if (w.service_id) w.service_id = svMap[w.service_id]; if (w.staff_id && w.service_id) { const f = fazem(w.service_id); if (f.length && !f.includes(w.staff_id)) w.staff_id = f[0]; } }
    const mariana = db.clients.find((c) => c.name === 'Mariana Alves');
    const cli = P.cliente || 'Mariana Alves'; const cliNome = cli.split(' ')[0];
    if (cli !== 'Mariana Alves') { mariana.name = cli; db.bookings.filter((x) => x.client_id === mariana.id).forEach((x) => { x.client_name = cli; }); }
    const di = Math.max(0, P.servicos.findIndex((x) => x.nome === P.destaque.servico)); const dsv = newSv[di];
    const prof = P.equipe.find((e) => e.nome === P.destaque.com) || P.equipe[0];
    mariana.notes = n > 1 ? 'Prefere ' + prof.art + ' ' + prof.nome + '.' : '';
    const pend = db.bookings.find((x) => x.client_id === mariana.id && x.status === 'pending');
    if (pend) {
      const st = Date.UTC(spNow.getUTCFullYear(), spNow.getUTCMonth(), spNow.getUTCDate() + off, horaD + 3, 0);
      Object.assign(pend, { service_id: dsv.id, staff_id: staffId(prof.nome), price_cents: dsv.price_cents, starts_at: new Date(st).toISOString(), ends_at: new Date(st + dsv.duration_min * 60e3).toISOString() });
    }
    // os outros pedidos ficam depois deste, para ele ser o primeiro cartão do Início
    db.bookings.filter((x) => x.status === 'pending' && x !== pend).forEach((x, i) => { const dur = new Date(x.ends_at) - new Date(x.starts_at);
      const s2 = new Date(pend.starts_at).getTime() + (i + 1) * D + (i + 1) * H; x.starts_at = new Date(s2).toISOString(); x.ends_at = new Date(s2 + dur).toISOString(); });
    const sozinha = n === 1;
    const com = sozinha ? '' : ' com ' + prof.art + ' ' + prof.nome;
    const periodo = horaD < 12 ? 'de manhã' : 'à tarde';
    const pede = P.destaque.frase || lower(dsv.name);
    const temPreco = dsv.price_cents != null;
    const quemConf = P.dona && !sozinha ? (P.dona_art || 'a').replace(/^./, (c) => c.toUpperCase()) + ' ' + P.dona + ' confirma em breve' : (sozinha ? 'Já já te confirmo por aqui' : 'A equipe confirma em breve');
    const v1 = db.conversations[0].id, v2 = db.conversations[1].id;
    const ms = db.messages.filter((x) => x.conversation_id === v1);
    ms[0].body = 'Oi! Tem horário ' + quando + ' ' + periodo + ' pra ' + pede + '?';
    ms[1].body = 'Oi, ' + cliNome + '! ' + P.nome + ' aqui. ' + (off === 1 ? 'Amanhã' : (wdD === 6 || wdD === 0 ? 'No ' : 'Na ') + quando) + ' tenho ' + horaD + 'h' + com + '. Pode ser?';
    ms[2].body = 'Pode sim!';
    ms[3].body = 'Anotei: ' + dsv.name + ' ' + (off === 1 ? 'amanhã' : (wdD === 6 || wdD === 0 ? 'no ' : 'na ') + quando) + ' às ' + horaD + 'h' + com + (temPreco ? ', ' + reais(dsv.price_cents) + '. ' + quemConf + ' 💚' : '. Vou confirmar o valor com a equipe e já te aviso por aqui 💚');
    const m2 = db.messages.filter((x) => x.conversation_id === v2);
    m2[0].body = 'Dá pra levar minha filha junto? Ela também quer fazer.';
    m2[1].body = 'Essa eu deixo com ' + (P.dona ? (P.dona_art || 'a') + ' ' + P.dona : 'a equipe') + ', que já foi avisada. Te respondem por aqui em breve!';
    db.opening_hours = Object.entries(semana).map(([w, [a, f]]) => ({ business_id: b.id, weekday: Number(w), opens: a + ':00', closes: f + ':00' }));
    if (P.depois) P.depois(db); // o que só o ramo sabe: clientes, conversas, gastos (ramo.js)
    window.__perfilOk = true;
  }
  Object.defineProperty(window, 'FAKE_DB', { configurable: true, get: () => _db, set: (v) => { _db = v; try { aplicar(v); } catch (e) { window.erroPerfil = String(e && e.stack || e); } } });
  let _sb;
  Object.defineProperty(window, 'supabase', { configurable: true, get: () => _sb, set: (v) => {
    const orig = v.createClient;
    v.createClient = function () { const c = orig.apply(this, arguments); const inv = c.functions.invoke.bind(c.functions);
      c.functions.invoke = async (name, opt) => { if (name === 'ler-tabela') { await new Promise((r) => setTimeout(r, 700));
        return { data: { aviso: '', servicos: P.servicos.map((x) => ({ nome: x.nome, preco: x.preco, duracao_min: x.min || 60, obs: '' })) }, error: null }; }
        return inv(name, opt); }; return c; };
    _sb = v; } });
})();
