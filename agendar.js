/* Entre — página pública de agendamento (agendar.html?n=<endereço>). A cliente escolhe serviço, dia e horário
   e manda o pedido. Fala só com a função "agendar" do Supabase (nada de login). Tudo que vem do banco passa por esc(). */
(() => {
  'use strict';
  const CFG = window.ENTRE_CONFIG;
  const API = window.ENTRE_AGENDAR_API || (CFG ? CFG.url + '/functions/v1/agendar' : '');
  const SLUG = (new URLSearchParams(location.search).get('n') || location.hash.slice(1) || '').trim().toLowerCase();
  const COM = (new URLSearchParams(location.search).get('com') || '').trim().toLowerCase(); // link de uma pessoa só (24/12): nome-abc123, onde o fim é o começo do código dela
  let TOKEN = (new URLSearchParams(location.search).get('b') || '').trim(); // link secreto de um horário (ver/cancelar)
  const root = document.getElementById('ag');

  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const WD = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  const WDS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  const MS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const brl = (c) => (c == null ? 'valor sob consulta' : 'R$ ' + (c / 100).toFixed(2).replace('.', ','));
  const dur = (m) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ' ' + (m % 60) + ' min' : ''}`);
  const weekdayOf = (d) => { const [y, m, dd] = d.split('-').map(Number); return new Date(Date.UTC(y, m - 1, dd)).getUTCDay(); };
  const dayLong = (d) => `${WD[weekdayOf(d)]}, ${d.slice(8, 10)}/${d.slice(5, 7)}`;
  const LOGO = '<svg class="entre-logo" viewBox="26 16 68 70" aria-hidden="true"><path class="b" d="M30 70 V34 A14 14 0 0 1 44 20 H76 A14 14 0 0 1 90 34 V56 A14 14 0 0 1 76 70 H48 L34 82 Z"/><circle class="d" cx="47" cy="45" r="5"/><circle class="d" cx="60" cy="45" r="5"/><circle class="d" cx="73" cy="45" r="5"/></svg>';
  const initials = (n) => String(n || '?').replace(/[^\p{L}\s]/gu, '').trim().split(/\s+/).slice(0, 2).map((x) => x[0]).join('').toUpperCase() || '?';
  const local = {
    get(k) { try { return localStorage.getItem('entre.agendar.' + k) || ''; } catch { return ''; } },
    set(k, v) { try { localStorage.setItem('entre.agendar.' + k, v); } catch { /* sem armazenamento */ } },
  };

  // Visual novo do Entre (26/11): um visual só, o mesmo do app (html.v2 no style.css). Topo verde com a logo do negócio.
  document.documentElement.classList.add('v2');
  const syncThemeColor = () => $('meta[name="theme-color"]')?.setAttribute('content', getComputedStyle(document.documentElement).getPropertyValue('--hero').trim() || '#1F7A57');
  syncThemeColor();
  window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change', (e) => {
    document.documentElement.dataset.mode = e.matches ? 'dark' : 'light';
    syncThemeColor();
  });
  ['gesturestart', 'gesturechange', 'gestureend'].forEach((ev) => document.addEventListener(ev, (e) => e.preventDefault(), { passive: false }));

  function toast(msg, kind = '') {
    const t = $('#toast');
    t.textContent = msg;
    t.className = 'toast show ' + kind;
    clearTimeout(toast.t);
    toast.t = setTimeout(() => { t.className = 'toast'; }, 5000);
  }

  // Erro de programa no celular de quem está marcando: o Eduardo fica sabendo (22/12). Só o defeito, a linha e o tipo de aparelho.
  const PAGE_V = (/[?&]v=(\w+)/.exec(document.currentScript?.src || '') || [])[1] || '';
  let avisou = 0;
  function report(e) {
    try {
      if (!(e instanceof TypeError || e instanceof ReferenceError || e instanceof RangeError) || /failed to fetch|networkerror|load failed|abort/i.test(e.message) || avisou++) return;
      const linha = (/agendar\.js[^\s)]*?:(\d+):\d+/.exec(String(e.stack || '')) || [])[1], ap = /iphone|ipad/i.test(navigator.userAgent) ? 'iPhone' : /android/i.test(navigator.userAgent) ? 'Android' : 'computador';
      fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ acao: 'erro', n: SLUG, msg: String(e.message).slice(0, 300), onde: [linha && `linha ${linha}`, PAGE_V && `versão ${PAGE_V}`, ap].filter(Boolean).join(', ') }) }).catch(() => {});
    } catch { /* avisar o erro nunca pode dar outro erro */ }
  }
  window.addEventListener('error', (ev) => { if (ev.error) report(ev.error); });
  window.addEventListener('unhandledrejection', (ev) => report(ev.reason));

  async function api(params, body) {
    const url = API + '?' + new URLSearchParams(params);
    let r;
    try {
      r = body
        ? await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout?.(30e3) }) // a tela espera o envio: não pode esperar para sempre
        : await fetch(url).catch(() => new Promise((ok) => setTimeout(ok, 1200)).then(() => fetch(url))); // no 4G falha uma vez e passa: só leitura tenta de novo
    } catch { throw Object.assign(new Error('Sem internet. Confira a conexão e tente de novo.'), { status: 0 }); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(j.erro || 'Não deu certo. Tente de novo.'), { status: r.status });
    return j;
  }

  /** Enquanto um pedido está indo, a tela espera. 24/12: a pessoa voltava durante o "Enviando…", tocava em 11h, e a confirmação das 10h dizia 11h. */
  async function envia(corpo) { S.enviando = true; try { return await api(null, corpo); } finally { S.enviando = false; } }
  /** A resposta se perdeu no caminho? Lê o horário antes de dizer que não deu: muitas vezes já mudou, ou já cancelou. */
  async function jaFoi(e, como) { if (e.status) return false; try { S.mine = (await api({ n: SLUG, b: TOKEN })).agendamento; return como(S.mine); } catch { return false; } }
  // ------------------------------------------------------------------ estado
  // Uma tela por vez (26/11, pedido do Eduardo): home (o negócio) › servico › prof (se tiver mais de um) › quando › dados.
  const S = {
    info: null, step: 'home', dir: 1, svcs: [], svc: null, prof: null, dias: null, data: null, horarios: null, hora: null,
    nome: local.get('nome'), tel: local.get('tel'), obs: '', outra: false, para: '', done: null, esperaDone: false, mine: null,
  };
  // Serviços escolhidos (26/11: pode ser mais de um; "Corte + Barba" vira um horário só, com a soma do tempo e do preço,
  // feito por uma pessoa que faz todos). S.svcs = ids na ordem do toque; S.svc = os mesmos ids com vírgula (vai para a função).
  const MAX_SVCS = 4;
  const svcOf = (ids) => {
    const list = ids.map((id) => S.info.servicos.find((s) => s.id === id)).filter(Boolean);
    if (list.length < 2) return list[0] || null;
    return {
      id: ids.join(','), nome: list.map((s) => s.nome).join(' + '), obs: '',
      duracao: list.reduce((a, s) => a + s.duracao, 0),
      preco: list.every((s) => s.preco != null) ? list.reduce((a, s) => a + s.preco, 0) : null,
      profissionais: list.reduce((acc, s) => acc.filter((p) => s.profissionais.includes(p)), list[0].profissionais),
    };
  };
  const svc = () => svcOf(S.svcs);
  /** Preço e tempo desses serviços com uma pessoa (24/12: cada profissional pode ter o seu). */
  const comPessoa = (ids, p) => { const l = ids.map((id) => { const s = S.info.servicos.find((x) => x.id === id); return (s.proprios || []).find((x) => x.id === p) || s; }); return { duracao: l.reduce((a, x) => a + x.duracao, 0), preco: l.every((x) => x.preco != null) ? l.reduce((a, x) => a + x.preco, 0) : null }; };
  /** 29/12: o dono marcou "O preço varia" (o app grava esta frase no começo da observação). O link diz "a partir de", como a secretária, e nunca o valor como fechado. */
  const NOTA_VARIA = 'Preço a partir de. O valor certo a equipe confirma com você.';
  const varia = (ids) => ids.some((id) => String(S.info.servicos.find((x) => x.id === id)?.obs || '').startsWith(NOTA_VARIA));
  const semNota = (obs) => (String(obs || '').startsWith(NOTA_VARIA) ? ['o valor certo a equipe confirma', obs.slice(NOTA_VARIA.length).trim()].filter(Boolean).join(' · ') : obs || '');
  /** O que mostrar: se é igual com todo mundo, o valor; se muda, de quanto a quanto. */
  function faixa(ids, quem) {
    const l = (quem?.length ? quem : svcOf(ids).profissionais).map((p) => comPessoa(ids, p)), base = l.length ? l : [svcOf(ids)];
    const pr = base.map((x) => x.preco), d = base.map((x) => x.duracao), min = Math.min(...pr), max = Math.max(...pr), dmin = Math.min(...d), dmax = Math.max(...d), mudaPreco = pr.some((x) => x !== pr[0]), v = !pr.includes(null) && varia(ids);
    return { muda: mudaPreco || dmin !== dmax, tempo: dmin === dmax ? dur(dmin) : `${dur(dmin)} a ${dur(dmax)}`, umPreco: !mudaPreco && !v, preco: pr[0], min, varia: v,
      curto: v ? `a partir de ${priceShort(min)}` : !mudaPreco ? priceShort(pr[0]) : pr.includes(null) ? 'a combinar' : `${priceShort(min)} a ${priceShort(max).replace('R$ ', '')}`, aPartir: (mudaPreco || v) && !pr.includes(null) };
  }
  const profName = (id) => S.info.profissionais.find((p) => p.id === id)?.nome || '';
  const KIND = { salao: 'Salão de beleza', manicure: 'Unhas', barbearia: 'Barbearia', estetica: 'Estética', clinica: 'Clínica', dentista: 'Dentista', pet: 'Pet shop', academia: 'Academia e pilates', spa: 'Spa e massagem', tatuagem: 'Estúdio de tatuagem', terapia: 'Psicologia e terapia' };
  const COLORS = ['copper', 'mint', 'navy', 'green', 'sun'];
  const priceShort = (c) => (c == null ? 'a combinar' : 'R$ ' + (c % 100 ? (c / 100).toFixed(2).replace('.', ',') : String(c / 100)));
  // O passo 'Com quem?' só existe se o serviço tem mais de uma pessoa (antes de escolher: se algum serviço tem)
  const steps = () => { const s = S.svc && svc(); const two = s ? s.profissionais.length > 1 : S.info.servicos.some((x) => x.profissionais.length > 1); return ['servico', ...(two ? ['prof'] : []), 'quando', 'dados']; };

  // Som e vibração leves (o navegador só deixa tocar depois do primeiro toque; o iPhone não vibra pelo navegador)
  let actx = null;
  function beep(notes) {
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const t0 = actx.currentTime;
      notes.forEach(([f, at, len, vol = 0.05]) => {
        const o = actx.createOscillator(), g = actx.createGain();
        o.type = 'sine'; o.frequency.value = f;
        g.gain.setValueAtTime(0, t0 + at); g.gain.linearRampToValueAtTime(vol, t0 + at + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + len);
        o.connect(g).connect(actx.destination); o.start(t0 + at); o.stop(t0 + at + len + 0.05);
      });
    } catch { /* sem som */ }
  }
  const tick = () => beep([[1320, 0, 0.05, 0.022]]);
  const chime = () => beep([[880, 0, 0.5], [1175, 0.12, 0.5], [1568, 0.24, 0.8]]);
  const buzz = (p) => { try { if (navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(p); } catch { /* sem vibração */ } };

  function fatal(msg) {
    root.innerHTML = `<div class="card narrow center ag-msg"><span class="logo-badge">${LOGO}</span><p>${esc(msg)}</p>
      <button type="button" class="btn primary block" id="retry">Tentar de novo</button></div>`;
    $('#retry').onclick = () => location.reload();
  }

  async function boot() {
    if (!API) return fatal('Não consegui carregar a página. Tente de novo.');
    if (!SLUG && !TOKEN) return fatal('Este link está incompleto. Peça o link certo para o estabelecimento.');
    let erro = null;
    if (TOKEN) { // "meu horário" vem antes do negócio: vale também com o link desligado ou com outro endereço
      try {
        const r = await api({ n: SLUG, b: TOKEN });
        S.mine = r.agendamento; S.link = r.link;
        if (r.negocio) S.info = { negocio: r.negocio, servicos: [], profissionais: [] };
      } catch (e) {
        if (e.status !== 404) return fatal(e.message); // falha de momento: não dizer que o link foi desligado
        erro = e;
      }
    }
    if (!S.info) {
      try { S.info = await api({ n: SLUG }); } catch (e) {
        return e.status === 404 ? fatal('Este link de agendamento não existe ou foi desligado pelo estabelecimento.') : fatal(e.message);
      }
    }
    document.title = `Agendar · ${S.info.negocio.nome}`;
    if (S.mine) return renderMine();
    if (COM) soCom();
    if (erro) toast(erro.message, 'bad');
    render();
  }

  /** Link de uma pessoa: a página mostra só ela. Se saiu do negócio ou não faz nada, mostra todo mundo. */
  function soCom() {
    const I = S.info, fim = COM.split('-').pop(), p = fim.length >= 2 && I.profissionais.find((x) => String(x.id).toLowerCase().startsWith(fim)), dela = p ? I.servicos.filter((s) => s.profissionais.includes(p.id)) : [];
    if (!dela.length) return toast('Essa pessoa não está mais na lista. Escolha com quem marcar.', 'warn');
    S.so = p.id; S.info = { ...I, servicos: dela.map((s) => ({ ...s, profissionais: [p.id] })), profissionais: [p] };
    document.title = `Agendar com ${p.nome} · ${I.negocio.nome}`;
  }
  // ------------------------------------------------------------------ escolhas
  function go(step, dir = 1) { S.step = step; S.dir = dir; if (dir > 0) desce(); render(); window.scrollTo(0, 0); }
  // 23/12: o Voltar do celular faz o mesmo que a setinha da tela. Antes ele saía do link no meio da marcação, com tudo preenchido.
  // Cada passo à frente é uma entrada no histórico; `fundo` = quantas estão abertas, `mudas` = voltas que nós mesmos pedimos.
  let fundo = history.state?.ag || 0, mudas = 0;
  function desce() { try { history.pushState({ ag: ++fundo }, ''); } catch { fundo = 0; } }
  /** Terminou, ou voltou por conta própria: tira do histórico os passos que não valem mais. */
  function sobe(n) { n = Math.min(n, fundo); if (n > 0) { fundo -= n; mudas++; history.go(-n); } }
  window.addEventListener('popstate', (ev) => {
    if (mudas) { mudas--; return; }
    if (S.enviando) { try { history.pushState({ ag: fundo }, ''); } catch { /* fica onde está */ } return; }
    const ag = ev.state?.ag || 0, voltou = ag < fundo;
    fundo = ag;
    if (!voltou || !S.info) return; // "Avançar" do navegador: fica onde está
    const foto = $('.ag-view');
    if (foto) return foto.remove();
    if (S.mudar) return closeMove();
    if (!S.done && !S.esperaDone && !S.mine) return S.step === 'home' ? sobe(fundo) : back(); // recarregou no meio: os passos velhos do histórico saem de uma vez
  });
  window.addEventListener('online', () => $('[data-denovo]')?.click()); // a internet voltou: carrega sozinho
  function back() {
    const list = steps(), i = list.indexOf(S.step);
    if (S.step === 'espera') return go('quando', -1);
    go(i > 0 ? list[i - 1] : 'home', -1);
  }
  // Toque num serviço marca/desmarca; "Continuar" segue com os marcados.
  function toggleService(id) {
    S.svcs = S.svcs.includes(id) ? S.svcs.filter((x) => x !== id) : S.svcs.length < MAX_SVCS ? [...S.svcs, id] : S.svcs;
    render(true);
  }
  function nextFromService() {
    if (!S.svcs.length || !svc()?.profissionais.length) return;
    S.svc = S.svcs.join(','); S.prof = S.so || null; S.dias = null; S.data = null; S.horarios = null; S.hora = null;
    go(svc().profissionais.length > 1 ? 'prof' : 'quando');
    loadDays();
  }
  function pickProf(id) {
    S.prof = id || null; S.dias = null; S.data = null; S.horarios = null; S.hora = null;
    go('quando');
    loadDays();
  }
  async function loadDays() {
    const key = S.svc + '|' + S.prof; S.falhou = null;
    try {
      const r = await api({ n: SLUG, servicos: S.svc, ...(S.prof ? { prof: S.prof } : {}) });
      if (key !== S.svc + '|' + S.prof) return;
      S.dias = r.dias;
      const first = r.dias.find((d) => d.livres > 0);
      if (first) return pickDay(first.data);
    } catch (e) { if (key !== S.svc + '|' + S.prof) return; S.falhou = 'dias'; toast(e.message, 'bad'); }
    if (S.step === 'quando') render(true);
  }
  async function pickDay(d) {
    S.data = d; S.horarios = null; S.hora = null; S.falhou = null;
    if (S.step === 'quando') render(true);
    try {
      const r = await api({ n: SLUG, servicos: S.svc, data: d, ...(S.prof ? { prof: S.prof } : {}) });
      if (S.data === d) S.horarios = r.horarios;
    } catch (e) { if (S.data === d) S.falhou = 'horas'; toast(e.message, 'bad'); }
    if (S.step === 'quando' && S.data === d) render(true);
  }
  const submitBtn = (form) => $(`button[form="${form.id}"]`) || $('button[type=submit]', form);

  async function send(form) {
    const f = new FormData(form);
    S.nome = String(f.get('nome') || '').trim(); S.tel = String(f.get('tel') || '').trim(); S.obs = String(f.get('obs') || '').trim(); S.avisos = !!f.get('avisos'); S.outra = !!f.get('outra'); S.para = String(f.get('para') || '').trim();
    if (S.outra && S.para.length < 2) return toast('Escreva o nome de quem vem.', 'bad');
    if (S.nome.length < 2) return toast('Escreva seu nome.', 'bad');
    if (S.tel.replace(/\D/g, '').length < 10) return toast('Escreva seu WhatsApp com DDD.', 'bad');
    const btn = submitBtn(form);
    btn.disabled = true; btn.textContent = 'Enviando…';
    try {
      const P = { ...S, servico: svc().nome }, r = await envia({ // P = o que foi pedido; a tela de fim mostra isto, e não o que mudar depois
        n: SLUG, servicos: S.svcs, prof: S.prof, data: S.data, hora: S.hora,
        nome: S.nome, telefone: S.tel, obs: S.obs, ...(S.outra ? { para: S.para } : {}), aceita_avisos: !!f.get('avisos'), empresa_url: String(f.get('empresa_url') || ''),
      });
      local.set('nome', S.nome); local.set('tel', S.tel);
      S.done = { status: r.status, repetido: !!r.ja_existia && !r.token, servico: P.servico, com: r.resumo?.com || (P.prof ? profName(P.prof) : ''), data: P.data, hora: P.hora, preco: r.resumo?.preco != null && varia(P.svcs) ? `a partir de ${brl(r.resumo.preco)}` : r.resumo?.preco, nome: P.nome, para: P.outra ? P.para : '', token: r.token || '', sinal: r.sinal || null, inicio: r.inicio || '', fim: r.fim || '' };
      chime(); buzz([18, 60, 18]);
      sobe(fundo); // já marcou: o Voltar sai da página, e não reabre o formulário
      render(); window.scrollTo(0, 0);
    } catch (e) {
      toast(e.message, 'bad');
      btn.disabled = false; btn.textContent = S.info.negocio.confirma_sozinho ? 'Marcar horário' : 'Pedir horário';
      if (e.status === 409 && S.data) { sobe(1); go('quando', -1); pickDay(S.data); } // horário ocupado: mostra os livres de novo
    }
  }

  async function sendWait(form) {
    const f = new FormData(form);
    S.nome = String(f.get('nome') || '').trim(); S.tel = String(f.get('tel') || '').trim();
    if (S.nome.length < 2) return toast('Escreva seu nome.', 'bad');
    if (S.tel.replace(/\D/g, '').length < 10) return toast('Escreva seu WhatsApp com DDD.', 'bad');
    const btn = submitBtn(form);
    btn.disabled = true; btn.textContent = 'Enviando…';
    try {
      await envia({
        acao: 'espera', n: SLUG, servico: S.svcs[0], servicos: S.svcs, prof: S.prof, data: f.get('qualquer') ? null : S.data, periodo: String(f.get('periodo') || 'any'),
        nome: S.nome, telefone: S.tel, aceita_avisos: !!f.get('avisos'), empresa_url: String(f.get('empresa_url') || ''),
      });
      local.set('nome', S.nome); local.set('tel', S.tel);
      S.esperaDone = true; chime(); buzz([18, 60, 18]); sobe(fundo);
      render(); window.scrollTo(0, 0);
    } catch (e) {
      toast(e.message, 'bad');
      btn.disabled = false; btn.textContent = 'Entrar na lista de espera';
    }
  }

  // ------------------------------------------------------------------ desenhos
  const PIN = '<svg viewBox="0 0 24 24" class="ico" aria-hidden="true"><path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/></svg>';
  const CHAT = '<svg viewBox="0 0 24 24" class="ico" aria-hidden="true"><path d="M5 6h14v10h-9l-5 4z"/></svg>';
  const SHARE = '<svg viewBox="0 0 24 24" class="ico" aria-hidden="true"><path d="M12 15V4M8 8l4-4 4 4M6 12v7h12v-7"/></svg>';
  const BACK = '<svg viewBox="0 0 24 24" class="ico" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.6 6.9 6.9 2.6-6.9 2.6L12 21.5l-2.6-6.9L2.5 12l6.9-2.6z" fill="currentColor"/></svg>';
  const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  const COVER_ART = '<svg viewBox="0 0 390 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><circle cx="330" cy="36" r="92" fill="#26915F"/><circle cx="30" cy="196" r="74" fill="#26915F"/><circle cx="292" cy="168" r="30" fill="#F2994A"/><rect x="34" y="58" width="46" height="46" rx="15" fill="#2B3D6B" transform="rotate(-14 57 81)"/><circle cx="118" cy="34" r="12" fill="#FFD66B"/><circle cx="214" cy="128" r="7" fill="#D9EEE2" opacity=".8"/><circle cx="352" cy="128" r="6" fill="#fff" opacity=".7"/><path d="M246 44l4 10 10 4-10 4-4 10-4-10-10-4 10-4z" fill="#FFD66B"/><path d="M150 150l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#fff" opacity=".85"/></svg>';
  const logoOf = (n) => (n.logo ? `<img alt="" src="${esc(n.logo)}">` : esc(initials(n.nome)));
  /** 23/12: a internet falhou uma vez, e a tela ficava em "Procurando dias…" para sempre. A pessoa achava que não havia vaga e ia embora. */
  const buscando = (t, o) => (S.falhou === o ? `<div class="ag2-empty"><p>Não consegui carregar. Confira a sua internet.</p><button type="button" class="ag2-go" data-denovo="${o}">Tentar de novo</button></div>` : loading(t));
  const loading = (t) => `<div class="ag2-wait"><span class="ag2-dots"><i></i><i></i><i></i></span>${esc(t)}</div>`;
  const confetti = () => `<div class="ag2-burst" aria-hidden="true">${Array.from({ length: 18 }, (_, i) => `<i class="c-${COLORS[i % COLORS.length]}" style="--x:${(i * 37) % 100}%;--d:${(i % 6) * 0.08}s;--r:${(i * 47) % 360}deg"></i>`).join('')}</div>`;

  // ------------------------------------------------------------------ telas
  function viewHome() {
    const n = S.info.negocio, I = S.info;
    const precos = I.servicos.flatMap((x) => x.profissionais.map((p) => comPessoa([x.id], p).preco)).filter((p) => p != null);
    const min = precos.length ? Math.min(...precos) : null;
    return `<div class="ag2 ag2-home">
      <div class="ag2-cover${n.capa ? ' photo' : ''}">${n.capa ? '' : COVER_ART}</div>
      <section class="ag2-id">
        <span class="ag2-logo">${logoOf(n)}</span>
        ${KIND[n.tipo] ? `<span class="ag2-kind">${esc(KIND[n.tipo])}</span>` : ''}
        <h1>${esc(n.nome)}</h1>
        ${n.endereco ? `<p class="ag2-addr">${esc(n.endereco)}</p>` : ''}
        ${S.so ? `<p class="ag2-with"><span class="ag2-av c-copper">${esc(initials(profName(S.so)))}</span><span>Agenda de <b>${esc(profName(S.so))}</b><a href="?n=${encodeURIComponent(SLUG)}">Ver a equipe toda</a></span></p>` : ''}
        <div class="ag2-acts">
          ${n.endereco ? `<a class="ag2-act c-copper" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(n.endereco + ' ' + n.nome)}"><span>${PIN}</span>Como chegar</a>` : ''}
          ${n.whatsapp ? `<a class="ag2-act c-green" target="_blank" rel="noopener" href="https://wa.me/${esc(n.whatsapp)}"><span>${CHAT}</span>WhatsApp</a>` : ''}
          ${navigator.share ? `<button type="button" class="ag2-act c-navy" id="share"><span>${SHARE}</span>Enviar</button>` : ''}
        </div>
      </section>
      ${I.servicos.length ? `<div class="ag2-facts">
        <div class="ag2-fact c-mint"><b>${I.servicos.length}</b><small>${I.servicos.length > 1 ? 'serviços' : 'serviço'}</small></div>
        ${min != null ? `<div class="ag2-fact c-sun"><small>a partir de</small><b${priceShort(min).length > 7 ? ' style="font-size:17px"' : ''}>${esc(priceShort(min).replace(' ', '\u00a0'))}</b></div>` : ''}
        <div class="ag2-fact c-navy"><b>${n.confirma_sozinho ? 'Na hora' : 'WhatsApp'}</b><small>${n.confirma_sozinho ? 'o horário já fica marcado' : 'confirma por lá'}</small></div>
      </div>` : ''}
      ${(n.galeria || []).length ? `<section class="ag2-gal" aria-label="Nossos trabalhos"><h2>Nossos trabalhos</h2>
        <div class="ag2-gal-row">${n.galeria.map((u, i) => `<button type="button" class="ag2-ph" data-ph="${i}" aria-label="Ver foto ${i + 1}"><img alt="" loading="lazy" src="${esc(u)}"></button>`).join('')}</div></section>` : ''}
      ${I.servicos.length ? '<div class="ag2-dock"><button type="button" class="ag2-go" id="start">Marcar horário</button></div>'
        : '<div class="card empty ag2-none">Ainda não há serviços disponíveis para marcar por aqui. Fale com o estabelecimento pelo WhatsApp.</div>'}
    </div>`;
  }

  function flow(body, foot = '') {
    const list = steps(), i = list.indexOf(S.step), n = S.info.negocio;
    const pct = i < 0 ? 100 : Math.round(((i + 1) / list.length) * 100);
    return `<div class="ag2 ag2-flow">
      <header class="ag2-bar">
        <button type="button" class="ag2-back" id="back" aria-label="Voltar">${BACK}</button>
        <div class="ag2-prog" aria-hidden="true"><i style="width:${pct}%"></i></div>
        <span class="ag2-mini" title="${esc(n.nome)}">${logoOf(n)}</span>
      </header>
      <div class="ag2-screen">${i >= 0 ? `<p class="ag2-step">Passo ${i + 1} de ${list.length}</p>` : ''}${body}</div>
      ${foot ? `<div class="ag2-dock">${foot}</div>` : ''}
    </div>`;
  }

  function viewServico() {
    const cur = svc(), fc = cur && faixa(S.svcs);
    return flow(`<h2>O que você vai fazer?</h2><p class="ag2-lead">Pode escolher mais de um.</p><div class="ag2-svcs">
      ${S.info.servicos.map((x, i) => {
        const on = S.svcs.includes(x.id);
        // Só junta serviços que a mesma pessoa faz
        const fx = faixa([x.id]);
        const off = !on && cur && (S.svcs.length >= MAX_SVCS || !cur.profissionais.some((p) => x.profissionais.includes(p)));
        return `<button type="button" class="ag2-svc c-${COLORS[i % COLORS.length]}${on ? ' sel' : ''}${off ? ' off' : ''}" data-svc="${esc(x.id)}" aria-pressed="${on}" ${off ? 'disabled' : ''}>
        <span class="ag2-ic">${on ? CHECK : esc(initials(x.nome).slice(0, 1))}</span>
        <span class="grow"><b>${esc(x.nome)}</b><small>${off ? 'não dá para juntar com o que você escolheu' : esc(fx.tempo) + (x.obs ? ' · ' + esc(semNota(x.obs)) : '')}</small></span>
        <span class="ag2-price">${fx.aPartir ? `<small>a partir de</small>${esc(priceShort(fx.min))}` : esc(fx.curto)}</span></button>`;
      }).join('')}</div>`,
    cur ? `<button type="button" class="ag2-go" id="svcNext">Continuar · ${fc.varia ? '' : esc(fc.tempo) + ' · '}${esc(fc.curto)}</button>
      ${S.svcs.length > 1 ? `<p class="ag2-fine">${esc(cur.nome)}, tudo no mesmo horário.</p>` : ''}` : '');
  }

  function viewProf() {
    const s = svc(), fx = faixa(S.svcs), conta = (id) => { const x = comPessoa(S.svcs, id); return fx.muda ? `<small>${esc(priceShort(x.preco))} · ${esc(dur(x.duracao))}</small>` : ''; };
    return flow(`<h2>Com quem?</h2><div class="ag2-pros">
      <button type="button" class="ag2-pro c-sun${!S.prof ? ' sel' : ''}" data-prof=""><span class="ag2-av">${STAR}</span><b>Tanto faz</b><small>quem tiver horário</small>${fx.muda ? `<small>${esc(fx.curto)}</small>` : ''}</button>
      ${s.profissionais.map((id, i) => `<button type="button" class="ag2-pro c-${COLORS[i % 4]}${S.prof === id ? ' sel' : ''}" data-prof="${esc(id)}"><span class="ag2-av">${esc(initials(profName(id)))}</span><b>${esc(profName(id))}</b>${conta(id)}</button>`).join('')}
    </div>`);
  }

  /** Faixa de dias e horas livres. Usada para marcar e para mudar o horário. */
  function daysHtml(dias) {
    return `<div class="ag-days ag2-days">${dias.map((d) => `<button type="button" class="ag-day ${S.data === d.data ? 'sel' : ''}" data-day="${d.data}" ${d.livres ? '' : 'disabled'}>
          <small>${WDS[weekdayOf(d.data)]}</small><b>${Number(d.data.slice(8, 10))}</b><small>${MS[Number(d.data.slice(5, 7)) - 1]}</small></button>`).join('')}</div>`;
  }
  function hoursHtml(hs) {
    const parts = [['Madrugada', (h) => h < '06:00', 'navy'], ['Manhã', (h) => h >= '06:00' && h < '12:00', 'sun'], ['Tarde', (h) => h >= '12:00' && h < '18:00', 'copper'], ['Noite', (h) => h >= '18:00', 'navy']];
    return parts.map(([t, f, c]) => {
      const l = hs.filter((x) => f(x.hora));
      return l.length ? `<div class="ag2-period"><h3><i class="c-${c}"></i>${t}</h3><div class="ag-times">${l.map((h) => `<button type="button" class="ag-time ${S.hora === h.hora ? 'sel' : ''}" data-hora="${esc(h.hora)}">${esc(h.hora)}</button>`).join('')}</div></div>` : '';
    }).join('');
  }
  function viewQuando() {
    const dias = S.dias, hs = S.horarios;
    let body = '<h2>Quando fica bom?</h2>';
    if (!dias) body += buscando('Procurando dias com vaga…', 'dias');
    else if (!dias.some((d) => d.livres)) {
      body += `<div class="ag2-empty"><span class="ag2-av c-sun">${STAR}</span><p>Não há horários livres nos próximos dias. Entre na lista de espera: quando vagar, chamam você no WhatsApp.</p>
        <button type="button" class="ag2-go" data-wait="1">Entrar na lista de espera</button></div>`;
    } else {
      body += daysHtml(dias);
      if (S.data) {
        if (!hs) body += buscando('Carregando horários…', 'horas');
        else if (!hs.length) body += '<p class="ag2-note">Esse dia lotou. Escolha outro dia.</p>';
        else body += hoursHtml(hs);
      }
      body += '<button type="button" class="ag-waitlink" data-wait="1">Não achou um horário bom? Entre na lista de espera</button>';
    }
    return flow(body);
  }

  const ticket = (servico, com, data, hora, preco) => `<div class="ag2-ticket"><span class="ag2-tag">Seu horário</span><b>${esc(servico)}</b>
    <span class="ag2-when">${esc(dayLong(data))} às ${esc(hora)}</span>${com || preco !== undefined ? `<small>${com ? 'com ' + esc(com) : ''}${com && preco !== undefined ? ' · ' : ''}${preco !== undefined ? esc(typeof preco === 'string' ? preco : brl(preco)) : ''}</small>` : ''}</div>`;

  function viewDados() {
    const s = svc(), quem = S.prof ? [S.prof] : (S.horarios || []).find((h) => h.hora === S.hora)?.com || [], fx = faixa(S.svcs, quem), auto = S.info.negocio.confirma_sozinho, zap = S.info.negocio.tem_whatsapp !== false;
    return flow(`<h2>Quase lá!</h2>${ticket(s.nome, quem.length === 1 ? profName(quem[0]) : '', S.data, S.hora, fx.umPreco ? fx.preco : fx.varia ? `${fx.curto}. O valor certo a equipe confirma` : `${fx.curto}, conforme quem atender`)}
      <form id="agForm" class="ag2-form" novalidate>
        <label>Seu nome<input name="nome" autocomplete="name" maxlength="80" required value="${esc(S.nome)}"></label>
        <label>Seu WhatsApp (com DDD)<input name="tel" type="tel" inputmode="tel" autocomplete="tel" maxlength="20" required placeholder="(11) 91234-5678" value="${esc(S.tel)}"></label>
        <label class="switch ag2-optin"><input type="checkbox" name="outra" ${S.outra ? 'checked' : ''}><span>É para outra pessoa (filho, mãe…)</span></label>
        <label id="paraBox" ${S.outra ? '' : 'hidden'}>Nome de quem vem<input name="para" autocomplete="off" maxlength="80" value="${esc(S.para)}"></label>
        <label>Alguma observação? <span class="muted small">(opcional)</span><input name="obs" maxlength="200" value="${esc(S.obs)}"></label>
        ${zap ? `<label class="switch ag2-optin"><input type="checkbox" name="avisos" ${S.avisos ? 'checked' : ''}><span>Quero receber a confirmação e o lembrete pelo WhatsApp. <a href="privacidade.html" target="_blank" rel="noopener">Privacidade</a></span></label>
        <p class="muted small">Já pediu PARAR? Escreva VOLTAR no WhatsApp.</p>`
          : '<p class="ag2-fine"><a href="privacidade.html" target="_blank" rel="noopener">Privacidade</a></p>'}
        <label class="ag-hp" aria-hidden="true">Não preencha<input name="empresa_url" tabindex="-1" autocomplete="off"></label>
      </form>`,
    `<button type="submit" form="agForm" class="ag2-go">${auto ? 'Marcar horário' : 'Pedir horário'}</button>
      <p class="ag2-fine">${S.info.negocio.pede_sinal && !(S.info.negocio.sinal_so_com_preco && fx.umPreco && fx.preco == null) ? `${S.info.negocio.pede_sinal === 'novos' ? 'Na primeira vez, o negócio pede' : 'O negócio pede'} um sinal por Pix para garantir o horário. O código aparece em seguida.` : auto ? 'O horário fica marcado na hora.' : zap ? 'O negócio confirma o seu horário. Marque a caixinha para receber a confirmação no WhatsApp.' : 'O negócio confirma o seu horário. Você vê a resposta no link que aparece depois do pedido.'}</p>`);
  }

  function viewEspera() {
    const n = S.info.negocio;
    return flow(`<h2>Lista de espera</h2><p class="ag2-lead">Se vagar um horário${S.data ? ` em ${esc(dayLong(S.data))}` : ''}, ${esc(n.nome)} chama você pelo WhatsApp.</p>
      <form id="waitForm" class="ag2-form" novalidate>
        <p class="ag2-label">Qual período?</p>
        <div class="ag-chips" role="radiogroup" aria-label="Período">${[['any', 'Qualquer hora'], ['manha', 'Manhã'], ['tarde', 'Tarde'], ['noite', 'Noite']].map(([k, t], i) => `<label class="ag-chip-r"><input type="radio" name="periodo" value="${k}" ${i ? '' : 'checked'}><span>${t}</span></label>`).join('')}</div>
        ${S.data ? '<label class="switch"><input type="checkbox" name="qualquer"><span>Pode ser outro dia também</span></label>' : ''}
        <label>Seu nome<input name="nome" autocomplete="name" maxlength="80" required value="${esc(S.nome)}"></label>
        <label>Seu WhatsApp (com DDD)<input name="tel" type="tel" inputmode="tel" autocomplete="tel" maxlength="20" required placeholder="(11) 91234-5678" value="${esc(S.tel)}"></label>
        <label class="switch ag2-optin"><input type="checkbox" name="avisos" ${S.avisos ? 'checked' : ''}><span>Quero receber o aviso pelo WhatsApp quando vagar. <a href="privacidade.html" target="_blank" rel="noopener">Privacidade</a></span></label>
        <p class="muted small">Já pediu PARAR? Escreva VOLTAR no WhatsApp.</p>
        <label class="ag-hp" aria-hidden="true">Não preencha<input name="empresa_url" tabindex="-1" autocomplete="off"></label>
      </form>`,
    '<button type="submit" form="waitForm" class="ag2-go">Entrar na lista de espera</button>');
  }

  // Tela de fim (pedido enviado, lista de espera, meu horário): logo do negócio em cima, confete, resumo
  const endPage = (inner, party = true) => {
    const n = S.info.negocio;
    return `<div class="ag2 ag2-end">${party ? confetti() : ''}
      <div class="ag2-endtop"><span class="ag2-mini">${logoOf(n)}</span><b>${esc(n.nome)}</b></div>${inner}</div>`;
  };

  function show(html, quiet = false) {
    root.innerHTML = html;
    const n = S.info.negocio, c = $('.ag2-cover.photo');
    if (c) c.style.backgroundImage = `linear-gradient(rgba(18,36,31,.05), rgba(18,36,31,.35)), url(${JSON.stringify(String(n.capa))})`;
    const sc = $('.ag2-screen') || $('.ag2-home') || $('.ag2-end');
    if (sc && !quiet) sc.classList.add(S.dir < 0 ? 'in-back' : 'in');
    syncThemeColor();
  }

  function render(quiet = false) {
    if (S.done) return renderDone();
    if (S.esperaDone) {
      show(endPage(`<span class="ag2-ok">${CHECK}</span><h2>Você está na lista!</h2>
        <p class="ag2-lead">Quando vagar um horário, ${esc(S.info.negocio.nome)} chama você pelo WhatsApp.</p>
        <button type="button" class="ag2-go ghost" id="again">Voltar ao começo</button>`));
      $('#again').onclick = () => { Object.assign(S, { esperaDone: false, step: 'home', svcs: [], svc: null, prof: null, dias: null, data: null, horarios: null, hora: null }); S.dir = -1; render(); window.scrollTo(0, 0); };
      return;
    }
    const v = { home: viewHome, servico: viewServico, prof: viewProf, quando: viewQuando, dados: viewDados, espera: viewEspera }[S.step] || viewHome;
    show(v(), quiet);
    $('.ag-day.sel')?.scrollIntoView({ block: 'nearest', inline: 'center' });
    const form = $('#agForm');
    if (form) {
      form.onsubmit = (e) => { e.preventDefault(); send(form); };
      form.oninput = () => { const f = new FormData(form); S.nome = String(f.get('nome')); S.tel = String(f.get('tel')); S.obs = String(f.get('obs')); S.avisos = !!f.get('avisos'); S.outra = !!f.get('outra'); S.para = String(f.get('para') || ''); $('#paraBox', form).hidden = !S.outra; };
    }
    const wf = $('#waitForm');
    if (wf) wf.onsubmit = (e) => { e.preventDefault(); sendWait(wf); };
  }

  // Um ouvinte só para os toques da página
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || b.disabled || !S.info || S.enviando) return;
    tick(); buzz(6);
    const d = b.dataset;
    if (d.pix) return copyPix(b);
    if ('paguei' in d) return saidPaid(b);
    if (d.denovo) return d.denovo === 'dias' ? (S.mudar ? openMove() : (loadDays(), render(true))) : S.mudar ? pickMoveDay(S.data) : pickDay(S.data);
    if (S.mudar) {
      if (b.id === 'back') return fundo ? history.back() : closeMove();
      if (b.id === 'moveGo') return sendMove(b);
      if (d.day) return pickMoveDay(d.day);
      if (d.hora) { S.hora = d.hora; return renderMove(true); }
      return;
    }
    if (b.id === 'start') return go('servico');
    if (b.id === 'back') return fundo ? history.back() : back();
    if (b.id === 'share') return navigator.share?.({ title: S.info.negocio.nome, url: location.href }).catch(() => {});
    if (b.id === 'svcNext') return nextFromService();
    if (d.svc) return toggleService(d.svc);
    if ('prof' in d) return pickProf(d.prof);
    if (d.day) return pickDay(d.day);
    if (d.hora) { S.hora = d.hora; return go('dados'); }
    if (d.wait) { S.hora = null; return go('espera'); }
    if (d.ph) {
      const v = document.createElement('div');
      v.className = 'ag-view';
      v.innerHTML = `<img alt="" src="${esc(S.info.negocio.galeria[Number(d.ph)])}"><button type="button" class="icon-btn" aria-label="Fechar">✕</button>`;
      v.onclick = () => { v.remove(); sobe(1); };
      document.body.appendChild(v); desce();
    }
  });

  // ---- "Adicionar à minha agenda" (arquivo .ics para iPhone/Android e link do Google Agenda)
  const icsDate = (iso) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  function calendarLinks(title, inicio, fim, place) {
    if (!inicio || !fim) return '';
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Entre//Agendamento//PT', 'BEGIN:VEVENT',
      `UID:${icsDate(inicio)}-${Math.random().toString(36).slice(2)}@entre`, `DTSTAMP:${icsDate(new Date().toISOString())}`,
      `DTSTART:${icsDate(inicio)}`, `DTEND:${icsDate(fim)}`, `SUMMARY:${title.replace(/[,;\\]/g, ' ')}`,
      place ? `LOCATION:${place.replace(/[,;\\]/g, ' ')}` : '', 'BEGIN:VALARM', 'TRIGGER:-PT2H', 'ACTION:DISPLAY', 'DESCRIPTION:Lembrete', 'END:VALARM',
      'END:VEVENT', 'END:VCALENDAR'].filter(Boolean).join('\r\n');
    const href = 'data:text/calendar;charset=utf-8,' + encodeURIComponent(ics);
    const g = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}&dates=${icsDate(inicio)}/${icsDate(fim)}${place ? '&location=' + encodeURIComponent(place) : ''}`;
    return `<div class="ag-cal"><a class="btn small ghost" href="${esc(href)}" download="horario.ics">Salvar na agenda do celular</a>
      <a class="btn small ghost" target="_blank" rel="noopener" href="${esc(g)}">Google Agenda</a></div>`;
  }
  const mineUrl = (token) => `${location.origin}${location.pathname}?n=${encodeURIComponent(SLUG)}&b=${encodeURIComponent(token)}`;

  /** Sinal por Pix: valor, código para copiar e o que acontece depois. ja = o horário já está confirmado: o sinal não garante nem confirma nada, e dizer isso assustava quem já tinha lido "Confirmado" (24/12). */
  const sinalHtml = (x, nome, ja = false) => (x?.ate && (x.fim ??= Date.now() + x.ate.falta), !x ? '' : x.venceu ? `<div class="ag2-sinal"><b>O prazo para pagar o sinal acabou</b><p>Não pague agora: o horário pode já estar livre para outra pessoa. Fale com ${esc(nome)} antes.</p></div>` : x.avisado ? `<div class="ag2-sinal"><b>Você avisou que pagou o sinal</b><p>${esc(nome)} confere no banco${ja ? '. O seu horário continua confirmado' : ' e confirma o seu horário'}.</p>
      <button type="button" class="link-btn" data-pix="${esc(x.pix)}">Copiar o código Pix de novo</button></div>`
    : `<div class="ag2-sinal"><b>Falta o sinal de ${esc(brl(x.valor))}</b><p>${x.ate ? `Pague até <strong>${esc(quandoTxt(x.ate, x.fim))}</strong>. Depois disso, o horário volta a ficar livre.` : ja ? 'O seu horário já está confirmado. O sinal entra como parte do pagamento.' : 'Garante o seu horário e entra como parte do pagamento.'}</p>
      <button type="button" class="ag2-go" data-pix="${esc(x.pix)}">Copiar código Pix</button>
      <p class="ag2-fine">No app do seu banco, escolha "Pix copia e cola". O dinheiro vai direto para ${esc(nome)}${x.ate ? ' e entra como parte do pagamento' : ja ? '' : ', que confirma quando cair'}.</p>
      ${TOKEN || S.done?.token ? '<button type="button" class="ag2-go ghost" data-paguei>Já paguei</button>' : ''}</div>`);
  // 28/12: "hoje" é o do negócio, a conta sai de quanto falta para o prazo (fim). Pelo celular em outro fuso, ou com o relógio errado, "amanhã às 9:00" virava "hoje às 9:00".
  const quandoTxt = (p, fim) => { const la = Date.parse(`${p.data}T${p.hora}Z`) + (fim % 6e4) - fim + Date.now(), dia = (n) => (la ? new Date(la + n).toISOString().slice(0, 10) : ''), t = dia(0), a = dia(864e5); return `${p.data === t ? 'hoje' : p.data === a ? 'amanhã' : `${p.data.slice(8, 10)}/${p.data.slice(5, 7)}`} às ${p.hora}`; };
  /** O prazo do sinal acabou com a página aberta? 24/12: o código Pix continuava ali, a pessoa pagava, e só então lia que o horário já era. Confere com o servidor, porque o dono pode ter confirmado; sem internet, na dúvida, não paga. */
  async function prazoAcabou() {
    const x = (S.mine || S.done)?.sinal, t = S.done?.token || TOKEN;
    if (!x?.ate || x.avisado || x.venceu || S.enviando || S.mudar || !(Date.now() >= x.fim)) return !!x?.venceu;
    x.venceu = true;
    try { const a = (await api({ n: SLUG, b: t })).agendamento; TOKEN = t; Object.assign(S, { mine: a, done: null }); renderMine(); } catch { const c = $('.ag2-sinal'); if (c) c.outerHTML = sinalHtml(x, S.info.negocio.nome); if (S.done) $('.ag2-lead')?.remove(); }
    return true;
  }
  setInterval(prazoAcabou, 20e3); document.addEventListener('visibilitychange', () => { if (!document.hidden) prazoAcabou(); });
  /** "Já paguei": o horário não é mais liberado sozinho, e o dono é chamado para conferir. */
  async function saidPaid(b) {
    b.disabled = true; b.textContent = 'Avisando…';
    try {
      const r = await api(null, { acao: 'paguei', n: SLUG, b: S.done?.token || TOKEN }); // o que acabou de marcar vem antes: o link que abriu a página pode ser um quebrado
      toast(r.agendamento?.situacao === 'confirmado' ? 'Avisamos o negócio que você pagou.' : 'Avisamos. Falta só a confirmação.', 'ok'); buzz([18, 60, 18]);
      if (S.mine) { S.mine = r.agendamento; renderMine(); } else { S.done.sinal = r.agendamento.sinal; $('.ag2-sinal').outerHTML = sinalHtml(S.done.sinal, S.info.negocio.nome); const l = $('.ag2-lead'); if (l) l.textContent = 'Agora é só esperar a confirmação.'; }
    } catch (e) { toast(e.message, 'bad'); b.disabled = false; b.textContent = 'Já paguei'; }
  }
  async function copyPix(b) {
    if (await prazoAcabou()) return;
    const txt = b.textContent;
    try { await navigator.clipboard.writeText(b.dataset.pix); toast('Código Pix copiado. Cole no app do seu banco.', 'ok'); b.textContent = 'Copiado ✓'; setTimeout(() => { if (b.isConnected) b.textContent = txt; }, 4000); } catch { prompt('Copie o código Pix:', b.dataset.pix); }
  }

  // ---- "Meu horário": aberto pelo link secreto (ver e cancelar)
  function renderMine() {
    const m = S.mine, n = S.info.negocio;
    const novo = S.link === undefined ? SLUG : S.link; // endereço de agora; null = o dono desligou o link
    const label = { aguardando: 'Aguardando confirmação', confirmado: 'Confirmado', cancelado: 'Cancelado', encerrado: 'Já passou' }[m.situacao] || m.situacao;
    show(endPage(`<h2>Seu horário</h2>${ticket(m.servico, m.com || '', m.data, m.hora)}
        <p><span class="chip ${m.situacao === 'confirmado' ? 'ok' : m.situacao === 'cancelado' ? 'muted' : 'warn'}">${esc(label)}</span>${m.presenca ? ' <span class="chip ok">Você confirmou que vem</span>' : ''}${m.sinal_pago ? ' <span class="chip ok">Sinal recebido</span>' : ''}</p>
        ${m.sinal_venceu ? `<p class="ag2-note">O prazo para pagar o sinal acabou, e o horário voltou a ficar livre. Se você já pagou, fale com ${esc(n.nome)}.</p>` : ''}
        ${sinalHtml(m.sinal, n.nome, m.situacao === 'confirmado')}
        ${m.pode_confirmar ? '<button type="button" class="ag2-go" id="mineOk">Confirmo que vou</button>' : ''}
        ${m.pode_cancelar ? calendarLinks(`${m.servico} · ${n.nome}`, m.inicio, m.fim, n.endereco) : ''}
        ${novo ? `<button type="button" class="ag2-go${m.pode_confirmar || m.sinal ? ' ghost' : ''}" id="mineNew">Marcar ${m.situacao === 'cancelado' ? 'outro' : 'mais um'} horário</button>` : ''}
        ${n.whatsapp ? `<a class="ag2-go ghost" target="_blank" rel="noopener" href="https://wa.me/${esc(n.whatsapp)}">Falar no WhatsApp</a>` : ''}
        ${m.pode_mudar ? '<button type="button" class="ag2-go ghost" id="mineMove">Mudar dia ou horário</button>' : ''}
        ${m.pode_cancelar ? '<button type="button" class="ag2-cancel" id="mineCancel">Cancelar este horário</button>' : ''}`, false));
    $('#mineMove')?.addEventListener('click', openMove);
    const vou = $('#mineOk');
    if (vou) vou.onclick = async () => {
      vou.disabled = true; vou.textContent = 'Salvando…';
      try { S.mine = (await api(null, { acao: 'presenca', n: SLUG, b: TOKEN })).agendamento; chime(); buzz([18, 60, 18]); toast('Obrigado! Até lá.', 'ok'); renderMine(); } catch (e) { toast(e.message, 'bad'); vou.disabled = false; vou.textContent = 'Confirmo que vou'; }
    };
    if (novo) $('#mineNew').onclick = () => { location.href = `${location.pathname}?n=${encodeURIComponent(novo)}`; };
    const c = $('#mineCancel');
    if (c) c.onclick = async () => {
      if (!confirm('Cancelar este horário? Ele fica livre para outra pessoa.')) return;
      c.disabled = true; c.textContent = 'Cancelando…';
      try { S.mine = (await api(null, { acao: 'cancelar', n: SLUG, b: TOKEN })).agendamento; toast('Horário cancelado.', 'ok'); renderMine(); } catch (e) { if (await jaFoi(e, (a) => a.situacao === 'cancelado')) { toast('Horário cancelado.', 'ok'); return renderMine(); } toast(e.message, 'bad'); c.disabled = false; c.textContent = 'Cancelar este horário'; }
    };
  }

  // ---- Mudar o próprio horário (22/12). S.mudar = true enquanto a pessoa escolhe; os toques em dia e hora vêm do ouvinte da página.
  async function openMove() {
    Object.assign(S, { mudar: true, falhou: null, dias: null, data: null, horarios: null, hora: null, dir: 1 });
    if (!fundo) desce();
    renderMove(); window.scrollTo(0, 0);
    try {
      S.dias = (await api({ n: SLUG, b: TOKEN, mudar: 1 })).dias;
      const first = S.dias.find((d) => d.livres > 0);
      if (first && S.mudar) return pickMoveDay(first.data);
    } catch (e) { toast(e.message, 'bad'); if (e.status === 409 || e.status === 404) { sobe(fundo); closeMove(); } else S.falhou = 'dias'; } // sem internet: mostra o botão, não fecha a troca
    if (S.mudar) renderMove(true);
  }
  function closeMove() { Object.assign(S, { mudar: false, falhou: null, dias: null, data: null, horarios: null, hora: null, dir: -1 }); renderMine(); window.scrollTo(0, 0); }
  async function pickMoveDay(d) {
    Object.assign(S, { data: d, horarios: null, hora: null, falhou: null }); renderMove(true);
    try { const r = await api({ n: SLUG, b: TOKEN, mudar: 1, data: d }); if (S.data === d) S.horarios = r.horarios; } catch (e) { if (S.data === d) S.falhou = 'horas'; toast(e.message, 'bad'); }
    if (S.mudar && S.data === d) renderMove(true);
  }
  function renderMove(quiet = false) {
    const m = S.mine, n = S.info.negocio, dias = S.dias, hs = S.horarios, pede = !(n.confirma_sozinho && m.situacao === 'confirmado');
    const body = `<h2>Para quando?</h2><p class="ag2-lead">Está marcado para ${esc(dayLong(m.data))} às ${esc(m.hora)}${m.com ? ` com ${esc(m.com)}` : ''}.</p>`
      + (!dias ? buscando('Procurando dias com vaga…', 'dias') : !dias.some((d) => d.livres) ? '<p class="ag2-note">Não há outro horário livre nos próximos dias. O seu continua marcado.</p>'
        : daysHtml(dias) + (!S.data ? '' : !hs ? buscando('Carregando horários…', 'horas') : hs.length ? hoursHtml(hs) : '<p class="ag2-note">Esse dia lotou. Escolha outro dia.</p>'));
    show(`<div class="ag2 ag2-flow"><header class="ag2-bar"><button type="button" class="ag2-back" id="back" aria-label="Voltar">${BACK}</button><div class="ag2-prog" aria-hidden="true"><i style="width:${S.hora ? 100 : 50}%"></i></div><span class="ag2-mini">${logoOf(n)}</span></header>
      <div class="ag2-screen">${body}</div>
      ${S.hora ? `<div class="ag2-dock"><button type="button" class="ag2-go" id="moveGo">Mudar para ${esc(dayLong(S.data).split(',')[0])}, ${S.data.slice(8, 10)}/${S.data.slice(5, 7)} às ${esc(S.hora)}</button>
        <p class="ag2-fine">${pede ? `${esc(n.nome)} confirma o horário novo. O antigo fica livre para outra pessoa.` : 'O horário antigo fica livre para outra pessoa.'}</p></div>` : ''}</div>`, quiet);
    $('.ag-day.sel')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }
  async function sendMove(btn) {
    btn.disabled = true; btn.textContent = 'Mudando…';
    const { data, hora } = S, pronto = () => { chime(); buzz([18, 60, 18]); sobe(fundo); closeMove(); toast(S.mine.situacao === 'confirmado' ? 'Horário mudado.' : 'Pedido enviado. Falta o negócio confirmar o horário novo.', 'ok'); };
    try {
      S.mine = (await envia({ acao: 'mudar', n: SLUG, b: TOKEN, data, hora })).agendamento;
      pronto();
    } catch (e) {
      if (await jaFoi(e, (a) => a.data === data && a.hora === hora)) return pronto();
      toast(e.message, 'bad');
      if (e.status === 409 && S.data) return pickMoveDay(S.data);
      renderMove(true);
    }
  }

  function renderDone() {
    const d = S.done, n = S.info.negocio;
    const ok = d.status === 'confirmed';
    // Só promete a confirmação no WhatsApp quando ela chega: negócio com WhatsApp ligado e caixinha marcada.
    const chega = n.tem_whatsapp !== false && S.avisos;
    const msg = `Oi! Acabei de ${ok ? 'marcar' : 'pedir'} um horário ${d.para ? `para ${d.para} ` : ''}pelo link: ${d.servico}${d.com ? ' com ' + d.com : ''}, ${dayLong(d.data)} às ${d.hora}. Meu nome é ${d.nome}.`;
    show(endPage(`<span class="ag2-ok">${CHECK}</span>
        <h2>${ok ? 'Horário marcado!' : 'Pedido enviado!'}</h2>
        <p class="ag2-lead">${ok ? 'Está tudo certo. Até lá!' : d.sinal ? 'Falta só o sinal para garantir.' : d.repetido && n.pede_sinal ? `Se ainda falta pagar o sinal deste horário, fale com ${esc(n.nome)} pelo WhatsApp para não perder a vaga.` : chega ? `Agora é só esperar: a confirmação de ${esc(n.nome)} chega pelo WhatsApp.` : `${esc(n.nome)} ainda vai confirmar.${d.token ? ' Veja a resposta no link do seu horário, aqui embaixo.' : ''}`}</p>
        ${ticket(d.para ? `${d.servico} · ${d.para}` : d.servico, d.com, d.data, d.hora, d.preco)}
        ${sinalHtml(d.sinal, n.nome)}
        ${n.whatsapp ? `<a class="ag2-go${d.sinal ? ' ghost' : ''}" target="_blank" rel="noopener" href="https://wa.me/${esc(n.whatsapp)}?text=${encodeURIComponent(msg + (d.token ? '\nMeu horário: ' + mineUrl(d.token) : ''))}">Mandar um oi no WhatsApp</a>
          <p class="ag2-fine">Mandando um oi, a confirmação chega certinho no seu WhatsApp.</p>` : ''}
        ${calendarLinks(`${d.servico} · ${n.nome}`, d.inicio, d.fim, n.endereco)}
        ${d.token ? `<p class="ag2-fine">${ok ? 'Precisa mudar ou cancelar? Use' : 'Veja a resposta, mude ou cancele:'} <a href="${esc(mineUrl(d.token))}">este link do seu horário</a> (guarde ou mande no WhatsApp).</p>` : ''}
        <button type="button" class="ag2-go ghost" id="again">Marcar outro horário</button>`));
    $('#again').onclick = () => { Object.assign(S, { done: null, step: 'home', svcs: [], svc: null, prof: null, dias: null, data: null, horarios: null, hora: null, obs: '', outra: false, para: '' }); S.dir = -1; render(); window.scrollTo(0, 0); };
  }

  boot();
})();
