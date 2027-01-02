/* Demonstração para gravar vídeos (29/11): Supabase de mentira com um salão completo ("Studio Bela").
   Tudo fica na memória do navegador e volta ao começo ao recarregar. Nada vai para o banco.
   Telefones são de mentira (11 90000-00xx). Datas são contadas a partir de agora, então a demo serve em qualquer dia. */
(() => {
  'use strict';
  let seq = 0;
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'id-' + (++seq) + '-' + Math.random().toString(36).slice(2));
  const H = 3600e3, D = 24 * H;
  const iso = (ms) => new Date(ms).toISOString();
  const spDay = (days) => new Date(Date.now() - 3 * H + days * D).toISOString().slice(0, 10);
  const spMs = (days, hh, mm = 0) => {
    const now = new Date(Date.now() - 3 * H);
    return Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + days, hh + 3, mm);
  };
  const sp = (days, hh, mm = 0) => iso(spMs(days, hh, mm));

  const USER = { id: 'u-demo', email: 'ana@studiobela.com.br' };
  const biz = 'b-demo';
  const ana = uid(), bia = uid(), carla = uid();
  const S = {
    corte: { id: uid(), name: 'Corte feminino', price: 9000, min: 60, ret: 45, who: [ana] },
    escova: { id: uid(), name: 'Escova', price: 6000, min: 45, ret: 10, who: [ana, carla] },
    pemao: { id: uid(), name: 'Pé e mão', price: 7000, min: 90, ret: 14, who: [bia] },
    mao: { id: uid(), name: 'Mão', price: 4000, min: 45, ret: 14, who: [bia, carla] },
    gel: { id: uid(), name: 'Esmaltação em gel', price: 9000, min: 60, ret: 21, who: [bia] },
    sobr: { id: uid(), name: 'Sobrancelha', price: 4500, min: 30, ret: 21, who: [carla] },
  };
  let tel = 10;
  const C = {};
  const client = (key, name, daysAgo, extra = {}) => {
    C[key] = { id: uid(), business_id: biz, phone: '55119000000' + (tel++), name, username: null, wa_user_id: null, notes: '', birthday: null, created_at: iso(Date.now() - daysAgo * D), ...extra };
    return C[key];
  };
  [
    ['mariana', 'Mariana Alves', 120, { notes: 'Prefere a Bia. Alergia a acetona.' }], ['julia', 'Júlia Ramos', 90, { birthday: spDay(0).slice(5) }],
    ['paula', 'Paula Souza', 80], ['renata', 'Renata Dias', 70], ['larissa', 'Larissa Melo', 60], ['fernanda', 'Fernanda Rocha', 50],
    ['camila', 'Camila Santos', 100], ['patricia', 'Patrícia Nunes', 40], ['beatriz', 'Beatriz Lopes', 65], ['juliana', 'Juliana Prado', 55],
    ['sofia', 'Sofia Martins', 30], ['joana', 'Joana Lima', 110, { birthday: spDay(3).slice(5) }], ['luana', 'Luana Freitas', 25],
    ['rafaela', 'Rafaela Costa', 2], ['debora', 'Débora Lima', 1], ['vanessa', 'Vanessa Torres', 150], ['cristina', 'Cristina Alves', 160],
  ].forEach(([k, n, d, x]) => client(k, n, d, x));

  const bookings = [];
  const METHODS = ['pix', 'pix', 'cartao', 'dinheiro'];
  let mi = 0;
  const book = (days, hh, mm, svc, staff, cl, o = {}) => {
    const start = spMs(days, hh, mm), end = start + svc.min * 60e3;
    let status = o.status;
    if (!status) status = end < Date.now() ? 'done' : 'confirmed';
    const b = {
      id: uid(), business_id: biz, client_id: cl.id, service_id: svc.id, staff_id: staff, starts_at: iso(start), ends_at: iso(end),
      status, client_name: cl.name, price_cents: svc.price, note: o.note || '', created_by: o.by || 'assistant',
      created_at: o.createdAt || iso(start - 2 * D), paid_cents: null, paid_method: null, paid_at: null, extra_service_ids: null, service_label: null, presence_at: o.vem || null, deposit_cents: o.sinal || null,
    };
    if (status === 'done' && o.paid !== false) { b.paid_cents = svc.price; b.paid_method = METHODS[mi++ % METHODS.length]; b.paid_at = iso(end + 5 * 60e3); }
    bookings.push(b);
    return b;
  };

  // Hoje: dia cheio para as três (o que já passou aparece como atendido e pago).
  book(0, 9, 0, S.corte, ana, C.julia, { by: 'link' });
  book(0, 10, 30, S.escova, ana, C.paula);
  bookings.push({ id: uid(), business_id: biz, client_id: null, service_id: null, staff_id: ana, starts_at: sp(0, 12), ends_at: sp(0, 13), status: 'block', client_name: '', price_cents: null, note: 'Almoço', created_by: 'owner', created_at: sp(-5, 9) });
  book(0, 14, 0, S.corte, ana, C.renata, { by: 'assistant', createdAt: sp(-1, 23, 18) });
  book(0, 16, 0, S.escova, ana, C.larissa, { by: 'owner' });
  book(0, 9, 30, S.pemao, bia, C.debora, { createdAt: iso(Date.now() - D) });
  book(0, 11, 30, S.mao, bia, C.fernanda, { by: 'link' });
  book(0, 14, 30, S.gel, bia, C.camila, { by: 'assistant', createdAt: sp(-2, 22, 41) });
  book(0, 16, 30, S.mao, bia, C.patricia);
  book(0, 10, 0, S.sobr, carla, C.beatriz);
  book(0, 11, 0, S.mao, carla, C.sofia, { by: 'owner' });
  book(0, 15, 0, S.sobr, carla, C.juliana, { by: 'link' });
  book(0, 17, 0, S.escova, carla, C.luana);

  // Amanhã: confirmados (para "Lembrar quem vem amanhã") e pedidos novos para confirmar.
  book(1, 10, 0, S.corte, ana, C.camila, { vem: iso(Date.now() - 3600e3) });
  book(1, 9, 0, S.pemao, bia, C.joana);
  book(1, 15, 0, S.sobr, carla, C.luana, { by: 'link' });
  book(1, 14, 0, S.pemao, bia, C.mariana, { status: 'pending', by: 'assistant', createdAt: sp(-1, 23, 12) });
  book(1, 16, 0, S.corte, ana, C.rafaela, { status: 'pending', by: 'link', createdAt: sp(0, 7, 40), note: 'Primeira vez' });
  book(2, 11, 0, S.sobr, carla, C.debora, { status: 'pending', by: 'assistant', createdAt: sp(0, 6, 5) });
  // Próximos dias
  book(2, 9, 0, S.escova, ana, C.paula); book(2, 14, 0, S.gel, bia, C.fernanda); book(3, 10, 0, S.mao, bia, C.sofia);
  book(3, 15, 0, S.corte, ana, C.beatriz, { by: 'link' }); book(4, 9, 30, S.sobr, carla, C.juliana); book(5, 16, 0, S.pemao, bia, C.patricia);

  // Últimos 27 dias: atendimentos feitos (relatório, caixa, "Feito pela secretária", comissões).
  const pool = ['julia', 'paula', 'renata', 'larissa', 'fernanda', 'camila', 'patricia', 'beatriz', 'juliana', 'sofia', 'joana', 'luana', 'mariana'];
  const plan = [[ana, [S.corte, S.escova], [9, 11, 15]], [bia, [S.pemao, S.mao, S.gel], [9, 13, 16]], [carla, [S.sobr, S.mao, S.escova], [10, 14, 17]]];
  const BY = ['assistant', 'assistant', 'link', 'owner', 'assistant'];
  let k = 0;
  for (let d = -27; d <= -1; d++) {
    plan.forEach(([staff, svcs, hours], si) => {
      hours.forEach((hh, hi) => {
        if ((d + si + hi) % 4 === 0) return; // deixa alguns horários vazios
        const svc = svcs[(d + hi + 30) % svcs.length];
        const by = BY[k % BY.length];
        const night = by === 'assistant' && k % 4 === 0; // alguns pedidos chegaram de noite, com o salão fechado
        const st = k % 23 === 7 ? 'noshow' : 'done';
        book(d, hh, 0, svc, staff, C[pool[k % pool.length]], { status: st, by, createdAt: sp(d - 1, night ? 22 : Math.min(hh + 1, 17), 20) });
        k++;
      });
    });
  }
  // Quem sumiu: vieram faz tempo e não voltaram.
  book(-70, 10, 0, S.corte, ana, C.vanessa, { status: 'done' });
  book(-96, 14, 0, S.pemao, bia, C.cristina, { status: 'done' });
  // 25/12: a Mariana pede para amanhã "como da última vez", e tinha feito a mão ontem e pé e mão hoje. Nos dias perto, quem veio foi outra pessoa; a última vez dela é um pé e mão com a Bia.
  const diaDe = (x) => Math.floor((Date.parse(x.starts_at) - 3 * H) / D), perto = bookings.filter((x) => x.client_id && diaDe(x) > Math.floor((Date.now() - 3 * H) / D) - 12);
  const quantas = (c, x) => perto.reduce((n, y) => n + (y.client_id !== c.id ? 0 : diaDe(y) === diaDe(x) ? 99 : y.service_id === x.service_id && Math.abs(diaDe(y) - diaDe(x)) < 3 ? 50 : 1), 0); // nunca duas vezes no dia, nem o mesmo serviço em dias seguidos
  for (const x of perto) if (x.client_id === C.mariana.id && x.status !== 'pending') {
    const outra = pool.map((n) => C[n]).filter((c) => c !== C.mariana).sort((a, z) => quantas(a, x) - quantas(z, x))[0];
    Object.assign(x, { client_id: outra.id, client_name: outra.name });
  }

  const v1 = uid(), v2 = uid();
  // A conversa é de ontem às 23h: "amanhã" nela seria hoje, e o pedido é para amanhã. Por isso ela diz o dia da semana.
  const doPedido = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'][new Date(spMs(1, 14) - 3 * H).getUTCDay()];
  const db = {
    gifts: [],
    products: [],
    month_goals: [],
    cash_closings: [],
    special_days: [],
    sales: [],
    commission_payments: [],
    booking_log: [],
    packages: [{ id: 'pk1', business_id: biz, client_id: C.joana.id, service_id: S.pemao.id, name: '10× Pé e mão', total: 10, used_before: 3, price_cents: 56000, paid_method: 'pix', sold_at: null, expires_on: null, created_at: iso(Date.now() - 40 * D) }],
    expenses: [{ id: 'g1', business_id: biz, day: spDay(-60), what: 'Aluguel', cents: 180000, monthly: true, until: null }, { id: 'g2', business_id: biz, day: spDay(-40), what: 'Internet', cents: 9990, monthly: true, until: null }, { id: 'g3', business_id: biz, day: spDay(-3), what: 'Esmaltes e acetona', cents: 34550, monthly: false, until: null }],
    businesses: [{
      id: biz, owner_id: USER.id, name: 'Studio Bela', kind: 'salao', address: 'Rua das Palmeiras, 120 · São Paulo',
      policy: 'Tolerância de 15 minutos. Para desmarcar, avise com 24 horas de antecedência.', extra_info: 'Pix, cartão e dinheiro.',
      tone: 'acolhedora, animada e objetiva', timezone: 'America/Sao_Paulo', slot_minutes: 30, min_notice_minutes: 60, days_ahead: 30,
      auto_confirm: false, assistant_enabled: true, wa_phone_number_id: 'demo', owner_whatsapp: '5511900000001', health_business: false,
      plan: 'pro', usage_warned: null, created_at: iso(Date.now() - 60 * D), theme: 'entre', owner_name: 'Ana', logo_url: null, cover_url: null,
      booking_slug: 'studio-bela', booking_link_enabled: true, gallery: [], review_url: 'https://g.page/r/exemplo/review', pix_key: 'pix@studiobela.com.br', pix_city: 'SAO PAULO',
    }],
    staff: [
      { id: ana, business_id: biz, name: 'Ana', active: true, commission_pct: null },
      { id: bia, business_id: biz, name: 'Bia', active: true, commission_pct: 40 },
      { id: carla, business_id: biz, name: 'Carla', active: true, commission_pct: 35 },
    ],
    services: Object.values(S).map((s) => ({ id: s.id, business_id: biz, name: s.name, price_cents: s.price, duration_min: s.min, return_days: s.ret, notes: '', active: true })),
    staff_services: Object.values(S).flatMap((s) => s.who.map((w) => ({ staff_id: w, service_id: s.id }))),
    opening_hours: [0, 1, 2, 3, 4, 5, 6].map((w) => ({ business_id: biz, weekday: w, opens: '09:00:00', closes: '19:00:00' })),
    clients: Object.values(C),
    bookings,
    conversation_days: Array.from({ length: 214 }, () => ({ business_id: biz, conversation_id: uid(), day: new Date().toISOString().slice(0, 8) + '01' })),
    waitlist: [
      { id: uid(), business_id: biz, client_id: C.patricia.id, name: 'Patrícia Nunes', phone: C.patricia.phone, service_id: S.gel.id, staff_id: bia, day: spDay(1), period: 'tarde', note: 'Depois das 13h', status: 'waiting', created_at: iso(Date.now() - 2 * D) },
      { id: uid(), business_id: biz, client_id: null, name: 'Tatiane Reis', phone: '5511900000090', service_id: S.corte.id, staff_id: null, day: null, period: 'any', note: '', status: 'waiting', created_at: iso(Date.now() - 4 * D) },
    ],
    conversations: [
      { id: v1, business_id: biz, client_id: C.mariana.id, paused_until: null, needs_human: false, last_message_at: sp(-1, 23, 12) },
      { id: v2, business_id: biz, client_id: C.fernanda.id, paused_until: null, needs_human: true, last_message_at: iso(Date.now() - 6 * 60e3) },
    ],
    messages: [
      { id: uid(), business_id: biz, conversation_id: v1, author: 'client', body: `Oi! Tem horário ${doPedido} à tarde pra pé e mão?`, created_at: sp(-1, 23, 9), send_error: null },
      { id: uid(), business_id: biz, conversation_id: v1, author: 'assistant', body: `Oi, Mariana! Studio Bela aqui. ${doPedido.replace(/^./, (x) => x.toUpperCase())} tenho 14h com a Bia, como da última vez. Pode ser?`, created_at: sp(-1, 23, 10), send_error: null },
      { id: uid(), business_id: biz, conversation_id: v1, author: 'client', body: 'Pode sim!', created_at: sp(-1, 23, 11), send_error: null },
      { id: uid(), business_id: biz, conversation_id: v1, author: 'assistant', body: `Anotei: Pé e mão ${doPedido} às 14h com a Bia, R$ 70. A Ana confirma em breve 💅`, created_at: sp(-1, 23, 12), send_error: null },
      { id: uid(), business_id: biz, conversation_id: v2, author: 'client', body: 'Dá pra levar minha filha junto? Ela também quer fazer a unha.', created_at: iso(Date.now() - 8 * 60e3), send_error: null },
      { id: uid(), business_id: biz, conversation_id: v2, author: 'assistant', body: 'Essa eu deixo com a Ana, que já foi avisada. Ela te responde por aqui em breve!', created_at: iso(Date.now() - 6 * 60e3), send_error: null },
    ],
  };
  { const m = db.bookings.find((b) => b.status === 'pending' && b.created_by === 'assistant'), l = (h, who, name, what, det = {}) => ({ id: 100 - h, booking_id: m.id, business_id: biz, at: iso(Date.now() - h * 36e5), who, user_id: null, name, what, det });
    if (m) db.booking_log = [l(9, 'secretaria', '', 'marcou', { para: iso(new Date(m.starts_at).getTime() - 2 * D), com: m.staff_id }), l(5, 'equipe', 'Bia', 'mudou', { de: iso(new Date(m.starts_at).getTime() - 2 * D), para: m.starts_at }), l(2, 'equipe', 'Bia', 'servico', { de: 6000, para: m.price_cents, troca: false })]; }
  window.FAKE_DB = db;
  window.ENTRE_FAKE_PHOTO = () => {
    const c = document.createElement('canvas'); c.width = 60; c.height = 40;
    const g = c.getContext('2d'); g.fillStyle = '#eee'; g.fillRect(0, 0, 60, 40); g.fillStyle = '#000'; g.fillText('R$ 40', 5, 20);
    const bin = atob(c.toDataURL('image/png').split(',')[1]);
    return new File([Uint8Array.from(bin, (ch) => ch.charCodeAt(0))], 'tabela.png', { type: 'image/png' });
  };

  const DEFAULTS = {
    services: { notes: '', active: true, return_days: null },
    staff: { active: true, commission_pct: null },
    waitlist: { client_id: null, phone: null, service_id: null, staff_id: null, day: null, period: 'any', note: '', status: 'waiting' },
    clients: { name: '', username: null, wa_user_id: null, notes: '', birthday: null },
    bookings: { status: 'pending', client_name: '', note: '', created_by: 'owner', client_id: null, service_id: null, staff_id: null, price_cents: null, paid_cents: null, paid_method: null, paid_at: null },
  };

  class Query {
    constructor(table) { this.t = table; this.op = 'select'; this.f = []; this.ord = null; this.lim = null; this.mode = null; this.head = false; this.cols = '*'; }
    select(cols = '*', opts = {}) { if (this.op === 'select') { this.cols = cols; this.head = !!opts.head; } else { this.ret = true; this.cols = cols; } return this; }
    upsert(p, o = {}) { const c = o.onConflict, l = [].concat(p); if (c) db[this.t] = db[this.t].filter((r) => !l.some((x) => c.split(',').every((k) => x[k] === r[k]))); return this.insert(p); }
    insert(rows) { this.op = 'insert'; this.payload = Array.isArray(rows) ? rows : [rows]; return this; }
    update(p) { this.op = 'update'; this.payload = p; return this; }
    delete() { this.op = 'delete'; return this; }
    eq(c, v) { this.f.push((r) => r[c] === v); return this; }
    neq(c, v) { this.f.push((r) => r[c] !== v); return this; }
    in(c, vs) { this.f.push((r) => vs.includes(r[c])); return this; }
    gte(c, v) { this.f.push((r) => r[c] >= v); return this; }
    gt(c, v) { this.f.push((r) => r[c] > v); return this; }
    lt(c, v) { this.f.push((r) => r[c] < v); return this; }
    lte(c, v) { this.f.push((r) => r[c] <= v); return this; }
    not(c, op, v) { if (op === 'is' && v === null) this.f.push((r) => r[c] != null); return this; }
    is(c, v) { this.f.push((r) => (r[c] ?? null) === v); return this; }
    or(x) { const l = x.split(',').map((y) => y.split('.')); this.f.push((r) => l.some(([c, o, ...v]) => (o === 'is' ? (r[c] ?? null) === null : String(r[c]) === v.join('.')))); return this; } // só a.is.null,a.eq.x
    order(c, o = {}) { (this.ord ||= []).push([c, o.ascending !== false]); return this; } // a primeira manda; as outras desempatam
    limit(n) { this.lim = n; return this; }
    range(a, b) { this.ini = a; this.lim = b - a + 1; return this; }
    single() { this.mode = 'single'; return this; }
    maybeSingle() { this.mode = 'maybe'; return this; }
    then(ok, fail) { return new Promise((r) => setTimeout(r, 30)).then(() => this.run()).then(ok, fail); }
    shape(r) {
      const o = { ...r };
      if (/clients\(/.test(this.cols) && 'client_id' in r) o.clients = db.clients.find((c) => c.id === r.client_id) || null;
      return o;
    }
    run() {
      const rows = db[this.t];
      if (!rows) return { data: [], count: 0, error: null };
      const match = (r) => this.f.every((fn) => fn(r));
      let out;
      if (this.op === 'insert') {
        const agora = new Date().toISOString(); // igual ao banco: quem entra junto tem a mesma hora
        out = this.payload.map((p) => ({ id: uid(), created_at: agora, ...(DEFAULTS[this.t] || {}), ...p }));
        if (this.t === 'opening_hours' || this.t === 'staff_services') out.forEach((r) => delete r.id);
        rows.push(...out);
        if (this.t === 'sales') out.forEach((x) => { const p = db.products.find((y) => y.id === x.product_id); if (p && p.stock != null) p.stock -= x.qty || 1; }); // no banco, um gatilho
        if (!this.ret) return { data: null, error: null };
      } else if (this.op === 'update') {
        out = rows.filter(match);
        out.forEach((r) => Object.assign(r, this.payload));
        if (!this.ret) return { data: null, error: null };
      } else if (this.op === 'delete') {
        if (this.t === 'sales') rows.filter(match).forEach((x) => { const p = db.products.find((y) => y.id === x.product_id); if (p && p.stock != null) p.stock += x.qty || 1; });
        db[this.t] = rows.filter((r) => !match(r));
        return { data: null, error: null };
      } else {
        out = rows.filter(match);
      }
      if (this.ord) out = [...out].sort((a, b) => { for (const [c, asc] of this.ord) if (a[c] !== b[c]) return (a[c] > b[c] ? 1 : -1) * (asc ? 1 : -1); return 0; });
      const count = out.length;
      if (this.ini) out = out.slice(this.ini);
      if (this.lim != null) out = out.slice(0, this.lim);
      out = out.map((r) => this.shape(r));
      if (this.head) return { data: null, count, error: null };
      if (this.mode === 'single') return out.length === 1 ? { data: out[0], error: null } : { data: null, error: { message: 'esperava 1 linha, veio ' + out.length } };
      if (this.mode === 'maybe') return { data: out[0] || null, error: null };
      return { data: out, count, error: null };
    }
  }

  window.supabase = {
    createClient() {
      let session = /[?&]sair\b/.test(location.search) ? null : { user: USER };
      const subs = [];
      return {
        auth: {
          onAuthStateChange(cb) { subs.push(cb); setTimeout(() => cb('INITIAL_SESSION', session), 0); return { data: { subscription: { unsubscribe() {} } } }; },
          async getSession() { return { data: { session }, error: null }; },
          async signInWithPassword() { session = { user: USER }; subs.forEach((cb) => cb('SIGNED_IN', session)); return { error: null }; },
          async signOut() { session = null; subs.forEach((cb) => cb('SIGNED_OUT', null)); return { error: null }; },
          async updateUser() { return { data: { user: USER }, error: null }; },
          async resetPasswordForEmail() { return { data: {}, error: null }; },
        },
        from: (t) => new Query(t),
        rpc: async (name, a) => {
          if (name === 'meu_uso') { // a conta do banco (decisoes-01-01.sql), resumida
            const n = db.businesses[0], teste = n.billing_status === 'trial' && new Date(n.trial_ends_at) > new Date(), limit = teste ? 100 : { start: 100, pro: 250, max: 500 }[n.plan] || 250, used = db.conversation_days.length, livre = !n.billing_status || n.billing_status === 'free';
            return { data: { used, limit, cap: Math.ceil(limit * 1.1), plan: n.plan, msgs: Math.round(used * 6.2), teto: n.wa_status ? null : limit * 8, packs: n.packs || 0, motivo: '', teste, desde: livre ? new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString() : n.cycle_start || new Date(new Date(n.next_charge_at || n.paid_until || n.trial_ends_at || Date.now()) - (teste ? 7 : 30) * 864e5).toISOString() }, error: null };
          }
          if (/^equipe_/.test(name)) { // igual ao banco: convite pelo e-mail
            const l = (db.acessos ||= []);
            if (name === 'equipe_lista') return { data: l.map((x) => ({ ...x })), error: null };
            if (name === 'equipe_eu') { const m = (db.business_members || [])[0] || {}; return { data: [{ nome: m.name || '', staff_id: m.staff_id || null, pct: db.staff.find((p) => p.id === m.staff_id)?.commission_pct ?? null }], error: null }; }
            if (name === 'equipe_ligar') { const v = l.find((x) => x.id === a.p_id); if (v) v.staff_id = a.p_staff; return { data: null, error: null }; }
            if (name === 'equipe_convidar') { const v = l.find((x) => x.email === a.p_email); if (v?.entrou) return { data: null, error: { message: 'Essa pessoa já tem acesso.' } }; if (v) Object.assign(v, { nome: a.p_nome, staff_id: a.p_staff }); else l.push({ id: 'cv' + l.length, nome: a.p_nome, email: a.p_email, entrou: false, staff_id: a.p_staff }); return { data: null, error: null }; }
            if (name === 'equipe_tirar') { db.acessos = l.filter((x) => x.id !== a.p_id); return { data: null, error: null }; }
            if (name === 'equipe_colegas') return { data: db.staff.map(({ commission_pct, ...x }) => x), error: null };
            return { data: [], error: null };
          }
          if (name === 'pulso') { // igual ao banco: muda quando algo da agenda ou das conversas muda
            let h = 0; const poe = (t) => { for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; };
            db.bookings.forEach((b) => poe([b.id, b.status, b.starts_at, b.staff_id, b.paid_cents, b.presence_at].join())); db.conversations.forEach((c) => poe([c.id, c.last_message_at, c.needs_human].join())); poe([db.waitlist.length, (db.sales || []).length, (db.gifts || []).length].join());
            return { data: String(h), error: null };
          }
          if (name === 'usar_vale') { // mesma regra do banco (vale-presente.sql)
            const b = db.bookings.find((x) => x.id === a.p_horario), g = db.gifts.find((x) => x.code === String(a.p_codigo || '').toUpperCase().replace(/[^A-Z0-9]/g, '')), no = (message) => ({ data: null, error: { message } });
            if (!b.price_cents) return no('Ponha o valor do serviço primeiro, em "Mudar serviço ou valor".'); if (!g) return no('Não achei vale com esse código.');
            const pago = b.paid_at ? b.paid_cents || 0 : 0, falta = b.price_cents - pago, usado = db.bookings.filter((x) => x.gift_id === g.id && x.status !== 'cancelled').reduce((s, x) => s + (x.part1_method === 'vale' ? x.part1_cents : 0) + (x.paid_method === 'vale' ? x.paid_cents - (x.part1_cents || 0) : 0), 0), saldo = g.cents - usado, usa = Math.min(saldo, falta);
            if (falta <= 0) return no('Esse horário já está pago.'); if (saldo <= 0) return no('Esse vale já foi todo usado.'); if (pago && (usa < falta || b.part1_at)) return no('Esse horário já tem um pagamento, e o vale não cobre todo o resto. Use o vale em outro atendimento.');
            if (!a.p_ver) Object.assign(b, { gift_id: g.id, part1_cents: pago ? b.paid_cents : null, part1_method: pago ? b.paid_method : null, part1_at: pago ? b.paid_at : null, paid_cents: pago + usa, paid_method: 'vale', paid_at: new Date().toISOString(), deposit_cents: !pago && usa < falta ? usa : b.deposit_cents });
            return { data: { codigo: g.code, valor: g.cents, saldo, usa, falta: falta - usa, sobra: saldo - usa, de: g.de, para: g.para, vence: g.expires_on }, error: null };
          }
          if (name === 'juntar_clientes') { // igual ao banco: tudo passa para a ficha que fica
            const f = db.clients.find((c) => c.id === a.p_fica), s = db.clients.find((c) => c.id === a.p_some), cf = db.conversations.find((c) => c.client_id === f.id), cs = db.conversations.find((c) => c.client_id === s.id);
            for (const t of ['bookings', 'waitlist', 'packages']) (db[t] || []).forEach((r) => { if (r.client_id === s.id) r.client_id = f.id; });
            if (cs && !cf) cs.client_id = f.id; else if (cs) { db.messages.forEach((m) => { if (m.conversation_id === cs.id) m.conversation_id = cf.id; }); db.conversations = db.conversations.filter((c) => c !== cs); }
            const outro = f.phone && s.phone && f.phone !== s.phone ? 'Outro WhatsApp: ' + s.phone.replace(/^55/, '') : '';
            Object.assign(f, { phone: f.phone || s.phone, username: f.username || s.username, name: f.name || s.name, birthday: f.birthday || s.birthday, notes: [f.notes, s.notes, outro].filter(Boolean).join('\n') });
            db.clients = db.clients.filter((c) => c !== s); return { data: null, error: null };
          }
          if (name === 'apagar_cliente') {
            db.bookings.filter((b) => b.client_id === a.p_cliente).forEach((b) => Object.assign(b, { client_id: null, client_name: 'Cliente apagado', note: '' }));
            for (const t of ['clients', 'conversations', 'waitlist']) db[t] = db[t].filter((r) => (t === 'clients' ? r.id : r.client_id) !== a.p_cliente);
          }
          return { data: null, error: null };
        },
        storage: {
          from() {
            return {
              async upload(path, file) { (window.FAKE_FILES ||= {})[path] = URL.createObjectURL(file); return { data: { path }, error: null }; },
              getPublicUrl(path) { return { data: { publicUrl: (window.FAKE_FILES || {})[path] || '' } }; },
              async remove() { return { data: [], error: null }; },
            };
          },
        },
        functions: {
          async invoke(name, { body } = {}) {
            if (name === 'ler-tabela') {
              await new Promise((r) => setTimeout(r, 700));
              return { data: { aviso: '', servicos: [
                { nome: 'Corte feminino', preco: 90, duracao_min: 60, obs: '' }, { nome: 'Escova', preco: 60, duracao_min: 45, obs: '' },
                { nome: 'Pé e mão', preco: 70, duracao_min: 90, obs: '' }, { nome: 'Sobrancelha', preco: 45, duracao_min: 30, obs: '' },
              ] }, error: null };
            }
            if (body && body.foto) return { data: { tipo: 'image/png', dados: window.FOTO_DE_EXEMPLO || 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==' }, error: null };
            if (body && body.agendamento_id) {
              const b = db.bookings.find((x) => x.id === body.agendamento_id);
              if (b && body.status) b.status = body.status;
              return { data: { ok: true, avisada: true }, error: null };
            }
            const conv = body && db.conversations.find((c) => c.id === body.conversa_id);
            if (conv) {
              db.messages.push({ id: uid(), business_id: biz, conversation_id: conv.id, author: 'owner', body: body.texto, created_at: new Date().toISOString(), send_error: null });
              conv.paused_until = new Date(Date.now() + 12 * H).toISOString();
              conv.needs_human = false;
            }
            return { data: { ok: true }, error: null };
          },
        },
      };
    },
  };
})();
