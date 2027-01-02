/* Entre — o app de quem é dono do negócio (salão, barbearia, clínica…). HTML/JS puro + Supabase (sem build).
   Telas: Início, Agenda, Conversas, Clientes, Ajustes. Tudo que vem do WhatsApp passa por esc(). */
(() => {
  'use strict';
  const CFG = window.ENTRE_CONFIG;
  let splash = 'on', splashTo = null; // abertura: 'on' desenhando → 'wait' já sabe a tela → 'off'
  // Tela inicial: mostra "Carregando…" ou um erro com botão, em vez de ficar em branco.
  function bootMsg(text, retry) {
    const el = document.getElementById('boot');
    if (!el) return;
    splash = 'error';
    el.hidden = false;
    el.classList.remove('leave', 'out');
    el.innerHTML = '<div class="card narrow center"><p></p></div>';
    el.querySelector('p').textContent = text;
    if (retry) {
      const b = document.createElement('button');
      b.className = 'btn primary block'; b.type = 'button'; b.textContent = 'Tentar de novo';
      b.onclick = () => location.reload();
      el.firstElementChild.appendChild(b);
    }
  }
  if (!window.supabase || !CFG) { bootMsg('Não consegui carregar o painel. Confira a internet e tente de novo.', true); return; }
  // 27/11: link de "esqueci minha senha" volta com #...type=recovery. Guarda antes de o Supabase limpar o endereço.
  let RECOVERY = /type=recovery/.test(location.hash);
  const sb = window.supabase.createClient(CFG.url, CFG.key);
  const MIN = 60000;
  const POLL_MS = 30000;
  const WD = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  const WDS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];
  const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const STATUS = {
    pending: ['Aguardando', 'warn'], confirmed: ['Confirmado', 'ok'], cancelled: ['Cancelado', 'muted'],
    done: ['Atendido', 'ok2'], noshow: ['Faltou', 'bad'], block: ['Bloqueado', 'muted'],
  };
  // Modelos por tipo de negócio. Os serviços entram DESATIVADOS e sem preço: a dona completa e ativa.
  // health = o negócio NASCE com a trava de saúde ligada (27/12: também estética, academia, spa e "outro"). Só vale no cadastro; depois manda a chave em Ajustes.
  const KINDS = {
    salao: { label: 'Salão de beleza', services: [['Corte feminino', 60, 45], ['Escova', 45, null], ['Hidratação', 60, 30], ['Coloração', 120, 40]] },
    manicure: { label: 'Manicure / nail designer', services: [['Mão', 45, 14], ['Pé', 45, 21], ['Pé e mão', 90, 14], ['Alongamento em gel', 120, 21], ['Manutenção de alongamento', 90, 21]] },
    barbearia: { label: 'Barbearia', services: [['Corte', 30, 21], ['Barba', 30, 14], ['Corte + barba', 60, 21]] },
    estetica: { label: 'Estética, sobrancelhas e cílios', health: true, services: [['Design de sobrancelhas', 30, 20], ['Extensão de cílios', 120, 21], ['Limpeza de pele', 60, 30]] },
    clinica: { label: 'Clínica / consultório (saúde)', health: true, services: [['Consulta', 50, null], ['Retorno', 30, null]] },
    dentista: { label: 'Dentista', health: true, services: [['Avaliação', 30, null], ['Limpeza', 45, 180], ['Restauração', 60, null], ['Clareamento', 60, null]] },
    pet: { label: 'Pet shop / veterinário', health: true, services: [['Banho', 60, 15], ['Banho e tosa', 90, 30], ['Consulta veterinária', 30, null], ['Vacina', 20, null]] },
    academia: { label: 'Academia, pilates ou personal', health: true, services: [['Aula experimental', 60, null], ['Avaliação física', 45, 90], ['Aula de pilates', 50, 7], ['Treino com personal', 60, 7]] },
    spa: { label: 'Spa e massagem', health: true, services: [['Massagem relaxante', 60, 30], ['Drenagem linfática', 60, 7], ['Day spa', 180, null]] },
    tatuagem: { label: 'Estúdio de tatuagem', services: [['Orçamento', 30, null], ['Sessão de tatuagem', 180, null], ['Retoque', 60, null], ['Piercing', 30, null]] },
    terapia: { label: 'Psicologia / terapia', health: true, services: [['Primeira sessão', 50, null], ['Sessão', 50, 7]] },
    outro: { label: 'Outro tipo de negócio', health: true, services: [['Atendimento', 60, null]] },
  };
  // Tema desenhado de cada ramo (fundo com ícones do ramo). Vem escolhido no primeiro acesso; dá para trocar em Ajustes.
  const KIND_THEME = { salao: 'salao', manicure: 'unhas', barbearia: 'navalha', estetica: 'olhar', clinica: 'consultorio', dentista: 'sorriso', pet: 'pet', academia: 'movimento', spa: 'pele', tatuagem: 'tattoo', terapia: 'terapia' };

  // ------------------------------------------------------------------ aparência (estilos que a dona escolhe)
  // As cores de cada estilo ficam no style.css (html[data-style]); aqui só nome, letra do título e as cores da miniatura.
  const STYLES = {
    entre: { nome: 'Entre', desc: 'Verde-floresta e cobre. O oficial.', disp: '"Fraunces", serif', bg: '#F6F7F3', ink: '#163A32', sw: ['#163A32', '#E0A36B', '#E8EFE6'], theme: '#163A32' },
    spa: { nome: 'Spa', desc: 'Areia, creme e grafite.', disp: '"Cormorant Garamond", serif', bg: '#EFE9E1', ink: '#2E2A26', sw: ['#2E2A26', '#8C7460', '#E2D3C2'], theme: '#EFE9E1' },
    marmore: { nome: 'Mármore', desc: 'Branco, veios e dourado.', disp: '"Bodoni Moda", serif', bg: '#F7F6F3', ink: '#1E1E1E', sw: ['#1E1E1E', '#A8844C', '#E2D4B6'], theme: '#F7F6F3' },
    nude: { nome: 'Nude', desc: 'Rosa queimado e champanhe.', disp: '"Gilda Display", serif', bg: '#F4E6DC', ink: '#4A2E2B', sw: ['#A4544E', '#E9C9A0', '#F1DDD2'], theme: '#F4E6DC' },
    botanico: { nome: 'Botânico', desc: 'Sálvia, creme e folhas.', disp: '"Marcellus", serif', bg: '#E7ECE2', ink: '#243326', sw: ['#4E6B4A', '#A9C79C', '#DFE7D8'], theme: '#E7ECE2' },
    editorial: { nome: 'Editorial', desc: 'Preto e off-white, cara de revista.', disp: '"Instrument Serif", serif', bg: '#F2F0EB', ink: '#111111', sw: ['#111111', '#2433C7', '#E4E1DA'], theme: '#F2F0EB' },
    barbearia: { nome: 'Barbearia', desc: 'Verde-garrafa, couro e creme.', disp: '"Oswald", sans-serif', bg: '#EFE6D8', ink: '#1F3B2D', sw: ['#1F3B2D', '#8B5A3C', '#E7DAC6'], theme: '#EFE6D8' },
    // Temas por ramo: cores e fundo desenhado ficam no style.css (bloco gerado por real/ferramentas/temas_ramo.py).
    navalha: { ramo: true, nome: 'Navalha', desc: 'Barbearia: tesoura, navalha e bigode.', disp: '"Bebas Neue", sans-serif', bg: '#F1ECE4', ink: '#1C2430', sw: ['#A3322A', '#1F4E79', '#1C2430'] },
    pet: { ramo: true, nome: 'Pet', desc: 'Patinha, cão e gato.', disp: '"Fredoka", sans-serif', bg: '#EDF4F1', ink: '#183B39', sw: ['#1F6F6A', '#C8641F', '#DCEBE7'] },
    sorriso: { ramo: true, nome: 'Sorriso', desc: 'Dentista: dente, escova e brilho.', disp: '"Lexend", sans-serif', bg: '#EEF5F9', ink: '#123049', sw: ['#1D6FA3', '#1E8A82', '#DCEAF4'] },
    salao: { ramo: true, nome: 'Salão', desc: 'Secador, mechas e tesoura.', disp: '"Playfair Display", serif', bg: '#F7EEF0', ink: '#3B1D2E', sw: ['#8E3460', '#A9652C', '#F2DDE6'] },
    unhas: { ramo: true, nome: 'Unhas', desc: 'Esmalte, lixa e brilho.', disp: '"DM Serif Display", serif', bg: '#FBEFEB', ink: '#46202B', sw: ['#C23F57', '#9C7020', '#F7DEDF'] },
    olhar: { ramo: true, nome: 'Olhar', desc: 'Sobrancelhas e cílios.', disp: '"Prata", serif', bg: '#F4EDE6', ink: '#36271F', sw: ['#6E4B36', '#8E6A33', '#EBDDD0'] },
    pele: { ramo: true, nome: 'Pele', desc: 'Estética e spa: gota, folha e pedras.', disp: '"Lora", serif', bg: '#F1EFF5', ink: '#2C2843', sw: ['#5F4FA0', '#4C7A60', '#E5E0F2'] },
    consultorio: { ramo: true, nome: 'Consultório', desc: 'Saúde: estetoscópio e batimento.', disp: '"IBM Plex Sans", sans-serif', bg: '#EEF4F5', ink: '#15333D', sw: ['#1E6F78', '#B54542', '#DAEBED'] },
    movimento: { ramo: true, nome: 'Movimento', desc: 'Academia e pilates: halter e cronômetro.', disp: '"Archivo", sans-serif', bg: '#F0F2EA', ink: '#1D2617', sw: ['#3E6B16', '#C2531A', '#E1EBD3'] },
    tattoo: { ramo: true, nome: 'Tattoo', desc: 'Rosa, âncora e estrela.', disp: '"Abril Fatface", serif', bg: '#EFECE7', ink: '#191716', sw: ['#1A1A1A', '#A8261D', '#E3DED6'] },
    terapia: { ramo: true, nome: 'Terapia', desc: 'Conversa, sol e broto.', disp: '"Young Serif", serif', bg: '#F4EEE8', ink: '#3A302B', sw: ['#A65F43', '#5B7757', '#EFDDD2'] },
  };
  const LOGO = (cls = '') => `<svg class="entre-logo ${cls}" viewBox="26 16 68 70" aria-hidden="true"><path class="b" d="M30 70 V34 A14 14 0 0 1 44 20 H76 A14 14 0 0 1 90 34 V56 A14 14 0 0 1 76 70 H48 L34 82 Z"/><circle class="d" cx="47" cy="45" r="5"/><circle class="d" cx="60" cy="45" r="5"/><circle class="d" cx="73" cy="45" r="5"/></svg>`;
  let letrasDosTemas = false;
  /** As letras dos temas ficam em pecas/temas/letras.css. É um arquivo só: o navegador baixa apenas as letras que a tela usa. */
  function loadFonts(id) {
    if (letrasDosTemas || id === 'entre' || !STYLES[id]) return;
    letrasDosTemas = true;
    const l = document.createElement('link');
    l.rel = 'stylesheet'; l.href = new URL('pecas/temas/letras.css', APP_BASE).href;
    document.head.appendChild(l);
  }
  /** Troca o estilo da tela. persist=false é só a prévia (Ajustes); o salvo fica em businesses.theme. */
  // 25/11 (pedido do Eduardo): o painel tem um visual só, o do Entre. Os estilos por ramo só valem na prévia
  // do primeiro acesso (free: true); o tema salvo no negócio não muda mais a cara do painel.
  function applyStyle(id, { persist = true, free = false } = {}) {
    const st = free && STYLES[id] ? id : 'entre';
    loadFonts(st);
    if (st === 'entre') delete document.documentElement.dataset.style; else document.documentElement.dataset.style = st;
    syncThemeColor();
    if (persist) store.set('style', st);
  }
  /** Cor da barrinha do celular acompanha o fundo do app. */
  function syncThemeColor() {
    // No painel a barrinha do celular fica da cor do topo verde.
    const v2 = document.documentElement.classList.contains('v2');
    $('meta[name="theme-color"]')?.setAttribute('content', v2 ? (document.documentElement.dataset.mode === 'dark' ? '#145A3F' : '#1F7A57') : getComputedStyle(document.body).backgroundColor);
  }
  // Modo claro/escuro: 'auto' segue o celular; 'light'/'dark' fixam (guardado só neste aparelho).
  const darkQuery = window.matchMedia?.('(prefers-color-scheme: dark)');
  function applyMode(m = store.get('mode') || 'auto') {
    const dark = m === 'dark' || (m !== 'light' && !!darkQuery?.matches);
    document.documentElement.dataset.mode = dark ? 'dark' : 'light';
    syncThemeColor();
  }
  darkQuery?.addEventListener?.('change', () => applyMode());
  const MODES = [['auto', 'Automático'], ['light', 'Claro'], ['dark', 'Escuro']];
  const modePickerHtml = () => `<div class="seg mode-seg" role="group" aria-label="Claro ou escuro">${MODES.map(([k, t]) =>
    `<button type="button" data-mode-opt="${k}" class="${(store.get('mode') || 'auto') === k ? 'sel' : ''}">${t}</button>`).join('')}</div>`;
  function bindModePicker(root) {
    $$('[data-mode-opt]', root).forEach((b) => {
      b.onclick = () => {
        store.set('mode', b.dataset.modeOpt);
        applyMode(b.dataset.modeOpt);
        $$('[data-mode-opt]', root).forEach((x) => x.classList.toggle('sel', x === b));
      };
    });
  }
  // iPhone ignora "sem zoom" da página: bloqueia o gesto de pinça direto.
  ['gesturestart', 'gesturechange', 'gestureend'].forEach((ev) => document.addEventListener(ev, (e) => e.preventDefault(), { passive: false }));

  // ------------------------------------------------------------------ utilidades
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  /** Um valor ("R$ 91,80") ou telefone sozinho leva espaço que não quebra: no celular, o "R$" ficava numa linha e o número na outra. Texto escrito pela pessoa não muda. */
  const inteiro = (s) => (/^(− )?R\$ [\d.,]+$|^\(\d\d\) [\d-]+$/.test(s) ? s.replace(/ /g, '\u00a0') : s);
  const esc = (s) => inteiro(String(s ?? '')).replace(/[&<>"']/g, (c) => ESC[c]);
  const brl = (c) => (c == null ? 'sob consulta' : 'R$ ' + (c / 100).toFixed(2).replace('.', ','));
  /** Número digitado. Com "+" na frente, já veio com o código do país (24/12). */
  const phoneDigits = (raw) => { const d = String(raw || '').replace(/\D/g, '').replace(/^0+/, ''); if (!d) return ''; return d.length <= 11 && !/^\s*\+/.test(raw) ? '55' + d : d; };
  // Celular do Brasil com e sem o 9 (o WhatsApp entrega sem o 9 em muitos DDDs). Mesma regra do robô.
  const phoneVariants = (raw) => {
    const p = String(raw || '').replace(/\D/g, ''); // já normalizado: um número de fora do Brasil tem 11 dígitos e ganharia um 55
    if (!p) return [];
    const m = /^55(\d{2})(\d{8,9})$/.exec(p);
    if (!m) return [p];
    if (m[2].length === 9 && m[2][0] === '9') return [p, '55' + m[1] + m[2].slice(1)];
    if (m[2].length === 8 && /[6-9]/.test(m[2][0])) return [p, '55' + m[1] + '9' + m[2]];
    return [p];
  };
  const WHEN = { manha: 'de manhã', tarde: 'à tarde', noite: 'à noite' };
  const phoneText = (p) => {
    if (!p) return '';
    const d = /^55\d{10,11}$/.test(p) ? String(p).slice(2) : '';
    if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
    if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
    return '+' + p;
  };
  const clientLabel = (c) => c?.name || (c?.username ? '@' + c.username : '') || phoneText(c?.phone) || 'Cliente do WhatsApp';
  const firstName = (n) => String(n || '').trim().split(/\s+/)[0] || '';
  const initials = (n) => String(n || '?').replace(/[^\p{L}\s]/gu, '').trim().split(/\s+/).slice(0, 2).map((x) => x[0]).join('').toUpperCase() || '?';
  /** phone = como está no banco, sempre com o código do país. 24/12: passava por phoneDigits, e o cliente do Peru (51 9…) virava um celular de Porto Alegre. */
  const waLink = (phone, text = '') => `https://wa.me/${String(phone || '').replace(/\D/g, '')}${text ? '?text=' + encodeURIComponent(text) : ''}`;
  const store = {
    get(k) { try { return localStorage.getItem('entre.painel.' + k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem('entre.painel.' + k, v); } catch { /* sem armazenamento */ } },
  };

  // Datas no fuso do negócio (mesmas regras do robô: real/supabase/functions/whatsapp/agenda.js)
  function tzOffsetMinutes(instant, tz) {
    const dtf = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const p = Object.fromEntries(dtf.formatToParts(instant).map((x) => [x.type, x.value]));
    const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
    return Math.round((asUtc - Math.floor(instant.getTime() / 1000) * 1000) / MIN);
  }
  function localToUtc(dateStr, timeStr, tz) {
    const [y, m, d] = dateStr.split('-').map(Number);
    const [h, mi] = timeStr.split(':').map(Number);
    const guess = Date.UTC(y, m - 1, d, h, mi);
    const off = tzOffsetMinutes(new Date(guess), tz);
    let t = guess - off * MIN;
    const off2 = tzOffsetMinutes(new Date(t), tz);
    if (off2 !== off) t = guess - off2 * MIN;
    return new Date(t);
  }
  function localParts(instant, tz) {
    const shifted = new Date(instant.getTime() + tzOffsetMinutes(instant, tz) * MIN);
    const iso = shifted.toISOString();
    return { date: iso.slice(0, 10), time: iso.slice(11, 16), weekday: shifted.getUTCDay() };
  }
  function addDays(dateStr, n) { const [y, m, d] = dateStr.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); }
  function weekdayOf(dateStr) { const [y, m, d] = dateStr.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); }
  function daysBetween(a, b) { return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000); }
  /** Turnos de um profissional num dia da semana: null = todo o horário do negócio; [] = não atende. work_hours: {"2":[["09:00","18:00"]]} */
  function workRanges(p, weekday) {
    const w = p?.work_hours;
    if (!w || typeof w !== 'object' || Array.isArray(w)) return null;
    const hora = (h) => /^([01]\d|2[0-3]):[0-5]\d$/.test(h);
    return (Array.isArray(w[weekday]) ? w[weekday] : []).filter((r) => Array.isArray(r) && hora(r[0]) && hora(r[1]) && r[1] > r[0]).sort((a, b) => a[0].localeCompare(b[0]));
  }
  /** Dia especial (23/12): a linha daquele dia, ou undefined. S.special = [{ day, ranges: [['10:00','16:00']], staff_ids }] */
  const specialOf = (date) => (S.special || []).find((x) => String(x.day).slice(0, 10) === date);
  /** Horário de funcionamento de um dia certo: o especial, se houver; senão, o da semana. */
  /** 01/01: turno que vai até a meia-noite e continua no dia seguinte traz `vira`, a hora em que fecha mesmo (como em whatsapp/agenda.js). */
  function hoursOn(date) {
    const ok = (h) => /^([01]\d|2[0-3]):[0-5]\d$/.test(h), doDia = (d) => { const s = specialOf(d); return [...(s ? (Array.isArray(s.ranges) ? s.ranges : []).filter((r) => Array.isArray(r) && ok(r[0]) && ok(r[1]) && r[1] > r[0]).map(([opens, closes]) => ({ opens, closes })) : S.hours.filter((h) => h.weekday === weekdayOf(d)))].sort((a, b) => a.opens.localeCompare(b.opens)); };
    const l = doDia(date), u = l.at(-1), n = u?.closes.slice(0, 5) === '23:59' ? doDia(addDays(date, 1))[0] : null;
    return n?.opens.slice(0, 5) === '00:00' ? [...l.slice(0, -1), { ...u, vira: n.closes.slice(0, 5) }] : l;
  }
  /** Fora do turno, o profissional conta como ocupado: junte ao `busy` de freeSlots. Com dias = 2 traz também o dia seguinte, por causa do atendimento que passa da meia-noite. */
  function offHours(staff, date, tz, dias = 1) {
    if (dias > 1) return [...offHours(staff, date, tz), ...offHours(staff, addDays(date, 1), tz)];
    const sp = specialOf(date); // dia especial: quem está na lista trabalha o horário inteiro dele; os outros, nada
    if (sp) return !sp.staff_ids?.length ? [] : staff.filter((p) => !sp.staff_ids.includes(p.id)).map((p) => ({ staff_id: p.id, starts_at: localToUtc(date, '00:00', tz).toISOString(), ends_at: localToUtc(addDays(date, 1), '00:00', tz).toISOString(), fora: true }));
    const out = [], fim = localToUtc(addDays(date, 1), '00:00', tz).toISOString();
    for (const p of staff) {
      const r = workRanges(p, weekdayOf(date));
      if (!r) continue;
      let t = localToUtc(date, '00:00', tz).toISOString();
      for (const [a, b] of r) { const ini = localToUtc(date, a, tz).toISOString(), ate = localToUtc(date, b === '23:59' ? '24:00' : b, tz).toISOString(); if (ini > t) out.push({ staff_id: p.id, starts_at: t, ends_at: ini, fora: true }); if (ate > t) t = ate; }
      if (t < fim) out.push({ staff_id: p.id, starts_at: t, ends_at: fim, fora: true });
    }
    return out;
  }
  function freeSlots({ date, durationMin, durations = null, bufferMin = 0, hours, slotMinutes, busy, staffIds, now, minNoticeMin = 0, tz }) {
    const out = [];
    if (!staffIds.length) return out;
    const earliest = now.getTime() + minNoticeMin * MIN;
    const pausa = (Number(bufferMin) || 0) * MIN; // no fim do turno da pessoa, como no fim do dia, ela pode passar da hora
    const ranges = busy.map((b) => ({ staff: b.staff_id ?? null, s: new Date(b.starts_at).getTime() + (b.fora ? pausa : 0), e: new Date(b.ends_at).getTime() + (Number(b.buffer_min) || 0) * MIN }));
    for (const h of [...hours].sort((a, b) => a.opens.localeCompare(b.opens))) {
      const open = localToUtc(date, h.opens.slice(0, 5), tz).getTime();
      const fecha = h.closes.slice(0, 5), close = localToUtc(date, fecha === '23:59' ? '24:00' : fecha, tz).getTime(); // 23:59 = meia-noite: sem isto, a vaga das 23:30 às 00:00 não era oferecida por falta de 1 minuto
      const ate = h.vira ? localToUtc(addDays(date, 1), h.vira === '23:59' ? '24:00' : h.vira, tz).getTime() : close;
      for (let t = open; t < close; t += slotMinutes * MIN) {
        if (t < earliest) continue;
        const free = staffIds.filter((sid) => { const fim = t + (durations?.[sid] ?? durationMin) * MIN, end = fim + pausa; return fim <= ate && !ranges.some((r) => (r.staff === sid || r.staff === null) && r.s < end && r.e > t); });
        if (free.length) out.push({ time: localParts(new Date(t), tz).time, startsAt: new Date(t).toISOString(), staffIds: free });
      }
    }
    return out;
  }

  const tz = () => S.biz?.timezone || 'America/Sao_Paulo';
  const today = () => localParts(new Date(), tz()).date;
  const partsOf = (iso) => localParts(new Date(iso), tz());
  const dayLabel = (d) => `${WDS[weekdayOf(d)]} ${d.slice(8, 10)}/${d.slice(5, 7)}`;
  const dayStartIso = (d) => localToUtc(d, '00:00', tz()).toISOString();
  function relDay(d) {
    const t = today();
    if (d === t) return 'hoje';
    if (d === addDays(t, 1)) return 'amanhã';
    if (d === addDays(t, -1)) return 'ontem';
    return dayLabel(d);
  }
  const whenLabel = (iso) => { const p = partsOf(iso); return `${relDay(p.date)} às ${p.time}`; };
  function ago(iso) {
    const diff = (Date.now() - new Date(iso).getTime()) / MIN;
    if (diff < 1) return 'agora';
    if (diff < 60) return `há ${Math.floor(diff)} min`;
    const p = partsOf(iso);
    if (p.date === today()) return p.time;
    return relDay(p.date);
  }

  // ------------------------------------------------------------------ estado
  const S = {
    session: null, bizList: [], biz: null, services: [], staff: [], links: [], hours: [],
    tab: 'inicio', day: null, conv: null, convFilter: 'todas', clientQuery: '', bk: new Map(), started: false,
  };
  const ORIGIN = { assistant: 'Secretária (WhatsApp)', link: 'Link de agendamento', owner: 'Pelo app' };
  const money = (c) => 'R$ ' + ((c || 0) / 100).toLocaleString('pt-BR', { minimumFractionDigits: (c || 0) % 100 ? 2 : 0, maximumFractionDigits: 2 });
  const ymOf = (d) => d.slice(0, 7);
  const ymAdd = (ym, n) => { const [y, m] = ym.split('-').map(Number); const t = new Date(Date.UTC(y, m - 1 + n, 1)); return t.toISOString().slice(0, 7); };
  const monthName = (ym) => `${MONTHS[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`;
  // Link de agendamento: endereço público (agendar.html) e sugestão de endereço a partir do nome.
  const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/;
  const slugify = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '');
  // A página de agendamento fica na mesma pasta deste app.js (funciona na raiz, em /novo/ e no teste).
  const APP_BASE = (document.currentScript && document.currentScript.src) || location.href;
  const bookingUrl = (slug) => new URL('agendar.html?n=' + encodeURIComponent(slug), APP_BASE).href;
  /** Link que mostra só uma pessoa (24/12). O nome é para ler; o que vale é o começo do código dela, que não muda se o nome mudar. */
  const staffUrl = (p) => `${bookingUrl(S.biz.booking_slug)}&com=${encodeURIComponent(`${slugify(p.name).slice(0, 20)}-${String(p.id).replace(/-/g, '').slice(0, 6)}`)}`;
  const linkOn = () => !!(S.biz?.booking_link_enabled && S.biz?.booking_slug);
  const svcName = (id) => S.services.find((s) => s.id === id)?.name || '';
  // Horário com mais de um serviço (marcado pelo link, 26/11): o nome junto ("Corte + Barba") vem em service_label.
  const bkSvc = (b) => b.service_label || svcName(b.service_id);
  const staffName = (id) => S.staff.find((p) => p.id === id)?.name || '';
  /** Quem recebe a mensagem: no horário para outra pessoa (filho, mãe), é quem marcou (25/12). */
  const toWhom = (b) => (b.for_other ? b.clients?.name : b.client_name || b.clients?.name) || '';
  /** "seu horário" ou "horário de João". */
  const whose = (b) => (b.for_other ? `horário de ${firstName(b.client_name)}` : 'seu horário');
  const BOOK_SEL = 'id, created_at, starts_at, ends_at, status, client_name, for_other, client_id, price_cents, paid_cents, paid_method, paid_at, note, created_by, service_id, service_label, extra_service_ids, staff_id, buffer_min, reminded_at, presence_at, deposit_cents, deposit_due_at, deposit_claimed_at, package_id, part1_cents, part1_method, part1_at, gift_id, clients(name, phone, username)';
  const BOOK_SEL_PAROU = BOOK_SEL.replace('phone, username)', 'phone, username, wa_optin_at, wa_optout_at)'); // para não sugerir lembrete a quem escreveu "parar"
  // Caixa: forma de pagamento e valor de verdade do atendimento (o recebido, se já recebeu; senão o preço)
  const PAY = { pix: 'Pix', cartao: 'Cartão', dinheiro: 'Dinheiro', outro: 'Outro' };
  /** Ainda falta receber: nem pago, nem descontado de um pacote. */
  const unpaid = (b) => !b.package_id && (!b.paid_at || soSinal(b));
  /** Entrou só o sinal: o atendimento continua valendo o preço inteiro, e falta receber o resto. Sem isto, o faturamento saía menor.
   *  É sinal o que o link ou a secretária pediu e, também, o que o dono anotou antes do horário e não cobre o preço (23/12: esse sumia do "A receber"). */
  const soSinal = (b) => !!b.paid_at && !b.package_id && !b.part1_at && b.paid_cents > 0 && (b.price_cents == null || b.price_cents > b.paid_cents) && (b.paid_cents === b.deposit_cents || new Date(b.paid_at) < new Date(b.starts_at));
  /** Como pagou: "Pix", ou "Pix + Dinheiro" quando o sinal e o resto entraram de formas diferentes. */
  const payName = (m) => PAY[m] || (m === 'vale' ? 'Vale-presente' : '');
  const payHow = (b) => [...new Set([b.part1_at ? payName(b.part1_method) : '', payName(b.paid_method)])].filter(Boolean).join(' + ');
  const owed = (b) => Math.max(0, (b.price_cents || 0) - (soSinal(b) ? b.paid_cents : 0));
  const charged = (b) => (b.paid_at && (!soSinal(b) || b.price_cents == null) ? b.paid_cents || 0 : b.price_cents || 0);
  const centsIn = (c) => (c == null ? '' : (c / 100).toFixed(2).replace('.', ','));
  /** Valor digitado ("50", "49,90", "R$ 1.200") em centavos; aceita 0 (cortesia). null = vazio/ inválido. */
  const parseMoney = (v) => {
    const s = String(v ?? '').replace(/r\$/i, '').trim();
    if (!s) return null;
    if (/^[0\s.,]+$/.test(s)) return 0;
    return parsePrice(s);
  };
  /** Já foi atendido? ("Atendimento feito" ou confirmado com horário que já terminou) */
  const attended = (b, now = Date.now()) => b.status === 'done' || (b.status === 'confirmed' && new Date(b.ends_at || b.starts_at).getTime() < now);
  // Lembretes e parabéns já mandados (ficam só neste aparelho)
  const sentGet = (k) => { try { return new Set(JSON.parse(store.get(k) || '[]')); } catch { return new Set(); } };
  const sentAdd = (k, id) => { const s = [...sentGet(k), id].slice(-300); store.set(k, JSON.stringify(s)); };
  // Mensagem que começa com o nome do negócio sem "do/da" (serve para qualquer negócio)
  const hi = (name) => `Oi${name ? ', ' + firstName(name) : ''}! Tudo bem? 😊 ${S.biz.name} aqui.`;

  // ---- Pix "copia e cola" (padrão BR Code do Banco Central). O dinheiro vai direto para a chave do dono.
  const pixField = (id, v) => id + String(v.length).padStart(2, '0') + v;
  const pixAscii = (s, n) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ').trim().toUpperCase().slice(0, n);
  function crc16(s) {
    let c = 0xffff;
    for (let i = 0; i < s.length; i++) {
      c ^= s.charCodeAt(i) << 8;
      for (let j = 0; j < 8; j++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xffff : (c << 1) & 0xffff;
    }
    return c.toString(16).toUpperCase().padStart(4, '0');
  }
  function pixCode({ key, name, city, cents }) {
    const p = pixField('00', '01') + pixField('26', pixField('00', 'br.gov.bcb.pix') + pixField('01', key))
      + pixField('52', '0000') + pixField('53', '986') + (cents ? pixField('54', (cents / 100).toFixed(2)) : '')
      + pixField('58', 'BR') + pixField('59', pixAscii(name, 25) || 'RECEBEDOR') + pixField('60', pixAscii(city, 15) || 'BRASIL')
      + pixField('62', pixField('05', '***')) + '6304';
    return p + crc16(p);
  }
  const cpfOk = (d) => {
    if (!/^\d{11}$/.test(d) || /^(\d)\1+$/.test(d)) return false;
    const dv = (n) => { let s = 0; for (let i = 0; i < n; i++) s += Number(d[i]) * (n + 1 - i); const r = (s * 10) % 11; return r === 10 ? 0 : r; };
    return dv(9) === Number(d[9]) && dv(10) === Number(d[10]);
  };
  /** CNPJ com letras (os abertos desde julho de 2026): cada letra vale o código dela menos 48, e os dois últimos são sempre números. */
  const cnpjOk = (c) => {
    const dv = (n) => { let t = 0; for (let i = 0; i < n; i++) t += (c.charCodeAt(i) - 48) * (((n - 1 - i) % 8) + 2); return t % 11 < 2 ? 0 : 11 - (t % 11); };
    return /^[0-9A-Z]{12}\d{2}$/.test(c) && dv(12) === Number(c[12]) && dv(13) === Number(c[13]);
  };
  /** Chave Pix digitada → formato que o banco espera (e-mail, +55 celular, CPF/CNPJ só números, aleatória). null = não reconheci. */
  function normPixKey(raw) {
    const s = String(raw || '').trim();
    if (!s) return '';
    if (s.includes('@')) return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) ? s.toLowerCase() : null;
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)) return s.toLowerCase();
    // 24/12: as letras eram jogadas fora, sobravam 10 ou 11 números, e o CNPJ (ou a chave aleatória com um caractere a menos) virava o celular de outra pessoa.
    // Só "CPF", "Pix", "Celular"… escrito antes ou depois do número pode ser ignorado; qualquer outra letra faz parte da chave.
    const tudo = s.toUpperCase().replace(/[^\p{L}\d]/gu, ''), letras = cnpjOk(tudo) ? tudo : tudo.replace(/^(CHAVE|PIX|CPF|CNPJ|CELULAR|CEL|TELEFONE|TEL|FONE|WHATSAPP|WHATS|ZAP)+|(CHAVE|PIX|CPF|CNPJ|CELULAR|CEL|TELEFONE|TEL|FONE|WHATSAPP|WHATS|ZAP)+$/g, '');
    if (/\p{L}/u.test(letras)) return cnpjOk(letras) ? letras : null;
    if (/^(CHAVE|PIX)*CPF/.test(tudo) && !cpfOk(letras)) return null; // disse que é CPF, e um número não bate: não vira celular
    const d = s.replace(/\D/g, '');
    // 01/01: um número errado no CPF virava o celular de alguém, com "Salvo ✅", e o sinal ia para outra pessoa. Escrito como CPF, ou sem cara de telefone (DDD e 9; no fixo, de 2 a 5), não passa.
    if (!s.startsWith('+') && (/^\d{3}\.\d{3}\.\d{3}\s*-?\s*\d{2}$/.test(s) ? !cpfOk(d) : (d.length === 11 && !cpfOk(d) && !/^[1-9][1-9]9/.test(d)) || (d.length === 10 && !/^[1-9][1-9][2-5]/.test(d)))) return null;
    if (s.startsWith('+')) return d.length >= 12 && d.length <= 13 ? '+' + d : null;
    if (d.length === 14) return d; // CNPJ
    if (d.length === 11 && (cpfOk(d) && !/[()]/.test(s))) return d; // CPF
    if (d.length === 10 || d.length === 11) return '+55' + d; // celular com DDD
    if ((d.length === 12 || d.length === 13) && d.startsWith('55')) return '+' + d;
    return null;
  }

  /** 01/01: 11 números soltos podem ser CPF ou celular (1 em cada 100 celulares passa na conta do CPF). Na dúvida, pergunta. Devolve a chave certa, ou null = a pessoa vai conferir. */
  function askPixKey(raw, key) {
    const s = String(raw || '').trim(), d = s.replace(/\D/g, '');
    if (!key || /[()+@]/.test(s) || /\p{L}/u.test(s) || /^\d{3}\.\d{3}\.\d{3}/.test(s) || !/^[1-9][1-9](9\d{8}|[2-5]\d{7})$/.test(d)) return key;
    const fone = d.length === 11 ? 'celular' : 'telefone', sim = confirm(`Esta chave Pix é o ${fone} ${phoneText('55' + d)}?\n\nOK: é o ${fone}.\nCancelar: ${cpfOk(d) ? 'é o CPF.' : 'vou conferir.'}`);
    return sim ? '+55' + d : cpfOk(d) ? d : null;
  }

  // A regra é a do servidor e a da página de cadastro. 22/12: o app pedia 8 e mostrava o erro do servidor em inglês.
  const PASS_RULE = 'A senha precisa ter pelo menos 10 caracteres, com letra maiúscula, letra minúscula e número.';
  const PASS_HINT = 'Use pelo menos 10 caracteres, com letra maiúscula, letra minúscula e número.';
  const passOk = (p) => p.length >= 10 && /[a-z]/.test(p) && /[A-Z]/.test(p) && /\d/.test(p);

  // ---------- Erro de programa no celular de um cliente: o Eduardo fica sabendo (22/12). Antes, só se o dono reclamasse.
  // Só o que é defeito nosso: internet caída, senha errada e aviso normal do app não contam. Nada de nome ou telefone vai junto.
  const APP_V = (/[?&]v=(\w+)/.exec(document.currentScript?.src || '') || [])[1] || '';
  const errSent = new Set();
  function isBug(e) {
    const msg = String(e?.message || e || ''), code = String(e?.code || '');
    if (/failed to fetch|networkerror|load failed|network ?request|the network|abort|timed? ?out|script error|resizeobserver|connection|offline|unexpected token '?</i.test(msg)) return false;
    if (e instanceof TypeError || e instanceof ReferenceError || e instanceof RangeError || e instanceof SyntaxError) return true;
    // Banco: coluna ou função que falta, tipo errado, regra quebrada, permissão que ficou de fora. Não: repetido, ocupado, sessão vencida, recado nosso.
    return (code !== 'PGRST116' && /^(PGRST[12]\d\d|22|42|0A)/.test(code)) || ['23502', '23503', '23514'].includes(code);
  }
  function report(e) {
    try {
      const msg = String(e?.message || e || '').replace(/\S+@\S+/g, '(e-mail)').replace(/\d[\d ().-]{5,}\d/g, '(número)').slice(0, 300);
      if (!isBug(e) || !S.session || errSent.has(msg) || errSent.size >= 3) return;
      errSent.add(msg);
      const linha = (/(app|sw|config)\.js[^\s)]*?:(\d+):\d+/.exec(String(e?.stack || '')) || [])[2], ap = /iphone|ipad/i.test(navigator.userAgent) ? 'iPhone' : /android/i.test(navigator.userAgent) ? 'Android' : 'computador';
      Promise.resolve(sb.rpc('app_error', { p_msg: `${e?.code ? e.code + ' ' : ''}${msg}`, p_where: [`tela ${S.tab || '?'}`, linha && `linha ${linha}`, APP_V && `versão ${APP_V}`, ap].filter(Boolean).join(', ') })).catch(() => { /* sem internet: fica para a próxima */ });
    } catch { /* avisar o erro nunca pode dar outro erro */ }
  }
  window.addEventListener('error', (ev) => { if (ev.error) report(ev.error); });
  window.addEventListener('unhandledrejection', (ev) => report(ev.reason));

  function friendly(error) {
    const msg = error?.message || String(error);
    if (isBug(error)) {
      report(error);
      if (error.code !== '42501') return 'Deu um erro no app. Já avisamos a equipe Entre. Feche, abra e tente de novo.';
    }
    if (error?.code === '23P01') return 'Esse horário já está ocupado para essa pessoa.';
    if (error?.code === '23505') return 'Isso já existe.';
    if (error?.code === '42501' || /permission denied|row-level security/i.test(msg)) return 'Você não tem permissão para isso.';
    if (/Failed to fetch|NetworkError|Load failed/i.test(msg)) return 'Sem internet. Tente de novo.'; // "Load failed" é o do iPhone
    // O Supabase segura quem pede e-mail ou entra muitas vezes seguidas: "For security purposes, you can only request this after 51 seconds." (24/12)
    if (error?.status === 429 || /security purposes|rate limit|too many requests/i.test(msg)) return 'Foram muitas tentativas seguidas. Espere um minuto e tente de novo.';
    if (/auth session missing|session.*(expired|not found)|refresh token|jwt expired/i.test(msg)) return 'Sua sessão acabou. Entre de novo com seu e-mail e senha.';
    if (/invalid login credentials/i.test(msg)) return 'E-mail ou senha errados.';
    if (/email address .*invalid|unable to validate email/i.test(msg)) return 'Confira o e-mail.';
    if (/email not confirmed/i.test(msg)) return 'Falta confirmar o e-mail: abra o link que mandamos para você.';
    if (error?.code === 'weak_password' || /password (should|is known)|weak password/i.test(msg)) return PASS_RULE;
    return msg;
  }
  const must = ({ data, error }) => { if (error) throw new Error(friendly(error)); return data; };

  /** O banco ainda não tem esta tabela ou coluna (site novo, banco antigo): segue sem ela. Qualquer outra falha aparece na tela: calada, o caixa
   *  mostrava menos dinheiro do que entrou quando a internet derrubava só uma das leituras (23/12). */
  const semTabela = (e) => /^(42P01|42703|PGRST20[45])$/.test(e?.code || '') || /não existe|does not exist|schema cache/i.test(e?.message || '');
  function ouVazio({ data, error }) {
    if (!error) return data;
    if (!semTabela(error)) throw new Error(friendly(error));
    console.warn('o banco ainda não tem isto', error); return [];
  }
  /** Código novo de uma linha. iPhone antigo (antes do iOS 15.4) não tem crypto.randomUUID. */
  const newId = () => crypto.randomUUID?.() || '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) => (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16));
  /** A linha com este código já está no banco: a tentativa de antes gravou, e só a resposta se perdeu no caminho. */
  const jaGravou = (r) => r.error?.code === '23505' && /_pkey/.test(r.error.message);
  /** Dinheiro grava uma vez só (23/12). Com sinal ruim a tela dizia "Sem internet. Tente de novo.", a pessoa tocava outra vez e a venda dobrava.
   *  O id nasce com a janela e é o mesmo em todas as tentativas: se já existe, a linha de antes sai e fica esta. */
  async function putOnce(table, row) {
    let r = await sb.from(table).insert(row);
    if (jaGravou(r)) { await sb.from(table).delete().eq('id', row.id); r = await sb.from(table).insert(row); }
    if (!jaGravou(r)) must(r); // a equipe não apaga venda: a primeira já vale
  }
  /** Dos campos do formulário, só os que mudaram em relação ao que a tela mostrou (null = nenhum). Com o app em dois aparelhos, gravar tudo trazia de volta o valor antigo do outro (24/12). */
  function soMudou(tela, novo) {
    const m = Object.entries(novo).filter(([k, x]) => !(k in tela) || JSON.stringify(tela[k] ?? null) !== JSON.stringify(x ?? null));
    for (const [k] of m) delete tela[k]; // a resposta pode se perder: na próxima tentativa, vai de novo
    return m.length ? Object.fromEntries(m) : null;
  }
  /** Já gravou. Se a internet falhar só para atualizar a tela, fecha a janela: aberta, com "Tente de novo", a pessoa gravava de novo (23/12). */
  async function saved(next) {
    try { await next(); } catch (e) { console.warn('gravou, mas não atualizou a tela', e); closeSheet(); toast('Guardado ✅ Só não consegui atualizar a tela. Veja de novo quando a internet voltar.', 'warn'); }
  }

  /** O Supabase devolve no máximo 1.000 linhas por consulta, mesmo pedindo mais, e não avisa. 22/12: com uns 2 meses de uso, o
   *  relatório, as comissões e "quem sumiu" sairiam errados. Aqui busca de mil em mil até acabar. `make` monta a consulta a cada
   *  página e precisa de ordem fixa (.order('id') no fim), senão uma linha repete ou some entre as páginas. */
  async function allRows(make, max = 50000) {
    const out = [];
    for (let i = 0, lote = 1; i < max; i += lote * 1000, lote = 4) { // a 1ª página vai sozinha: quase todo negócio cabe nela
      const pages = await Promise.all(Array.from({ length: lote }, (_, k) => make().range(i + k * 1000, i + k * 1000 + 999)));
      for (const { data, error } of pages) {
        if (error) return { data: null, error };
        out.push(...data);
        if (data.length < 1000) return { data: out, error: null };
      }
    }
    return { data: out, error: null };
  }

  function toast(msg, kind = '') {
    const t = $('#toast');
    t.textContent = msg;
    // Com uma janela aberta (<dialog>), a mensagem ficava ATRÁS dela e ninguém lia o motivo da recusa. Popover fica por cima de tudo.
    if (t.showPopover) { t.popover = 'manual'; if (t.matches(':popover-open')) t.hidePopover(); t.showPopover(); }
    t.className = 'toast show ' + kind;
    clearTimeout(toast.t);
    toast.t = setTimeout(() => { t.className = 'toast'; if (t.showPopover && t.matches(':popover-open')) t.hidePopover(); }, 4500);
  }

  // Campo obrigatório só com espaços conta como vazio: antes salvava pessoa, serviço e negócio sem nome.
  document.addEventListener('change', (e) => { const x = e.target; if (x.required && /^(text|textarea|search)$/.test(x.type) && x.value && !x.value.trim()) x.value = ''; }, true);

  // Janela de baixo (formulários e detalhes)
  function sheet(title, bodyHtml, { onSubmit, submitText = 'Salvar' } = {}) {
    const d = $('#sheet'); d.setAttribute('aria-label', title); // o leitor de tela diz qual janela abriu
    d.innerHTML = `<form class="sheet-form" novalidate>
      <header><h2>${esc(title)}</h2><button type="button" class="icon-btn" data-close aria-label="Fechar">✕</button></header>
      <div class="sheet-body">${bodyHtml}</div>
      ${onSubmit ? `<footer><button type="submit" class="btn primary block">${esc(submitText)}</button></footer>` : ''}
    </form>`;
    const form = $('form', d);
    $('[data-close]', d).onclick = () => d.close();
    form.onsubmit = async (e) => {
      e.preventDefault();
      if (!onSubmit) return;
      if (!form.reportValidity()) return;
      const btn = $('[type=submit]', form);
      btn.disabled = true;
      try {
        const ok = await onSubmit(new FormData(form), form);
        if (ok !== false) d.close();
      } catch (err) { toast(friendly(err), 'bad'); } finally { btn.disabled = false; }
    };
    sheetEm = Date.now(); if (!d.open) d.showModal();
    return form;
  }
  let sheetEm = 0; // quando a janela abriu: o segundo toque de um toque duplo caía fora dela e a fechava na hora
  const closeSheet = () => { const d = $('#sheet'); if (d.open) d.close(); };
  $('#sheet').addEventListener('click', (e) => { if (e.target.id === 'sheet' && Date.now() - sheetEm > 400) closeSheet(); });

  // Botão que mostra "..." enquanto trabalha
  async function busy(btn, fn) {
    if (btn.disabled) return;
    const txt = btn.textContent;
    btn.disabled = true; btn.textContent = '…';
    try { await fn(); } catch (err) { toast(friendly(err), 'bad'); } finally { btn.disabled = false; btn.textContent = txt; }
  }

  /** Visual novo (25/11): vale no painel (html.v2). Login e primeiro acesso continuam como estavam. */
  function markV2(id) { document.documentElement.classList.toggle('v2', id === 'main'); syncThemeColor(); }
  function show(id) {
    // Enquanto a abertura roda, só guarda pra onde ir; ela troca de tela quando o símbolo terminar.
    if (splash === 'on' || splash === 'wait') {
      splashTo = id;
      if (splash === 'on') { splash = 'wait'; splashReady.then(leaveSplash); }
      return;
    }
    if ($('#offline')) { if (id !== 'main') return; $('#offline').remove(); } // a agenda salva está na tela: só sai quando o app abrir de verdade
    for (const s of ['login', 'onboard', 'main']) $('#' + s).hidden = s !== id;
    markV2(id);
    const boot = $('#boot');
    if (boot) boot.hidden = true;
  }

  // Abertura (toda vez que o app abre, logado ou não): o símbolo se desenha sozinho no meio
  // da tela enquanto o resto carrega por trás. Terminou o desenho (e o carregamento):
  // - sem login: o símbolo desliza pro cantinho dele e aparecem o nome, os campos e o botão;
  // - logado: a abertura some suave e o painel já está pronto embaixo.
  const splashReady = new Promise((res) => {
    const dot = document.querySelector('#boot .entre-logo .d:last-of-type');
    const a = dot && dot.getAnimations ? dot.getAnimations()[0] : null;
    if (a) a.finished.then(() => setTimeout(res, 700), res); // espera o nome "Entre" aparecer embaixo da logo
    setTimeout(res, 3200); // segurança: nunca prende a pessoa aqui
  });
  function leaveSplash() {
    if (splash !== 'wait') return; // um aviso de erro já tomou a tela
    splash = 'off';
    // 25/11 (desenho aprovado): depois do desenho da logo, um círculo verde cresce do meio e toma a tela.
    // Sem login: a logo e o nome sobem juntos até o lugar deles na tela de entrar e a folha do formulário sobe por baixo.
    // Logado: o verde vira o topo verde do painel e a abertura some.
    const id = splashTo, boot = $('#boot'), group = $('.boot-logo', boot), badge = $('.logo-badge', group);
    for (const s of ['login', 'onboard', 'main']) $('#' + s).hidden = s !== id;
    markV2(id);
    const sec = $('#' + id);
    let done = false;
    const end = (reveal) => {
      if (done) return;
      done = true;
      boot.hidden = true;
      boot.classList.remove('grow', 'out');
      if (group) { group.style.transform = ''; group.style.transition = ''; }
      if (reveal) { sec.classList.remove('intro'); sec.classList.add('reveal'); }
    };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !group) {
      if (id === 'login') sec.classList.add('reveal');
      boot.classList.add('out');
      setTimeout(() => end(false), 450);
      return;
    }
    boot.classList.add('grow');
    const target = id === 'login' && $('.lg-top', sec);
    if (target) {
      sec.classList.add('intro');
      setTimeout(() => {
        // move o conjunto (logo + nome) pelo centro da logo, até a logo da tela de entrar
        const toB = $('.logo-badge', target).getBoundingClientRect(), fromB = badge.getBoundingClientRect(), g = group.getBoundingClientRect();
        const k = toB.width / fromB.width;
        group.style.transformOrigin = `${fromB.left + fromB.width / 2 - g.left}px ${fromB.top + fromB.height / 2 - g.top}px`;
        group.style.transition = 'transform .85s cubic-bezier(.65, 0, .25, 1)';
        group.style.transform = `translate(${toB.left + toB.width / 2 - fromB.left - fromB.width / 2}px, ${toB.top + toB.height / 2 - fromB.top - fromB.height / 2}px) scale(${k})`;
        setTimeout(() => end(true), 900);
      }, 420);
    } else {
      setTimeout(() => { boot.classList.add('out'); setTimeout(() => end(false), 450); }, 850);
    }
  }

  // ------------------------------------------------------------------ login
  $('#loginForm').onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const btn = $('button[type=submit]', e.target);
    $('#loginError').textContent = ''; $('#loginError').className = 'error';
    btn.disabled = true;
    const { error } = await sb.auth.signInWithPassword({ email: String(f.get('email')).trim(), password: String(f.get('password')) });
    btn.disabled = false;
    if (error && /email not confirmed/i.test(error.message)) return void faltaConfirmar(String(f.get('email')).trim());
    if (error) $('#loginError').textContent = /invalid/i.test(error.message) ? 'E-mail ou senha errados.' : friendly(error);
  };
  /** Conta criada e e-mail nunca confirmado: antes, o app só dizia que faltava confirmar, e quem não achava o e-mail não tinha saída (28/12). */
  function faltaConfirmar(email) {
    const out = $('#loginError'); out.innerHTML = `Falta confirmar o e-mail. Abra o e-mail que mandamos para <b>${esc(email)}</b> e toque no botão. Se não achar, olhe no spam. <button type="button" class="link-btn" id="againBtn">Mandar o e-mail de novo</button>`;
    $('#againBtn').onclick = async (e) => {
      e.currentTarget.disabled = true;
      const { error } = await sb.auth.resend({ type: 'signup', email, options: { emailRedirectTo: location.origin + '/app/' } });
      if (!error) out.className = 'hint';
      out.textContent = error ? friendly(error) : `Mandamos de novo para ${email}. Olhe também a caixa de spam e abra só o e-mail mais novo.`;
    };
  }

  // "Esqueci minha senha" (27/11): manda um link para o e-mail; o link volta para o app e pede a senha nova.
  $('#forgotBtn')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget, email = String($('#loginForm input[name=email]').value || '').trim();
    const out = $('#loginError');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { out.textContent = 'Escreva o seu e-mail no campo acima e toque de novo em "Esqueci minha senha".'; $('#loginForm input[name=email]').focus(); return; }
    btn.disabled = true;
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + '/app/' });
    btn.disabled = false;
    out.className = !error || error.status === 429 || /rate|limit|security purposes/i.test(error.message) ? 'hint' : 'error'; // deu certo não é vermelho (28/12)
    out.textContent = error && /sending/i.test(error.message) ? 'Não deu para mandar o e-mail agora. Tente de novo daqui a alguns minutos.'
      : error && error.status !== 429 && !/rate|limit|security purposes/i.test(error.message) ? friendly(error)
      : `Se ${email} tiver conta no Entre, chega um e-mail com o link para criar a senha nova. Olhe também a caixa de spam.`;
  });
  function showNewPassword() {
    $('#loginForm').hidden = true;
    let f = $('#newPassForm');
    if (!f) {
      f = document.createElement('form');
      f.id = 'newPassForm'; f.className = 'lg-sheet'; f.noValidate = true;
      f.innerHTML = `<h2>Crie a senha nova</h2>
        <label>Senha nova<input name="p1" type="password" autocomplete="new-password" minlength="10" required></label>
        <p class="hint">${PASS_HINT}</p>
        <label>Repita a senha nova<input name="p2" type="password" autocomplete="new-password" minlength="10" required></label>
        <button class="btn primary block" type="submit">Salvar senha nova</button>
        <p class="error" id="npError" role="alert"></p>`;
      $('#loginForm').after(f);
      f.onsubmit = async (ev) => {
        ev.preventDefault();
        const d = new FormData(f), p1 = String(d.get('p1') || ''), p2 = String(d.get('p2') || '');
        if (!passOk(p1)) return void ($('#npError').textContent = PASS_RULE);
        if (p1 !== p2) return void ($('#npError').textContent = 'As duas senhas estão diferentes.');
        const b = $('button[type=submit]', f); b.disabled = true;
        // 21/12: o "Auth session missing!" de 15/12 era o link aberto sem sessão (outra aba, link vencido ou já usado).
        // Confere antes e, sem sessão, explica e volta para o "Esqueci minha senha" em vez de mostrar o erro em inglês.
        const { data: cur } = await sb.auth.getSession();
        if (!cur?.session) { b.disabled = false; return void linkVencido(true); }
        const { error } = await sb.auth.updateUser({ password: p1 });
        b.disabled = false;
        if (error && /session/i.test(error.message)) return void linkVencido(true);
        if (error) return void ($('#npError').textContent = /same|different/i.test(error.message) ? 'Escolha uma senha diferente da antiga.' : friendly(error));
        RECOVERY = false;
        history.replaceState(null, '', location.pathname + location.search);
        f.remove(); $('#loginForm').hidden = false;
        toast('Senha nova salva ✅', 'ok');
        if (S.session && !S.started) { S.started = true; start().catch(fatal); }
      };
    }
    show('login');
  }

  // Link de senha vencido, já usado ou aberto sem sessão: volta para o login com o aviso e o e-mail para pedir outro.
  // 01/01: o erro do e-mail de confirmar a conta chega igual ao da senha. Quem acabava de se cadastrar lia "link de senha" e não achava a saída. daSenha = veio da tela de criar a senha nova.
  function linkVencido(daSenha = false) {
    RECOVERY = false;
    history.replaceState(null, '', location.pathname);
    $('#newPassForm')?.remove();
    $('#loginForm').hidden = false;
    show('login');
    const out = $('#loginError');
    if (daSenha === true) { out.textContent = 'Esse link de senha venceu ou já foi usado. Escreva seu e-mail e toque em "Esqueci minha senha" para receber outro. Abra só o link mais novo, uma vez.'; return; }
    out.innerHTML = 'Esse link venceu ou já foi usado. Acabou de criar a conta? Tente entrar, porque ela pode já estar confirmada. Se não der, escreva seu e-mail e toque em <button type="button" class="link-btn" id="reconfirma">Mandar a confirmação de novo</button>. Para trocar a senha, toque em "Esqueci minha senha".';
    $('#reconfirma').onclick = () => {
      const campo = $('#loginForm').elements.email, email = campo.value.trim();
      if (!email || !campo.checkValidity()) { toast('Escreva o seu e-mail primeiro.', 'warn'); return campo.focus(); }
      faltaConfirmar(email); $('#againBtn').click();
    };
  }

  // Convite para a equipe (23/12): o link traz o e-mail depois do #, que não vai para servidor nenhum.
  let convidado = '';
  try { convidado = decodeURIComponent((/^#equipe=([^&]+)$/.exec(location.hash) || [])[1] || '').slice(0, 120); } catch { /* link cortado: entra pela tela normal */ }
  if (convidado) { store.set('equipe', '1'); history.replaceState(null, '', location.pathname + location.search); }
  /** Quem foi convidado cria a própria senha. O acesso só vale depois de confirmar o e-mail. */
  function showJoin(email) {
    $('#loginForm').hidden = true;
    let f = $('#joinForm');
    if (!f) { f = document.createElement('form'); f.id = 'joinForm'; f.className = 'lg-sheet'; f.noValidate = true; $('#loginForm').after(f); }
    const entrar = () => { convidado = ''; f.remove(); $('#loginForm').hidden = false; $('#loginForm input[name=email]').value = email; };
    f.innerHTML = `<h2>Crie o seu acesso</h2>
      <p class="hint">Você recebeu um convite para a equipe. Use este e-mail: é ele que tem o convite.</p>
      <label>E-mail<input name="email" type="email" autocomplete="username" value="${esc(email)}" required></label>
      <label>Crie uma senha<input name="p1" type="password" autocomplete="new-password" minlength="10" required></label>
      <p class="hint">${PASS_HINT}</p>
      <button class="btn primary block" type="submit">Criar acesso</button>
      <p class="error" id="joinError" role="alert"></p>
      <p class="hint"><button type="button" class="link-btn" id="joinLogin">Já tenho conta no Entre</button></p>
      <p class="hint lg-terms">Ao criar, você concorda com os <a href="/termos.html" target="_blank" rel="noopener">Termos de uso</a> e a <a href="/privacidade.html" target="_blank" rel="noopener">Política de Privacidade</a>.</p>`;
    $('#joinLogin', f).onclick = entrar;
    f.onsubmit = async (ev) => {
      ev.preventDefault();
      const d = new FormData(f), mail = String(d.get('email')).trim(), senha = String(d.get('p1') || ''), erro = $('#joinError', f), b = $('[type=submit]', f);
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)) return void (erro.textContent = 'Confira o e-mail.');
      if (!passOk(senha)) return void (erro.textContent = PASS_RULE);
      b.disabled = true; erro.textContent = '';
      const { data, error } = await sb.auth.signUp({ email: mail, password: senha, options: { emailRedirectTo: location.origin + '/app/', data: { termos_de: '2027-01-02', privacidade_de: '2026-12-31', aceitou_em: new Date().toISOString() } } }); // 28/12: qual versão dos termos a pessoa aceitou, e quando
      b.disabled = false; email = mail;
      if (error) return void (erro.textContent = /already registered/i.test(error.message) ? 'Esse e-mail já tem conta. Toque em "Já tenho conta no Entre".' : friendly(error));
      if (data.session) return void entrar(); // sem confirmação de e-mail: o app já abre sozinho
      if (data.user?.identities?.length === 0) return void (erro.textContent = 'Esse e-mail já tem conta. Toque em "Já tenho conta no Entre".');
      f.innerHTML = `<h2>Falta confirmar o e-mail</h2><p>Abra o e-mail que mandamos para <b>${esc(mail)}</b> e toque no botão. Se não achar, olhe no spam.</p><button type="button" class="btn primary block" id="joinOk">Já confirmei, entrar</button>`;
      $('#joinOk', f).onclick = entrar;
    };
    show('login');
  }

  async function boot() {
    loadFonts(store.get('style')); // o estilo salvo neste celular já vale na primeira tela
    applyMode();
    // Link do e-mail que deu erro (ex.: #error_code=otp_expired): avisa em português em vez de abrir a tela vazia.
    if (/error_code=|error_description=/.test(location.hash)) setTimeout(() => linkVencido(), 0);
    else if (!RECOVERY && savedAgenda()) { // sem sinal, a entrada pode levar meio minuto para desistir: mostra logo a agenda salva
      if (navigator.onLine === false) showOffline();
      else setTimeout(() => { if (['login', 'onboard', 'main'].every((x) => $('#' + x).hidden) && !splashTo) showOffline(); }, 6000);
    }
    sb.auth.onAuthStateChange((event, session) => {
      S.session = session;
      if (event === 'SIGNED_OUT') store.set('agenda', ''); // saiu da conta: a agenda não fica no aparelho
      if (event === 'SIGNED_OUT') store.set('comeco', '');
      if (!session) FOTOS.clear(); // a foto de cliente não fica para quem entrar depois (28/12)
      // Sem internet a sessão vencida não renova e chega vazia, mas a pessoa não saiu: a agenda salva ainda está aqui.
      if (!session && event !== 'SIGNED_OUT' && !RECOVERY && savedAgenda()) return showOffline();
      // Veio pelo link de "esqueci minha senha": primeiro cria a senha nova, depois abre o app.
      if (event === 'PASSWORD_RECOVERY') RECOVERY = true;
      if (session && RECOVERY) { setTimeout(showNewPassword, 0); return; }
      // Saiu da conta: o tema do negócio não fica no aparelho; volta para o estilo do Entre.
      // 24/12: a conta saiu em outra aba, ou a senha mudou: a ficha aberta ficava por cima da tela de entrar, com nome, telefone e quanto a pessoa gastou, e a busca ia para quem entrasse depois.
      if (!session) { goSeq++; closeSheet(); $('#sheet').innerHTML = ''; $('#sheet').removeAttribute('aria-label'); $('#view').innerHTML = ''; $('#folha')?.remove(); S.bk.clear(); Object.assign(S, { conv: null, clientQuery: '', clientCache: null, ins: null, agStaff: undefined });
        S.started = false; S.biz = null; S.previewStyle = null; applyStyle('entre'); show('login'); if (convidado) showJoin(convidado); return; }
      if (!S.started) {
        S.started = true;
        // Se a primeira carga falhar (sem internet), mostra o erro com botão em vez de tela em branco.
        setTimeout(() => start().catch((err) => {
          console.error(err);
          S.started = false;
          if ($('#main').hidden && semRede(err) && savedAgenda()) return showOffline();
          if ($('#main').hidden && $('#onboard').hidden) { $('#login').hidden = true; bootMsg(friendly(err), true); } else toast(friendly(err), 'bad');
        }), 0);
      }
    });
  }
  function fatal(err) { console.error(err); toast(friendly(err), 'bad'); }

  // ---------- Agenda sem internet (23/12): os próximos dias ficam no aparelho, só para ver. Nada é marcado nem mudado por aqui.
  const NO_APP = /^\/app\//.test(location.pathname); // na demonstração e nos testes não guarda nada
  const semRede = (err) => navigator.onLine === false || /Failed to fetch|NetworkError|Load failed|Sem internet/i.test(err?.message || String(err));
  let guardouEm = 0, guardaT;
  /** Depois de cada tela, no máximo uma vez a cada 90 segundos (a última mudança sempre entra). */
  function guardaAgenda() {
    if (!NO_APP || !S.biz) return;
    clearTimeout(guardaT);
    guardaT = setTimeout(async () => {
      if (!S.biz || document.hidden) return;
      const b = S.biz, t = today();
      guardouEm = Date.now();
      // 24/12: guardava só os 500 primeiros. Num salão cheio, os últimos dias apareciam como "Nada marcado".
      const { data, error } = await allRows(() => sb.from('bookings').select(BOOK_SEL).eq('business_id', b.id).gte('starts_at', dayStartIso(t)).lt('starts_at', dayStartIso(addDays(t, 8)))
        .in('status', ['pending', 'confirmed', 'done', 'block']).order('starts_at').order('id'), 5000);
      if (error || S.biz?.id !== b.id) return; // trocou de negócio ou saiu no meio
      store.set('agenda', JSON.stringify({ negocio: b.name, fuso: tz(), em: Date.now(), ate: addDays(t, 7), linhas: data.map((x) => {
        const p = partsOf(x.starts_at), h = blockHours(x) || [p.time, partsOf(x.ends_at).time];
        return { d: p.date, h, s: x.status, n: bookingName(x), q: [x.status === 'block' ? '' : bkSvc(x), staffName(x.staff_id)].filter(Boolean).join(' · ') };
      }) }));
    }, Math.max(1500, guardouEm + 90000 - Date.now()));
  }
  /** A agenda guardada neste aparelho. Com mais de 7 dias já não serve: some. */
  function savedAgenda() {
    try {
      const a = JSON.parse(store.get('agenda') || 'null');
      if (!a || !Array.isArray(a.linhas)) return null;
      // Velha demais, ou a conta já saiu deste aparelho (a entrada do Supabase não está mais aqui): some.
      if (Date.now() - a.em > 7 * 864e5 || !Object.keys(localStorage).some((k) => /^sb-.+-auth-token$/.test(k))) { store.set('agenda', ''); return null; }
      return a;
    } catch { return null; }
  }
  function offlineHtml(a) {
    const t = localParts(new Date(), a.fuso).date, em = localParts(new Date(a.em), a.fuso), quando = em.date === t ? `hoje às ${em.time}` : em.date === addDays(t, -1) ? `ontem às ${em.time}` : `em ${em.date.slice(8, 10)}/${em.date.slice(5, 7)} às ${em.time}`;
    const dias = []; for (let d = t; d <= a.ate; d = addDays(d, 1)) dias.push(d);
    return `<p class="banner">Salva ${esc(quando)}. O que mudou depois disso não aparece aqui. Só dá para ver, não para marcar.</p>
      ${dias.map((d) => { const l = a.linhas.filter((x) => x.d === d); return `<h3 class="sec-title small">${d === t ? 'Hoje' : d === addDays(t, 1) ? 'Amanhã' : esc(WD[weekdayOf(d)])}, ${d.slice(8, 10)}/${d.slice(5, 7)}</h3>
        ${l.length ? `<div class="card list flush">${l.map((x) => `<div class="row"><span class="time"><b>${esc(x.h[0])}</b><small>${esc(x.h[1])}</small></span><span class="grow"><b>${esc(x.n)}</b><small>${esc(x.q)}</small></span>${x.s === 'confirmed' || x.s === 'block' ? '' : `<span class="chip ${STATUS[x.s]?.[1] || ''}">${esc(STATUS[x.s]?.[0] || '')}</span>`}</div>`).join('')}</div>` : '<p class="muted small">Nada marcado.</p>'}`; }).join('')}`;
  }
  /** O app não conseguiu abrir: a agenda salva toma a tela. Voltou a internet, abre sozinho. */
  function showOffline() {
    const a = savedAgenda();
    if (!a || $('#offline') || !$('#main').hidden) return;
    splash = 'off'; $('#boot').hidden = true;
    for (const s of ['login', 'onboard']) $('#' + s).hidden = true;
    const el = document.createElement('main');
    el.id = 'offline';
    el.innerHTML = `<header><small>${esc(a.negocio)}</small><h1>Sem internet</h1><button type="button" class="btn small" id="offTry">Tentar de novo</button></header><div class="off-body">${offlineHtml(a)}</div>`;
    $('#main').before(el);
    document.documentElement.classList.add('v2');
    $('#offTry').onclick = () => location.reload();
  }
  window.addEventListener('online', () => { if ($('#offline')) location.reload(); });

  /** Guarda os arquivos do app para ele abrir sem internet. Com internet, quem vale é sempre a versão publicada (sw.js). */
  async function guardaApp() {
    if (!NO_APP || !('serviceWorker' in navigator) || !window.caches) return;
    await navigator.serviceWorker.register('/sw.js');
    const nome = 'entre-app ' + [...document.querySelectorAll('script[src], link[rel=stylesheet]')].map((x) => (x.src || x.href).split('v=')[1]).filter(Boolean).join(' ');
    if (await caches.has(nome) && store.get('casca') === nome) return;
    const r = await fetch('/app/', { cache: 'no-cache' });
    if (!r.ok) return;
    const html = await r.clone().text(), c = await caches.open(nome);
    // A página e os arquivos que ELA pede: nunca uma mistura de duas versões. addAll guarda todos ou nenhum.
    await c.addAll([...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css|woff2)(?:\?[^"]*)?)"/g)].map((m) => m[1]));
    await c.put('/app/', r);
    store.set('casca', nome);
    for (const k of await caches.keys()) if (k.startsWith('entre-app') && k !== nome) await caches.delete(k);
  }

  // ---------- Versão nova (24/12). O app aberto não se atualiza sozinho: no tablet do balcão, a versão velha ficava dias depois de publicar.
  let versaoEm = Date.now();
  /** De meia em meia hora, com o app na tela, pergunta qual versão está publicada. É a página do app, de poucos KB. */
  async function olhaVersao() {
    if (!NO_APP || !APP_V || S.nova || document.hidden || Date.now() - versaoEm < 30 * MIN) return;
    versaoEm = Date.now();
    const r = await fetch('/app/', { cache: 'no-cache' }), v = r.ok && /app\.js\?v=(\w+)/.exec(await r.text())?.[1];
    S.nova = !!v && v !== APP_V; // resposta estranha (Wi-Fi que pede login, por exemplo) não é versão nova
  }
  /** Só entra na troca de tela ou na volta ao app: no meio do uso, empurraria a tela embaixo do dedo. Fica no topo e não cobre nada. */
  function faixaNova() {
    if (!S.nova || $('#novaV')) return;
    const b = document.createElement('button');
    b.type = 'button'; b.id = 'novaV'; b.className = 'nova-v'; b.innerHTML = 'Versão nova. <b>Toque para atualizar</b>'; b.onclick = atualiza;
    $('#view').before(b);
  }
  /** Quem recarrega é a pessoa, e o que ela está escrevendo ou salvando não some sem ela saber. */
  function atualiza() {
    if (navigator.onLine === false) return toast('Sem internet agora. Tente de novo daqui a pouco.', 'warn');
    if ($$('button').some((b) => b.disabled && b.textContent === '…')) return toast('Espere terminar de salvar e toque de novo.', 'warn');
    if ($$('#view textarea, #view input, #view select').some(porSalvar) && !confirm('Tem algo nesta tela que você ainda não salvou nem enviou. Se atualizar agora, isso se perde. Atualizar mesmo assim?')) return;
    location.reload();
  }
  /** Mudado e ainda não salvo? A conversa se redesenha com o rascunho dentro ("Assumir esta conversa"), e aí ele parece ser o valor de sempre: ali vale qualquer texto. */
  function porSalvar(x) {
    if (x.closest('#composer')) return !!x.value.trim();
    if (x.type === 'checkbox' || x.type === 'radio') return x.checked !== x.defaultChecked;
    if (x.tagName === 'SELECT') return x.selectedIndex !== Math.max(0, [...x.options].findIndex((o) => o.defaultSelected));
    return !/^(search|file|hidden)$/.test(x.type) && x.value !== x.defaultValue;
  }
  const vigiaVersao = () => olhaVersao().catch(() => { /* sem internet: tenta na próxima */ });
  setInterval(vigiaVersao, POLL_MS);
  document.addEventListener('visibilitychange', () => { if (document.hidden) return; if (S.nova && S.biz && livre()) faixaNova(); vigiaVersao(); });

  /** O negócio que abre: o último usado neste aparelho; senão, o da própria pessoa. */
  const meuNegocio = () => S.bizList.find((b) => b.id === store.get('biz')) || S.bizList.find((b) => b.owner_id === S.session?.user?.id) || S.bizList[0];
  /** Os negócios desta pessoa. O que ela criou vem inteiro; o em que ela é da equipe vem por equipe_negocios(), sem a cobrança e o que é só do dono (27/12). Banco que ainda não tem a função: a linha da tabela, como era. */
  async function leNegocios() {
    const [l, e] = await Promise.all([sb.from('businesses').select('*').order('created_at'), sb.rpc('equipe_negocios')]), todos = must(l), daEquipe = ouVazio(e) || [];
    return [...todos.filter((b) => !daEquipe.some((x) => x.id === b.id)), ...daEquipe].sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
  }
  /** Só o negócio aberto, de novo. Sumiu: undefined. */
  const leEste = async () => { const id = S.biz.id; return (isOwner() ? must(await sb.from('businesses').select('*').eq('id', id).limit(1)) : await leNegocios()).find((b) => b.id === id); };
  async function start() {
    S.bizList = await leNegocios();
    // Equipe (23/12): 'equipe' = abriu um convite, ou já é da equipe de alguém. Os convites são do e-mail confirmado desta conta.
    const daEquipe = store.get('equipe') === '1';
    if (!S.bizList.length || daEquipe) {
      const { data, error } = await sb.rpc('equipe_entrar');
      if (error) console.warn('convites indisponíveis', error);
      const novo = [].concat(data || []).map((x) => (typeof x === 'string' ? x : Object.values(x)[0]));
      if (novo.length) {
        // 24/12: quem já tem negócio continua nele. Qualquer um convida pelo e-mail: um salão com o mesmo nome abria no lugar do dela, sem ela tocar em nada, e os clientes novos iam para o estranho.
        const tinha = meuNegocio();
        store.set('biz', tinha?.id || novo[0]);
        S.bizList = await leNegocios();
        toast(tinha ? `${S.bizList.find((b) => b.id === novo[0])?.name || 'Outro negócio'} pôs você na equipe. Para abrir, vá em Ajustes.` : 'Pronto! Você já está na equipe.', 'ok');
      }
    }
    if (!S.bizList.length) {
      store.set('agenda', '');
      if (!daEquipe) return showOnboarding();
      // Convite para outro e-mail, ou o acesso foi tirado: não abre o cadastro de negócio, que não é o caso.
      const mail = S.session?.user?.email || '';
      store.set('equipe', '');
      await sb.auth.signOut();
      $('#loginError').textContent = `${mail} não tem acesso a nenhum negócio. Peça para quem cuida da conta convidar exatamente este e-mail.`;
      return;
    }
    S.biz = meuNegocio();
    store.set('equipe', isOwner() ? '' : '1');
    applyStyle(S.biz.theme);
    await loadBizData(); voltaCronos();
    S.day = today();
    show('main');
    renderTop();
    go(S.tab);
    billReturn();
    setTimeout(() => guardaApp().catch((e) => console.warn('app sem cópia no aparelho', e)), 5000); // sem pressa: primeiro a tela
  }

  async function loadBizData() {
    const id = S.biz.id, n = S.leN = (S.leN || 0) + 1, vale = () => S.biz?.id === id && !(S.leuN > n); // trocou de negócio, ou saiu, enquanto lia; ou uma leitura que começou depois já chegou (sinal ruim): esta é velha
    const conta = `${id} ${S.session?.user?.id}`; if (S.euDe !== conta) S.eu = isOwner() ? null : { nome: '' }; // outro negócio, ou outra pessoa neste aparelho: quem era antes não vale, mesmo que a leitura falhe
    const [services, staff, hours, special] = await Promise.all([
      sb.from('services').select('*').eq('business_id', id).order('name'),
      isOwner() ? sb.from('staff').select('*').eq('business_id', id).order('name') : sb.rpc('equipe_colegas', { p_negocio: id }), // a equipe não recebe a comissão dos colegas
      sb.from('opening_hours').select('*').eq('business_id', id),
      sb.from('special_days').select('day, ranges, staff_ids').eq('business_id', id).gte('day', addDays(today(), -800)).order('day').limit(1000), // 24/12: eram 92 dias, e o relatório de um mês mais velho mudava conforme o dia em que era aberto
    ]);
    if (!vale()) return;
    const novo = { special: ouVazio(special), services: must(services), staff: must(staff), hours: must(hours) }; // tudo ou nada: não mistura a equipe de um negócio com os serviços de outro
    novo.eu = isOwner() ? null : (ouVazio(await sb.rpc('equipe_eu', { p_negocio: id })) || [])[0] || { nome: '' }; // quem sou eu na equipe: nome, profissional e a minha porcentagem. A internet falhou: dá erro e fica quem já era. Calada, a releitura de 5 em 5 minutos fazia a pessoa da equipe virar ninguém
    novo.links = novo.staff.length ? must(await sb.from('staff_services').select('staff_id, service_id, price_cents, duration_min').in('staff_id', novo.staff.map((p) => p.id))) : [];
    if (vale()) { S.leuN = n; Object.assign(S, novo, { euDe: conta }); }
  }
  async function reloadBiz() {
    const biz = await leEste();
    // O negócio sumiu (apagado em outro aparelho ou pelo suporte): recomeça em vez de travar com erro.
    if (!biz) { store.set('biz', ''); start().catch(fatal); throw new Error('Esse negócio não existe mais. Recarregando…'); }
    S.biz = biz;
    S.bizList = S.bizList.map((x) => (x.id === biz.id ? biz : x)); // quem tem dois negócios troca por esta lista
    renderTop();
  }

  function renderTop() {
    // Logo do salão (se ela subiu uma) ou o símbolo do Entre
    const mark = $('#bizMark');
    if (mark) {
      mark.innerHTML = S.biz.logo_url ? '<img alt="">' : LOGO();
      if (S.biz.logo_url) $('img', mark).src = S.biz.logo_url;
    }
    $('#bizName').textContent = S.biz.name;
    $('#bizKind').textContent = KINDS[S.biz.kind]?.label || 'Meu negócio';
    const pill = $('#botPill');
    pill.className = 'pill ' + (botOn() ? 'on' : 'off');
    pill.innerHTML = `<i></i><span class="pl-long">Secretária${S.biz.wa_phone_number_id ? ' ' : ': '}</span>${botWord()}`;
  }
  // A secretária só responde de verdade com o WhatsApp do negócio conectado.
  // wa_status vazio = ligado na mão pela equipe Entre (como era antes de o dono conectar sozinho).
  const waState = (b = S.biz) => !b.wa_phone_number_id ? 'none' : b.wa_status || 'connected';
  const botOn = () => waState() === 'connected' && !!S.biz.assistant_enabled && billState().ok;
  const botWord = () => waState() === 'none' ? 'falta conectar' : waState() === 'disconnected' ? 'desconectada' : waState() !== 'connected' ? 'conectando' : !billState().ok ? 'parada' : S.biz.assistant_enabled ? 'ligada' : 'desligada';

  // ---- Cobrança da assinatura (06/12/2026, desenho aprovado: claude.ai/artifact/9ReBxqw165tjLZBspdVZNM).
  // Cartão automático ou Pix todo mês, pelo Mercado Pago (função "cobranca"), 7 dias grátis sem cartão, 3 dias de folga se a cobrança não passar.
  // billState segue as MESMAS regras de supabase/functions/whatsapp/cobranca.js (billingState). Mudou lá, mude aqui.
  // Negócio sem billing_status (demonstração, dados de mentira) = liberado, e nada disso aparece.
  const PLAN_INFO = {
    start: { name: 'Start', cents: 7900, convs: 100, sub: '100 conversas · umas 3 pessoas por dia · 1 profissional, e só você no app' },
    pro: { name: 'Pro', cents: 14900, convs: 250, sub: '250 conversas · umas 8 pessoas por dia · até 3 profissionais · avisos no celular, resumo da semana e mais 2 pessoas no app' },
    max: { name: 'Max', cents: 22900, convs: 500, sub: '500 conversas · umas 16 pessoas por dia · profissionais sem limite · equipe toda no app, com avisos no celular dela · resumo todo dia · ajuda do Eduardo no mesmo dia' },
  };
  const PACOTE = { cents: 7900, convs: 100 }; // pacote extra (01/01): a mesma conta de cobranca.js
  function billState(b = S.biz, now = new Date()) {
    const st = b?.billing_status, n = now.getTime(), t = (x) => (x ? new Date(x).getTime() : NaN);
    if (!st || st === 'free') return { ok: true, stage: 'free' };
    if (st === 'active') return { ok: true, stage: 'active' };
    if (st === 'trial') {
      // 22/12: os 7 dias começam quando o WhatsApp é conectado (gatilho businesses_trial_connect). Até lá, nada vence.
      // 24/12: conexão em "Falta terminar" ainda não começou nada (é a regra do banco). A tela dizia "Seu teste grátis acabou" a quem tinha os 7 dias inteiros.
      if (!b.trial_started_at && (!b.wa_phone_number_id || /^(connecting|disconnected)$/.test(b.wa_status || ''))) return { ok: true, stage: 'trial_wait' };
      const e = t(b.trial_ends_at);
      return e > n ? { ok: true, stage: 'trial', until: b.trial_ends_at, daysLeft: Math.ceil((e - n) / 864e5) } : { ok: false, stage: 'trial_over' };
    }
    if (st === 'past_due') return t(b.grace_until) > n ? { ok: true, stage: 'grace', until: b.grace_until } : { ok: false, stage: 'unpaid' };
    if (st === 'cancelled') return t(b.paid_until) > n ? { ok: true, stage: 'cancelling', until: b.paid_until } : { ok: false, stage: 'cancelled' };
    return { ok: false, stage: 'blocked' };
  }
  const trialReused = (b = S.biz) => billState(b).stage === 'trial_over' && new Date(b.trial_ends_at) <= new Date(new Date(b.created_at).getTime() + 60e3);
  const billDm = (iso) => { const p = localParts(new Date(iso), tz()).date; return `${p.slice(8, 10)}/${p.slice(5, 7)}`; };
  // "hoje", "amanhã" ou "na sexta, 11/12" (sem o "na"/"no" quando vem depois de "até": "até sexta, 11/12")
  const billDay = (iso, prep = true) => {
    const d = localParts(new Date(iso), tz()), t0 = today();
    if (d.date === t0) return 'hoje';
    if (d.date === addDays(t0, 1)) return 'amanhã';
    const w = WD[d.weekday].toLowerCase();
    return `${prep ? (/^(sábado|domingo)$/.test(w) ? 'no ' : 'na ') : ''}${w}, ${billDm(iso)}`;
  };
  async function billCall(acao, extra = {}) {
    const { data, error } = await sb.functions.invoke('cobranca', { body: { acao, negocio: S.biz.id, ...extra } });
    if (error) {
      let msg = '';
      try { msg = (await error.context?.json())?.erro || ''; } catch { /* resposta sem JSON */ }
      throw new Error(msg || 'Não consegui falar com o Mercado Pago. Tente de novo.');
    }
    if (data?.erro) throw new Error(data.erro);
    return data;
  }
  // Troca de plano. As regras valem no servidor (cobranca.js e pix.js); aqui é só para explicar antes. 01/01: quem sobe no meio do mês paga a diferença dos dias que faltam, no cartão e no Pix.
  /** Dia da próxima cobrança (+n meses), "12/01". '' se não dá para saber. */
  function chargeDay(b, plus = 0) {
    if (!b.next_charge_at || new Date(b.next_charge_at) < new Date()) return '';
    const [y, m, d] = localParts(new Date(b.next_charge_at), tz()).date.split('-').map(Number);
    const last = new Date(Date.UTC(y, m + plus, 0)).getUTCDate();
    return `${String(Math.min(d, last)).padStart(2, '0')}/${String(((m - 1 + plus) % 12) + 1).padStart(2, '0')}`;
  }
  function planChangeText(b, k) {
    const P = PLAN_INFO[b.plan], N = PLAN_INFO[k], day = chargeDay(b), em = day ? `, em ${day}` : '';
    if (k === b.plan) return b.next_plan ? `Você continua no ${P.name}, e a mudança para o ${PLAN_INFO[b.next_plan].name} é cancelada.` : '';
    if (!b.paid_plan && !b.unpaid_plan) return `A troca vale agora. A primeira cobrança${day ? ` (${day})` : ''} já vem no valor do ${N.name}: ${money(N.cents)}.`;
    if (N.cents > P.cents) return day ? `Você paga agora ${money(pixDiferenca(b, k))}, a diferença dos dias que faltam até ${day}, na página do Mercado Pago. O ${N.name} vale assim que esse pagamento passar, com mais ${maisConversas(b, k)} conversas até ${day}. Depois, são ${money(N.cents)} por mês, no cartão da assinatura.`
      : `Você paga agora só a diferença dos dias que faltam neste mês, na página do Mercado Pago. O ${N.name} vale assim que esse pagamento passar. Depois, são ${money(N.cents)} por mês.`;
    return `Você continua no ${P.name} até a próxima cobrança${em}. Ela já vem no valor do ${N.name}: ${money(N.cents)}.`;
  }
  // Mensalidade por Pix (30/12). As regras valem no servidor (supabase/functions/cobranca/pix.js); aqui é só para mostrar e explicar antes.
  const porPix = (b = S.biz) => ['active', 'past_due'].includes(b.billing_status) && !b.mp_preapproval_id && !!b.paid_until;
  const pixDias = (b = S.biz) => (new Date(b.paid_until) - new Date()) / 864e5;
  const faltaNoMes = (b) => Math.ceil(Math.max(0, (new Date(b.mp_preapproval_id ? b.next_charge_at : b.paid_until) - Math.max(new Date(), new Date(b.trial_ends_at || 0))) / 864e5)); // dias inteiros: diferenca em pix.js
  const pixDiferenca = (b, k) => { const d = faltaNoMes(b); return Math.max(100, Math.round((PLAN_INFO[k].cents - PLAN_INFO[b.plan].cents) * (Math.floor(d / 31) * 30 + Math.min(30, d % 31)) / 30)); };
  const maisConversas = (b, k) => { const d = faltaNoMes(b), r = d % 31; return Math.round((PLAN_INFO[k].convs - PLAN_INFO[b.plan].convs) * (d && !r ? 1 : Math.min(30, r) / 30)); };
  /** O que acontece ao escolher o plano k no Pix: { texto, botao, valor }. */
  function pixEscolha(b, k) {
    const N = PLAN_INFO[k], P = PLAN_INFO[b.plan] || PLAN_INFO.pro, s = billState(b), gera = (c) => `Gerar Pix de ${money(c)}`;
    if (!(b.billing_status === 'active' && porPix(b) && pixDias(b) > 0)) {
      const quando = s.stage === 'trial' ? `O mês pago só começa em ${billDm(s.until)}, quando o teste grátis acaba.` : s.stage === 'cancelling' ? `O mês novo começa em ${billDm(s.until)}, quando acaba o que você já tem.`
        : s.stage === 'grace' ? 'Pagando agora, a secretária não para.' : 'Assim que o Pix cair, a secretária volta.';
      return { texto: `O código aparece aqui, e você paga no aplicativo de qualquer banco. ${quando} Todo mês sai um Pix novo, e o aplicativo avisa antes de vencer.`, botao: gera(N.cents), valor: N.cents };
    }
    const dia = billDm(b.paid_until);
    if (N.cents > P.cents) { const v = pixDiferenca(b, k); return { texto: `O ${N.name} vale assim que o Pix cair. Agora você paga só a diferença dos dias que faltam até ${dia}, e entram mais ${maisConversas(b, k)} conversas neste mês. Depois, são ${money(N.cents)} por mês.`, botao: gera(v), valor: v }; }
    if (pixDias(b) <= 7) return { texto: k === b.plan ? `Este Pix paga o mês que começa em ${dia}.` : `O ${N.name} começa em ${dia}, quando acaba o mês do ${P.name} que você já pagou.`, botao: gera(N.cents), valor: N.cents };
    if (k !== b.plan) return { texto: `Você continua no ${P.name} até ${dia}. O próximo Pix já vem no valor do ${N.name}: ${money(N.cents)}.`, botao: `Mudar para o ${N.name}`, valor: 0 };
    return b.next_plan ? { texto: `Você continua no ${P.name}, e a mudança para o ${PLAN_INFO[b.next_plan].name} é cancelada.`, botao: `Continuar no ${P.name}`, valor: 0 }
      : { texto: `O mês está pago até ${dia}. O próximo Pix aparece aqui 7 dias antes.`, botao: 'O mês já está pago', valor: 0, nada: true };
  }
  /** A janela com o código. Pergunta ao servidor se caiu, enquanto estiver aberta. */
  function pixSheet(x) {
    const antes = { ate: S.biz.paid_until || '', plano: S.biz.plan }, form = sheet('Pagar por Pix', `
      <p class="pix-valor"><b>${esc(money(x.valor))}</b><small>${x.tipo === 'pacote' ? `pacote extra, mais ${PACOTE.convs} conversas` : x.tipo === 'subir' ? `diferença para o ${esc(PLAN_INFO[x.plano].name)}` : `Entre ${esc(PLAN_INFO[x.plano].name)}, 1 mês`}</small></p>
      <button type="button" class="btn primary block" id="pixCopia">Copiar código Pix</button>
      <p class="muted small">No aplicativo do seu banco, abra o Pix, escolha "Pix copia e cola" e cole o código.</p>
      ${/^[A-Za-z0-9+/=]+$/.test(x.imagem || '') ? `<details class="pix-qr"><summary>Pagar com outro celular</summary><img src="data:image/png;base64,${x.imagem}" alt="QR code do Pix" width="220" height="220"></details>` : ''}
      <p class="pix-espera" role="status"><i aria-hidden="true"></i><span>Esperando o pagamento. Pode ir ao banco e voltar: esta tela avisa quando cair.</span></p>
      <p class="muted small">O código vale até ${esc(billDay(x.vence, false))}, às ${esc(localParts(new Date(x.vence), tz()).time)}.</p>`);
    $('#pixCopia', form).onclick = async () => { try { await navigator.clipboard.writeText(x.codigo); toast('Código Pix copiado ✅', 'ok'); } catch { prompt('Copie o código Pix:', x.codigo); } };
    const aberta = () => $('#sheet').open && form.isConnected, fim = Date.now() + 30 * 60e3; let vez = false;
    const ve = async () => {
      if (vez || !aberta() || document.hidden) return; vez = true;
      try {
        const r = await billCall('conferir', { pix: x.id });
        if (aberta() && (r?.pix_pago || r?.status === 'active' && (new Date(r.pago_ate || 0).getTime() !== new Date(antes.ate || 0).getTime() || r.plano !== antes.plano))) {
          await reloadBiz(); clearInterval(relogio); closeSheet(); toast(x.tipo === 'pacote' ? `Pix recebido: mais ${PACOTE.convs} conversas ✅` : 'Pix recebido ✅', 'ok'); go('ajustes');
        }
      } catch (e) { console.warn('conferir Pix', e); } finally { vez = false; }
    };
    const volta = () => { if (!document.hidden) ve(); }, relogio = setInterval(() => { if (!aberta() || Date.now() > fim) { clearInterval(relogio); document.removeEventListener('visibilitychange', volta); } else ve(); }, 5000);
    document.addEventListener('visibilitychange', volta);
  }
  /** Cartão do plano. where = 'ajustes' (sempre que houver cobrança) ou 'inicio' (só quando pede atenção). */
  function billCardHtml(where) {
    const b = S.biz, s = billState(b), P = PLAN_INFO[b.plan] || PLAN_INFO.pro;
    const dark = (tag, title, text, btn, btnAttr, extra = '') => `<section class="card bill-card dark">${tag ? `<span class="bill-tag">${esc(tag)}</span>` : ''}
      <h3>${esc(title)}</h3><p>${text}</p>${btn ? `<button type="button" class="btn bill-go block" ${btnAttr}>${esc(btn)}</button>` : ''}${extra}</section>`;
    // Quem está com o cartão recusado também pode desistir: sem isto, o Mercado Pago seguia tentando cobrar.
    const pix = porPix(b), stop = b.mp_preapproval_id || pix ? '<button type="button" class="bill-link-dark" data-bill="cancelar">Cancelar assinatura</button>' : '';
    switch (s.stage) {
      case 'free': return '';
      case 'trial_wait':
        if (where === 'inicio') return ''; // no Início, o cartão "falta conectar" já leva até lá
        return `<section class="card bill-card"><div class="use-top"><b>Teste grátis</b><small>ainda não começou</small></div>
          <p>Os seus 7 dias começam a contar quando o WhatsApp do negócio for conectado. Até lá, a agenda ${linkOn() ? 'e o link já funcionam' : 'já funciona'}.</p>
          <div class="bill-links"><button type="button" data-bill="conectar">${b.wa_ask ? 'Ver o pedido de conexão' : 'Pedir para conectar'}</button></div></section>`;
      case 'trial': {
        if (where === 'inicio') {
          if (s.daysLeft > 2) return '';
          const day = billDay(s.until);
          return `<section class="card bill-card warm"><span class="bill-tag">Teste grátis</span>
            <h3>Seu teste acaba ${day === 'hoje' || day === 'amanhã' ? esc(day) : `em ${s.daysLeft} dias`}</h3>
            <p>${day === 'hoje' ? 'Hoje' : esc(day.charAt(0).toUpperCase() + day.slice(1))}, a secretária para se não tiver plano. Leva 1 minuto.</p>
            <button type="button" class="btn bill-warm block" data-bill="plano">Escolher plano</button></section>`;
        }
        const pct = Math.min(96, Math.max(4, Math.round(((7 - s.daysLeft) / 7) * 100)));
        return `<section class="card bill-card"><div class="use-top"><b>Teste grátis</b><small>${s.daysLeft === 1 ? 'falta 1 dia' : `faltam ${s.daysLeft} dias`}</small></div>
          <div class="use-bar"><i style="width:${pct}%"></i></div>
          <p>Até ${esc(billDm(s.until))} a secretária funciona sem você pagar nada. Para continuar depois, escolha um plano.</p>
          <button type="button" class="btn primary block" data-bill="plano">Escolher plano</button></section>`;
      }
      case 'active':
        if (pix) {
          const falta = Math.ceil(pixDias(b)), dia = billDay(b.paid_until, false), N = PLAN_INFO[b.next_plan ? b.next_plan : b.plan] || P;
          if (where === 'inicio') return falta > 3 ? '' : `<section class="card bill-card warm"><span class="bill-tag">Mensalidade</span>
            <h3>Seu mês vence ${dia === 'hoje' || dia === 'amanhã' ? esc(dia) : `em ${falta} dias`}</h3><p>Pague o próximo mês por Pix para a secretária não parar.</p>
            <button type="button" class="btn bill-warm block" data-bill="plano">Pagar por Pix</button></section>`;
          return `<section class="card bill-card"><div class="use-top"><b>Plano ${esc(P.name)}</b><small>${esc(money(P.cents))}/mês</small></div>
            <p>Pago por Pix até ${esc(billDm(b.paid_until))}.${falta > 7 ? ' O próximo Pix aparece aqui 7 dias antes.' : ''}</p>
            ${PLAN_INFO[b.next_plan] ? `<p>Muda para o <b>${esc(N.name)}</b> ${falta > 32 ? 'quando acabar o mês que já está pago' : `em ${esc(billDm(b.paid_until))}`}.</p>` : ''}
            ${falta <= 7 ? '<button type="button" class="btn primary block" data-bill="plano">Pagar o próximo mês</button>' : ''}
            <div class="bill-links"><button type="button" data-bill="plano">Trocar de plano</button><button type="button" data-bill="pacote">Comprar pacote extra</button><button type="button" data-bill="plano-cartao">Passar para o cartão</button><button type="button" class="quiet" data-bill="cancelar">Cancelar assinatura</button></div></section>`;
        }
        if (where === 'inicio') return '';
        return `<section class="card bill-card"><div class="use-top"><b>Plano ${esc(P.name)}</b><small>${esc(money(P.cents))}/mês</small></div>
          <p>${chargeDay(b) ? `Próxima cobrança: ${esc(chargeDay(b))}, no cartão, pelo Mercado Pago.` : 'Cobrança automática no cartão, pelo Mercado Pago.'}</p>
          ${PLAN_INFO[b.next_plan] ? `<p>Muda para o <b>${esc(PLAN_INFO[b.next_plan].name)}</b> ${chargeDay(b) ? `em ${chargeDay(b)}` : 'na próxima cobrança'}.</p>` : ''}
          <div class="bill-links"><button type="button" data-bill="plano">Trocar de plano</button><button type="button" data-bill="pacote">Comprar pacote extra</button><button type="button" data-bill="cartao">Trocar o cartão</button><button type="button" class="quiet" data-bill="cancelar">Cancelar assinatura</button></div></section>`;
      case 'grace':
        if (pix) return dark('Mensalidade vencida', 'O Pix do mês não foi pago', `Pague até ${esc(billDay(s.until, false))} para a secretária não parar de responder. Sua agenda e seus clientes continuam aqui.`, 'Pagar por Pix', 'data-bill="plano"', stop);
        return dark('Cobrança não passou', 'O cartão foi recusado',
          `O Mercado Pago vai tentar de novo. Se não passar até ${esc(billDay(s.until, false))}, a secretária para de responder. Sua agenda e seus clientes continuam aqui.`,
          'Trocar o cartão', 'data-bill="cartao"', `<button type="button" class="bill-link-dark" data-bill="plano-pix">Pagar por Pix</button>${stop}`);
      case 'cancelling':
        if (where === 'inicio') return '';
        return `<section class="card bill-card"><div class="use-top"><b>Assinatura cancelada</b><small>até ${esc(billDm(s.until))}</small></div>
          <p>A secretária funciona até ${esc(billDm(s.until))}. Depois ela para, e seus dados ficam guardados por 30 dias.</p>
          <button type="button" class="btn primary block" data-bill="plano">Assinar de novo</button></section>`;
      case 'trial_over':
        // Nunca chegou a ter teste neste negócio: o e-mail ou o número já usou os 7 dias (real/supabase/teste-repetido.sql).
        if (trialReused(b)) return dark('', 'Você já usou o teste grátis',
          'Esse e-mail ou esse número de WhatsApp já teve 7 dias grátis no Entre. A secretária responde quando você escolher um plano.',
          'Escolher plano', 'data-bill="plano"', '<p class="small" style="margin-top:16px">Foi engano? Escreva para contato@useentre.com.br.</p>');
        return dark('', 'Seu teste grátis acabou',
          'A secretária parou de responder. As mensagens novas chegam em Conversas para você responder. Escolhendo um plano, ela volta na hora.',
          'Escolher plano', 'data-bill="plano"');
      case 'unpaid':
        if (pix) return dark('', 'A secretária parou de responder', `O Pix do plano ${esc(P.name)} não foi pago. As mensagens novas chegam em Conversas para você responder. Pagando, ela volta na hora.`, 'Pagar e ligar a secretária', 'data-bill="plano"', stop);
        return dark('', 'A secretária parou de responder',
          `O pagamento do plano ${esc(P.name)} não passou. As mensagens novas chegam em Conversas para você responder. Pagando, ela volta na hora.`,
          'Pagar e ligar a secretária', `data-bill="${b.mp_preapproval_id ? 'cartao' : 'plano'}"`,
          b.mp_preapproval_id ? `<button type="button" class="bill-link-dark" data-bill="plano">Pagar com outro cartão ou por Pix</button>${stop}` : '');
      case 'cancelled':
        return dark('', 'A secretária parou de responder',
          'A assinatura foi cancelada. As mensagens novas chegam em Conversas para você responder. Assinando de novo, ela volta na hora.',
          'Assinar de novo', 'data-bill="plano"');
      default:
        return dark('', 'A secretária está parada', 'Fale com a equipe Entre pelo contato@useentre.com.br.', '', '');
    }
  }
  function planSheet(quer = '', como = '') { // quer = plano que já vem marcado ("Ver o plano Max"); como = 'pix' ou 'cartao'
    // Antes de conectar não faz sentido pagar: a secretária ainda não responde.
    if (billState().stage === 'trial_wait') return sheet('Primeiro, os seus 7 dias grátis', '<p>Eles começam quando o WhatsApp do negócio for conectado. Você escolhe o plano depois de ver a secretária trabalhando.</p>',
      { submitText: S.biz.wa_ask ? 'Ver o pedido de conexão' : 'Pedir para conectar', onSubmit: () => { go('ajustes', { open: 'whatsapp' }); } });
    const b = S.biz, hasCard = b.billing_status === 'active' && !!b.mp_preapproval_id;
    const pix = porPix(b), cur = pix && PLAN_INFO[b.next_plan] && pixDias(b) <= 7 ? b.next_plan : PLAN_INFO[b.plan] ? b.plan : 'pro';
    const s = billState(b); como ||= pix ? 'pix' : 'cartao';
    const email = b.mp_payer_email || S.session?.user?.email || '';
    const cards = Object.entries(PLAN_INFO).map(([k, p]) => `<label class="plan-opt"><input type="radio" name="plano" value="${k}" ${k === (quer || cur) ? 'checked' : ''}>
      <span class="po-in"><span class="po-top"><b>${esc(p.name)}</b>${k === 'pro' ? '<em>recomendado</em>' : ''}</span>
      <span class="po-price">${esc(money(p.cents))} <small>/mês</small></span><small>${esc(p.sub)}</small></span></label>`).join('');
    const form = sheet(hasCard || (pix && s.stage === 'active') ? 'Trocar de plano' : 'Escolha seu plano', `<p class="muted">Os três têm a secretária completa. O Pro avisa cada pedido no seu celular. O Max é para quem tem equipe.</p>
      <div class="plan-list" role="radiogroup" aria-label="Planos">${cards}</div>
      ${hasCard ? '<p class="muted small" id="planChange" aria-live="polite"></p>'
        : `<p class="pay-tit">Como você quer pagar?</p><div class="plan-list pay-how" role="radiogroup" aria-label="Como pagar">
        <label class="plan-opt"><input type="radio" name="como" value="cartao" ${como === 'cartao' ? 'checked' : ''}><span class="po-in"><b>Cartão de crédito</b><small>Cobra sozinho todo mês</small></span></label>
        <label class="plan-opt"><input type="radio" name="como" value="pix" ${como === 'pix' ? 'checked' : ''}><span class="po-in"><b>Pix</b><small>Você paga todo mês</small></span></label></div>
      <label>E-mail de quem vai pagar<input name="email" type="email" inputmode="email" autocomplete="email" maxlength="200" required value="${esc(email)}"></label>
      <label id="payDoc" hidden>CPF ou CNPJ de quem vai pagar<input name="documento" autocomplete="off" maxlength="20"></label>
      <p class="muted small" id="payText" aria-live="polite"></p>`}`,
    { submitText: 'Continuar', onSubmit: async (fd) => {
      const plano = String(fd.get('plano') || '');
      if (hasCard && plano === b.plan && !b.next_plan) return false;
      const noPix = !hasCard && fd.get('como') === 'pix', doc = String(fd.get('documento') || '').trim();
      if (noPix && pixEscolha(b, plano).nada) return false;
      const r = await billCall(noPix ? 'pix' : 'assinar', { plano, email: String(fd.get('email') || '').trim(), ...(noPix && doc ? { documento: doc } : {}) });
      if (r?.precisa_documento) { const d = $('#payDoc', form); d.hidden = false; $('input', d).required = true; $('input', d).focus(); toast('O Mercado Pago pede o CPF ou o CNPJ de quem vai pagar.', 'warn'); return false; }
      if (r?.pix) { pixSheet(r.pix); return false; }
      if (r?.igual) { await reloadBiz(); go(S.tab, { quiet: true }); return; }
      // 23/12: o botão espera a página trocar. Solto, um segundo toque criava outro link e cancelava o que já estava abrindo.
      if (r?.url) { toast('Abrindo o Mercado Pago…'); location.href = r.url; await new Promise((ok) => setTimeout(ok, 8000)); return false; }
      await reloadBiz();
      toast(r?.marcada ? `Mudança para o ${PLAN_INFO[plano].name} marcada ✅` : `Plano ${PLAN_INFO[plano].name} já está valendo ✅`, 'ok');
      go(S.tab, { quiet: true });
    } });
    const btn = $('[type=submit]', form);
    const upd = () => {
      const k = $('input[name=plano]:checked', form)?.value || cur;
      if (!hasCard) {
        const c = $('input[name=como]:checked', form)?.value || como, x = pixEscolha(b, k), N = PLAN_INFO[k];
        const inicio = pix && pixDias(b) > 0 ? ` A primeira cobrança é só em ${billDm(b.paid_until)}, quando acaba o mês que você já pagou.` : s.stage === 'trial' ? ` A primeira cobrança é só em ${billDm(s.until)}, quando o teste grátis acaba.`
          : s.stage === 'cancelling' ? ` A primeira cobrança é só em ${billDm(s.until)}, quando acaba o período que você já tem.${b.paid_plan && b.unpaid_plan && N.cents > PLAN_INFO[cur].cents ? ` Até lá, você continua no ${PLAN_INFO[cur].name}.` : ''}` : '';
        $('#payText', form).textContent = c === 'pix' ? x.texto : `Você põe o cartão na página do Mercado Pago. Não precisa ter conta lá. A cobrança é automática todo mês, e dá para cancelar quando quiser.${inicio}`;
        $('#payText', form).textContent = String($('#payText', form).textContent).replace(/R\$ /g, 'R$\u00a0'); // o valor não se separa na quebra de linha
        btn.textContent = c === 'pix' ? x.botao : `Pagar ${money(N.cents)} por mês no cartão`;
        return;
      }
      btn.textContent = k === b.plan ? (b.next_plan ? `Continuar no ${PLAN_INFO[k].name}` : 'Esse já é o seu plano') : b.paid_plan && PLAN_INFO[k].cents > PLAN_INFO[cur].cents ? (chargeDay(b) ? `Pagar ${money(pixDiferenca(b, k))} e mudar` : 'Pagar a diferença') : `Mudar para o ${PLAN_INFO[k].name}`;
      $('#planChange', form).textContent = planChangeText(b, k).replace(/R\$ /g, 'R$\u00a0');
    };
    $$('input[name=plano], input[name=como]', form).forEach((r) => { r.onchange = () => { upd(); tick(); }; });
    upd();
  }
  function cancelSheet() {
    const b = S.biz, st = billState(b).stage, until = [b.paid_until, b.trial_ends_at, b.grace_until].filter((x) => new Date(x) > new Date()).sort((x, y) => new Date(y) - new Date(x))[0]; // 27/12: a mesma conta do servidor (patchFromPreapproval). Antes a janela dizia um dia e a tela, depois, outro
    // 31/12: quem pagou há menos de 7 dias pode desistir e pedir o dinheiro de volta (Termos, item 4). O mês pago dura 32 dias no cartão e de 28 a 31 no Pix; na dúvida, mostra.
    const recente = b.paid_plan && b.paid_until && new Date(b.paid_until) - (porPix(b) ? 20 : 24) * 864e5 > Date.now();
    sheet('Cancelar assinatura?', `<p>${st === 'unpaid' ? (porPix(b) ? 'A gente para de avisar do Pix. A secretária continua parada.' : 'O Mercado Pago para de tentar cobrar o seu cartão. A secretária continua parada.')
      : `Você não paga mais nada. A secretária continua respondendo${until ? ` até <b>${esc(billDm(until))}</b>` : ' até o fim do período já pago'} e depois para.`}</p>
      <p>Sua agenda, seus clientes e as conversas ficam guardados por 30 dias. Dá para assinar de novo quando quiser.</p>
      ${recente ? '<label class="switch"><input type="checkbox" name="devolver"><span>Fiz o meu primeiro pagamento há menos de 7 dias e quero o dinheiro de volta. Quando ele voltar, o plano termina e a secretária para.</span></label>' : ''}`,
    { submitText: 'Cancelar assinatura', onSubmit: async (f) => {
      const devolver = f.has('devolver');
      await billCall('cancelar', devolver ? { devolver } : {});
      await reloadBiz();
      toast(devolver ? 'Assinatura cancelada. Recebemos o pedido de devolução.' : 'Assinatura cancelada.', 'warn');
      go(S.tab, { quiet: true });
    } });
  }
  /** Pacote extra (01/01): mais 100 conversas por R$ 79, só quando a pessoa pede. No cartão abre a página do Mercado Pago; no Pix, o código aparece aqui. */
  function packSheet() {
    const b = S.biz, s = billState(b), cartao = b.billing_status === 'active' && !!b.mp_preapproval_id;
    if (!['active', 'cancelling'].includes(s.stage)) return planSheet();
    const form = sheet('Pacote extra', `<p class="pix-valor"><b>${esc(money(PACOTE.cents))}</b><small>mais ${PACOTE.convs} conversas, uma vez só</small></p>
      <p>A secretária usa primeiro as conversas do plano, e depois as do pacote. O que sobrar vale também no mês seguinte.</p>
      <p class="muted small">Nada é comprado sozinho: se precisar de outro, você compra de novo aqui.</p>
      ${cartao ? '<p class="muted small">Você paga na página do Mercado Pago, separado da mensalidade.</p>' : `<label>E-mail de quem vai pagar<input name="email" type="email" inputmode="email" autocomplete="email" maxlength="200" required value="${esc(b.mp_payer_email || S.session?.user?.email || '')}"></label>
      <label id="payDoc" hidden>CPF ou CNPJ de quem vai pagar<input name="documento" autocomplete="off" maxlength="20"></label>`}`,
    { submitText: cartao ? `Pagar ${money(PACOTE.cents)}` : `Gerar Pix de ${money(PACOTE.cents)}`, onSubmit: async (fd) => {
      const doc = String(fd.get('documento') || '').trim(), r = await billCall('pacote', cartao ? {} : { email: String(fd.get('email') || '').trim(), ...(doc ? { documento: doc } : {}) });
      if (r?.precisa_documento) { const d = $('#payDoc', form); d.hidden = false; $('input', d).required = true; $('input', d).focus(); toast('O Mercado Pago pede o CPF ou o CNPJ de quem vai pagar.', 'warn'); return false; }
      if (r?.pix) { pixSheet(r.pix); return false; }
      if (r?.url) { toast('Abrindo o Mercado Pago…'); location.href = r.url; await new Promise((ok) => setTimeout(ok, 8000)); return false; }
      await reloadBiz(); toast('Pagamento recebido ✅', 'ok'); go('ajustes', { quiet: true });
    } });
  }
  document.addEventListener('click', (e) => {
    const el = e.target.closest?.('[data-bill]');
    if (!el || !S.biz) return;
    const what = el.dataset.bill;
    if (what === 'plano') return planSheet();
    if (what === 'plano-pix' || what === 'plano-cartao') return planSheet('', what.slice(6));
    if (what === 'pacote') return packSheet();
    if (what === 'cancelar') return cancelSheet();
    if (what === 'conectar') return go('ajustes', { open: 'whatsapp' });
    if (what === 'cartao') busy(el, async () => { const r = await billCall('cartao'); toast('Abrindo o Mercado Pago…'); location.href = r.url; });
  });
  /** Voltou do Mercado Pago (?assinatura=voltou) ou tem assinatura esperando: pergunta como ficou. */
  async function billReturn() {
    const q = new URLSearchParams(location.search), back = q.get('assinatura') === 'voltou', pix = q.get('cobranca') || '', pacote = q.get('de') === 'pacote'; // cobranca = a diferença ou o pacote que a pessoa foi pagar
    if (back) history.replaceState(null, '', location.pathname);
    if (!back && !(S.biz?.mp_pending_id && !billReturn.done)) return;
    billReturn.done = true;
    if (back) toast('Conferindo o pagamento…');
    try {
      const r = await billCall('conferir', pix ? { pix } : {});
      const was = S.biz.billing_status;
      await reloadBiz();
      if (back) {
        if (pix && pacote && r?.pix_pago) toast(`Pagamento recebido: mais ${PACOTE.convs} conversas ✅`, 'ok');
        else if (pix ? r?.pix_pago : S.biz.billing_status === 'active') { toast(`Plano ${(PLAN_INFO[S.biz.plan] || PLAN_INFO.pro).name} ativo ✅`, 'ok'); }
        else toast('O Mercado Pago ainda não confirmou. Pode levar alguns minutos.', 'warn');
        go('ajustes');
      } else if (was !== S.biz.billing_status && (S.tab === 'inicio' || S.tab === 'ajustes')) go(S.tab, { quiet: true });
    } catch (err) { if (back) toast(friendly(err), 'bad'); else console.warn('conferir cobrança', err); }
  }

  $('#botPill').onclick = () => {
    if (!isOwner()) return toast('Só quem criou a conta liga e desliga a secretária.', 'warn');
    if (!billState().ok) return go('ajustes');
    if (waState() !== 'connected' && waState() !== 'none') return go('ajustes', { open: 'whatsapp' });
    if (!S.biz.wa_phone_number_id) {
      return sheet('Falta conectar o WhatsApp', `<p>A secretária começa a responder quando o <b>WhatsApp do negócio</b> estiver conectado ao Entre.</p><p>Enquanto isso, ${linkOn() ? 'o link de agendamento e a agenda já funcionam' : 'a agenda já funciona'}.</p>`,
        { submitText: 'Ver o WhatsApp do negócio', onSubmit: () => { go('ajustes', { open: 'whatsapp' }); } });
    }
    const on = S.biz.assistant_enabled;
    sheet(on ? 'Desligar a secretária?' : 'Ligar a secretária?', on
      ? '<p>Com ela desligada, as mensagens continuam chegando e ficam salvas em Conversas, mas <b>ninguém responde automaticamente</b>. Você responde pelo painel ou pelo celular.</p>'
      : '<p>Ela volta a responder quem escreve no WhatsApp na hora, usando seus serviços, preços e horários.</p>',
    { submitText: on ? 'Desligar' : 'Ligar', onSubmit: async () => {
      must(await sb.from('businesses').update({ assistant_enabled: !on }).eq('id', S.biz.id));
      await reloadBiz();
      toast(on ? 'Secretária desligada.' : 'Secretária ligada ✅', on ? 'warn' : 'ok');
      if (S.tab === 'inicio' || S.tab === 'ajustes') go(S.tab, { quiet: true });
    } });
  };

  // ---- WhatsApp do negócio (21/12/2026): o dono conecta sozinho o WhatsApp Business que já usa no celular.
  // Cadastro incorporado da Meta + função "conectar-whatsapp". Desenho: desenho-conectar-whatsapp.html.
  // Enquanto os IDs da Meta não estiverem cadastrados na função, aparece o texto antigo ("a equipe Entre faz com você").
  const WA_WORD = { none: 'Falta conectar', connecting: 'Falta terminar', connected: 'Conectado', reconnecting: 'Reconectando', disconnected: 'Desconectado' };
  const WA_WHY = {
    PRIMARY_INACTIVITY: 'O WhatsApp Business ficou uns 14 dias sem abrir no celular.',
    BUSINESS_DOWNGRADE: 'Esse número passou para o WhatsApp comum. Para a secretária responder, ele precisa estar no WhatsApp Business.',
    CHANGE_NUMBER: 'O número do WhatsApp Business mudou.',
    COMPANION_INACTIVITY: 'A ligação com o Entre ficou uns 30 dias sem uso.',
    ACCOUNT_DISCONNECTED: 'A conta do WhatsApp foi apagada ou bloqueada pela Meta.',
    PELO_ENTRE: 'Você desconectou pelo Entre.',
    TOKEN: 'A Meta não aceita mais a permissão que você deu ao Entre.',
  };
  const WA_BIZ_PHONE = 'No celular: WhatsApp Business › Configurações › Conta › Plataforma comercial › Desconectar.';

  async function waCall(acao, extra = {}) {
    const { data, error } = await sb.functions.invoke('conectar-whatsapp', { body: { acao, negocio: S.biz.id, ...extra } });
    if (error) {
      let msg = '';
      try { msg = (await error.context?.json())?.erro || ''; } catch { /* resposta sem JSON */ }
      throw new Error(msg || 'Não consegui falar com a Meta. Tente de novo.');
    }
    if (data?.erro) throw new Error(data.erro);
    return data;
  }

  // Modelos de mensagem na conta da Meta do negócio (businesses.wa_templates). Sem aprovação, o lembrete não sai.
  const TPL_WORD = { APPROVED: 'Liberado', PENDING: 'Em análise', IN_APPEAL: 'Em análise', REJECTED: 'Recusado', PAUSED: 'Pausado', DISABLED: 'Bloqueado' };
  const tplOf = (b, ...ks) => ks.map((k) => b.wa_templates?.[k] || 'FALTA').sort((x, y) => tplRank(y) - tplRank(x))[0]; // o pior deles
  const tplRank = (s) => (s === 'APPROVED' ? 0 : /^(PENDING|IN_APPEAL)$/.test(s) ? 1 : 2);
  const TPL_NAME = { lembrete: 'o lembrete da véspera', confirmado: 'a confirmação de horário', cancelado: 'o cancelamento de horário' };
  function waTplHtml(b) {
    const caro = Object.keys(TPL_NAME).filter((k) => b.wa_template_cat?.[k] === 'MARKETING').map((k) => TPL_NAME[k]);
    const lem = tplOf(b, 'lembrete'), avi = tplOf(b, 'confirmado', 'cancelado'), pior = Math.max(tplRank(lem), tplRank(avi));
    const row = (k, s) => `<div class="kv"><span>${k}</span><b>${esc(TPL_WORD[s] || 'Ainda não enviado')}</b></div>`;
    return `${row('Lembrete da véspera', lem)}${row('Confirmação e cancelamento', avi)}
      <p class="hint">${pior === 0 ? 'A Meta cobra essas mensagens no seu cartão. <a href="https://business.facebook.com/wa/manage/home/" target="_blank" rel="noopener">Conferir o cartão na Meta</a>'
        : 'A Meta precisa liberar o texto dessas mensagens. Até lá, o lembrete não sai, e a confirmação só chega em quem escreveu nas últimas 24 horas.'}</p>
      ${pior === 2 && b.wa_templates ? '<p class="hint">Se continuar assim amanhã, fale com a equipe Entre.</p>' : ''}
      ${caro.length ? `<p class="hint">A Meta cobra ${caro.join(', ').replace(/, ([^,]*)$/, ' e $1')} como Marketing, que custa mais por mensagem.</p>` : ''}`;
  }

  /** Conteúdo de Ajustes › WhatsApp do negócio. `can` = os botões da Meta já podem aparecer. */
  function waBoxHtml(b, can = false) {
    const st = waState(b), own = !!b.wa_status; // own = conectado pelo próprio dono
    const row = (k, v) => `<div class="kv"><span>${k}</span><b>${esc(v)}</b></div>`;
    if (st === 'connected') {
      return `<p><span class="chip ok">Conectado</span>${b.wa_display_phone ? ` <b class="tnum">${esc(b.wa_display_phone)}</b>` : ' O WhatsApp do negócio está ligado à secretária.'}</p>
        ${own ? `${row('Secretária', !billState(b).ok ? 'Parada pelo plano' : b.assistant_enabled ? 'Ligada' : 'Desligada')}
          ${row('Conversas antigas', { copying: 'Copiando', done: 'Copiadas', declined: 'Não compartilhadas' }[b.wa_history] || 'Não copiadas')}
          <div id="waTpl">${waTplHtml(b)}</div>
          <p class="hint">${b.wa_history === 'done' || b.wa_history === 'copying' ? 'Só entram as conversas de quem já é cliente no Entre. ' : ''}Quando você responde pelo celular, a secretária fica 12 horas quieta naquela conversa.</p>
          <p class="hint">Abra o WhatsApp Business no celular toda semana. Com uns 14 dias sem abrir, a Meta desconecta.</p>
          <button type="button" class="btn ghost block" data-wa="sair">Desconectar</button>` : ''}`;
    }
    const go = (txt, act) => (can ? `<button type="button" class="btn primary block" data-wa="${act}">${txt}</button>`
      : '<p class="hint">Para conectar, fale com a equipe Entre.</p>');
    if (st === 'connecting') return `<p><span class="chip warn">Falta terminar</span></p><p>A Meta liberou o número, mas a última parte não passou. Toque para tentar de novo.</p>${go('Terminar conexão', 'terminar')}`;
    if (st === 'reconnecting') return `<p><span class="chip warn">Reconectando</span></p><p>Você trocou de celular ou instalou o WhatsApp Business de novo. A Meta costuma religar sozinha em alguns minutos. Enquanto isso, a secretária não responde.</p>
      <p class="hint">Se passar de uma hora, conecte de novo.</p>${go('Conectar de novo', 'conectar')}`;
    if (st === 'disconnected') return `<p><span class="chip bad">Desconectado</span></p><h3>Seu WhatsApp saiu do Entre</h3><p>${esc(WA_WHY[b.wa_reason] || 'A ligação com a Meta caiu.')} Enquanto isso, a secretária não responde.</p>${go('Conectar de novo', 'conectar')}`;
    if (!can) return `<div id="connectBox">${connectHtml(b)}</div>`;
    return `<p>Conecte o número que você já usa. A secretária passa a responder por ele, e você continua usando o WhatsApp Business no celular.</p>
      <button type="button" class="btn primary block" data-wa="conectar">Conectar meu WhatsApp</button>
      <h4>Antes de começar</h4>
      <ol class="wa-steps"><li>Atualize o WhatsApp Business no celular. Se você usa o WhatsApp comum, passe para o Business antes. Número que acabou de passar pode ser recusado: use uns dias e tente de novo.</li>
        <li>Desligue a mensagem de saudação e a de ausência, para a pessoa não receber duas respostas.</li>
        <li>Tenha em mãos o login do Facebook. A Meta pede para entrar e aceitar os termos dela.</li>
        <li>Deixe o celular por perto: vai chegar um código.</li></ol>${billState(b).stage === 'trial_wait' ? '<p class="hint">Os seus 7 dias grátis só começam a contar depois de conectar.</p>' : ''}`;
  }

  function waBannerHtml() {
    const st = waState();
    if (st === 'none' || st === 'connected') return '';
    return `<div class="banner warn"><b>${st === 'disconnected' ? 'Seu WhatsApp saiu do Entre.' : st === 'reconnecting' ? 'Seu WhatsApp está reconectando.' : 'Falta terminar a conexão do WhatsApp.'}</b> Enquanto isso, a secretária não responde.
      <button type="button" class="btn small" data-goto="whatsapp">Ver o que fazer</button></div>`;
  }

  /** O que muda no celular (tabela da Meta conferida em 21/12/2026). Aparece antes de abrir a janela dela. */
  const WA_CHANGES = `<p><b>O que muda no seu WhatsApp Business:</b></p>
    <ul class="wa-steps"><li>Lista de transmissão para de funcionar. As que você já tem ficam só para ler.</li>
      <li>Nas conversas com uma pessoa, não dá mais para usar mensagem temporária, foto de visualização única nem localização em tempo real.</li>
      <li>O WhatsApp Web e os outros aparelhos saem da conta. Depois é só conectar de novo, menos o WhatsApp para Windows e o de relógio, que param de funcionar.</li></ul>
    <p>Conversas, grupos, ligações, catálogo e etiquetas continuam como estão no celular.</p>
    <p>Vamos copiar só as conversas de quem já é seu cliente no Entre. O que você escreve para outras pessoas não fica guardado.</p>
    <p><b>A secretária responde todo mundo que escrever para esse número</b>, até família e amigos. Para ela parar com alguém, abra a conversa e toque em "Não responder esta pessoa". Ela não lê grupos.</p>
    <p><b>Abra o WhatsApp Business no celular toda semana.</b> Com uns 14 dias sem abrir, a Meta desconecta.</p>
    <p><b>Você vai precisar de um cartão na Meta.</b> Ela dá 1.000 respostas da secretária grátis por mês. Depois disso, e nos lembretes e confirmações, cobra no seu cartão. Sem cartão, a secretária para quando as 1.000 acabam.</p>`;

  // SDK do Facebook: só carrega em Ajustes › WhatsApp, e antes do clique (senão o navegador bloqueia a janela).
  let fbReady = null;
  function loadFb(cfg) {
    if (window.FB) return Promise.resolve();
    fbReady ||= new Promise((ok, bad) => {
      const s = document.createElement('script');
      s.src = 'https://connect.facebook.net/pt_BR/sdk.js';
      s.async = true; s.crossOrigin = 'anonymous';
      s.onload = () => { window.FB.init({ appId: cfg.app_id, version: cfg.versao, xfbml: false, cookie: false }); ok(); };
      s.onerror = () => { fbReady = null; bad(new Error('Não consegui abrir a janela da Meta. Se você usa bloqueador de anúncios, desligue e tente de novo.')); };
      document.head.append(s);
    });
    return fbReady;
  }

  /** Abre a janela da Meta e devolve { code, waba, numero }. Tem que ser chamada direto no clique. */
  function metaPopup(cfg) {
    return new Promise((ok, bad) => {
      let info = null, code = '', timer;
      const end = (fn, v) => { clearTimeout(timer); window.removeEventListener('message', onMsg); fn(v); };
      const check = () => { if (code && info) end(ok, { code, ...info }); };
      function onMsg(ev) {
        if (!/^https:\/\/([a-z0-9-]+\.)*facebook\.com$/.test(ev.origin)) return;
        let d; try { d = JSON.parse(ev.data); } catch { return; }
        if (d?.type !== 'WA_EMBEDDED_SIGNUP') return;
        // v4 manda waba_id; a v5 manda uma lista em messaging_account_ids.
        const waba = d.data?.waba_id || d.data?.messaging_account_ids?.[0];
        if (/^FINISH/.test(d.event) && waba) { info = { waba: String(waba), numero: d.data.phone_number_id ? String(d.data.phone_number_id) : '' }; check(); }
      }
      window.addEventListener('message', onMsg);
      // O FB.login não aceita função async como resposta.
      window.FB.login((r) => {
        code = r?.authResponse?.code || '';
        if (!code) return end(bad, new Error(info ? 'Faltou tocar em Concluir na última tela da Meta. Abra de novo e vá até o fim.' : 'A janela da Meta fechou antes do fim. Nada mudou no seu WhatsApp.'));
        check();
        timer = setTimeout(() => end(bad, new Error('A Meta não mandou os dados do número. Tente de novo.')), 5000);
      }, { config_id: cfg.config_id, response_type: 'code', override_default_response_type: true,
        extras: { setup: {}, featureType: 'whatsapp_business_app_onboarding', sessionInfoVersion: '3' } });
    });
  }

  async function bindWaBox() {
    const box = $('#waBox');
    if (!box) return;
    const redraw = async () => { await reloadBiz(); go('ajustes', { open: 'whatsapp', quiet: true }); };
    let cfg = null;
    if (waState() !== 'connected') {
      const biz = S.biz.id;
      cfg = await waCall('preparar').catch(() => null); // função ainda não publicada, ou pessoa da equipe: fica o texto antigo
      if (!document.contains(box) || S.biz.id !== biz) return;
      if (cfg?.ligado) { box.innerHTML = waBoxHtml(S.biz, true); loadFb(cfg).catch(() => null); }
    }
    // Confere os modelos com a Meta e cria os que faltarem. Sem esperar: a tela já está pronta.
    if (waState() === 'connected' && S.biz.wa_status && (!S.biz.wa_history || tplRank(tplOf(S.biz, 'lembrete', 'confirmado', 'cancelado')))) { // e pede de novo a cópia que falhou
      const b = S.biz;
      waCall('modelos').then((r) => {
        if (!r?.modelos) return;
        b.wa_templates = r.modelos;
        b.wa_template_cat = r.categorias || b.wa_template_cat;
        const el = $('#waTpl', box);
        if (el && S.biz.id === b.id) el.innerHTML = waTplHtml(b);
      }).catch(() => null); // pessoa da equipe não pode; fica o que está salvo
    }
    const finish = async (r) => {
      await redraw();
      if (r.pendente) { toast('A Meta demorou. Toque em "Terminar conexão" daqui a pouco.', 'warn'); return true; }
      const pago = billState().ok; // o número pode já ter usado o teste grátis em outra conta
      sheet('WhatsApp conectado', `<p>${pago ? 'A secretária já responde pelo seu número.' : `${trialReused() ? 'Esse número já usou o teste grátis do Entre. ' : ''}<b>A secretária ainda não responde.</b> Escolha um plano em Ajustes para ela começar.`}</p><p>Deixe o WhatsApp Business aberto no celular por alguns minutos, até a cópia das conversas terminar.</p>
        <p><b>Falta o cartão:</b> sem ele, não saem lembretes nem confirmações, e a secretária para depois de 1.000 respostas no mês. Cadastre um na sua conta da Meta. Fica em Visão geral › Adicionar forma de pagamento.</p>
        <p><a href="https://business.facebook.com/wa/manage/home/" target="_blank" rel="noopener">Abrir minha conta na Meta</a></p>`);
      return false; // não fecha: esta janela já é outra
    };
    $$('[data-wa]', box).forEach((btn) => { btn.onclick = () => {
      if (btn.dataset.wa === 'terminar') return busy(btn, async () => finish(await waCall('terminar')));
      if (btn.dataset.wa === 'sair') {
        return sheet('Desconectar o WhatsApp?', `<p>A secretária para de responder na hora. Suas conversas e sua agenda continuam no Entre.</p><p>Para sair também do lado da Meta, faça isto depois:</p><p>${WA_BIZ_PHONE}</p>`,
          { submitText: 'Desconectar', onSubmit: async () => { await waCall('desconectar'); await redraw(); toast('WhatsApp desconectado.', 'warn'); } });
      }
      sheet('Conectar meu WhatsApp', WA_CHANGES, { submitText: 'Continuar na Meta', onSubmit: async () => {
        if (!window.FB) { await loadFb(cfg); throw new Error('A janela da Meta está pronta. Toque em Continuar de novo.'); }
        const got = await metaPopup(cfg);
        return finish(await waCall('conectar', got));
      } });
    }; });
  }

  // Grade de estilos: cada opção é desenhada com as cores e a fonte do próprio estilo.
  // Primeiro os temas desenhados por ramo (o do ramo do negócio na frente), depois os estilos lisos.
  function stylePickerHtml(selected, kind) {
    Object.keys(STYLES).forEach(loadFonts);
    const mine = KIND_THEME[kind];
    const opt = ([id, s]) => `
      <button type="button" class="style-opt" data-style-opt="${id}" aria-pressed="${id === selected}" style="background-color:${s.bg};color:${s.ink}">
        <span class="sw">${s.sw.map((c) => `<i style="background:${c}"></i>`).join('')}</span>
        <b style="font-family:${esc(s.disp)}">${esc(s.nome)}${id === mine ? ' <em class="style-mine">seu ramo</em>' : ''}</b><small>${esc(s.desc)}</small></button>`;
    const all = Object.entries(STYLES);
    const ramo = all.filter(([, s]) => s.ramo).sort(([a], [b]) => (b === mine) - (a === mine));
    const lisos = all.filter(([, s]) => !s.ramo);
    return `<p class="label">Desenhados para cada ramo</p><div class="style-grid" role="group" aria-label="Temas por ramo">${ramo.map(opt).join('')}</div>
      <p class="label">Estilos lisos</p><div class="style-grid" role="group" aria-label="Estilos">${lisos.map(opt).join('')}</div>`;
  }
  function bindStylePicker(root, onPick) {
    $$('[data-style-opt]', root).forEach((b) => {
      b.onclick = () => {
        $$('[data-style-opt]', root).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        onPick(b.dataset.styleOpt);
      };
    });
  }

  /** Reduz a foto no próprio celular antes de subir (fica leve e rápida). */
  function shrinkImage(file, maxSide, type) {
    return new Promise((resolve, reject) => {
      if (!/^image\//.test(file.type)) return reject(new Error('Escolha uma imagem (foto ou PNG).'));
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        const k = Math.min(1, maxSide / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob((b) => (b ? resolve(b) : reject(new Error('Não consegui ler essa imagem.'))), type, 0.85);
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Não consegui abrir essa imagem.')); };
      img.src = url;
    });
  }
  /** Sobe a logo ou a capa para a pasta do negócio e devolve o endereço público. */
  async function uploadBrandImage(kind, file, bizId = S.biz.id) {
    const isLogo = kind === 'logo';
    const blob = await shrinkImage(file, isLogo ? 512 : 1600, isLogo ? 'image/png' : 'image/jpeg');
    const path = `${bizId}/${kind}-${Date.now()}.${isLogo ? 'png' : 'jpg'}`;
    const { error } = await sb.storage.from('marca').upload(path, blob, { contentType: blob.type, upsert: false });
    if (error) throw new Error(/size|large/i.test(error.message) ? 'A imagem é grande demais.' : /row-level security/i.test(error.message) ? 'Você chegou ao limite de fotos. Tire alguma antes de mandar outra.' : friendly(error));
    return sb.storage.from('marca').getPublicUrl(path).data.publicUrl;
  }
  /** Imagem tirada ou trocada sai também da pasta pública. Só mexe na pasta deste negócio. */
  function dropImage(url) {
    const path = String(url || '').split('/object/public/marca/')[1] || ''; // os nomes são gerados aqui: só letras, números e traços
    if (path.startsWith(S.biz.id + '/')) sb.storage.from('marca').remove([path]).catch(() => { /* fica só o arquivo sobrando */ });
  }

  // ------------------------------------------------------------------ foto da tabela de preços
  // O dono tira foto da tabela (ou escolhe um print); a função "ler-tabela" (IA) devolve os serviços com preço.
  // Nada é salvo sem o dono conferir a lista. Usado em Ajustes › Serviços e no início guiado.
  const CAM = '<svg viewBox="0 0 24 24" class="ico" aria-hidden="true"><path d="M4 8h3l1.5-2h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>';
  const normName = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const durLabel = (m) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}`);
  const DURS = [15, 20, 30, 40, 45, 50, 60, 75, 90, 120, 150, 180, 240];
  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result).split(',')[1] || '');
      r.onerror = () => reject(new Error('Não consegui ler a foto.'));
      r.readAsDataURL(blob);
    });
  }
  /** Abre a câmera/galeria do celular e devolve a foto escolhida (ou null). */
  function pickPhoto() {
    if (typeof window.ENTRE_FAKE_PHOTO === 'function') return Promise.resolve(window.ENTRE_FAKE_PHOTO()); // só no painel-teste
    return new Promise((resolve) => {
      const inp = document.createElement('input');
      inp.type = 'file'; inp.accept = 'image/*';
      inp.onchange = () => resolve(inp.files?.[0] || null);
      inp.click();
    });
  }
  async function readMenuPhoto(file, kind) {
    if (file.size > 20 * 1024 * 1024) throw new Error('Essa foto é grande demais (máx. 20 MB).');
    const imagem = await blobToBase64(await shrinkImage(file, 1600, 'image/jpeg'));
    const { data, error } = await sb.functions.invoke('ler-tabela', { body: { imagem, tipo: KINDS[kind]?.label || '' } });
    if (error) {
      let msg = 'Não consegui ler a foto agora. Tente de novo.';
      try { msg = (await error.context.json()).erro || msg; } catch { /* sem detalhe */ }
      throw new Error(msg);
    }
    const tpl = KINDS[kind]?.services || [];
    const items = (data?.servicos || []).map((s) => {
      const t = tpl.find(([n]) => normName(n) === normName(s.nome)); // duração e retorno do modelo do ramo, quando bate o nome
      // 01/01: "a partir de" na foto virava só uma observação, e o link mostrava R$ 150 como preço fechado. Agora é como escrever "a partir de 150" no campo.
      const price = s.preco > 0 ? Math.round(s.preco * 100) : null, obs = String(s.obs || '').trim(), varia = price != null && /a partir d|desde r?\$? ?\d|(em|pra|para) (diante|cima)|pre[çc]o vari|varia (de|com|conforme|pelo)|r\$ ?[\d.,]+ ?(a|at[ée]|-|–) ?(r\$ ?)?\d/i.test(obs);
      const resto = obs.replace(/\(?\s*(a partir de?|desde)\s*(r\$ ?)?[\d.,]*\s*\)?/i, ' ').replace(/^[\s,;:.–-]+|[\s,;:–-]+$/g, '').replace(/\s+/g, ' ');
      return { name: String(s.nome || ''), price, dur: s.duracao_min || t?.[1] || 60, semDur: !s.duracao_min, ret: t?.[2] ?? null, obs: varia ? comNota(resto) : obs, on: true, ...(varia ? { cru: `a partir de ${(price / 100).toFixed(2).replace('.', ',').replace(',00', '')}` } : {}) };
    });
    return { items, aviso: String(data?.aviso || '') };
  }
  /** "1.200" são mil e duzentos (22/12: virava R$ 1,20); "45.5" são quarenta e cinco e cinquenta. Com vírgula, ponto é milhar. */
  const parseBR = (v) => {
    const t = String(v || '').replace(/(\d)\s*([.,])\s*(?=\d)/g, '$1$2').replace(/(\d) (?=\d{3}(?!\d))/g, '$1'); // "50 ,90" e "1 200" são um número só
    if ((t.match(/\d[\d.,]*/g) || []).length > 1) return NaN; // "50-90" e "80 a 100" são dois: colados, viravam R$ 5.090 e R$ 80.100 (24/12)
    const s = t.replace(/[^\d.,]/g, '');
    return parseFloat(s.includes(',') || /^\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, '').replace(',', '.') : s);
  };
  const parsePrice = (v) => {
    const n = parseBR(v);
    return Number.isFinite(n) && n > 0 && n <= 100000 ? Math.round(n * 100) : null; // teto de R$ 100 mil (o banco recusa valores absurdos)
  };
  /** 28/12: "50-90", "80 a 100", "a partir de 80", "80 em diante": vale o menor, e a observação do serviço diz à secretária e ao link que ele varia. Sem o valor na frase, um reajuste não a deixa velha. */
  const NOTA_VARIA = 'Preço a partir de. O valor certo a equipe confirma com você.';
  const menorDe = (v) => {
    const s = String(v || '').trim(), f = /^(?:de\s+)?(?:r\$\s*)?(\d[\d.,]*)\s*(?:-|–|—|a|at[ée]|ou)\s*(?:r\$\s*)?(\d[\d.,]*)\s*(?:reais)?$/i.exec(s);
    if (f) return parseBR(f[1]) < parseBR(f[2]) ? f[1] : null;
    const d = /^(?:a partir de|desde)\s+(?:r\$\s*)?(\d[\d.,]*)\s*(?:reais)?$/i.exec(s) || /^(?:de\s+)?(?:r\$\s*)?(\d[\d.,]*)\s*(?:reais)?\s*(?:\+|(?:em|para|pra) (?:diante|cima))$/i.exec(s);
    return d ? d[1] : null;
  };
  const semNota = (n) => String(n || '').replace(NOTA_VARIA, '').trim();
  const comNota = (n) => [NOTA_VARIA, semNota(n)].filter(Boolean).join(' ').slice(0, 500);
  /** O preço do jeito que a pessoa escreveu. Devolve centavos (0 = grátis, null = vazio) ou explica o que falta. Antes, "oitenta" sumia sem aviso e "50-90" virava R$ 5.090. */
  function lerPreco(v, nome = '') {
    const s = String(menorDe(v) ?? v ?? '').trim(), diz = (x) => new Error(nome ? `${nome}: ${x}` : x.charAt(0).toUpperCase() + x.slice(1)); if (!s) return null;
    if (!/\d/.test(s)) { if (/gr[aá]tis|gratuit/i.test(s)) return 0; throw diz('não entendi o preço. Escreva só o número, por exemplo 80.'); }
    const c = parseBR(s.replace(/[.,]+$/, ''));
    if (Number.isNaN(c)) throw diz('escreva um preço só. Se ele varia, ponha o menor.');
    if (!Number.isFinite(c) || c > 100000) throw diz('confira o preço, por exemplo 80 ou 80,50.');
    return Math.round(c * 100);
  }
  const semErro = (fn) => { try { return fn(); } catch { return null; } };
  function menuReviewHtml(items) {
    return `<div class="menu-list">${items.map((it, i) => `<div class="menu-row ${it.on ? '' : 'off'}" data-mi="${i}">
      <input type="checkbox" class="menu-on" data-mf="on" ${it.on ? 'checked' : ''} aria-label="Incluir ${esc(it.name)}">
      <div class="menu-fields">
        <input data-mf="name" value="${esc(it.name)}" maxlength="80" aria-label="Nome do serviço">
        <div class="menu-sub">
          <label class="money-in"><span>R$</span><input data-mf="price" inputmode="decimal" placeholder="sob consulta" value="${esc(it.price != null && menorDe(it.cru) == null ? (it.price / 100).toFixed(2).replace('.', ',') : it.cru || '')}" aria-label="Preço"></label>
          <select data-mf="dur" aria-label="Duração">${[...new Set([...DURS, it.dur])].sort((a, b) => a - b).map((m) => `<option value="${m}" ${m === it.dur ? 'selected' : ''}>${durLabel(m)}</option>`).join('')}</select>
        </div>
        ${semNota(it.obs) ? `<small class="muted">${esc(semNota(it.obs))}</small>` : ''}${menorDe(it.cru) != null ? `<small class="muted wz-varia" data-varia>Vai aparecer: a partir de ${esc(brl(it.price))}</small>` : ''}
      </div></div>`).join('')}</div>`;
  }
  function bindMenuReview(root, items, onChange) {
    $$('[data-mi]', root).forEach((row) => {
      const it = items[Number(row.dataset.mi)];
      const upd = (e) => {
        const f = e.target.dataset.mf;
        if (f === 'on') { it.on = e.target.checked; row.classList.toggle('off', !it.on); }
        if (f === 'name') it.name = e.target.value;
        if (f === 'price') {
          it.cru = e.target.value; it.price = semErro(() => lerPreco(it.cru));
          const varia = menorDe(it.cru) != null, d = $('[data-varia]', row); it.obs = varia ? comNota(it.obs) : semNota(it.obs);
          if (d) d.hidden = !varia; else if (varia) row.insertAdjacentHTML('beforeend', '<small class="muted wz-varia" data-varia></small>');
          if (varia) $('[data-varia]', row).textContent = `Vai aparecer: a partir de ${brl(it.price)}`;
        }
        if (f === 'dur') it.dur = Number(e.target.value);
        onChange?.();
      };
      row.addEventListener('input', upd); row.addEventListener('change', upd);
    });
  }
  const chosenMenu = (items) => items.filter((it) => it.on && it.name.trim().length >= 2);
  const readingHtml = (txt) => `<div class="menu-loading"><span class="logo-badge">${LOGO('loop')}</span><p>${esc(txt)}</p></div>`;

  /** Ajustes › Serviços: foto -> conferir -> salvar (atualiza o que já existe com o mesmo nome). */
  async function openMenuReader() {
    const file = await pickPhoto();
    if (!file) return;
    sheet('Lendo sua tabela…', readingHtml('Lendo os serviços e os preços da foto. Leva uns segundos.'));
    let res;
    try { res = await readMenuPhoto(file, S.biz.kind); } catch (err) { closeSheet(); return toast(friendly(err), 'bad'); }
    if (!res.items.length) {
      const f = sheet('Não encontrei serviços', `<p>${esc(res.aviso || 'Não consegui achar serviços com preço nessa foto.')}</p>
        <p class="hint">Dica: foto de frente, com boa luz e a tabela inteira aparecendo. Print do Instagram também serve.</p>
        <button type="button" class="btn primary block" id="menuAgain">${CAM} Tentar outra foto</button>`);
      $('#menuAgain', f).onclick = () => openMenuReader();
      return;
    }
    const items = res.items;
    const count = () => chosenMenu(items).length;
    const known = (it) => S.services.find((s) => normName(s.name) === normName(it.name));
    // 24/12: o que a foto não mostra fica como já está no Entre. A progressiva de 3 horas virava 1 hora, e o serviço sem preço na foto perdia o preço.
    for (const it of items) { const old = known(it); if (old && it.semDur) it.dur = old.duration_min; if (old && it.price == null) it.price = old.price_cents; }
    const form = sheet('Confira o que eu li', `<p class="hint">Achei <b>${items.length}</b> serviço${items.length === 1 ? '' : 's'}. Arrume o que precisar e desmarque o que você não faz.${res.aviso ? ' ' + esc(res.aviso) : ''}</p>
      ${menuReviewHtml(items)}
      <p class="hint">${items.some(known) ? 'Os que já existem com o mesmo nome ganham o preço novo. ' : ''}${S.staff.some((p) => p.active) ? 'Os serviços novos ficam com todo mundo da equipe (dá para ajustar em cada um).' : ''}</p>`,
    { submitText: `Salvar ${count()} serviços`, onSubmit: async () => {
      const chosen = chosenMenu(items);
      if (!chosen.length) throw new Error('Marque pelo menos um serviço.');
      for (const it of chosen) lerPreco(it.cru, it.name.trim().slice(0, 40)); // "50-90" ou "oitenta": diz o que falta, como no cadastro. Antes o serviço ficava sem preço, e a tela dizia "salvo"
      const staffIds = S.staff.filter((p) => p.active).map((p) => p.id);
      const fresh = [];
      for (const it of chosen) {
        const old = S.services.find((s) => normName(s.name) === normName(it.name));
        if (old) {
          must(await sb.from('services').update({ price_cents: it.price, duration_min: it.dur, active: true, notes: menorDe(it.cru) != null ? comNota(old.notes) : old.notes || it.obs }).eq('id', old.id));
          if (!S.links.some((l) => l.service_id === old.id) && staffIds.length) fresh.push(old.id);
        } else {
          // O código do serviço é o mesmo em todas as tentativas: com sinal ruim, tocar de novo repetia os que já tinham entrado, e os primeiros ficavam sem ninguém que faz (24/12).
          const row = { name: it.name.trim().slice(0, 80), price_cents: it.price, duration_min: it.dur }, r = await sb.from('services').insert({ id: (it.id ||= newId()), business_id: S.biz.id, ...row, return_days: it.ret, notes: it.obs, active: true });
          if (jaGravou(r)) must(await sb.from('services').update(row).eq('id', it.id)); else must(r);
          fresh.push(it.id);
        }
      }
      if (fresh.length && staffIds.length) {
        const ja = new Set(must(await sb.from('staff_services').select('staff_id, service_id').in('service_id', fresh)).map((l) => l.service_id));
        const faltam = fresh.filter((sid) => !ja.has(sid)).flatMap((sid) => staffIds.map((p) => ({ staff_id: p, service_id: sid })));
        if (faltam.length) must(await sb.from('staff_services').insert(faltam));
      }
      await loadBizData();
      toast(`${chosen.length} serviço${chosen.length === 1 ? '' : 's'} salvo${chosen.length === 1 ? '' : 's'} ✅ A secretária já pode oferecer.`, 'ok');
      go('ajustes', { quiet: true, open: 'servicos' });
    } });
    bindMenuReview(form, items, () => { $('[type=submit]', form).textContent = `Salvar ${count()} serviço${count() === 1 ? '' : 's'}`; });
  }

  // ------------------------------------------------------------------ primeiro acesso
  // Primeiro acesso: um passo por tela, como uma conversa. Nada é salvo até o último passo.
  const KIND_ICON = {
    salao: '<circle cx="6" cy="7" r="2.5"/><circle cx="6" cy="17" r="2.5"/><path d="M8.2 8.3L20 17M8.2 15.7L20 7"/>',
    manicure: '<rect x="8" y="11" width="8" height="9" rx="2"/><path d="M10 11V5h4v6M10 15h4"/>',
    barbearia: '<path d="M12 10.5c-1.6-2.4-5.2-2.6-7.2-.2-.9 1.1-1.9 1.4-2.8.9.6 2.9 4.6 4.1 7.4 2.3 1.2-.8 2-1.6 2.6-2.6.6 1 1.4 1.8 2.6 2.6 2.8 1.8 6.8.6 7.4-2.3-.9.5-1.9.2-2.8-.9-2-2.4-5.6-2.2-7.2.2z"/>',
    estetica: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM18.5 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"/>',
    clinica: '<circle cx="12" cy="12" r="8.5"/><path d="M12 8v8M8 12h8"/>',
    dentista: '<path d="M12 5.6C10.6 4.2 9.1 3.6 7.6 3.6 5 3.6 3.5 5.6 3.5 8.2c0 2.3 1 3.8 1.5 5.8.6 2.6 1 6.4 2.5 6.4s1.9-3.1 2.5-5c.4-1.2 1.1-1.5 2-1.5s1.6.3 2 1.5c.6 1.9 1 5 2.5 5s1.9-3.8 2.5-6.4c.5-2 1.5-3.5 1.5-5.8 0-2.6-1.5-4.6-4.1-4.6-1.5 0-3 .6-4.4 2z"/>',
    pet: '<ellipse cx="6.5" cy="10" rx="1.7" ry="2.1"/><ellipse cx="10.2" cy="6.6" rx="1.7" ry="2.2"/><ellipse cx="14.6" cy="6.6" rx="1.7" ry="2.2"/><ellipse cx="18.1" cy="10" rx="1.7" ry="2.1"/><path d="M12.4 11.5c-2.6 0-5.2 3.4-5.2 5.9 0 1.6 1.2 2.4 2.6 2.1 1-.2 1.7-.6 2.6-.6s1.6.4 2.6.6c1.4.3 2.6-.5 2.6-2.1 0-2.5-2.6-5.9-5.2-5.9z"/>',
    academia: '<path d="M6.5 7v10M3.8 9.4v5.2M17.5 7v10M20.2 9.4v5.2M6.5 12h11"/>',
    spa: '<path d="M12 5.5c2.5 2.6 2.5 8.4 0 12.5-2.5-4.1-2.5-9.9 0-12.5zM12 18c-3.2 0-7.2-2.2-8.2-7.2 3.2 0 6.8 2.2 8.2 7.2zM12 18c3.2 0 7.2-2.2 8.2-7.2-3.2 0-6.8 2.2-8.2 7.2z"/>',
    tatuagem: '<path d="M7 6.5c0 4.3 2.2 7 5 7s5-2.7 5-7c-1.4.9-2.9 1-3.7.1L12 4.5l-1.3 2.1c-.8.9-2.3.8-3.7-.1zM9.8 8.8c.5 1.1 1.3 1.7 2.2 1.7s1.7-.6 2.2-1.7M12 13.5V21M12 17.5c-2-2-4.2-2.1-5.4-1.1 1.6 1.6 3.4 1.7 5.4 1.1zM12 18.8c1.6-2 3.8-2.5 5.3-1.6-1.5 1.5-3.2 1.9-5.3 1.6z"/>',
    terapia: '<path d="M3 4.5h11v7.5H8l-3 3v-3H3zM10 15v2.5h6l3 3v-3h2V10h-4.5"/>',
    outro: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
  };
  const HOURS_PRESETS = {
    comercial: { label: 'Seg a sex, 9h às 18h · sáb, 9h às 13h', rows: [[1, '09:00', '18:00'], [2, '09:00', '18:00'], [3, '09:00', '18:00'], [4, '09:00', '18:00'], [5, '09:00', '18:00'], [6, '09:00', '13:00']] },
    terca: { label: 'Ter a sáb, 9h às 19h', rows: [2, 3, 4, 5, 6].map((w) => [w, '09:00', '19:00']) },
    longo: { label: 'Seg a sáb, 8h às 20h', rows: [1, 2, 3, 4, 5, 6].map((w) => [w, '08:00', '20:00']) },
    semana: { label: 'Seg a sex, 8h às 18h', rows: [1, 2, 3, 4, 5].map((w) => [w, '08:00', '18:00']) },
  };
  /** "Outro horário" do primeiro acesso: cada bloco = dias + das … às …. Devolve as linhas do banco. Passou da meia-noite, o resto vai para o dia seguinte. */
  function blocosEmLinhas(blocos) {
    const l = [];
    for (const { dias, a, b } of blocos) {
      if (!dias.length) throw new Error('Toque nos dias em que você atende.');
      if (!a || !b || a === b) throw new Error('Confira a hora de abrir e a de fechar.');
      for (const w of dias) { if (b > a) l.push([w, a, b]); else { l.push([w, a, '23:59']); if (b > '00:00') l.push([(w + 1) % 7, '00:00', b]); } }
    }
    for (let w = 0; w < 7; w++) {
      const d = l.filter((x) => x[0] === w).sort((x, y) => x[1].localeCompare(y[1])), no = w === 0 || w === 6 ? 'no' : 'na';
      if (d.some((x, i) => i && x[1] < d[i - 1][2])) throw new Error(`Dois horários se misturam ${no} ${WD[w].toLowerCase()}. Confira.`);
      if (d.length > 2 && d[0][1] === '00:00' && l.some((x) => x[0] === (w + 6) % 7 && x[2] === '23:59')) throw new Error(`Com a madrugada, ${no.slice(1)} ${WD[w].toLowerCase()} fica com três turnos, e cabem dois. Termine à meia-noite (00:00) ou junte os turnos.`);
      if (d.length > 2) throw new Error(`Cabem até dois turnos por dia. Confira ${no.slice(1)} ${WD[w].toLowerCase()}.`);
    }
    return l;
  }
  /** "das 9h às 6h" quase sempre queria dizer 6 da tarde (28/12). Quem fecha depois das 5 da manhã confirma antes. '' = nada estranho. */
  function viradaEstranha(blocos) {
    const h = (x) => `${Number(x.slice(0, 2))}h${x.slice(3, 5) === '00' ? '' : x.slice(3, 5)}`, x = blocos.find(({ a, b }) => a && b && b < a && b > '05:00'); if (!x) return '';
    const tarde = `${String(Number(x.b.slice(0, 2)) + 12).padStart(2, '0')}:${x.b.slice(3, 5)}`;
    return `Você atende das ${h(x.a)} até as ${h(x.b)} do dia seguinte?${x.b < '12:00' && tarde > x.a ? `\n\nSe você fecha às ${h(tarde)}, toque em Cancelar e ponha ${tarde}.` : ''}`;
  }
  /** "Ter a sáb, 9h às 19h" · um pedaço para cada grupo de dias com as mesmas horas. */
  function horasTxt(linhas) {
    const h = (x) => `${Number(x.slice(0, 2))}h${x.slice(3, 5) === '00' ? '' : x.slice(3, 5)}`, cap = (x) => x.charAt(0).toUpperCase() + x.slice(1);
    const vira = (w) => linhas.find((x) => x[0] === (w + 1) % 7 && x[1].startsWith('00:00')); // o resto da madrugada pertence ao dia de antes
    const dia = (w) => linhas.filter((x) => x[0] === w && !(x[1].startsWith('00:00') && linhas.some((y) => y[0] === (w + 6) % 7 && y[2].startsWith('23:59')))).sort((x, y) => x[1].localeCompare(y[1]))
      .map((x) => { const f = !x[2].startsWith('23:59') ? h(x[2]) : vira(w) ? h(vira(w)[2]) : 'meia-noite'; return `${h(x[1])} ${/^(meia|1h)/.test(f) ? 'à' : 'às'} ${f}`; }).join(' e ');
    const grupos = [];
    for (const w of WEEK_ORDER) { const d = dia(w); if (!d) continue; const g = grupos.find((x) => x.d === d); if (g) g.w.push(w); else grupos.push({ d, w: [w] }); }
    return grupos.map(({ d, w }) => { const i = w.map((x) => WEEK_ORDER.indexOf(x)), segue = i.every((x, k) => !k || x === i[k - 1] + 1); return `${cap(w.length > 2 && segue ? `${WDS[w[0]]} a ${WDS[w.at(-1)]}` : joinE(w.map((x) => WDS[x])))}, ${d}`; }).join(' · ');
  }
  const wizHoras = (W) => (W.hours === 'outro' ? { rows: semErro(() => blocosEmLinhas(W.blocos)) || [], get label() { return horasTxt(this.rows); } } : W.hours ? HOURS_PRESETS[W.hours] : { rows: [], label: '' });
  // Desenhos que flutuam no fundo do primeiro acesso (os mesmos dos temas por ramo; gerado de real/ferramentas/temas_ramo.py).
  const RAMO_ICONS = {"navalha": ["<circle cx=\"6\" cy=\"6.5\" r=\"2.8\"/><circle cx=\"6\" cy=\"17.5\" r=\"2.8\"/><path d=\"M8.4 8 20 17.5M8.4 16 20 6.5M12.5 12h.01\"/>", "<path d=\"M3 9h12.5v4.5H6.5A3.5 3.5 0 0 1 3 10z\"/><path d=\"M15.5 11.3 21.5 17\"/><circle cx=\"15.5\" cy=\"11.3\" r=\".8\"/>", "<path d=\"M12 10.5c-1.6-2.4-5.2-2.6-7.2-.2-.9 1.1-1.9 1.4-2.8.9.6 2.9 4.6 4.1 7.4 2.3 1.2-.8 2-1.6 2.6-2.6.6 1 1.4 1.8 2.6 2.6 2.8 1.8 6.8.6 7.4-2.3-.9.5-1.9.2-2.8-.9-2-2.4-5.6-2.2-7.2.2z\"/>", "<path d=\"M3 7.5h18v3.5H3zM5 11v6M7.5 11v6M10 11v6M12.5 11v6M15 11v6M17.5 11v6M20 11v4\"/>", "<rect x=\"9\" y=\"5\" width=\"6\" height=\"14\" rx=\"1\"/><path d=\"M8 5h8M8 19h8M12 3v2M12 19v2M9 9.5l6-3M9 13.5l6-3M9 17.5l6-3\"/>"], "pet": ["<ellipse cx=\"6.5\" cy=\"10\" rx=\"1.7\" ry=\"2.1\"/><ellipse cx=\"10.2\" cy=\"6.6\" rx=\"1.7\" ry=\"2.2\"/><ellipse cx=\"14.6\" cy=\"6.6\" rx=\"1.7\" ry=\"2.2\"/><ellipse cx=\"18.1\" cy=\"10\" rx=\"1.7\" ry=\"2.1\"/><path d=\"M12.4 11.5c-2.6 0-5.2 3.4-5.2 5.9 0 1.6 1.2 2.4 2.6 2.1 1-.2 1.7-.6 2.6-.6s1.6.4 2.6.6c1.4.3 2.6-.5 2.6-2.1 0-2.5-2.6-5.9-5.2-5.9z\"/>", "<path d=\"M7 7.5c1.2-1.3 3-2 5-2s3.8.7 5 2c.8 1 1 2.3 1 3.5v3c0 3.6-2.7 6.5-6 6.5s-6-2.9-6-6.5v-3c0-1.2.2-2.5 1-3.5z\"/><path d=\"M7 7.5C5 7 3 8.5 3 11.8c0 2 1 3.7 2.5 3.7.8 0 1.2-.8 1.4-1.8M17 7.5c2-.5 4 1 4 4.3 0 2-1 3.7-2.5 3.7-.8 0-1.2-.8-1.4-1.8\"/><path d=\"M10 11.5h.01M14 11.5h.01M10.6 15h2.8L12 16.5zM12 16.5v1.3\"/>", "<path d=\"M8.6 9.8 14.2 15.4\"/><path d=\"M8.6 9.8a2.2 2.2 0 1 0-3-1.9 2.2 2.2 0 1 0 1.9 3zM14.2 15.4a2.2 2.2 0 1 0 3 1.9 2.2 2.2 0 1 0-1.9-3z\"/>", "<path d=\"M5.2 9.5 5 4l4.2 3.1a9 9 0 0 1 5.6 0L19 4l-.2 5.5c.8 1.2 1.2 2.6 1.2 4 0 3.9-3.6 6.5-8 6.5s-8-2.6-8-6.5c0-1.4.4-2.8 1.2-4z\"/><path d=\"M9.3 13h.01M14.7 13h.01M11 15.6l1 .8 1-.8M2 13.5l3.2.5M2.5 16.5l3-1M22 13.5l-3.2.5M21.5 16.5l-3-1\"/>", "<path d=\"M12 20s-7.5-4.6-7.5-10.3A4 4 0 0 1 12 7.2a4 4 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z\"/>"], "sorriso": ["<path d=\"M12 5.6C10.6 4.2 9.1 3.6 7.6 3.6 5 3.6 3.5 5.6 3.5 8.2c0 2.3 1 3.8 1.5 5.8.6 2.6 1 6.4 2.5 6.4s1.9-3.1 2.5-5c.4-1.2 1.1-1.5 2-1.5s1.6.3 2 1.5c.6 1.9 1 5 2.5 5s1.9-3.8 2.5-6.4c.5-2 1.5-3.5 1.5-5.8 0-2.6-1.5-4.6-4.1-4.6-1.5 0-3 .6-4.4 2z\"/>", "<path d=\"M2.5 16.5h11.5\"/><path d=\"M14 14.5h7.5v4H14zM15.5 14.5v-4M17.5 14.5v-4M19.5 14.5v-4M21.5 14.5v-3.2\"/>", "<path d=\"M12 3c.8 4.6 2.4 6.2 7 7-4.6.8-6.2 2.4-7 7-.8-4.6-2.4-6.2-7-7 4.6-.8 6.2-2.4 7-7zM19 16.5c.3 1.6.9 2.2 2.5 2.5-1.6.3-2.2.9-2.5 2.5-.3-1.6-.9-2.2-2.5-2.5 1.6-.3 2.2-.9 2.5-2.5z\"/>", "<circle cx=\"15.5\" cy=\"8.5\" r=\"4\"/><path d=\"M12.7 11.4 4 20\"/>", "<path d=\"M4 10.5c2.2 4.2 4.9 6.3 8 6.3s5.8-2.1 8-6.3M4 10.5c2.5.9 5.2 1.3 8 1.3s5.5-.4 8-1.3M8.5 11.6v2.6M12 11.8v3.5M15.5 11.6v2.6\"/>"], "salao": ["<circle cx=\"9\" cy=\"9.5\" r=\"5.5\"/><circle cx=\"9\" cy=\"9.5\" r=\"1.8\"/><path d=\"M14 6.5h6.5v6H14M12 14.4 11 21h3.2l.8-6.4M20.5 8.5H22M20.5 10.5H22\"/>", "<path d=\"M8 3c-3.2 4 3.2 6 0 10s3.2 6 0 8M12.5 3c-3.2 4 3.2 6 0 10s3.2 6 0 8M17 3c-3.2 4 3.2 6 0 10s3.2 6 0 8\"/>", "<circle cx=\"6\" cy=\"6.5\" r=\"2.8\"/><circle cx=\"6\" cy=\"17.5\" r=\"2.8\"/><path d=\"M8.4 8 20 17.5M8.4 16 20 6.5M12.5 12h.01\"/>", "<path d=\"M8.5 21h7v-8.5h-7zM8.5 12.5h7M9.8 12.5V7.8L14.2 5v7.5\"/>", "<circle cx=\"12\" cy=\"8.5\" r=\"5.5\"/><path d=\"M12 14v6.5M9 21h6M9.6 6.2a3 3 0 0 1 2.4-1.2\"/>"], "unhas": ["<path d=\"M10 2.5h4v5.5h-4zM8.6 8h6.8l1.6 3.2v7.8a2 2 0 0 1-2 2h-6a2 2 0 0 1-2-2v-7.8zM7 14h10\"/>", "<path d=\"M8.5 21.5V9a3.5 3.5 0 0 1 7 0v12.5\"/><path d=\"M10.2 9.4a1.8 1.8 0 0 1 3.6 0v2.6h-3.6z\"/>", "<path d=\"M12 3c.8 4.6 2.4 6.2 7 7-4.6.8-6.2 2.4-7 7-.8-4.6-2.4-6.2-7-7 4.6-.8 6.2-2.4 7-7zM19 16.5c.3 1.6.9 2.2 2.5 2.5-1.6.3-2.2.9-2.5 2.5-.3-1.6-.9-2.2-2.5-2.5 1.6-.3 2.2-.9 2.5-2.5z\"/>", "<path d=\"M4.6 18.2 16.8 4.4a1.6 1.6 0 0 1 2.4 2.1L7 20.3a1.6 1.6 0 0 1-2.4-2.1zM14 8.5l1.5 1.3M11.5 11.4 13 12.7M9 14.3l1.5 1.3\"/>", "<path d=\"M12 20s-7.5-4.6-7.5-10.3A4 4 0 0 1 12 7.2a4 4 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z\"/>"], "olhar": ["<path d=\"M2.5 13c2.5-4 6-6 9.5-6s7 2 9.5 6c-2.5 4-6 6-9.5 6s-7-2-9.5-6z\"/><circle cx=\"12\" cy=\"13\" r=\"2.7\"/><path d=\"M5.8 9.2 4.3 7.2M8.8 7.8 8.1 5.4M12 7.2V4.7M15.2 7.8l.7-2.4M18.2 9.2l1.5-2\"/>", "<path d=\"M3 12.5c3.6-4.2 9.6-5.4 18-2.5M3.4 13.6c3.8-3.4 9.4-4.2 16.4-2\"/>", "<path d=\"M8.5 2.5 11 16.5 12 21l1-4.5 2.5-14M10.3 12.5h3.4\"/>", "<path d=\"M3 10c2.5 3 5.6 4.5 9 4.5s6.5-1.5 9-4.5M6.2 12.9 4.8 15M9.5 14.2 9 16.6M14.5 14.2l.5 2.4M17.8 12.9 19.2 15\"/>", "<path d=\"M12 3c.8 4.6 2.4 6.2 7 7-4.6.8-6.2 2.4-7 7-.8-4.6-2.4-6.2-7-7 4.6-.8 6.2-2.4 7-7zM19 16.5c.3 1.6.9 2.2 2.5 2.5-1.6.3-2.2.9-2.5 2.5-.3-1.6-.9-2.2-2.5-2.5 1.6-.3 2.2-.9 2.5-2.5z\"/>"], "pele": ["<path d=\"M12 3s6 6.4 6 11a6 6 0 0 1-12 0c0-4.6 6-11 6-11zM9 14.5a3 3 0 0 0 2.5 3\"/>", "<path d=\"M5 19.5C5 11 10.6 5 20 4.5 19.6 13.6 13.6 19.6 5 19.5zM5 19.5 14 10\"/>", "<ellipse cx=\"12\" cy=\"18.3\" rx=\"7.5\" ry=\"2.6\"/><ellipse cx=\"12\" cy=\"12.8\" rx=\"5.3\" ry=\"2.3\"/><ellipse cx=\"12\" cy=\"8\" rx=\"3.3\" ry=\"1.9\"/>", "<path d=\"M12 5.5c2.5 2.6 2.5 8.4 0 12.5-2.5-4.1-2.5-9.9 0-12.5zM12 18c-3.2 0-7.2-2.2-8.2-7.2 3.2 0 6.8 2.2 8.2 7.2zM12 18c3.2 0 7.2-2.2 8.2-7.2-3.2 0-6.8 2.2-8.2 7.2z\"/>", "<path d=\"M12 3c.8 4.6 2.4 6.2 7 7-4.6.8-6.2 2.4-7 7-.8-4.6-2.4-6.2-7-7 4.6-.8 6.2-2.4 7-7zM19 16.5c.3 1.6.9 2.2 2.5 2.5-1.6.3-2.2.9-2.5 2.5-.3-1.6-.9-2.2-2.5-2.5 1.6-.3 2.2-.9 2.5-2.5z\"/>"], "consultorio": ["<path d=\"M5.5 3.5v5.5a4 4 0 0 0 8 0V3.5M4.5 3.5h2M12.5 3.5h2M9.5 13v2.5a5 5 0 0 0 10 0v-3.2\"/><circle cx=\"19.5\" cy=\"10.5\" r=\"2\"/>", "<path d=\"M2 12.5h5l2-5 3.2 10 2.3-5H22\"/>", "<path d=\"M9 3.5h6v5.5h5.5v6H15v5.5H9V15H3.5V9H9z\"/>", "<path d=\"M8.6 19.4a3.6 3.6 0 0 1-5.1-5.1l10.8-10.8a3.6 3.6 0 0 1 5.1 5.1zM8.9 8.9l6.2 6.2\"/>", "<path d=\"M12 20s-7.5-4.6-7.5-10.3A4 4 0 0 1 12 7.2a4 4 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z\"/>"], "movimento": ["<path d=\"M6.5 7v10M3.8 9.4v5.2M17.5 7v10M20.2 9.4v5.2M6.5 12h11\"/>", "<path d=\"M8.3 10.2V7.5a3.7 3.7 0 0 1 7.4 0v2.7\"/><path d=\"M8 19.8a6 6 0 1 1 8 0z\"/>", "<circle cx=\"12\" cy=\"13.5\" r=\"7\"/><path d=\"M12 13.5V10M10 3h4M12 3v3.5M18 7.2l1.6-1.6\"/>", "<path d=\"M2 12.5h5l2-5 3.2 10 2.3-5H22\"/>", "<path d=\"M3 16.5h16.8a1.7 1.7 0 0 0 .2-3.3l-5-1.4-2.5-4.3H9.8c-.3 1.6-1.6 2.6-3.3 2.6-1.3 0-2.3-.5-3-1.4zM3 19h18M10.5 11.5l1.2-1M12.5 12.8l1.2-1\"/>"], "tattoo": ["<path d=\"M7 6.5c0 4.3 2.2 7 5 7s5-2.7 5-7c-1.4.9-2.9 1-3.7.1L12 4.5l-1.3 2.1c-.8.9-2.3.8-3.7-.1zM9.8 8.8c.5 1.1 1.3 1.7 2.2 1.7s1.7-.6 2.2-1.7M12 13.5V21M12 17.5c-2-2-4.2-2.1-5.4-1.1 1.6 1.6 3.4 1.7 5.4 1.1zM12 18.8c1.6-2 3.8-2.5 5.3-1.6-1.5 1.5-3.2 1.9-5.3 1.6z\"/>", "<circle cx=\"12\" cy=\"4.6\" r=\"1.9\"/><path d=\"M12 6.5v14.5M8 10h8M4.2 13.2c0 4.4 3.5 7.8 7.8 7.8s7.8-3.4 7.8-7.8M4.2 13.2 2.6 14.8M4.2 13.2l1.6 1.6M19.8 13.2l-1.6 1.6M19.8 13.2l1.6 1.6\"/>", "<path d=\"M12 3.2l2.6 5.5 6 .8-4.4 4.1 1.1 6L12 16.7l-5.3 2.9 1.1-6-4.4-4.1 6-.8z\"/>", "<path d=\"M12 19s-6.5-4-6.5-9a3.5 3.5 0 0 1 6.5-2.2A3.5 3.5 0 0 1 18.5 10c0 5-6.5 9-6.5 9zM3 20 21 4M18 4h3v3M3 20l1-3M3 20l3-1\"/>", "<path d=\"M14.5 3.5 20.5 9.5 17.5 12.5 11.5 6.5zM12.8 7.8 5.5 15.1l3.4 3.4 7.3-7.3M5.5 15.1 3 21l5.9-2.5M17.5 4.5l2-2\"/>"], "terapia": ["<path d=\"M3 4.5h11v7.5H8l-3 3v-3H3zM10 15v2.5h6l3 3v-3h2V10h-4.5\"/>", "<path d=\"M12 21v-9M12 12c0-3.6-2.6-6-6.5-6 0 3.6 2.6 6 6.5 6zM12 14.5c0-3 2.2-5 5.5-5 0 3-2.2 5-5.5 5zM8 21h8\"/>", "<circle cx=\"12\" cy=\"12\" r=\"3.8\"/><path d=\"M12 2.5V5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M18.7 5.3l-1.8 1.8M7.1 16.9l-1.8 1.8\"/>", "<path d=\"M7 18.5h10a4 4 0 0 0 .6-8A6 6 0 0 0 6.2 11 3.8 3.8 0 0 0 7 18.5z\"/>", "<path d=\"M12 20s-7.5-4.6-7.5-10.3A4 4 0 0 1 12 7.2a4 4 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z\"/>"], "entre": ["<path d=\"M3 4.5h11v7.5H8l-3 3v-3H3zM10 15v2.5h6l3 3v-3h2V10h-4.5\"/>", "<path d=\"M12 3c.8 4.6 2.4 6.2 7 7-4.6.8-6.2 2.4-7 7-.8-4.6-2.4-6.2-7-7 4.6-.8 6.2-2.4 7-7zM19 16.5c.3 1.6.9 2.2 2.5 2.5-1.6.3-2.2.9-2.5 2.5-.3-1.6-.9-2.2-2.5-2.5 1.6-.3 2.2-.9 2.5-2.5z\"/>", "<path d=\"M12 20s-7.5-4.6-7.5-10.3A4 4 0 0 1 12 7.2a4 4 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z\"/>", "<path d=\"M12 3.2l2.6 5.5 6 .8-4.4 4.1 1.1 6L12 16.7l-5.3 2.9 1.1-6-4.4-4.1 6-.8z\"/>", "<circle cx=\"12\" cy=\"12\" r=\"3.8\"/><path d=\"M12 2.5V5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M18.7 5.3l-1.8 1.8M7.1 16.9l-1.8 1.8\"/>"]};
  // ------------------------------------------------------------------ primeiro acesso, com cara de aplicativo
  // Uma pergunta por tela (cabe sem rolar), um mini celular no topo com a secretária respondendo do jeito escolhido,
  // telas que deslizam, botões que reagem, os desenhos do ramo flutuando no fundo e comemoração no fim.
  // As perguntas novas podem ser puladas; o que ficar faltando aparece em Início › "Termine de configurar".
  // 25/11 (desenho aprovado: https://claude.ai/artifact/BYadnHa5GrEuXFg9DYruiA): só o essencial, 8 perguntas.
  // Endereço, regras, pagamento, Pix, sinal e saudação ficam para Ajustes (aparecem em Início › "Termine de configurar").
  // Depois das perguntas: "Confira o que a secretária vai saber", a secretária atendendo sozinha e a entrada no app.
  // As telas antigas (emoji, trato, saudacao, endereco, confirma, prazo, atraso, cancela, pagamento, pix, sinal, estilo, pronto)
  // continuam no código, mas fora da lista.
  const WIZ_ALL = ['oi', 'tipo', 'nome', 'servicos', 'horario', 'equipe', 'jeito', 'whats', 'imagens', 'resumo', 'demo'];
  const WIZ_Q = ['tipo', 'nome', 'servicos', 'horario', 'equipe', 'jeito', 'whats', 'imagens']; // as 8 perguntas (barra "N de 8")
  const wizSteps = () => WIZ_ALL;
  const WIZ_SKIP = new Set(['whats', 'jeito', 'equipe', 'servicos']);

  // Jeitos prontos da secretária. `tone` vai para businesses.tone, que entra no prompt da secretária ("com tom …").
  // `pre` é a interjeição do exemplo; fica separada para não repetir quando a conversa já começou com a saudação.
  const TONES = {
    leve: { label: 'Descontraído', jeito: 'descontraído', tone: 'descontraído e próximo, como quem conversa com um conhecido', hi: 'Opa, tudo certo?', pre: 'Opa!', ex: 'Amanhã tem às 15h, serve?', ask: 'Quer marcar?' },
    acolhe: { label: 'Acolhedor', jeito: 'acolhedor', tone: 'acolhedor e gentil, sem pressa', hi: 'Oi, tudo bem?', pre: 'Oi!', ex: 'Amanhã às 15h está livre. Fica bom?', ask: 'Quer que eu veja um horário?' },
    direto: { label: 'Direto', jeito: 'direto', tone: 'direto e educado, sem enrolar', hi: 'Oi!', pre: '', ex: 'Amanhã tem 15h livre. Marco?', ask: 'Marco?' },
    formal: { label: 'Formal', jeito: 'formal', tone: 'formal e cordial', hi: 'Olá.', pre: '', ex: 'Temos horário amanhã às 15h. Posso agendar?', ask: 'Posso agendar?' },
  };
  const DEFAULT_TONE = 'simpática, educada e objetiva'; // o mesmo padrão do banco
  const KIND_TONE = { clinica: 'acolhe', dentista: 'acolhe', terapia: 'acolhe', spa: 'acolhe', pet: 'acolhe' };
  const KIND_SHORT = { salao: 'Salão', manicure: 'Unhas', barbearia: 'Barbearia', estetica: 'Sobrancelha e cílios', clinica: 'Clínica', dentista: 'Dentista', pet: 'Pet', academia: 'Academia e pilates', spa: 'Spa e massagem', tatuagem: 'Tatuagem', terapia: 'Terapia', outro: 'Outro' };
  const NOTICE_OPTS = [[30, '30 min'], [60, '1 hora'], [120, '2 horas'], [1440, '1 dia']];
  const LATE_OPTS = [[0, 'Sem regra'], [10, '10 min'], [15, '15 min'], [20, '20 min']];
  const CANCEL_OPTS = [[0, 'Sem regra'], [120, '2 horas'], [720, '12 horas'], [1440, '1 dia']];
  const CANCEL_TXT = { 120: '2 horas', 720: '12 horas', 1440: '1 dia' };
  const PAYS = [['pix', 'Pix'], ['cartao', 'Cartão'], ['dinheiro', 'Dinheiro']];

  const joinE = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} e ${a[a.length - 1]}`);
  const oneLine = (t, max) => String(t || '').replace(/["\r\n]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
  const payList = (W) => PAYS.filter(([k]) => W.pays[k]).map(([k, t]) => (k === 'pix' ? t : t.toLowerCase()));
  const cleanGreet = (t) => { const g = oneLine(t, 40); return g && !/[.!?]$/.test(g) ? g + '!' : g; };
  const sinalOn = (W) => !!(W.pays.pix && W.sinal);
  const isSolo = (W) => W.solo || !W.team.length;
  /** Monta o "jeito de falar" que a secretária recebe (frases inteiras: o prompt diz "com tom <isto>"). */
  function composeTone(W) {
    if (W.toneSkip) return DEFAULT_TONE;
    const s = [(TONES[W.tone] || TONES.acolhe).tone + '.',
      W.trato === 'senhor' ? 'Trate por "o senhor" ou "a senhora" só quando o nome deixar claro; na dúvida, escreva sem pronome (ex.: "Posso marcar?").' : 'Trate a pessoa por você.',
      W.emoji ? 'Pode usar um emoji de vez em quando.' : 'Não use emoji nenhum.'];
    const g = cleanGreet(W.greet);
    if (g) s.push(`Ao cumprimentar pela primeira vez, comece com "${g}".`);
    return s.join(' ').slice(0, 300);
  }
  /** Regras do negócio (businesses.policy), escritas como regra e não como ordem para a secretária. */
  function composePolicy(W) {
    const p = [];
    if (W.late) p.push(`Atraso: tolerância de ${W.late} min; passou disso, pode ser preciso remarcar.`);
    if (W.cancel) p.push(`Cancelar ou remarcar: avisar com pelo menos ${CANCEL_TXT[W.cancel]} de antecedência.`);
    const r = W.rules.trim();
    if (r) p.push(/[.!?]$/.test(r) ? r : r + '.');
    return p.join(' ').slice(0, 1000);
  }
  /** Pagamento e sinal vão para "Outras informações" (businesses.extra_info). */
  function composeExtra(W) {
    const p = [];
    const pays = payList(W);
    if (pays.length) p.push(`Formas de pagamento: ${joinE(pays)}.`);
    if (sinalOn(W)) { const v = oneLine(W.sinalVal, 20); p.push(v ? `Sinal: ${v}, por Pix, para segurar o horário.` : 'Sinal: pedido por Pix para segurar o horário; o valor a equipe informa.'); }
    return p.join(' ').slice(0, 1500);
  }
  /** Serviços de exemplo do ramo, para a pessoa pôr o preço (ou trocar pela foto da tabela). */
  const tplMenu = (kind) => ({ fromPhoto: false, touched: false, kind, items: (KINDS[kind]?.services || []).map(([name, dur, ret]) => ({ name, price: null, dur, ret, obs: '', on: true })) });
  /** O que vai virar serviço, e quantos ficam ligados (com preço; os da foto entram ligados mesmo "sob consulta"). */
  function wizServices(W) {
    const list = W.menuSkip || !W.menu ? [] : chosenMenu(W.menu.items);
    const on = list.filter((it) => W.menu.fromPhoto || it.price != null).length;
    return { list, on, off: list.length - on };
  }
  /** Marcados sem preço: nascem desligados, e a secretária não oferece. 24/12: o resumo não dizia que a coloração tinha ficado de fora. */
  const wizFora = (W) => wizServices(W).list.filter((it) => !W.menu.fromPhoto && it.price == null).map((it) => it.name.trim().slice(0, 80));

  /** Mensagens da conversa de exemplo, montadas com o que a pessoa já respondeu (não usa IA: é só a prévia). */
  function wizMsgs(W, scenes) {
    const T = TONES[W.tone] || TONES.acolhe;
    const formal = W.tone === 'formal' && !W.toneSkip;
    const biz = W.name.trim() || 'Seu negócio';
    const sen = W.trato === 'senhor';
    const emo = (e) => (W.emoji ? ' ' + e : '');
    const hi = cleanGreet(W.greet) || T.hi;
    const items = wizServices(W).list;
    const svc = items.find((it) => it.price != null) || items[0];
    const who = isSolo(W) ? (firstName(W.owner) || 'a equipe') : 'a equipe';
    const m = [];
    const C = (t) => m.push(['in', t]);
    const A = (t) => m.push(['out', t]);
    for (const sc of scenes) {
      if (sc === 'oi') { C('Oi, boa tarde!'); A(`${hi} ${biz} aqui, sou a assistente virtual. ${sen ? 'Em que posso ajudar?' : 'Quer marcar um horário?'}${emo('🙂')}`); }
      if (sc === 'jeito') { C('Tem horário amanhã à tarde?'); A((T.pre ? T.pre + ' ' : '') + T.ex + emo('🙂')); }
      if (sc === 'preco') {
        if (!svc) { C('Quanto custa?'); A(sen ? 'Qual serviço? Assim eu informo o valor.' : 'Qual serviço? Te passo o valor.'); continue; }
        C(`Quanto é ${svc.name.toLowerCase()}?`);
        A(svc.price != null ? `${svc.name}: ${brl(svc.price)}, ${formal ? 'duração de' : 'leva'} ${durLabel(svc.dur)}. ${T.ask}`
          : `Esse valor a equipe confirma. ${sen ? 'Já peço para alguém responder.' : 'Já chamo alguém pra te responder.'}`);
      }
      if (sc === 'onde') {
        const a = W.address.trim();
        C('Onde fica?');
        A(!a ? `O endereço a equipe ${sen ? 'passa em seguida' : 'te passa já, já'}.`
          : /^(r\.|rua|av\.?|avenida|al\.?|alameda|travessa|tv\.|praça|estrada|rodovia)\s/i.test(a) ? `O endereço é ${a}.` : a.charAt(0).toUpperCase() + a.slice(1) + (/[.!?]$/.test(a) ? '' : '.'));
      }
      if (sc === 'marcar') {
        C('Pode ser amanhã às 15h?');
        A(W.auto ? `Pronto, ficou marcado: ${svc ? svc.name.toLowerCase() + ', ' : ''}amanhã às 15h. ${formal ? 'Até amanhã.' : 'Até lá!'}${emo('✅')}`
          : `Anotei amanhã às 15h. Assim que ${who} confirmar, ${sen ? 'eu aviso' : 'te aviso'} por aqui.`);
      }
      if (sc === 'atraso') {
        C('Se eu atrasar uns minutos tem problema?');
        A(W.late ? `Tem tolerância de ${W.late} minutos. Passou disso, pode ser preciso remarcar.` : `${sen ? 'Basta avisar' : 'Só avisar'} por aqui que a equipe vê o que dá para fazer.`);
      }
      if (sc === 'cancela') {
        C('E se eu precisar cancelar?');
        A(W.cancel ? `Sem problema, é só avisar com ${CANCEL_TXT[W.cancel]} de antecedência.` : `${sen ? 'Basta avisar' : 'Só avisar'} por aqui, que o horário fica livre para outra pessoa.`);
      }
      if (sc === 'pagar') {
        const pays = payList(W);
        const v = oneLine(W.sinalVal, 20);
        C('Aceita Pix?');
        A((pays.length ? (W.pays.pix ? `${formal ? 'Aceitamos, sim.' : 'Aceita, sim!'} Dá para pagar com ${joinE(pays)}.` : `Pix não, mas dá para pagar com ${joinE(pays)}.`) : 'Isso a equipe confirma.')
          + (sinalOn(W) ? ` Para segurar o horário, pedimos um sinal${v ? ' de ' + v : ''} por Pix.` : ''));
      }
    }
    return m;
  }
  // Quais telas mostram o mini celular, e com qual conversa
  /** Conversa da tela "demo" (fim do cadastro): monta com o que a pessoa respondeu. Não usa IA; é a prévia de como ela atende.
   *  Mensagem da secretária começa com "<nome do negócio> aqui." (regra do texto). Preços e horários vão destacados. */
  function wizDemo(W) {
    const biz = W.name.trim() || 'Seu negócio';
    const items = wizServices(W).list;
    const svc = items.find((it) => it.price != null) || null;
    const rows = W.linhas || wizHoras(W).rows;
    const today = new Date().getDay();
    const m0 = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)), dur = svc?.dur || 30;
    // O primeiro dia em que há três horários onde o serviço cabe. 24/12: no sábado até as 13h, ela oferecia coloração de 2 horas às 11h30.
    const resto = (r) => r[1].startsWith('00:00') && rows.some((y) => y[0] === (r[0] + 6) % 7 && y[2].startsWith('23:59')); // a madrugada que sobrou da noite de antes não é o começo do dia
    let day = 1, row = null;
    for (const folga of [60, -Infinity]) { for (day = 1; day <= 7 && !row; day++) row = rows.find((r) => r[0] === (today + day) % 7 && !resto(r) && m0(r[2]) - m0(r[1]) - dur >= folga); if (row) { day--; break; } }
    const wd = (today + day) % 7;
    const when = day === 1 ? 'amanhã' : `${wd === 0 || wd === 6 ? 'no' : 'na'} ${WD[wd].toLowerCase()}`;
    const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
    const hm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    const open = row ? m0(row[1]) : 540, close = !row ? 1080 : row[2].startsWith('23:59') ? 1440 : m0(row[2]);
    const cabe = (l) => l.every((x) => x + dur <= close), t = ([[open, open + 60, open + 150], [open, open + 60, open + 120]].find(cabe) || [open, ...[open + 30, open + 60].filter((x) => x + dur <= close)]).map(hm), meio = t[Math.min(1, t.length - 1)]; // só hora que cabe: das 23h em diante, ela oferecia "24:00" (28/12)
    const short = (x) => (x.endsWith(':00') ? `${Number(x.slice(0, 2))}h` : `${Number(x.slice(0, 2))}h${x.slice(3)}`);
    const H = (x) => `<mark>${esc(x)}</mark>`;
    const e = esc;
    const svcLow = svc ? svc.name.toLowerCase() : '';
    // 01/01: como a secretária fala de verdade. A amostra dizia "sai R$ 0" para o grátis e preço fechado para o que varia.
    const sai = !svc ? '' : svc.price === 0 ? `é ${H('grátis')}` : `sai ${svc.obs?.includes(NOTA_VARIA) || menorDe(svc.cru) != null ? 'a partir de ' : ''}${H(money(svc.price))}`;
    return {
      msgs: [
        { who: 'in', html: e(`Oi! Tem horário ${when}${svc ? ` pra ${svcLow}` : ''}?`) },
        { who: 'out', html: `${e(biz)} aqui! ${svc ? `${e(svc.name)} ${sai} e leva ${H(durLabel(svc.dur))}. ` : ''}${e(cap(when))} tenho ${joinE(t.map(H))}. ${t.length > 1 ? 'Qual fica melhor?' : 'Pode ser?'}` },
        { who: 'in', html: e(`${short(meio)}!`) },
        { who: 'out', html: `Fechado! Anotei ${svc ? e(svcLow) + ' ' : ''}${e(when)} às ${H(meio)}. Assim que confirmarem, eu te aviso por aqui.` },
      ],
      notif: `${svc ? svc.name : 'Horário'} · ${when} às ${meio}`,
    };
  }
  // 25/11: sem o mini celular durante as perguntas (telas limpas); a conversa aparece inteira no fim (tela "demo").
  const WIZ_CHAT = {};
  const CHECK = '<svg class="ck" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7"/></svg>';
  /** Botão de opção do primeiro acesso (o ✓ se desenha quando fica marcado). */
  const optBtn = (attr, val, on, inner, cls = '') => `<button type="button" class="wz-opt ${cls}" data-${attr}="${val}" aria-pressed="${on}">${inner}${CHECK}</button>`;
  // vibração leve (só Android; o iPhone não deixa site vibrar). Só depois de um toque de verdade, senão o navegador recusa.
  const buzz = (p = 8) => { try { if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(p); } catch { /* sem vibração */ } };
  const calmMotion = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  // ---- Toque, som e vibração (25/11): todo botão do painel dá um "tic" baixinho e uma vibração curta.
  // Confirmar um pedido toca um sininho de duas notas. Dá para desligar em Ajustes › Aparência.
  // (No iPhone o navegador não deixa vibrar; o som funciona.)
  let actx = null;
  const tapOn = () => store.get('tap') !== 'off';
  function beep(notes) {
    if (!tapOn()) return;
    try {
      actx ||= new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
      const t0 = actx.currentTime;
      notes.forEach(([freq, at, dur, vol]) => {
        const o = actx.createOscillator(), g = actx.createGain();
        o.type = 'sine'; o.frequency.value = freq;
        g.gain.setValueAtTime(0.0001, t0 + at);
        g.gain.exponentialRampToValueAtTime(vol, t0 + at + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dur);
        o.connect(g); g.connect(actx.destination);
        o.start(t0 + at); o.stop(t0 + at + dur + 0.02);
      });
    } catch { /* sem som */ }
  }
  const tick = () => beep([[1250, 0, 0.05, 0.035]]);
  const chime = () => { beep([[880, 0, 0.16, 0.07], [1320, 0.09, 0.26, 0.07]]); if (tapOn()) buzz([12, 40, 18]); };
  document.addEventListener('pointerdown', (e) => {
    if (!document.documentElement.classList.contains('v2')) return;
    const el = e.target.closest?.('button, .btn, a, .tile, summary, [data-booking], [data-client], [data-conv]');
    if (!el || el.disabled) return;
    tick();
    if (tapOn()) buzz(6);
  }, { passive: true });

  // ---- Topo verde das telas (25/11, desenho aprovado no Claude Design) ----
  // Desenhos próprios do Entre, simples, nas cores da marca. Nada de foto de banco de imagem.
  const ART = {
    home: `<svg viewBox="0 0 230 200"><circle cx="140" cy="104" r="86" fill="#26915F"/><path d="M40 176c10-22 28-30 44-30" stroke="#145A3F" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M58 168c-14-8-18-24-10-36 10 4 16 18 10 36z" fill="#34C77B"/><path d="M70 162c2-16 14-26 28-24-2 14-14 24-28 24z" fill="#2BB673"/><rect x="104" y="30" width="86" height="150" rx="16" fill="#12241F"/><rect x="110" y="38" width="74" height="134" rx="11" fill="#F6F7F3"/><rect x="117" y="52" width="46" height="16" rx="8" fill="#E3EAE4"/><rect x="131" y="74" width="46" height="16" rx="8" fill="#1F7A57"/><rect x="117" y="96" width="38" height="16" rx="8" fill="#E3EAE4"/><rect x="117" y="122" width="60" height="38" rx="9" fill="#fff" stroke="#E1E7DF" stroke-width="2"/><rect x="117" y="122" width="60" height="10" rx="5" fill="#F2994A"/><path d="M137 148l5 5 10-10" stroke="#1F7A57" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M44 40h54a14 14 0 0114 14v18a14 14 0 01-14 14H70l-14 11V86H44a14 14 0 01-14-14V54a14 14 0 0114-14z" fill="#F2994A"/><circle cx="56" cy="63" r="4.5" fill="#fff"/><circle cx="71" cy="63" r="4.5" fill="#fff"/><circle cx="86" cy="63" r="4.5" fill="#fff"/><path d="M200 26l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#FFD66B"/><path d="M26 112l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#FFD66B"/></svg>`,
    agenda: `<svg viewBox="0 0 120 100"><circle cx="70" cy="50" r="46" fill="#26915F"/><rect x="34" y="22" width="72" height="62" rx="12" fill="#F6F7F3"/><rect x="34" y="22" width="72" height="18" rx="9" fill="#F2994A"/><rect x="34" y="32" width="72" height="8" fill="#F2994A"/><rect x="48" y="16" width="6" height="14" rx="3" fill="#12241F"/><rect x="86" y="16" width="6" height="14" rx="3" fill="#12241F"/><rect x="44" y="48" width="12" height="10" rx="3" fill="#BFDCCB"/><rect x="63" y="48" width="12" height="10" rx="3" fill="#1F7A57"/><rect x="82" y="48" width="12" height="10" rx="3" fill="#BFDCCB"/><rect x="44" y="64" width="12" height="10" rx="3" fill="#BFDCCB"/><rect x="63" y="64" width="12" height="10" rx="3" fill="#BFDCCB"/><path d="M14 20l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#FFD66B"/></svg>`,
    people: `<svg viewBox="0 0 130 96"><circle cx="78" cy="48" r="44" fill="#26915F"/><circle cx="58" cy="40" r="14" fill="#FDEBD8"/><path d="M34 82c3-15 13-22 24-22s21 7 24 22z" fill="#F2994A"/><circle cx="94" cy="44" r="12" fill="#D9EEE2"/><path d="M74 82c2-13 10-19 20-19s18 6 20 19z" fill="#12241F"/><path d="M110 10h14a6 6 0 016 6v6a6 6 0 01-6 6h-8l-6 5v-5a6 6 0 01-6-6v-6a6 6 0 016-6z" fill="#fff"/><path d="M14 22l2.5 6 6 2.5-6 2.5-2.5 6-2.5-6-6-2.5 6-2.5z" fill="#FFD66B"/></svg>`,
    shop: `<svg viewBox="0 0 150 120"><circle cx="90" cy="60" r="52" fill="#26915F"/><path d="M58 104V58l32-22 32 22v46z" fill="#F6F7F3"/><path d="M52 60l38-27 38 27" stroke="#F2994A" stroke-width="8" fill="none" stroke-linecap="round" stroke-linejoin="round"/><rect x="80" y="74" width="20" height="30" rx="4" fill="#12241F"/><rect x="66" y="68" width="10" height="10" rx="2" fill="#BFDCCB"/><rect x="104" y="68" width="10" height="10" rx="2" fill="#BFDCCB"/><path d="M22 30l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#FFD66B"/></svg>`,
    money: `<svg viewBox="0 0 130 96"><circle cx="78" cy="48" r="44" fill="#26915F"/><rect x="40" y="30" width="70" height="40" rx="8" fill="#D9EEE2"/><rect x="30" y="40" width="70" height="40" rx="8" fill="#F6F7F3"/><circle cx="65" cy="60" r="11" fill="#34C77B"/><path d="M65 53v14M68.5 55.5h-5a2.2 2.2 0 000 4.4h3a2.2 2.2 0 010 4.4h-5" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M14 22l2.5 6 6 2.5-6 2.5-2.5 6-2.5-6-6-2.5 6-2.5z" fill="#FFD66B"/></svg>`,
    chat: `<svg viewBox="0 0 130 96"><circle cx="78" cy="48" r="44" fill="#26915F"/><path d="M44 22h50a12 12 0 0112 12v18a12 12 0 01-12 12H66l-14 11V64h-8a12 12 0 01-12-12V34a12 12 0 0112-12z" fill="#F2994A"/><circle cx="56" cy="43" r="4.5" fill="#fff"/><circle cx="69" cy="43" r="4.5" fill="#fff"/><circle cx="82" cy="43" r="4.5" fill="#fff"/><path d="M84 58h26a8 8 0 018 8v8a8 8 0 01-8 8h-4v7l-9-7H84a8 8 0 01-8-8v-8a8 8 0 018-8z" fill="#F6F7F3"/><path d="M14 22l2.5 6 6 2.5-6 2.5-2.5 6-2.5-6-6-2.5 6-2.5z" fill="#FFD66B"/></svg>`,
    done: `<svg viewBox="0 0 120 100" role="img" aria-label="Agenda em dia"><rect x="14" y="18" width="72" height="66" rx="12" fill="#E7F3EC"/><rect x="14" y="18" width="72" height="18" rx="9" fill="#F2994A"/><rect x="14" y="28" width="72" height="8" fill="#F2994A"/><rect x="28" y="12" width="6" height="14" rx="3" fill="#12241F"/><rect x="66" y="12" width="6" height="14" rx="3" fill="#12241F"/><rect x="25" y="45" width="12" height="10" rx="3" fill="#BFDCCB"/><rect x="44" y="45" width="12" height="10" rx="3" fill="#BFDCCB"/><rect x="63" y="45" width="12" height="10" rx="3" fill="#BFDCCB"/><rect x="25" y="62" width="12" height="10" rx="3" fill="#BFDCCB"/><rect x="44" y="62" width="12" height="10" rx="3" fill="#1F7A57"/><circle cx="88" cy="70" r="20" fill="#34C77B"/><path d="M79 70l6 6 12-12" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M100 18l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#F2994A"/></svg>`,
  };
  const CHEV_L = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>';
  /** Foto/logo do negócio, ou as iniciais num círculo escuro. */
  function bizAvatar() {
    return S.biz?.logo_url ? `<img alt="" src="${esc(S.biz.logo_url)}">` : esc(initials(S.biz?.name || 'Entre'));
  }
  /** Topo verde: título grande, desenho à direita e, se quiser, uma linha em cima (top) e outra embaixo (bottom).
   *  back = texto do botão de voltar (telas de dentro); backAttr = o atributo que a tela já escuta. */
  function hero({ title, kicker = '', sub = '', art = '', top = '', bottom = '', back = '', backAttr = 'data-hero-back', small = false, cover = '' }) {
    const bg = cover ? ` style="background-image:linear-gradient(180deg,rgba(18,36,31,.35),rgba(20,90,63,.92)),url(&quot;${esc(String(cover).replace(/["\\]/g, ''))}&quot;)"` : '';
    return `<section class="hero${small ? ' small' : ''}${cover ? ' has-cover' : ''}"${bg}>
      <i class="hero-blob hb1" aria-hidden="true"></i><i class="hero-blob hb2" aria-hidden="true"></i><i class="hero-blob hb3" aria-hidden="true"></i>
      ${art && !cover ? `<div class="hero-art" aria-hidden="true">${art}</div>` : ''}
      ${back ? `<button type="button" class="hero-back" ${backAttr}>${CHEV_L}${esc(back)}</button>` : ''}
      ${top}${kicker ? `<span class="hero-kicker">${esc(kicker)}</span>` : ''}
      <h1 class="hero-title">${esc(title)}</h1>${sub ? `<p class="hero-sub">${sub}</p>` : ''}${bottom}</section>`;
  }
  /** Pessoas | Conversas, no topo de Clientes (as conversas não têm mais aba própria). */
  function cliSeg(sel) {
    const n = S.needN || 0;
    return `<div class="hero-seg" role="group" aria-label="Pessoas ou conversas">
      <button type="button" data-ctab="pessoas" class="${sel === 'pessoas' ? 'sel' : ''}">Pessoas</button>
      <button type="button" data-ctab="conversas" class="${sel === 'conversas' ? 'sel' : ''}">Conversas${n ? `<i>${n > 9 ? '9+' : n}</i>` : ''}</button></div>`;
  }
  function bindCliSeg() {
    $$('[data-ctab]').forEach((b) => { b.onclick = () => {
      if (b.classList.contains('sel')) return;
      if (b.dataset.ctab === 'conversas') { S.conv = null; go('conversas'); } else go('clientes');
    }; });
  }

  /** Fundo vivo: desenhos do ramo flutuando devagar. Troca com um esmaecer quando o ramo muda. */
  function wizFloat(layer, kind) {
    const set = RAMO_ICONS[KIND_THEME[kind]] || RAMO_ICONS.entre;
    if (layer.dataset.set === (KIND_THEME[kind] || 'entre')) return;
    layer.dataset.set = KIND_THEME[kind] || 'entre';
    const old = [...layer.children];
    old.forEach((n) => { n.classList.add('bye'); setTimeout(() => n.remove(), 700); });
    const spots = [[8, 12], [72, 6], [40, 20], [86, 30], [14, 44], [60, 48], [30, 66], [80, 70], [6, 84], [52, 88], [92, 92], [24, 96]];
    spots.forEach(([x, y], i) => {
      const s = document.createElement('i');
      s.className = 'wzf';
      s.style.cssText = `left:${x}%;top:${y}%;--s:${26 + ((i * 7) % 20)}px;--dur:${16 + ((i * 5) % 11)}s;--del:-${(i * 2.3).toFixed(1)}s;--r:${((i % 2) ? 1 : -1) * (8 + (i * 3) % 14)}deg`;
      s.innerHTML = `<svg viewBox="0 0 24 24">${set[i % set.length]}</svg>`;
      layer.appendChild(s);
    });
  }

  /** Comemoração do fim: confete nas cores do tema (canvas, ~3 s). */
  function wizConfetti() {
    if (calmMotion()) return;
    const cv = document.createElement('canvas');
    cv.className = 'wz-confetti';
    document.body.appendChild(cv);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = (cv.width = innerWidth * dpr), h = (cv.height = innerHeight * dpr);
    const ctx = cv.getContext('2d');
    const css = getComputedStyle(document.documentElement);
    const cols = ['--brand', '--hi', '--brand-soft', '--ok'].map((v) => css.getPropertyValue(v).trim() || '#E0A36B');
    const P = Array.from({ length: 140 }, (_, i) => ({
      x: w / 2 + (Math.random() - 0.5) * w * 0.3, y: h * 0.42, vx: (Math.random() - 0.5) * 16 * dpr, vy: (-6 - Math.random() * 12) * dpr,
      s: (5 + Math.random() * 6) * dpr, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4, c: cols[i % cols.length], sh: i % 3,
    }));
    const t0 = performance.now();
    const tick = (t) => {
      const k = (t - t0) / 1000;
      ctx.clearRect(0, 0, w, h);
      for (const p of P) {
        p.vy += 0.35 * dpr; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.r += p.vr;
        ctx.save(); ctx.globalAlpha = Math.max(0, 1 - Math.max(0, k - 2) / 1.2); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c;
        if (p.sh === 0) ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); else { ctx.beginPath(); ctx.arc(0, 0, p.s / 2.6, 0, 7); ctx.fill(); }
        ctx.restore();
      }
      if (k < 3.3) requestAnimationFrame(tick); else cv.remove();
    };
    requestAnimationFrame(tick);
  }

  /** As respostas ficam neste aparelho até o cadastro terminar. Antes, fechar o app (ou o Voltar do celular) jogava tudo fora. */
  function guardaRascunho(W) {
    if (!NO_APP || W.step === 'oi' || W.step === 'demo') return;
    const { logo, cover, save, saveErr, reading, trocou, ...r } = W; // imagens não cabem: a pessoa escolhe de novo
    store.set('comeco', JSON.stringify({ uid: S.session?.user?.id, em: Date.now(), r: { ...r, saving: false, bizId: null, tinhaImagem: !!(logo || cover) } }));
  }
  /** "Mudar", no resumo: guarda como estava. A seta de voltar desiste da mudança (28/12). Antes ela ficava pela metade, sem conferir: negócio sem nome ou sem horário nenhum. */
  function mudaDoResumo(W, step) {
    const { logo, cover, save, saveErr, reading, trocou, antes, ...r } = W;
    Object.assign(W, { antes: JSON.parse(JSON.stringify(r)), ret: 'resumo', step });
  }
  const desisteDaMudanca = (W) => { const volta = W.ret; Object.assign(W, W.antes, { step: volta, ret: null, antes: null }); };
  function leRascunho() {
    try { const x = JSON.parse(store.get('comeco') || 'null'); return x && x.uid === S.session?.user?.id && Date.now() - x.em < 7 * 864e5 && WIZ_ALL.includes(x.r.step) ? x.r : null; } catch { return null; }
  }
  function showOnboarding() {
    show('onboard');
    const W = {
      step: 'oi', kind: '', name: '', owner: '', wa: '', theme: 'entre', logo: null, cover: null, hours: '', blocos: [{ dias: [1, 2, 3, 4, 5], a: '09:00', b: '18:00' }],
      tone: 'leve', toneSkip: false, emoji: true, trato: 'voce', greet: '', solo: true, team: [], menu: null, menuSkip: false,
      // atraso, cancelamento e pagamento não são perguntados no cadastro curto: começam vazios (nada inventado).
      address: '', auto: false, notice: 60, late: 0, cancel: 0, rules: '', pays: {},
      pixKey: '', pixCity: '', sinal: false, sinalVal: '', saving: false, bizId: null,
    };
    const salvo = leRascunho();
    if (salvo) { Object.assign(W, salvo); toast(`Continuamos de onde você parou.${salvo.tinhaImagem ? ' Só a logo e a capa precisam ser escolhidas de novo, depois, em Ajustes › Aparência.' : ''}`, 'ok'); }
    const url = { logo: null, cover: null }; // prévia das imagens escolhidas (ainda não enviadas)
    const box = $('#onboard');
    box.classList.add('wizapp');
    box.innerHTML = `<div class="wz-float" aria-hidden="true"></div>
      <form class="wz" novalidate>
        <div class="wz-top"><button type="button" class="icon-btn" id="wBack" aria-label="Voltar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg></button>
          <div class="wz-bar" aria-hidden="true"><i></i></div><span class="wz-count" id="wCount"></span><button type="button" class="wz-out" id="wOut">Sair</button><button type="button" class="wz-out wz-skip" id="wSkip">Pular</button></div>
        <div class="wz-phone" id="wzPhone" aria-label="Exemplo de conversa da secretária">
          <div class="wzp"><div class="wzp-head"><span class="wc-av" id="wzpAv">?</span><span><b id="wzpName">Seu negócio</b><small>assistente virtual · online</small></span></div>
          <div class="wzp-body" id="wzpBody" aria-live="polite"></div></div></div>
        <div class="wz-stage" id="wzStage"></div>
        <div class="wz-bottom"><p class="error" id="wErr" role="alert"></p>
          <button type="submit" class="btn primary block" id="wNext">Continuar</button></div>
      </form>`;
    const form = $('form', box), stage = $('#wzStage', box), phone = $('#wzPhone', box), floatL = $('.wz-float', box);
    const err = (m) => { $('#wErr', box).textContent = m; if (m) buzz([12, 40, 12]); };
    wizFloat(floatL, '');
    for (const ev of ['input', 'click']) box.addEventListener(ev, () => guardaRascunho(W)); // o clique também: as opções são botões, e quem fechava logo depois de tocar perdia a escolha (28/12)

    // ---------- mini celular
    let chatSeq = 0, chatKey = '';
    const bubbles = (msgs) => msgs.map(([w, t]) => `<p class="wc-${w}">${esc(t)}</p>`).join('');
    /** typing=true: a secretária aparece "digitando…" antes de responder (escolha nova); false: troca na hora (digitando no campo). */
    const setPhone = (typing, pop = false) => {
      const sc = WIZ_CHAT[W.step];
      phone.classList.toggle('on', !!sc);
      phone.classList.toggle('mini', W.step === 'servicos');
      if (!sc) return;
      $('#wzpName', box).textContent = W.name.trim() || 'Seu negócio';
      $('#wzpAv', box).textContent = initials(W.name.trim() || 'Seu negócio');
      const msgs = wizMsgs(W, sc).slice(-4);
      const key = JSON.stringify(msgs);
      if (key === chatKey) return;
      chatKey = key;
      const body = $('#wzpBody', box);
      const seq = ++chatSeq;
      if (!typing || calmMotion()) { body.innerHTML = bubbles(msgs); if (pop && !calmMotion()) body.lastElementChild?.classList.add('pop'); return; }
      // escolha nova: "digitando…" rapidinho e a resposta aparece
      const ins = msgs.filter(([w]) => w === 'in');
      body.innerHTML = bubbles(ins.slice(-1)) + '<p class="wc-out wc-typing"><i></i><i></i><i></i></p>';
      setTimeout(() => { if (seq === chatSeq) { body.innerHTML = bubbles(msgs); body.lastElementChild?.classList.add('pop'); } }, 300);
    };

    // ---------- conteúdo de cada tela
    const paneHtml = (step) => {
      const T = TONES[W.tone] || TONES.acolhe;
      switch (step) {
        case 'oi': return `<div class="wz-welcome"><span class="wz-mark">${LOGO()}</span>
            <h1>Vamos montar<br>o seu app.</h1>
            <p class="wz-lead">8 perguntas rápidas. No final, você vê a secretária atendendo com os seus preços e horários.</p>
            <div class="wz-trust">
              <div><span class="ti c1"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg></span><span><b>Leva uns 3 minutos</b><small>O que não souber agora, você ajusta depois.</small></span></div>
              <div><span class="ti c2"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z"/><path d="M9 12l2.2 2.2L15.5 10"/></svg></span><span><b>Você aprova tudo</b><small>Ela só usa os preços e horários que você cadastrar, e nada é confirmado sem você querer.</small></span></div>
              <div><span class="ti c3"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg></span><span><b>Seus dados protegidos</b><small>Os seus dados e os dos seus clientes ficam guardados com segurança. Não vendemos nada.</small></span></div>
            </div></div>`;
        case 'tipo': return `<h2>Com o que você trabalha?</h2><p class="wz-sub">Eu já trago serviços de exemplo do seu ramo. Você muda depois.</p>
            <div class="wz-kinds">${Object.keys(KINDS).map((k) => `<button type="button" class="wz-opt wz-kind" data-kind="${k}" aria-pressed="${W.kind === k}">
              <svg viewBox="0 0 24 24" aria-hidden="true">${KIND_ICON[k]}</svg><span>${esc(KIND_SHORT[k] || KINDS[k].label)}</span>${CHECK}</button>`).join('')}</div>`;
        case 'nome': return `<h2>Como se chama o seu negócio?</h2>
            <input class="wiz-input" id="wName" maxlength="80" autocomplete="organization" aria-label="Nome do negócio" placeholder="Ex.: ${({ barbearia: 'Barbearia do Zé', salao: 'Salão da Rê', manicure: 'Studio Bela Unha', clinica: 'Clínica Bem Viver', dentista: 'Sorriso Odontologia', pet: 'Pet Amigo', academia: 'Studio Movimento', spa: 'Spa Serenidade', tatuagem: 'Tinta Preta Tattoo', terapia: 'Espaço Escuta', estetica: 'Olhar Studio' })[W.kind] || 'Espaço Silva'}" value="${esc(W.name)}">
            <label class="wz-lab" for="wOwner">E como posso te chamar?</label>
            <input class="wiz-input" id="wOwner" maxlength="60" autocomplete="given-name" placeholder="Seu nome" value="${esc(W.owner)}">
            <p class="wz-sub">A secretária se apresenta com o nome do negócio. O seu nome aparece na saudação do Início, como "Bom dia, …".</p>`;
        case 'voce': return `<h2>E como posso te chamar?</h2>
            <input class="wiz-input" id="wOwner" maxlength="60" autocomplete="given-name" aria-label="Seu nome" placeholder="Seu nome" value="${esc(W.owner)}">
            <p class="wz-sub">Vai na saudação do app, tipo "Bom dia, ${esc(firstName(W.owner) || 'Ana')}."</p>`;
        case 'whats': return `<h2>Seu WhatsApp, para receber avisos</h2>
            <input class="wiz-input" id="wWa" inputmode="tel" autocomplete="tel" aria-label="Seu WhatsApp" placeholder="(11) 91234-5678" value="${esc(W.wa)}">
            <p class="wz-sub">Os avisos do Entre vão para este número. Use um diferente do WhatsApp do negócio.</p>`;
        case 'jeito': return `<h2>Como a secretária deve falar?</h2>
            <div class="wz-list">${Object.entries(TONES).map(([k, t]) => optBtn('tone', k, !W.toneSkip && W.tone === k, `<span><b>${esc(t.label)}</b><small>${esc((t.pre ? t.pre + ' ' : '') + t.ex)}</small></span>`)).join('')}</div>`;
        case 'emoji': return `<h2>Ela pode usar emoji?</h2>
            <div class="wz-list">${optBtn('emoji', 1, W.emoji, '<span><b>Um de vez em quando 🙂</b></span>')}${optBtn('emoji', 0, !W.emoji, '<span><b>Sem emoji</b></span>')}</div>`;
        case 'trato': return `<h2>Como ela trata quem escreve?</h2>
            <div class="wz-list">${optBtn('trato', 'voce', W.trato === 'voce', '<span><b>Por você</b><small>"Quer marcar um horário?"</small></span>')}${optBtn('trato', 'senhor', W.trato === 'senhor', '<span><b>Por senhor ou senhora</b><small>"Em que posso ajudar?"</small></span>')}</div>`;
        case 'saudacao': return `<h2>Como ela começa a conversa?</h2>
            <input class="wiz-input" id="wGreet" maxlength="40" aria-label="Saudação" placeholder="Ex.: ${['barbearia', 'tatuagem', 'academia'].includes(W.kind) ? 'E aí, tudo certo?' : W.trato === 'senhor' ? 'Olá, boa tarde!' : 'Oi, que bom que você chamou!'}" value="${esc(W.greet)}">
            <p class="wz-sub">Se deixar em branco, ela usa "${esc(T.hi)}".</p>`;
        case 'equipe': return `<h2>Quem atende aí?</h2>
            <div class="wz-list">${optBtn('solo', 1, W.solo, '<span><b>Só eu</b></span>')}${optBtn('solo', 0, !W.solo, '<span><b>Eu e mais gente</b></span>')}</div>
            ${W.solo ? '' : `<div class="team-list"><span class="team-chip me">${esc(firstName(W.owner) || 'Você')}</span>${W.team.map((n, i) => `<span class="team-chip">${esc(n)}<button type="button" data-team-rm="${i}" aria-label="Tirar ${esc(n)}">×</button></span>`).join('')}</div>
              <div class="inline"><input id="wTeam" maxlength="60" placeholder="Nome de quem atende" aria-label="Nome de quem atende" autocomplete="off" value="${esc(W.novo || '')}"><button type="button" class="btn" id="wTeamAdd">Adicionar</button></div>`}`;
        case 'servicos':
          if (W.reading) return `<h2>Lendo sua tabela…</h2>${readingHtml('Estou lendo os serviços e os preços da foto. Leva uns segundos.')}`;
          return `<h2>Seus serviços e preços</h2><p class="wz-sub wz-sub-top">A secretária só fala o que estiver aqui.</p>
            <button type="button" class="wz-photo" id="wMenu"><span class="ti">${CAM}</span><span><b>Tirar foto da tabela</b><small>O app lê a foto e monta a lista para você</small></span></button>
            <p class="wz-sec">Ou ajuste os de exemplo</p>
            ${W.menu.aviso ? `<p class="banner warn">${esc(W.menu.aviso)}</p>` : ''}
            <div class="wz-menu">${W.menu.items.map((it, i) => `<div class="wz-mi ${it.on ? '' : 'off'}" data-mi="${i}">
              <input type="checkbox" data-mf="on" ${it.on ? 'checked' : ''} aria-label="Incluir ${esc(it.name || 'serviço')}">
              <input data-mf="name" value="${esc(it.name)}" maxlength="80" placeholder="Serviço" aria-label="Nome do serviço">
              <label class="money-in"><span>R$</span><input data-mf="price" inputmode="decimal" placeholder="0,00" value="${esc(it.price != null && menorDe(it.cru) == null ? (it.price / 100).toFixed(2).replace('.', ',') : it.cru || '')}" aria-label="Preço"></label></div>`).join('')}</div>
            <button type="button" class="btn ghost small" id="wMenuAdd">+ Outro serviço</button>`;
        case 'horario': return `<h2>${isSolo(W) ? 'Quando você atende?' : 'Quando vocês atendem?'}</h2>
            <div class="wz-list">${W.hours === 'outro' ? '' : Object.entries(HOURS_PRESETS).map(([k, h]) => optBtn('hours', k, W.hours === k, `<span><b>${esc(h.label)}</b></span>`)).join('')}
              ${optBtn('hours', 'outro', W.hours === 'outro', '<span><b>Outro horário</b><small>Com almoço, à noite, fim de semana…</small></span>')}</div>
            ${W.hours !== 'outro' ? '' : `${W.blocos.map((bl, i) => `<div class="rs-card wz-bl" data-bloco="${i}">
              <div class="wz-dias" role="group" aria-label="Dias">${WEEK_ORDER.map((w) => `<button type="button" data-dia="${w}" aria-pressed="${bl.dias.includes(w)}" aria-label="${WD[w]}">${WDS[w]}</button>`).join('')}</div>
              <div class="wz-hr"><span>das</span><input type="time" data-hf="a" value="${bl.a}" aria-label="Abre"><span>às</span><input type="time" data-hf="b" value="${bl.b}" aria-label="Fecha">${i ? '<button type="button" class="rs-edit" data-bltira>Tirar</button>' : ''}</div>
              <small class="wz-vira" ${bl.b && bl.b < bl.a ? '' : 'hidden'}>Passa da meia-noite: vale até essa hora do dia seguinte.</small></div>`).join('')}
            <button type="button" class="btn ghost small" data-hmais>+ Outro turno ou outro dia</button>
            <button type="button" class="btn ghost small" data-hprontos>Ver os horários prontos</button>`}
            ${W.hours === 'outro' ? '' : '<p class="wz-sub">Só atende com hora marcada? Ponha os dias e as horas em que você aceita marcar.</p>'}`;
        case 'endereco': return `<h2>Onde fica o seu negócio?</h2>
            <input class="wiz-input" id="wAddr" maxlength="200" autocomplete="street-address" aria-label="Endereço" placeholder="Rua, número, bairro, cidade" value="${esc(W.address)}">
            <p class="wz-sub">Atende on-line ou vai até a pessoa? Escreva assim mesmo, tipo "Atendimento on-line, por vídeo".</p>`;
        case 'confirma': return `<h2>Quando alguém marcar com ela…</h2>
            <div class="wz-list">${optBtn('auto', 0, !W.auto, '<span><b>Eu confirmo antes</b><small>Fica como pedido até você tocar em Confirmar.</small></span>')}${optBtn('auto', 1, W.auto, '<span><b>Já fica marcado</b><small>O horário entra confirmado na hora.</small></span>')}</div>`;
        case 'prazo': return `<h2>Prazo mínimo para marcar</h2><p class="wz-sub">Com 1 hora, ninguém marca para daqui a 20 minutos.</p>
            <div class="wz-grid2">${NOTICE_OPTS.map(([v, t]) => optBtn('notice', v, W.notice === v, `<b>${t}</b>`)).join('')}</div>`;
        case 'atraso': return `<h2>Tolerância de atraso</h2>
            <div class="wz-grid2">${LATE_OPTS.map(([v, t]) => optBtn('late', v, W.late === v, `<b>${t}</b>`)).join('')}</div>`;
        case 'cancela': return `<h2>Para cancelar, avisar com quanto tempo antes?</h2>
            <div class="wz-grid2">${CANCEL_OPTS.map(([v, t]) => optBtn('cancel', v, W.cancel === v, `<b>${t}</b>`)).join('')}</div>`;
        case 'pagamento': return `<h2>Como as pessoas pagam?</h2><p class="wz-sub">Toque em todas as formas que você aceita.</p>
            <div class="wz-grid3">${PAYS.map(([k, t]) => optBtn('pay', k, !!W.pays[k], `<b>${t}</b>`)).join('')}</div>`;
        case 'pix': return `<h2>Sua chave Pix</h2>
            <input class="wiz-input" id="wPix" maxlength="77" autocomplete="off" aria-label="Chave Pix" placeholder="CPF, CNPJ, e-mail, celular ou aleatória" value="${esc(W.pixKey)}">
            <input class="wiz-input" id="wPixCity" maxlength="15" aria-label="Cidade" placeholder="Cidade (até 15 letras)" value="${esc(W.pixCity)}">
            <p class="wz-sub">Com ela, o app monta o Pix do sinal. O dinheiro vai direto para a sua conta; o Entre não cobra nada por isso.</p>`;
        case 'sinal': return `<h2>Pede sinal para marcar?</h2>
            <div class="wz-list">${optBtn('sinal', 0, !W.sinal, '<span><b>Não peço</b></span>')}${optBtn('sinal', 1, W.sinal, '<span><b>Peço sinal por Pix</b></span>')}</div>
            ${W.sinal ? `<input class="wiz-input" id="wSinal" maxlength="20" aria-label="Valor do sinal" placeholder="Quanto? Ex.: R$ 20 ou 30%" value="${esc(W.sinalVal)}">` : ''}`;
        case 'estilo': {
          Object.keys(STYLES).forEach(loadFonts);
          const mine = KIND_THEME[W.kind];
          const all = Object.entries(STYLES).sort(([a, x], [b, y]) => (b === mine) - (a === mine) || (!!y.ramo) - (!!x.ramo));
          return `<h2>Escolha a cara do app</h2><p class="wz-sub">Arraste para o lado. Toque para ver no app inteiro.</p>
            <div class="wz-themes" role="group" aria-label="Temas">${all.map(([id, s]) => `<button type="button" class="wz-theme style-opt" data-style-opt="${id}" aria-pressed="${id === W.theme}" style="background-color:${s.bg};color:${s.ink}">
              <span class="sw">${s.sw.map((c) => `<i style="background:${c}"></i>`).join('')}</span>
              <b style="font-family:${esc(s.disp)}">${esc(s.nome)}</b>${id === mine ? '<em class="style-mine">seu ramo</em>' : ''}<small>${esc(s.desc)}</small>${CHECK}</button>`).join('')}</div>
            ${modePickerHtml()}`;
        }
        case 'imagens': return `<h2>Logo e capa</h2>
            <div class="wiz-preview"><div class="wp-cover" id="wpCover">${url.cover ? '' : '<span>Sua capa aqui</span>'}</div>
              <div class="wp-bar"><span class="wp-logo" id="wpLogo">${url.logo ? '' : esc(initials(W.name || 'Seu negócio'))}</span><b>${esc(W.name || 'Seu negócio')}</b></div></div>
            <div class="wiz-files">
              <label class="btn ghost">${url.logo ? 'Trocar a logo' : 'Escolher logo'}<input type="file" id="wLogo" accept="image/png,image/jpeg,image/webp" hidden></label>
              <label class="btn ghost">${url.cover ? 'Trocar a capa' : 'Escolher capa'}<input type="file" id="wCover" accept="image/png,image/jpeg,image/webp" hidden></label></div>
            <p class="wz-sub">A capa aparece no topo do Início; a logo, ao lado do seu nome. Sem foto agora? Toque em "Pular": dá para pôr depois em Ajustes.</p>`;
        case 'resumo': {
          const sv = wizServices(W);
          const priced = sv.list.filter((it) => it.price != null || W.menu?.fromPhoto);
          const people = [W.owner, ...(W.solo ? [] : W.team)].map((n) => firstName(n) || n).filter(Boolean);
          const wa = W.wa.replace(/\D/g, '') ? phoneText(phoneDigits(W.wa)) : '';
          const row = (color, icon, title, body, step) => `<div class="rs-row"><span class="rs-ic" style="background:${color}"><svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg></span>
            <span class="grow"><b>${title}</b><small>${body}</small></span><button type="button" class="rs-edit" data-edit="${step}">Mudar</button></div>`;
          return `<h2>Confira o que a secretária vai saber</h2>
            <div class="rs-note"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z"/><path d="M9 12l2.2 2.2L15.5 10"/></svg>
              <span>Ela só usa o que está aqui. Se perguntarem algo que não está na lista, ela não inventa: chama você.</span></div>
            <div class="rs-card">
              <div class="rs-row rs-biz"><span class="rs-av" id="wpLogo">${url.logo ? '' : esc(initials(W.name))}</span>
                <span class="grow"><b>${esc(W.name)}</b><small>${esc([KIND_SHORT[W.kind], firstName(W.owner)].filter(Boolean).join(' · '))}${wa ? ` · <span class="nowrap">${esc(wa)}</span>` : ''}</small></span><button type="button" class="rs-edit" data-edit="nome">Mudar</button></div>
              ${row('#1F7A57', '<path d="M5 6h14M5 12h14M5 18h9"/>', priced.length ? `${priced.length} ${priced.length === 1 ? 'serviço' : 'serviços'}` : 'Serviços',
                priced.length ? priced.slice(0, 4).map((it) => esc(`${it.name} · ${durLabel(it.dur)} · ${it.price == null ? 'sob consulta' : it.price === 0 ? 'grátis' : (it.obs?.includes(NOTA_VARIA) || menorDe(it.cru) != null ? 'a partir de ' : '') + money(it.price)}`)).join('<br>') + (priced.length > 4 ? `<br>e mais ${priced.length - 4}` : '') + (wizFora(W).length ? `<br>Sem preço, ela não oferece: ${esc(joinE(wizFora(W)))}` : '')
                  : 'Ainda sem preço. Os de exemplo ficam desligados até você pôr os preços.', 'servicos')}
              ${row('#E8872F', '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>', 'Horários', esc(wizHoras(W).label), 'horario')}
              ${row('#2B5C8F', '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><path d="M16 4.5a3.5 3.5 0 010 7"/>', 'Quem atende', esc(joinE(people) || 'Você'), 'equipe')}
              ${row('#12241F', '<path d="M4 5h16v11H9l-5 4z"/>', 'Jeito de falar', esc(W.toneSkip ? 'Simpático e educado (padrão)' : `${T.label}${W.emoji ? ', com emoji de vez em quando' : ', sem emoji'}`), 'jeito')}
            </div>`;
        }
        case 'demo': {
          const hasPrice = wizServices(W).list.some((it) => it.price != null || W.menu?.fromPhoto);
          return `<div class="dm-head"><span class="dm-kicker">Quase pronto</span><h2>Veja a sua secretária atendendo</h2></div>
            <div class="dm-phone" id="dmPhone"><div class="dm-screen">
              <div class="dm-bar"><span class="dm-av" id="wpLogo">${url.logo ? '' : esc(initials(W.name))}</span><span><b>${esc(W.name)}</b><small id="dmStatus">online</small></span></div>
              <div class="dm-body" id="dmBody"></div>
              <div class="dm-input"><span>Mensagem</span><i></i></div></div>
              <div class="dm-notif" id="dmNotif" hidden><span class="dm-ni">${LOGO()}</span><span><b>Pedido novo · Entre</b><small id="dmNotifTxt"></small></span></div></div>
            <p class="dm-cap" id="dmCap" hidden>${hasPrice ? 'Ela usou os <b>seus preços</b> e os <b>seus horários</b>. Você só confirma.' : 'Ela usou os <b>seus horários</b>. Ponha os seus preços em Ajustes e ela passa a usar também.'}</p>`;
        }
        case 'pronto': {
          const sv = wizServices(W);
          const people = new Set([W.owner, ...(W.solo ? [] : W.team)].map(normName).filter(Boolean)).size;
          const hr = new Date().getHours();
          const msg = wizMsgs(W, ['oi'])[1][1];
          return `<h2 class="wz-type" data-type="Tudo pronto, ${esc(firstName(W.owner))}!"></h2>
            <div class="wz-mock">
              <div class="wzm-bar">${url.logo ? '<span class="wp-logo" id="wpLogo"></span>' : `<span class="wzm-logo">${LOGO()}</span>`}<b>${esc(W.name)}</b></div>
              <div class="wzm-greet">${hr < 12 ? 'Bom dia' : hr < 18 ? 'Boa tarde' : 'Boa noite'}, ${esc(firstName(W.owner))}.</div>
              <div class="wzm-stats"><i><b>0</b><small>para confirmar</small></i><i><b>${sv.on}</b><small>${sv.on === 1 ? 'serviço pronto' : 'serviços prontos'}</small></i><i><b>${people}</b><small>${people === 1 ? 'pessoa atende' : 'pessoas atendem'}</small></i></div>
              <p class="wc-out wzm-msg">${esc(msg)}</p>
            </div>
            <div class="wz-chips"><span>${esc(KIND_SHORT[W.kind] || '')}</span><span>Tema ${esc(STYLES[W.theme].nome)}</span><span>${W.toneSkip ? 'Jeito padrão' : 'Jeito ' + esc(T.jeito)}</span><span>${W.auto ? 'Confirma sozinha' : 'Você confirma'}</span></div>
            ${sv.on ? '' : '<p class="wz-sub">Os serviços de exemplo ficam desligados até você pôr os preços em Ajustes › Serviços.</p>'}`;
        }
      }
      return '';
    };

    // ---------- desenhar uma tela (dir: 1 avança, -1 volta, 0 redesenha a mesma sem animação de troca)
    let typingTimer = null;
    const draw = (dir = 1) => {
      const steps = wizSteps(W);
      const i = steps.indexOf(W.step);
      const qi = WIZ_Q.indexOf(W.step);
      // barra: as 8 perguntas; no resumo e na demo fica cheia
      $('.wz-bar i', box).style.width = `${W.step === 'oi' ? 0 : qi < 0 ? 100 : Math.round(((qi + 1) / WIZ_Q.length) * 100)}%`;
      $('#wCount', box).textContent = qi >= 0 ? `${qi + 1} de ${WIZ_Q.length}` : W.step === 'resumo' ? 'Pronto' : '';
      $('#wBack', box).style.visibility = i > 0 && W.step !== 'demo' ? 'visible' : 'hidden';
      $('#wOut', box).hidden = i !== 0;
      $('#wNext', box).textContent = W.step === 'oi' ? 'Começar' : W.step === 'resumo' ? 'Está tudo certo' : W.step === 'demo' ? 'Entrar no meu app' : W.ret ? 'Voltar ao resumo' : 'Continuar';
      $('#wNext', box).disabled = W.step === 'demo' && !W.demoDone;
      $('#wSkip', box).hidden = !(WIZ_SKIP.has(W.step) || (W.step === 'imagens' && !W.logo && !W.cover));
      box.dataset.step = W.step;
      err('');
      if (dir) W.trocou = Date.now();
      guardaRascunho(W);
      const old = stage.querySelector('.wz-pane:not(.out-l):not(.out-r)');
      const pane = document.createElement('div');
      pane.className = 'wz-pane' + (dir && old ? (dir > 0 ? ' in-r' : ' in-l') : '') + (old ? '' : ' first');
      pane.innerHTML = paneHtml(W.step);
      if (old) {
        if (dir && !calmMotion()) { old.classList.add(dir > 0 ? 'out-l' : 'out-r'); setTimeout(() => old.remove(), 460); } else old.remove();
      }
      stage.appendChild(pane);
      bind(pane);
      setPhone(false, dir !== 0); // ao chegar na tela, a conversa já aparece (sem esperar o "digitando…")
      // títulos que se escrevem sozinhos
      clearInterval(typingTimer);
      const ty = $('.wz-type', pane);
      if (ty) {
        const txt = ty.dataset.type;
        if (calmMotion()) { ty.textContent = txt; ty.classList.add('done'); }
        else {
          let n = 0; ty.textContent = '';
          const startAt = W.step === 'oi' ? 1100 : 200;
          setTimeout(() => { typingTimer = setInterval(() => { ty.textContent = txt.slice(0, ++n); if (n >= txt.length) { clearInterval(typingTimer); setTimeout(() => ty.classList.add('done'), 700); } }, 38); }, startAt);
        }
      }
      if (W.step === 'demo' && dir !== 0) playDemo(pane);
      const first = $('.wiz-input', pane);
      if (first && dir !== 0 && !['saudacao', 'pix'].includes(W.step)) setTimeout(() => first.focus({ preventScroll: true }), 480);
    };
    // ---------- fim: a secretária atendendo sozinha (a conversa vai aparecendo, com som baixinho)
    let demoTimers = [];
    const playDemo = (pane) => {
      demoTimers.forEach(clearTimeout); demoTimers = [];
      W.demoDone = false;
      const d = wizDemo(W), body = $('#dmBody', pane), status = $('#dmStatus', pane);
      const add = (html, cls) => { const p = document.createElement('p'); p.className = cls; p.innerHTML = html; body.appendChild(p); return p; };
      const typing = (on) => {
        status.textContent = on ? 'digitando…' : 'online';
        $('.dm-typing', body)?.remove();
        if (on) add('<i></i><i></i><i></i>', 'out dm-typing');
      };
      const at = (ms, fn) => demoTimers.push(setTimeout(() => { if (W.step === 'demo') fn(); }, calmMotion() ? 0 : ms));
      at(700, () => { add(d.msgs[0].html, 'in'); tick(); });
      at(1500, () => typing(true));
      at(3100, () => { typing(false); add(d.msgs[1].html, 'out'); tick(); });
      at(4500, () => { add(d.msgs[2].html, 'in'); tick(); });
      at(5200, () => typing(true));
      at(6700, () => { typing(false); add(d.msgs[3].html, 'out'); tick(); });
      at(7900, () => { $('#dmNotifTxt', pane).textContent = d.notif; $('#dmNotif', pane).hidden = false; chime(); });
      at(8900, () => { $('#dmCap', pane).hidden = false; W.demoDone = true; $('#wNext', box).disabled = false; box.classList.add('demo-end'); });
    };

    // ---------- entrada no app: o celular da demonstração cresce até virar a tela inteira (verde) e o app aparece por baixo
    const enterApp = async (res) => {
      const ph = $('#dmPhone', stage);
      const r = ph ? ph.getBoundingClientRect() : { left: innerWidth / 2 - 100, top: innerHeight / 2 - 180, width: 200, height: 360 };
      const z = document.createElement('div');
      z.className = 'wz-zoom';
      Object.assign(z.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
      document.body.appendChild(z);
      const calm = calmMotion();
      const grow = calm ? null : z.animate([
        { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', borderRadius: '38px' },
        { left: '0px', top: '0px', width: innerWidth + 'px', height: innerHeight + 'px', borderRadius: '0px' },
      ], { duration: 900, easing: 'cubic-bezier(.7, 0, .25, 1)', fill: 'forwards' });
      buzz([10, 30, 16]);
      // o verde cobre a tela primeiro; só então o app é montado por baixo e o verde some, virando o topo verde do Início.
      // Segurança: aconteça o que acontecer, o verde sai da frente (nunca prende a pessoa numa tela verde).
      const drop = () => {
        if (!z.isConnected) return;
        const fade = z.animate([{ opacity: 1 }, { opacity: 0 }], { duration: calm ? 1 : 500, easing: 'ease', fill: 'forwards' });
        fade.finished.catch(() => null).then(() => z.remove());
        setTimeout(() => z.remove(), 900);
      };
      setTimeout(drop, 8000);
      if (grow) await Promise.race([grow.finished.catch(() => null), new Promise((r) => setTimeout(r, 1200))]);
      try { await start(); } finally { drop(); }
      chime();
      if (res?.imgFail) setTimeout(() => toast('Uma imagem não subiu. Tente de novo em Ajustes › Aparência.', 'warn'), 3200);
    };

    const goStep = (dir) => {
      demoTimers.forEach(clearTimeout);
      box.classList.remove('demo-end');
      const steps = wizSteps(W);
      const n = steps[steps.indexOf(W.step) + dir];
      if (!n) return;
      W.step = n; draw(dir);
    };

    // reação ao toque: pulinho + onda
    box.addEventListener('pointerdown', (e) => {
      const b = e.target.closest('.wz-opt, .wz .btn');
      if (!b || calmMotion()) return;
      const r = b.getBoundingClientRect();
      const s = document.createElement('span');
      s.className = 'wz-ripple';
      s.style.left = `${e.clientX - r.left}px`; s.style.top = `${e.clientY - r.top}px`;
      b.appendChild(s); setTimeout(() => s.remove(), 600);
    });

    // ---------- ligações dos controles da tela
    const bind = (pane) => {
      const pc = $('#wpCover', pane), pl = $('#wpLogo', pane);
      if (pc && url.cover) pc.style.backgroundImage = `url("${url.cover}")`;
      if (pl && url.logo) pl.style.backgroundImage = `url("${url.logo}")`;
      // opções de uma escolha só: marca, faz o pulinho e atualiza a conversa
      const pick = (attr, fn) => $$(`[data-${attr}]`, pane).forEach((b) => { b.onclick = () => {
        buzz(); tick();
        if (fn(b.dataset[attr]) === 'redraw') return draw(0);
        $$(`[data-${attr}]`, pane).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
        setPhone(true);
      }; });
      pick('kind', (v) => {
        W.kind = v; // 25/11: sem tema por ramo; o visual é um só, o do Entre
        if (!W.tonePicked) W.tone = KIND_TONE[W.kind] || 'leve';
        // 28/12: quem já tinha posto preço e trocava de ramo ficava com os serviços do ramo antigo, sem saber.
        if (!W.menu || (!W.menu.fromPhoto && W.menu.kind !== W.kind && (!W.menu.touched || confirm(`Trocar a lista de serviços pela de ${KIND_SHORT[W.kind] || 'exemplo'}? O que você já preencheu na lista sai.`)))) W.menu = tplMenu(W.kind);
        else W.menu.kind = W.kind; // preferiu ficar com a lista: não pergunta de novo
      });
      // Resumo: "Mudar" leva para a pergunta e o botão de baixo volta direto para o resumo
      $$('[data-edit]', pane).forEach((b) => { b.onclick = () => { tick(); mudaDoResumo(W, b.dataset.edit); draw(-1); }; });
      pick('tone', (v) => { W.tone = v; W.tonePicked = true; W.toneSkip = false; if (!W.emojiPicked) W.emoji = v !== 'formal'; });
      pick('emoji', (v) => { W.emoji = v === '1'; W.emojiPicked = true; });
      pick('trato', (v) => { W.trato = v; });
      pick('hours', (v) => { const era = W.hours; W.hours = v; if (v === 'outro' || era === 'outro') return 'redraw'; });
      $('[data-hprontos]', pane)?.addEventListener('click', () => { W.hours = ''; draw(0); });
      $('[data-hmais]', pane)?.addEventListener('click', () => {
        const [b0] = W.blocos, tarde = W.blocos.length === 1 && b0.b <= '13:00' && b0.b > b0.a; // fechou para o almoço: o segundo turno é nos mesmos dias
        W.blocos.push(tarde ? { dias: [...b0.dias], a: '14:00', b: '18:00' } : { dias: W.blocos.some((x) => x.dias.includes(6)) ? [] : [6], a: '09:00', b: '13:00' });
        draw(0); const l = $$('[data-bloco]', stage); l[l.length - 1].scrollIntoView({ block: 'center' });
      });
      $$('[data-bloco]', pane).forEach((el) => {
        const bl = W.blocos[Number(el.dataset.bloco)];
        $$('[data-dia]', el).forEach((x) => { x.onclick = () => { const w = Number(x.dataset.dia), tem = bl.dias.includes(w); bl.dias = tem ? bl.dias.filter((y) => y !== w) : [...bl.dias, w]; x.setAttribute('aria-pressed', String(!tem)); buzz(); tick(); }; });
        $$('[data-hf]', el).forEach((x) => { x.addEventListener('input', () => { bl[x.dataset.hf] = x.value; $('.wz-vira', el).hidden = !(bl.a && bl.b && bl.b < bl.a); }); });
        $('[data-bltira]', el)?.addEventListener('click', () => { W.blocos.splice(Number(el.dataset.bloco), 1); draw(0); });
      });
      pick('auto', (v) => { W.auto = v === '1'; });
      pick('notice', (v) => { W.notice = Number(v); });
      pick('late', (v) => { W.late = Number(v); });
      pick('cancel', (v) => { W.cancel = Number(v); });
      pick('solo', (v) => { W.solo = v === '1'; return 'redraw'; });
      pick('sinal', (v) => { W.sinal = v === '1'; return 'redraw'; });
      $$('[data-pay]', pane).forEach((b) => { b.onclick = () => {
        buzz();
        W.pays[b.dataset.pay] = !W.pays[b.dataset.pay];
        if (!W.pays.pix) W.sinal = false;
        b.setAttribute('aria-pressed', String(!!W.pays[b.dataset.pay]));
        b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
        setPhone(true);
      }; });
      // campos de texto: a conversa muda enquanto a pessoa digita
      for (const [id, key] of [['#wName', 'name'], ['#wOwner', 'owner'], ['#wWa', 'wa'], ['#wTeam', 'novo'], ['#wGreet', 'greet'], ['#wAddr', 'address'], ['#wPix', 'pixKey'], ['#wPixCity', 'pixCity'], ['#wSinal', 'sinalVal']]) {
        const el = $(id, pane);
        if (el) el.addEventListener('input', () => { W[key] = el.value; setPhone(false); });
      }
      if (W.step === 'equipe' && !W.solo) {
        const addTeam = () => {
          const inp = $('#wTeam', pane);
          const n = inp.value.trim().replace(/\s+/g, ' ').slice(0, 60);
          if (n.length < 2) return err('Escreva o nome de quem atende.');
          if (W.team.length >= 15) return err('Dá para pôr até 15 pessoas agora. O resto, em Ajustes › Quem atende.');
          if ([W.owner, ...W.team].some((x) => normName(x) === normName(n))) return err('Essa pessoa já está na lista.');
          buzz(); W.team.push(n); W.novo = ''; draw(0); setTimeout(() => $('#wTeam', stage)?.focus(), 30);
        };
        $('#wTeamAdd', pane).onclick = addTeam;
        $('#wTeam', pane).addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addTeam(); } });
        $$('[data-team-rm]', pane).forEach((b) => { b.onclick = () => { W.team.splice(Number(b.dataset.teamRm), 1); draw(0); }; });
      }
      if (W.step === 'estilo') {
        bindStylePicker(pane, (id) => { buzz(); W.theme = id; W.themePicked = true; applyStyle(id, { persist: false, free: true }); });
        bindModePicker(pane);
        const sel = $('.wz-theme[aria-pressed="true"]', pane);
        if (sel) setTimeout(() => sel.scrollIntoView({ inline: 'center', block: 'nearest' }), 60);
      }
      if (W.step === 'servicos' && !W.reading) {
        bindMenuReview(pane, W.menu.items, () => { W.menu.touched = true; setPhone(false); });
        $('#wMenu', pane)?.addEventListener('click', async () => {
          const f = await pickPhoto();
          if (!f) return;
          W.reading = true; draw(0); $('#wNext', box).disabled = true;
          try {
            const res = await readMenuPhoto(f, W.kind);
            W.menu = res.items.length ? { fromPhoto: true, touched: true, kind: W.kind, items: res.items } : { ...W.menu, aviso: res.aviso || 'Não encontrei serviços nessa foto. Tente outra, de frente e com boa luz.' };
          } catch (e) { W.reading = false; $('#wNext', box).disabled = false; draw(0); return err(friendly(e)); }
          W.reading = false; $('#wNext', box).disabled = false; draw(0);
        });
        $('#wMenuAdd', pane)?.addEventListener('click', () => {
          W.menu.items.push({ name: '', price: null, dur: 60, ret: null, obs: '', on: true });
          W.menu.touched = true;
          draw(0);
          const rows = $$('[data-mf="name"]', stage); rows[rows.length - 1]?.focus();
        });
      }
      for (const [kind, id] of [['logo', '#wLogo'], ['cover', '#wCover']]) {
        const input = $(id, pane);
        if (!input) continue;
        input.onchange = () => {
          const f = input.files?.[0];
          if (!f) return;
          if (!/^image\//.test(f.type)) return err('Escolha uma imagem (foto ou PNG).');
          if (f.size > 15 * 1024 * 1024) return err('Essa imagem é grande demais (máx. 15 MB).');
          if (url[kind]) URL.revokeObjectURL(url[kind]);
          W[kind] = f; url[kind] = URL.createObjectURL(f);
          draw(0);
        };
      }
    };

    const trocando = () => Date.now() - (W.trocou || 0) < 400; // toque duplo: o segundo passava por cima da pergunta seguinte
    $('#wBack', box).onclick = () => {
      if (W.saving || W.step === 'demo' || trocando()) return;
      buzz(); tick();
      if (W.ret) { desisteDaMudanca(W); return draw(-1); } // estava corrigindo algo do resumo
      goStep(-1);
    };
    $('#wOut', box).onclick = () => sb.auth.signOut();
    $('#wSkip', box).onclick = () => {
      if (W.saving || trocando()) return;
      const s = W.step;
      if (s === 'whats') W.wa = '';
      if (s === 'jeito') W.toneSkip = true;
      if (s === 'saudacao') W.greet = '';
      if (s === 'equipe') { W.solo = true; W.team = []; W.novo = ''; }
      if (s === 'servicos') W.menuSkip = true;
      if (s === 'endereco') W.address = '';
      if (s === 'confirma') W.auto = false;
      if (s === 'prazo') W.notice = 60;
      if (s === 'atraso') W.late = 0;
      if (s === 'cancela') W.cancel = 0;
      if (s === 'pagamento') { W.pays = {}; W.sinal = false; W.sinalVal = ''; W.pixKey = ''; W.pixCity = ''; }
      if (s === 'pix') { W.pixKey = ''; W.pixCity = ''; }
      if (s === 'sinal') { W.sinal = false; W.sinalVal = ''; }
      buzz(); tick();
      if (W.ret) { W.step = W.ret; W.ret = null; return draw(1); }
      goStep(1);
    };
    form.onsubmit = async (e) => {
      e.preventDefault();
      if (W.saving || trocando()) return;
      const s = W.step, val = (id) => ($(id, stage)?.value || '').trim();
      err('');
      if (s === 'tipo' && !W.kind) return err('Toque numa das opções.');
      if (s === 'nome') {
        W.name = val('#wName'); if (W.name.length < 2) return err('Escreva o nome do negócio.');
        W.owner = val('#wOwner'); if (!W.owner) return err('Escreva o seu nome.');
        W.team = W.team.filter((n) => normName(n) !== normName(W.owner)); // não deixa a mesma pessoa duas vezes
      }
      if (s === 'whats') { W.wa = val('#wWa'); if (W.wa.replace(/\D/g, '') && !/^55\d{10,11}$/.test(phoneDigits(W.wa))) return err('Confira o número: DDD e telefone, por exemplo (11) 91234-5678. Ou toque em "Pular".'); }
      if (s === 'jeito') W.toneSkip = false;
      if (s === 'equipe' && !W.solo) {
        if (val('#wTeam')) return err('Toque em "Adicionar" para pôr essa pessoa na lista (ou apague o nome).');
        if (!W.team.length) W.solo = true;
      }
      if (s === 'servicos') {
        if (W.reading) return;
        for (const [i, it] of W.menu.items.entries()) if (it.on && it.name.trim().length < 2 && String(it.cru || '').trim()) { // 24/12: a linha sumia calada
          $$('[data-mf="name"]', stage)[i]?.focus(); return err(`Escreva o nome do serviço de R$ ${it.cru.replace(/^\s*R\$\s*/i, '').trim()}.`);
        } else if (it.on && it.name.trim()) {
          try { lerPreco(it.cru, it.name.trim().slice(0, 40)); } catch (e) { $$('[data-mf="price"]', stage)[i]?.focus(); return err(e.message); }
          if (it.price == null && /(\p{L}{3,}\D*\d{2,}.*){2}/u.test(it.name)) { $$('[data-mf="name"]', stage)[i]?.focus(); return err('Um serviço por linha: o nome de um lado, o preço do outro. Para os outros, toque em "+ Outro serviço".'); }
        }
        W.menuSkip = false;
      }
      if (s === 'horario') {
        if (!W.hours) return err('Toque no horário em que você atende.');
        if (W.hours === 'outro') { try { blocosEmLinhas(W.blocos); } catch (e) { return err(e.message); } const p = viradaEstranha(W.blocos); if (p && !confirm(p)) return; }
      }
      if (s === 'pagamento' && !W.pays.pix) { W.pixKey = ''; W.pixCity = ''; W.sinal = false; }
      if (s === 'pix' && W.pixKey.trim()) {
        const k = normPixKey(W.pixKey); // mesma regra de Ajustes (CPF/CNPJ só números, celular com +55…)
        if (k === null) return err('Não reconheci a chave Pix. Use CPF ou CNPJ, e-mail, celular com DDD ou a chave aleatória.');
        W.pixKey = askPixKey(W.pixKey, k);
        if (W.pixKey === null) { W.pixKey = ''; return err('Escreva a chave Pix de novo, do jeito que está no seu banco.'); }
        W.pixCity = W.pixCity.trim();
        if (W.pixCity.length < 2) return err('Escreva a cidade. Ela aparece no Pix para quem paga.');
      }
      buzz(); tick();
      // veio do resumo ("Mudar"): volta direto para ele
      if (W.ret && s !== 'resumo' && s !== 'demo') { W.step = W.ret; W.ret = null; return draw(1); }
      // "Está tudo certo": começa a criar o negócio por trás enquanto a secretária aparece atendendo
      if (s === 'resumo') {
        W.saveErr = null;
        W.save = finishOnboarding(W, { enter: false }).catch((e) => { W.saveErr = e; W.save = null; return null; });
        return goStep(1);
      }
      if (s !== 'demo') return goStep(1);
      W.saving = true;
      try {
        await busy($('#wNext', box), async () => {
          let res = W.save ? await W.save : null;
          if (!res) { // a gravação falhou (internet?): tenta de novo agora
            if (W.saveErr) console.warn(W.saveErr);
            res = W.save = await finishOnboarding(W, { enter: false }); // guardado: se só a entrada no app falhar, o próximo toque não cria tudo de novo
          }
          await enterApp(res);
        });
      } finally { W.saving = false; }
    };
    draw(1);
  }

  // O negócio nasce com o relógio do lugar dele: o do aparelho de quem cadastra, se for do Brasil; senão, o do DDD. Antes era sempre o de São Paulo.
  const DDD_FUSO = { 92: 'Manaus', 97: 'Manaus', 95: 'Boa_Vista', 69: 'Porto_Velho', 65: 'Cuiaba', 66: 'Cuiaba', 67: 'Campo_Grande', 68: 'Rio_Branco' };
  const FUSO_BR = /^America\/(Sao_Paulo|Bahia|Fortaleza|Recife|Maceio|Belem|Santarem|Araguaina|Noronha|Cuiaba|Campo_Grande|Manaus|Porto_Velho|Boa_Vista|Rio_Branco|Eirunepe)$/;
  function fusoDe(wa) {
    const z = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    return FUSO_BR.test(z) ? z : 'America/' + (DDD_FUSO[(/^55(\d\d)/.exec(wa) || [])[1]] || 'Sao_Paulo');
  }
  async function finishOnboarding(W, { enter = true } = {}) {
    // O id do negócio é um só por tentativa: se algo falhar no meio, o negócio parcial é apagado e dá para tentar de novo.
    // 24/12: caiu a internet na outra tentativa? O negócio pode ter ficado lá pela metade. Sem tirar antes, a tela dizia "Isso já existe." para sempre, ou sobrava um negócio vazio com o mesmo nome.
    if (W.bizId) { must(await sb.from('businesses').delete().eq('id', W.bizId)); W.bizId = null; }
    const id = (W.bizId = newId());
    const pixKey = W.pays.pix && W.pixKey ? W.pixKey.slice(0, 77) : null;
    const pixCity = pixKey && W.pixCity.trim().length >= 2 ? W.pixCity.trim().slice(0, 15) : null;
    must(await sb.from('businesses').insert({
      id, owner_id: S.session.user.id, name: W.name.slice(0, 80), kind: W.kind,
      health_business: !!KINDS[W.kind].health, owner_whatsapp: phoneDigits(W.wa), timezone: fusoDe(phoneDigits(W.wa)),
      theme: STYLES[W.theme] ? W.theme : 'entre', owner_name: W.owner.slice(0, 60),
      tone: composeTone(W), address: oneLine(W.address, 200), policy: composePolicy(W), extra_info: composeExtra(W),
      auto_confirm: !!W.auto, min_notice_minutes: W.notice, pix_key: pixKey, pix_city: pixCity,
    }));
    let rows;
    try {
      // Quem atende: a própria pessoa e, se disse, a equipe (sem nomes repetidos).
      const seen = new Set();
      const names = [W.owner, ...(W.solo ? [] : W.team)].map((n) => n.trim().slice(0, 60))
        .filter((n) => n && !seen.has(normName(n)) && seen.add(normName(n)));
      const people = must(await sb.from('staff').insert(names.map((name) => ({ business_id: id, name }))).select('id'));
      must(await sb.from('opening_hours').insert(wizHoras(W).rows.map(([w, o, c]) => ({ business_id: id, weekday: w, opens: o, closes: c }))));
      // Serviços: os que a pessoa conferiu (com preço = já ligados) ou, se pulou, os de exemplo do ramo (desligados, sem preço).
      const sv = wizServices(W);
      rows = sv.list.length
        ? sv.list.map((it) => ({ business_id: id, name: it.name.trim().slice(0, 80), duration_min: it.dur, return_days: it.ret, price_cents: it.price, notes: it.obs, active: !!W.menu.fromPhoto || it.price != null }))
        : KINDS[W.kind].services.map(([name, dur, ret]) => ({ business_id: id, name, duration_min: dur, return_days: ret, price_cents: null, active: false }));
      const svcs = must(await sb.from('services').insert(rows).select('id'));
      if (svcs.length && people.length) must(await sb.from('staff_services').insert(people.flatMap((p) => svcs.map((s) => ({ staff_id: p.id, service_id: s.id })))));
    } catch (e) {
      // desfaz o negócio pela metade (equipe, horários e serviços saem junto)
      try { if (!(await sb.from('businesses').delete().eq('id', id)).error) W.bizId = null; } catch { /* fica para a próxima tentativa */ }
      throw e;
    }
    // Imagens só sobem agora (a pasta é do negócio, que acabou de nascer). Se falhar, o negócio já existe: dá para subir depois.
    let imgFail = false;
    for (const [kind, col] of [['logo', 'logo_url'], ['cover', 'cover_url']]) {
      if (!W[kind]) continue;
      try {
        const u = await uploadBrandImage(kind, W[kind], id);
        must(await sb.from('businesses').update({ [col]: u }).eq('id', id));
      } catch (e) { console.error(e); imgFail = true; }
    }
    store.set('biz', id);
    store.set('comeco', '');
    S.tab = 'inicio';
    const active = rows.filter((r) => r.active).length;
    if (!enter) return { active, imgFail }; // o primeiro acesso novo faz a entrada animada e chama start()
    await start();
    if (imgFail) toast('Tudo criado, mas uma imagem não subiu. Tente de novo em Ajustes › Aparência.', 'warn');
    else toast(active ? 'Pronto! A secretária já sabe seus preços.' : 'Pronto! Agora coloque os preços em Ajustes › Serviços.', 'ok');
  }

  /** Início › "Termine de configurar": o que o primeiro acesso deixou para depois (não é obrigatório). */
  function finishList() {
    const b = S.biz;
    return [
      [!!b.address, 'Endereço do negócio', 'negocio'],
      [!!b.policy, 'Regras de atraso e cancelamento', 'negocio'],
      [!!(b.extra_info || b.pix_key), 'Formas de pagamento', 'negocio'],
      [!!b.tone && b.tone !== DEFAULT_TONE, 'Jeito de falar da secretária', 'secretaria'],
    ];
  }

  // ------------------------------------------------------------------ navegação
  const VIEWS = {};
  let rendering = null;
  let goSeq = 0;
  // Com internet lenta, uma tela antiga podia terminar de carregar depois da nova e aparecer por cima.
  // Cada tela confere `stale(opts)` antes de desenhar: só a última pedida desenha.
  const stale = (opts) => !!opts?.alive && !opts.alive();
  async function go(tab, opts = {}) {
    const seq = ++goSeq;
    opts.alive = () => seq === goSeq;
    if (S.biz && S.day === S.fullDay) S.day = today(); // 24/12: o app ficou aberto de um dia para o outro, e a Agenda abria no dia de ontem
    S.fullAt = Date.now(); S.fullDay = S.biz ? today() : '';
    S.tab = tab;
    if (tab !== 'conversas') S.conv = null;
    // Saiu de Ajustes sem salvar o estilo? Volta para o estilo salvo.
    if (tab !== 'ajustes' && S.biz) { S.previewStyle = null; applyStyle(S.biz.theme); }
    // Conversas não tem aba própria (25/11): fica dentro de Clientes.
    const tabKey = tab === 'conversas' ? 'clientes' : tab;
    $$('.tabs button').forEach((b) => b.classList.toggle('active', b.dataset.tab === tabKey));
    const view = $('#view');
    view.classList.toggle('enter', !opts.quiet);
    if (S.nova && !opts.quiet) faixaNova();
    if (!opts.quiet) { view.innerHTML = '<div class="loading">Carregando…</div>'; window.scrollTo(0, 0); }
    const run = (rendering = VIEWS[tab](opts));
    try { await run; if (!opts.quiet && opts.alive()) playIn(view); } catch (err) {
      S.fullAt = 0; // não carregou: tenta de novo na próxima volta
      // Atualização por baixo, sem internet: o "Recebido ✅" que está na tela fica. Coberto por "Tente de novo", a pessoa achava que não guardou e gravava outra vez (23/12).
      if (opts.quiet && semRede(err)) { console.warn('não atualizou a tela', err); if (!$('#toast').classList.contains('show')) toast('Sem internet agora. A tela pode estar desatualizada.', 'warn'); return; }
      fatal(err);
      const salva = semRede(err) && savedAgenda();
      if (rendering === run && !opts.quiet) view.innerHTML = `<div class="empty">Não consegui carregar. <button class="btn small" id="retry">Tentar de novo</button>${salva ? ' <button class="btn small ghost" id="verSalva">Ver a agenda salva</button>' : ''}</div>`;
      $('#retry')?.addEventListener('click', () => go(tab));
      $('#verSalva')?.addEventListener('click', () => sheet('Agenda salva', offlineHtml(salva)));
      return;
    }
    refreshBadges();
    guardaAgenda();
  }
  $$('.tabs button').forEach((b) => { b.onclick = () => go(b.dataset.tab); });

  // Animações da página de planos no app (27/11, escolha do Eduardo): cartões entram um depois do outro,
  // números sobem contando e as bolinhas do topo verde flutuam e fogem do dedo. Nada disso com "menos movimento" ligado.
  const RM = matchMedia('(prefers-reduced-motion: reduce)');
  function playIn(root) {
    if (RM.matches) return;
    const cards = [...root.querySelectorAll('.tiles .tile, .bot-card, .use-card, .more-list, .paper > .card, .paper > section, .paper > .banner')].slice(0, 14);
    cards.forEach((el, i) => {
      el.style.setProperty('--in', i);
      el.classList.add('pop-in');
      el.addEventListener('animationend', () => el.classList.remove('pop-in'), { once: true });
    });
    root.querySelectorAll('.tile-big b, .tile-val').forEach(countUp);
  }
  function countUp(el) {
    const txt = el.textContent, m = txt.match(/\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:,\d{1,2})?/);
    if (!m) return;
    const raw = m[0], cents = raw.includes(','), target = parseFloat(raw.replace(/\./g, '').replace(',', '.'));
    if (!(target > 0)) return;
    const pre = txt.slice(0, m.index), post = txt.slice(m.index + raw.length);
    const fmt = (n) => n.toLocaleString('pt-BR', { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 });
    const t0 = performance.now(), dur = 750;
    const step = (t) => {
      if (!el.isConnected) return;
      const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      el.textContent = k < 1 ? pre + fmt(target * e) + post : txt;
      if (k < 1) requestAnimationFrame(step);
    };
    el.textContent = pre + fmt(0) + post;
    requestAnimationFrame(step);
  }
  const fleeBlobs = (e) => {
    if (RM.matches) return;
    const hero = e.target.closest?.('.hero');
    if (!hero) return;
    hero.querySelectorAll('.hero-blob').forEach((b, i) => {
      const r = b.getBoundingClientRect(), dx = r.left + r.width / 2 - e.clientX, dy = r.top + r.height / 2 - e.clientY;
      const d = Math.hypot(dx, dy) || 1, f = Math.max(0, 1 - d / 300) * (26 + i * 8);
      b.style.translate = `${(dx / d * f).toFixed(1)}px ${(dy / d * f).toFixed(1)}px`;
    });
  };
  document.addEventListener('pointermove', fleeBlobs, { passive: true });
  document.addEventListener('pointerdown', fleeBlobs, { passive: true });

  async function refreshBadges() {
    if (!S.biz) return;
    let pend = sb.from('bookings').select('id', { count: 'exact', head: true }).eq('business_id', S.biz.id).eq('status', 'pending').gte('starts_at', new Date().toISOString());
    if (S.eu?.staff_id) pend = pend.or(`staff_id.is.null,staff_id.eq.${S.eu.staff_id}`); // quem atende vê no Início só os pedidos dela: a bolinha conta os mesmos
    const [p, c] = await Promise.all([
      pend,
      sb.from('conversations').select('id', { count: 'exact', head: true }).eq('business_id', S.biz.id).eq('needs_human', true),
    ]);
    if (p.error || c.error) return; // sem resposta, a bolinha fica como estava: sumida, parecia que não havia pedido
    const set = (id, n) => { const el = $('#' + id); el.hidden = !n; el.textContent = n > 9 ? '9+' : String(n || ''); };
    set('badgeInicio', p.count || 0);
    set('badgeConversas', c.count || 0);
    S.needN = c.count || 0;
  }

  // ---------- Mais leve (24/12): antes, o Início carregava tudo de novo a cada 30 s, mesmo sem nada novo.
  // Agora pergunta só "mudou alguma coisa?" (função pulso). Carrega tudo se mudou, se virou o dia ou a cada 5 minutos, por segurança.
  const FULL_MS = 5 * MIN;
  async function autoRefresh() {
    const biz = S.biz.id, tab = S.tab, { data: v } = await sb.rpc('pulso', { p_negocio: biz }).then((r) => r, () => ({})); // sem a função ou sem internet: segue como antes
    if (S.biz?.id !== biz || S.tab !== tab) return; // trocou de tela enquanto perguntava
    const p = S.pulse, igual = !!v && p?.biz === biz && p.v === v;
    if (igual && !S.conv && S.fullAt > Date.now() - FULL_MS && S.fullDay === today()) return; // conversa aberta carrega sempre: "não entregue" chega depois
    const desenha = ['inicio', 'agenda', 'conversas'].includes(tab);
    if (desenha && !livre()) return; // abriu uma janela enquanto perguntava: a mudança fica para a próxima volta, sem ser dada como vista
    // 23/12: o negócio também. O app aberto no balcão seguia com "Secretária ligada" depois de o cartão recusar, de ela parar ou de o WhatsApp cair.
    const era = S.biz, b = await leEste().catch(() => null);
    if (S.biz?.id !== biz || S.tab !== tab || (desenha && !livre())) return;
    if (b && S.biz === era) { S.biz = b; S.bizList = S.bizList.map((x) => (x.id === biz ? b : x)); renderTop(); } // salvou algo enquanto perguntava: vale o que salvou
    if (!igual) S.insOld = true;
    S.pulse = { biz, v };
    if (desenha) return go(tab, { quiet: true, keepScroll: true });
    if (S.day === S.fullDay) S.day = today();
    S.fullAt = Date.now(); S.fullDay = today(); return refreshBadges();
  }
  /** Dá para redesenhar agora? Não com uma janela aberta, nem com alguém escrevendo. */
  const livre = () => !document.hidden && !$('#sheet').open && !$('#main').hidden && !$('#composer textarea')?.value && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '');

  /** Serviços, preços, equipe e horários: só eram lidos ao abrir o app. 24/12: o dono mudava o preço no celular, e o app aberto no balcão marcava com o velho o dia inteiro. */
  let setupAt = Date.now();
  async function refreshSetup() {
    if (!S.biz || !livre() || Date.now() - setupAt < FULL_MS) return;
    setupAt = Date.now(); await loadBizData();
  }
  setInterval(() => refreshSetup().catch(() => { /* tenta na próxima */ }), POLL_MS);
  document.addEventListener('visibilitychange', () => refreshSetup().catch(() => { /* tenta na próxima */ }));

  // Atualiza sozinho a cada 30 s (se a pessoa não estiver digitando nem com uma janela aberta)
  setInterval(() => { if (S.biz && livre()) autoRefresh().catch(() => { /* tenta na próxima */ }); }, POLL_MS);
  document.addEventListener('visibilitychange', () => { if (S.biz && ['inicio', 'agenda', 'conversas'].includes(S.tab) && livre()) autoRefresh().catch(() => { /* tenta na próxima */ }); });

  // ------------------------------------------------------------------ agendamentos (comum)
  function bookingName(b) {
    if (b.status === 'block') return b.note || 'Horário bloqueado';
    return b.client_name || clientLabel(b.clients);
  }
  // Agenda colorida por pessoa (27/11, escolha do Eduardo): cada profissional ativo ganha uma cor fixa, na ordem do cadastro.
  const STAFF_COLORS = ['#1F7A57', '#2B5C8F', '#E8872F', '#C2417A', '#6A3F94', '#1E9C8F', '#B8901A', '#5C7A2E'];
  function staffColor(id) {
    const act = S.staff.filter((p) => p.active);
    if (act.length < 2 || !id) return '';
    const i = act.findIndex((p) => p.id === id);
    return i < 0 ? '' : STAFF_COLORS[i % STAFF_COLORS.length];
  }
  /** De quem é a agenda na tela: '' = de todos. Quem é da equipe e atende começa na própria. */
  const agStaff = () => { const x = S.agStaff ?? (S.eu?.staff_id || ''); return S.staff.some((p) => p.id === x && p.active) ? x : ''; };
  /** Só os horários da pessoa, mais os que valem para todos (folga do negócio, horário sem profissional). */
  const soDe = (l, sid) => (sid ? l.filter((b) => !b.staff_id || b.staff_id === sid) : l);
  function staffLegend() {
    const act = S.staff.filter((p) => p.active), so = agStaff();
    if (act.length < 2) return '';
    return `<div class="pc-legend" role="group" aria-label="De quem é a agenda"><button type="button" data-ag-staff="" aria-pressed="${!so}">Todos</button>${act.map((p) => `<button type="button" data-ag-staff="${p.id}" aria-pressed="${so === p.id}" style="--pc:${staffColor(p.id)}"><i></i>${p.id === S.eu?.staff_id ? 'Eu' : esc(firstName(p.name) || p.name)}</button>`).join('')}</div>`;
  }
  /** A pessoa disse que vem (respondeu ao lembrete ou tocou no link), e o horário ainda não passou. */
  const comes = (b) => !!b.presence_at && b.status === 'confirmed' && new Date(b.ends_at) > new Date();
  /** Bloqueio de dia inteiro vai de meia-noite a meia-noite; o de uma pessoa pula os horários já marcados. Como mostrar a hora: */
  function blockHours(b) {
    if (b.status !== 'block') return null;
    const p = partsOf(b.starts_at), e = partsOf(b.ends_at), ini = p.time === '00:00', fim = e.time === '00:00' && e.date > p.date;
    return ini && fim ? ['Dia', 'todo'] : ini ? ['até', e.time] : fim ? [p.time, 'em diante'] : null;
  }
  function bookingRow(b, { showDay = false } = {}) {
    S.bk.set(b.id, b);
    const p = partsOf(b.starts_at), e = partsOf(b.ends_at);
    const pc = b.status === 'block' ? '' : staffColor(b.staff_id);
    const [lab, cls] = STATUS[b.status] || ['', ''];
    const [h1, h2] = blockHours(b) || [p.time, e.time];
    const sub = [b.status === 'block' ? (b.staff_id ? staffName(b.staff_id) : 'Todos') : bkSvc(b), b.status === 'block' ? '' : staffName(b.staff_id)].filter(Boolean).join(' · ');
    const risk = noShowRisk(b);
    const paid = (b.package_id && b.status !== 'block' ? ' · <span class="paid">pacote</span>' : '') + (b.paid_at && b.status !== 'block' ? ` · <span class="paid">${soSinal(b) ? 'sinal pago' : 'pago'}${payHow(b) ? ' (' + payHow(b) + ')' : ''}</span>` : '')
      + (comes(b) ? ' · <span class="paid">vai vir ✓</span>' : '')
      + (risk ? ` · <span class="risk r-${risk.level === 'alto' ? 'alto' : 'medio'}">pode faltar</span>` : '');
    return `<button type="button" class="row booking st-${b.status}${pc ? ' has-pc' : ''}" data-booking="${b.id}"${pc ? ` style="--pc:${pc}"` : ''}>
      <span class="time"><b>${h1}</b><small>${h2}</small></span>
      <span class="grow"><b>${esc(bookingName(b))}</b><small>${esc(sub)}${showDay ? ' · ' + relDay(p.date) : ''}${paid}</small></span>
      <span class="chip ${cls}">${lab}</span></button>`;
  }
  function bindBookingRows(root) { $$('[data-booking]', root).forEach((el) => { el.onclick = () => openBooking(el.dataset.booking); }); }

  /** Horário fixo: os próximos da mesma pessoa, com o mesmo serviço, profissional, dia da semana e hora. Vale também para os marcados um a um. */
  async function fixedNext(b) {
    if (b.status === 'block' || (!b.client_id && !b.client_name)) return [];
    const p = partsOf(b.starts_at), q = sb.from('bookings').select('id, starts_at, ends_at, status, staff_id, buffer_min, price_cents, paid_cents, paid_at, deposit_cents, package_id, part1_at').eq('business_id', S.biz.id).in('status', ['pending', 'confirmed']).gt('starts_at', b.starts_at).order('starts_at').limit(200);
    const same = (x, k, v) => (v == null ? x.is(k, null) : x.eq(k, v));
    let r = same(same(same(q, 'service_id', b.service_id), 'staff_id', b.staff_id), 'client_id', b.client_id).eq('for_other', !!b.for_other); // mãe e filho na mesma ficha: cada um com os seus
    if (!b.client_id || b.for_other) r = r.eq('client_name', b.client_name); // irmãos no mesmo dia e hora são pessoas diferentes
    return must(await r).filter((x) => { const y = partsOf(x.starts_at); return y.time === p.time && weekdayOf(y.date) === weekdayOf(p.date); });
  }
  const osProx = (n) => (n === 1 ? 'o próximo' : `os próximos ${n}`);
  /** Cancelar um horário fixo: só este, ou este e os próximos. */
  function askCancelFixed(b, l, depois) {
    const p = partsOf(b.starts_at), form = sheet('Cancelar horário fixo', `<p><b>${esc(bookingName(b))}</b> tem ${l.length === 1 ? 'mais 1 horário' : `mais ${l.length} horários`} depois deste, ${esc(WD[weekdayOf(p.date)].toLowerCase())} às ${p.time}.</p>
      <div class="stack"><button type="button" class="btn danger block" data-cf="um">Cancelar só ${esc(dayLabel(p.date))} e avisar</button>
      <button type="button" class="btn danger block" data-cf="todos">Cancelar este e ${osProx(l.length)}, e avisar</button>
      <button type="button" class="btn ghost block" data-cf="">Voltar</button></div>`);
    let n = 0; // fora do clique: se o aviso falhar, a segunda tentativa ainda conta para a pessoa quantos horários caíram (23/12)
    $$('[data-cf]', form).forEach((x) => { x.onclick = () => busy(x, async () => {
      if (!x.dataset.cf) return openBooking(b.id);
      if (x.dataset.cf === 'todos') {
        const ids = l.map((y) => y.id), a = n ? b : must(await sb.from('bookings').select('starts_at, status').eq('id', b.id).maybeSingle());
        // A pessoa já cancelou ou mudou este pelo link: os próximos caíam calados, porque o aviso sai a partir deste (24/12).
        if (!a || !['pending', 'confirmed'].includes(a.status) || new Date(a.starts_at).getTime() !== new Date(b.starts_at).getTime()) throw new Error('Esse horário acabou de ser alterado. Feche e abra de novo.');
        must(await sb.from('bookings').update({ status: 'cancelled' }).in('id', ids).in('status', ['pending', 'confirmed']));
        n = must(await sb.from('bookings').select('id').in('id', ids).eq('status', 'cancelled')).length; // pelo que está cancelado, e não pelo que esta tentativa mudou: a resposta da primeira pode ter se perdido
      }
      depois(await decide(b.id, 'cancelled', n, b));
    }); });
  }

  /** Quem vai atender recebe no celular, se ligou (24/12). evento: novo | mudou | cancelou; de = com quem estava antes; proximos = quantos do horário fixo foram junto. Falhou, segue a vida. */
  function tellTeam(id, evento, de = null, proximos = 0) {
    if (S.biz.plan === 'max') sb.functions.invoke('enviar', { body: { equipe: evento, horario_id: id, de, ...(proximos ? { proximos } : {}) } }).catch(() => { /* só um aviso */ });
  }
  const lostTaps = new Set(); // toques sem resposta que não deu para conferir na hora
  /** b = o horário como estava na tela. Se ele mudou de dia ou hora enquanto a tela estava aberta, o servidor recusa: antes cancelava o novo, e a mensagem saía com a hora velha (24/12). */
  async function decide(id, status, proximos = 0, b = S.bk.get(id)) {
    let { data, error } = await sb.functions.invoke('enviar', { body: { agendamento_id: id, status, ...(b ? { visto: b.starts_at } : {}), ...(proximos ? { proximos } : {}) } });
    if (error) {
      let msg = 'Não deu certo. Tente de novo.', respondeu = false; const k = `${id} ${status}`;
      try { msg = (await error.context.json()).erro || msg; respondeu = true; } catch { /* sem detalhe */ }
      // 24/12: com sinal ruim, a função cancelava, e só a resposta se perdia. O segundo toque dizia "já foi resolvido", e ninguém ficava sabendo que a pessoa não tinha sido avisada.
      const ja = b && (!respondeu || lostTaps.has(k)) ? await jaEsta(b, { status }) : false;
      if (ja === null) { lostTaps.add(k); throw new Error('Sem internet, e não sei se deu certo. Toque de novo ou confira na Agenda.'); }
      if (!ja) throw new Error(msg);
      lostTaps.delete(k); data = { aviso: 'A internet caiu, e não sei se a secretária avisou essa pessoa.' };
    }
    if (status === 'confirmed') chime();
    const okMsg = status === 'confirmed' ? 'Confirmado' : proximos ? `Cancelados ${proximos + 1}` : 'Cancelado';
    if (data?.avisada) { jaAvisei(id); return void toast(`${okMsg} e a pessoa foi avisada no WhatsApp ✅`, 'ok'); }
    if (b?.clients?.phone && new Date(b.starts_at) > new Date()) return (depois) => tellByHand(b, status, depois, data?.aviso, proximos); // quem chamou abre depois de fechar a janela dele
    toast(/^A internet caiu/.test(data?.aviso) ? `${okMsg}. ${data.aviso}` : `${okMsg}. A pessoa NÃO foi avisada pelo WhatsApp${data?.aviso ? ': ' + data.aviso : '.'}`, 'warn');
  }
  /** Mensagem para o dono mandar do próprio WhatsApp. status: confirmed, marcado, mudou, pessoa (trocou quem atende) ou cancelled. */
  function handMsg(b, status, prox = 0) {
    const p = partsOf(b.starts_at), quando = `${bkSvc(b) ? bkSvc(b) + ', ' : ''}${dayWords(p.date)} às ${p.time}`, nome = toWhom(b), dela = b.for_other ? firstName(b.client_name) : '', Seu = dela ? `O horário de ${dela}` : 'Seu horário';
    return status === 'pessoa' ? `${hi(nome)} Mudou quem atende ${dela || 'você'}: ${quando}, agora com ${staffName(b.staff_id) || 'outra pessoa'}.${prox ? ` ${osProx(prox).replace(/^o/, 'O')} também.` : ''} Se não puder, é só responder aqui.`
      : status === 'mudou' ? `${hi(nome)} ${Seu} mudou para: ${quando}${b.trocou && staffName(b.staff_id) ? `, agora com ${staffName(b.staff_id)}` : ''}.${prox ? ` ${osProx(prox).replace(/^o/, 'O')} também ${prox === 1 ? 'passa' : 'passam'} para ${WD[weekdayOf(p.date)].toLowerCase()} às ${p.time}.` : ''} Se não puder, é só responder aqui.`
      : status !== 'cancelled' ? `${hi(nome)} ${Seu} está confirmado: ${quando}. Se precisar remarcar, é só responder aqui. Até lá!`
      : `${hi(nome)} Não vai dar para manter o ${whose(b)}: ${quando}${prox ? `, nem ${osProx(prox)}` : ''}. Quer escolher outro?${linkOn() ? `\nDá para marcar por aqui: ${bookingUrl(S.biz.booking_slug)}` : ''}`;
  }
  // 02/01: quem ainda não sabe fica anotado neste aparelho, e o Início lembra. Antes, fechar o app com a janela "Falta avisar" aberta (ou antes dela) deixava o cliente sem saber, e ninguém lembrava.
  const devendo = () => { try { const l = JSON.parse(store.get('faltaAvisar.' + S.biz.id) || '[]'); return Array.isArray(l) ? l : []; } catch { return []; } };
  const poeDevendo = (l) => store.set('faltaAvisar.' + S.biz.id, JSON.stringify(l.slice(-30)));
  const deveAviso = (b, st, prox = 0) => poeDevendo([...devendo().filter((x) => x.id !== b.id), { id: b.id, st, prox, ...(b.trocou ? { trocou: true } : {}) }]);
  const jaAvisei = (id) => { const l = devendo(); if (l.some((x) => x.id === id)) poeDevendo(l.filter((x) => x.id !== id)); };
  /** Quem ainda falta avisar: [{ b, st, prox }]. Passou da hora, foi apagado ou mudou de situação: sai da lista. */
  async function faltaAvisar() {
    const l = devendo(); if (!l.length) return [];
    const { data, error } = await sb.from('bookings').select(BOOK_SEL).eq('business_id', S.biz.id).in('id', l.map((x) => x.id)); if (error || !data) return [];
    const vale = l.map((x) => ({ x, b: data.find((b) => b.id === x.id) })).filter(({ x, b }) => b && b.clients?.phone && new Date(b.starts_at) > new Date() && b.status === (x.st === 'cancelled' ? 'cancelled' : 'confirmed'));
    if (vale.length !== l.length) poeDevendo(vale.map(({ x }) => x));
    return vale.map(({ x, b }) => ({ b: { ...b, trocou: !!x.trocou }, st: x.st, prox: x.prox || 0 }));
  }
  const FALTA_TXT = { mudou: 'O horário mudou', pessoa: 'Mudou quem atende', marcado: 'Horário marcado', confirmed: 'Pedido confirmado', cancelled: 'Horário cancelado' };
  const faltaCard = (l) => (!l.length ? '' : `<section class="card falta-av"><b class="sb-title">${l.length === 1 ? 'Falta avisar 1 pessoa' : `Falta avisar ${l.length} pessoas`}</b>
    ${l.slice(0, 5).map(({ b, st }) => `<div class="com-row"><span><b>${esc(toWhom(b) || 'Cliente')}</b><small>${FALTA_TXT[st] || 'Horário'}: ${esc(whenLabel(b.starts_at))}</small><button type="button" class="link-btn" data-ja-avisei="${b.id}">Já avisei</button></span><button type="button" class="btn small primary" data-falta="${b.id}">Avisar</button></div>`).join('')}</section>`);

  /** A secretária não conseguiu avisar (a pessoa não escreveu nas últimas 24 h, ou falta conectar o WhatsApp): o dono avisa com um toque.
   *  `depois` roda quando esta janela fecha (é a mesma da lista de espera: uma de cada vez). */
  function tellByHand(b, status, depois, aviso = '', prox = 0) {
    const outro = aviso && !/24 h|não está conectado/.test(aviso); // conexão vencida, número sem WhatsApp…: mostra o motivo de verdade
    const nome = toWhom(b), msg = handMsg(b, status, prox); deveAviso(b, status, prox);
    const form = sheet(`${{ confirmed: 'Confirmado', mudou: 'Horário mudado', pessoa: 'Mudou quem atende', marcado: 'Marcado' }[status] || 'Cancelado'}. Falta avisar`, `<p><b>${esc(firstName(nome) || 'A pessoa')}</b> ${/^A internet caiu/.test(aviso) ? 'pode não saber ainda' : 'ainda não sabe'}. ${outro ? esc(aviso) : waState() === 'connected' ? 'O WhatsApp só deixa a secretária escrever para quem mandou mensagem nas últimas 24 horas.' : 'O WhatsApp do negócio não está conectado, então a secretária não consegue avisar.'}</p>
      <a class="btn primary block" id="tellWa" target="_blank" rel="noopener" href="${waLink(b.clients.phone, msg)}">Avisar pelo meu WhatsApp</a>
      <p class="hint">Abre o seu WhatsApp com a mensagem já escrita.</p>`);
    $('#tellWa', form).addEventListener('click', () => { jaAvisei(b.id); setTimeout(closeSheet, 300); });
    const d = $('#sheet'), fechou = () => { if (d.open) return; d.removeEventListener('close', fechou); depois(); }; // o "fechou" da janela anterior pode chegar atrasado
    d.addEventListener('close', fechou);
  }

  /** Avisa a pessoa de um horário que o dono marcou ('marcado') ou mudou ('mudou'). Se a secretária não conseguir, oferece o WhatsApp do dono. lida = promessa de uma janela aberta: o aviso sai na hora, e só o resultado espera ela fechar. */
  async function tellClient(b, kind, depois = () => {}, proximos = 0, lida = null) {
    const { data, error } = await sb.functions.invoke('enviar', { body: { agendamento_id: b.id, avisar: kind, ...(b.trocou && kind === 'mudou' ? { trocou: true } : {}), ...(proximos ? { proximos } : {}) } });
    if (data?.avisada) jaAvisei(b.id); else if (b.clients?.phone) deveAviso(b, kind, proximos); // antes de esperar: se o app fechar agora, o Início lembra
    await lida; // o pedido já saiu; o resultado espera a janela que o dono está lendo
    if (data?.avisada) { toast('A pessoa foi avisada no WhatsApp ✅', 'ok'); return depois(); }
    if (b.clients?.phone) return tellByHand(b, kind, depois, error ? 'Não consegui avisar agora.' : data?.aviso, proximos);
    toast('A pessoa NÃO foi avisada pelo WhatsApp.', 'warn'); depois();
  }

  // ---------- Desfazer cancelamento (25/12): volta para o mesmo lugar, se ele ainda estiver livre.
  function askReopen(b) {
    const futuro = new Date(b.starts_at) > new Date(), avisa = futuro && !!(b.client_id && b.clients?.phone);
    const form = sheet('Voltar este horário', `<p><b>${esc(bookingName(b))}</b><br>${esc([bkSvc(b), staffName(b.staff_id), whenLabel(b.starts_at)].filter(Boolean).join(' · '))}</p>
      ${b.gift_id ? '<p class="hint">Tinha usado um vale-presente, e o saldo voltou para o vale. Se for o caso, use o vale de novo.</p>' : b.paid_at && b.paid_cents ? `<p class="hint">Já tinha pago ${esc(money(b.paid_cents))}. O pagamento continua registrado. Se você devolveu, desfaça o pagamento depois.</p>` : ''}
      <div class="stack">${avisa ? '<button type="button" class="btn primary block" data-re="avisa">Voltar e avisar a pessoa</button><button type="button" class="btn ghost block" data-re="">Só voltar</button>' : '<button type="button" class="btn primary block" data-re="">Voltar o horário</button>'}</div>`);
    $$('[data-re]', form).forEach((x) => { x.onclick = () => busy(x, async () => {
      const { semSessao } = await reopen(b); S.ins = null; S.day = partsOf(b.starts_at).date; closeSheet(); toast(semSessao ? 'O horário voltou, mas o pacote não tem mais sessão. Ficou com o preço normal.' : 'O horário voltou ✅', semSessao ? 'warn' : 'ok');
      tellTeam(b.id, 'novo'); go(S.tab, { quiet: true, keepScroll: true });
      if (x.dataset.re) tellClient(b, 'marcado').catch(fatal);
    }); });
  }
  async function reopen(b) {
    const s = new Date(b.starts_at), e = new Date(b.ends_at), dia = partsOf(b.starts_at).date;
    if (b.staff_id && !S.staff.some((p) => p.id === b.staff_id && p.active)) throw new Error('Quem ia atender não está mais na equipe. Marque um horário novo.');
    const bate = must(await sb.from('bookings').select('staff_id, starts_at, ends_at, status, note, id').eq('business_id', S.biz.id).in('status', ['pending', 'confirmed', 'done', 'block']).lt('starts_at', e.toISOString()).gt('ends_at', s.toISOString())).find((x) => x.id !== b.id && (x.staff_id == null || x.staff_id === b.staff_id)); // 24/12: sem o id, no segundo toque ele batia com ele mesmo
    if (bate) throw new Error(bate.status === 'block' ? `Esse horário está bloqueado${bate.note ? ` (${bate.note})` : ''}. Remova o bloqueio na agenda primeiro.` : 'Esse lugar já foi ocupado. Marque em outro horário.');
    // A sessão deste horário pode ter sido usada em outro depois do cancelamento: aí ele volta com o preço normal
    const pk = b.package_id && (await clientPackages(b.client_id)).find((x) => x.id === b.package_id), semSessao = !!pk && pk.left <= 0;
    const r = await sb.from('bookings').update({ status: 'confirmed', ...(semSessao ? { package_id: null, price_cents: svcWith({ id: b.service_id }, b.staff_id).price_cents } : {}), deposit_due_at: null, reminded_at: null, reminder_message_id: null, presence_at: null, ...semVale(b) }).eq('id', b.id).eq('status', 'cancelled').select('id'); // o saldo do vale já tinha voltado: pode ter sido gasto
    if (r.error?.code === '23P01') throw new Error('Esse lugar já foi ocupado. Marque em outro horário.');
    // Voltou, e só a resposta se perdeu. Antes o segundo toque dizia "já foi ocupado", e quem ocupava era a própria pessoa (24/12).
    if (r.error && semRede(r.error)) b.voltou ||= { semSessao };
    if (b.voltou && !r.data?.length) {
      const ja = await jaEsta(b, { status: 'confirmed' }); if (ja) return b.voltou;
      if (ja === null) throw new Error('Sem internet. Tente de novo.'); // dizia "já tinha voltado", e a pessoa não era avisada (24/12)
    }
    if (!must(r).length) throw new Error(`Esse horário já tinha voltado. Veja na agenda de ${dayLabel(dia)}.`);
    return { semSessao };
  }

  /** Mudar dia, hora ou profissional de um horário que ainda não passou. Antes só dava para cancelar e marcar de novo. */
  /** Leva os próximos de um horário fixo para o mesmo dia da semana e hora novos. Os que não couberem ficam como estavam. */
  /** Dá para trocar o preço e o tempo deste horário? Pago ou de pacote, não. */
  const contaLivre = (b) => !b.package_id && (!b.paid_at || soSinal(b));
  /** O preço e o tempo de outra pessoa para este horário, se forem outros. null = nada a decidir. */
  function outraConta(b, id) {
    const svcs = [b.service_id, ...(b.extra_service_ids || [])].filter(Boolean);
    if (!svcs.length || !id || id === b.staff_id || !contaLivre(b)) return null;
    const { duration_min, price_cents } = svcWith({ ids: svcs }, id);
    return Number.isFinite(duration_min) && (duration_min !== (new Date(b.ends_at) - new Date(b.starts_at)) / MIN || price_cents !== b.price_cents) ? { duration_min, price_cents } : null;
  }
  const contaTxt = (x) => `${x.duration_min} min · ${brl(x.price_cents)}`;
  /** A resposta se perdeu no caminho. O horário já está como foi pedido? null = nem ler deu. */
  async function jaEsta(b, novo) {
    const { data: x, error } = await sb.from('bookings').select('starts_at, ends_at, staff_id, status').eq('id', b.id).maybeSingle(), quer = { ...b, ...novo }, T = (v) => new Date(v).getTime();
    return error ? null : !!x && T(x.starts_at) === T(quer.starts_at) && T(x.ends_at) === T(quer.ends_at) && x.staff_id === quer.staff_id && (novo.status ? x.status === novo.status : ['pending', 'confirmed'].includes(x.status));
  }
  /** Muda ou cancela um horário, se ninguém mexeu nele enquanto a tela estava aberta. Com sinal ruim a mudança grava e só a resposta se perde: a segunda tentativa
   *  dizia "acabou de ser alterado", e a pessoa nunca ficava sabendo do horário novo (23/12). Por isso, sem resposta ou sem achar a linha, confere antes de dizer que não deu. */

  async function mudaHorario(b, novo) {
    const r = await sb.from('bookings').update(novo).eq('id', b.id).eq('starts_at', b.starts_at).in('status', ['pending', 'confirmed']).select('id');
    if (r.data?.length || (r.error && !semRede(r.error))) return r;
    const ja = await jaEsta(b, novo);
    return ja ? { data: [{ id: b.id }], error: null } : ja === null ? { data: null, error: { duvida: true, message: 'Sem internet, e não sei se o horário mudou. Toque de novo ou confira na Agenda.' } } : r;
  }
  /** nova = { de, para }: a conta de quem vai atender, só nos que estavam iguais ao primeiro (o que o dono combinou à parte fica). */
  async function moveNext(l, dias, time, staffId, encaixe, nova = null) {
    const made = [], skipped = [], falhou = [], duvida = []; // falhou = internet ou banco: não é "ocupado"; duvida = nem deu para conferir se gravou
    for (const x of dias > 0 ? [...l].reverse() : l) { // indo para a frente, começa pelo último: um não entra no lugar do outro
      const antes = partsOf(x.starts_at).date, d = addDays(antes, dias), s = localToUtc(d, time, tz()), tinha = new Date(x.ends_at) - new Date(x.starts_at);
      const troca = nova && contaLivre(x) && tinha === nova.de.duration_min * MIN && x.price_cents === nova.de.price_cents, e = new Date(s.getTime() + (troca ? nova.para.duration_min * MIN : tinha));
      let r = null, caiu = false;
      try { if (await fits(d, time, (e - s) / MIN, x.buffer_min, staffId, encaixe, x.id)) r = await mudaHorario(x, { starts_at: s.toISOString(), ends_at: e.toISOString(), staff_id: staffId, ...(s.getTime() === new Date(x.starts_at).getTime() ? {} : { reminded_at: null, reminder_message_id: null, presence_at: null }), ...(troca ? { price_cents: nova.para.price_cents } : {}) }); caiu = !!r?.error && r.error.code !== '23P01'; } catch { caiu = true; }
      if (r?.data?.length) made.push(d); else (r?.error?.duvida ? duvida : caiu ? falhou : skipped).push(antes);
    }
    return { made, skipped: skipped.sort(), falhou: falhou.sort(), duvida: duvida.sort() };
  }
  /** Quais datas do horário fixo não mudaram, para a pessoa ler com calma. `depois` roda quando a janela fecha. */
  function stayed(n, l, hora, depois) {
    const form = sheet('Nem todos mudaram', `<p>${n === 1 ? 'Mudei só este horário' : `Mudei ${n} horários`}. ${l.some(([, m]) => /não sei/.test(m)) ? 'Confira na Agenda:' : `${l.length === 1 ? 'Este ficou' : 'Estes ficaram'} como antes:`}</p>
      <div class="com-list">${l.map(([d, motivo]) => `<div class="com-row"><span><b>${esc(dayLabel(d))} às ${esc(hora)}</b><small>${esc(motivo)}</small></span></div>`).join('')}</div>
      <p class="hint">Para mudar, toque no horário na Agenda.</p><button type="button" class="btn primary block" id="stOk">Entendi</button>`);
    $('#stOk', form).onclick = closeSheet;
    const d = $('#sheet'), fechou = () => { if (d.open) return; d.removeEventListener('close', fechou); depois(); };
    d.addEventListener('close', fechou);
  }
  /** Horário fixo novo: as datas que não foram marcadas, para a pessoa ler com calma. */
  function leftOut(n, de, l, hora) {
    const form = sheet(`Marcado ${n} de ${de}`, `<p>${l.length === 1 ? 'Esta data ficou' : 'Estas datas ficaram'} de fora:</p>
      <div class="com-list">${l.map(([d, motivo]) => `<div class="com-row"><span><b>${esc(dayLabel(d))} às ${esc(hora)}</b><small>${esc(motivo)}</small></span></div>`).join('')}</div>
      <p class="hint">Para marcar uma delas em outro horário, abra o dia na Agenda e toque em + Marcar.</p><button type="button" class="btn primary block" id="stOk">Entendi</button>`);
    $('#stOk', form).onclick = closeSheet;
  }
  function moveBooking(b, prox = []) {
    const p = partsOf(b.starts_at), dur = (new Date(b.ends_at) - new Date(b.starts_at)) / MIN;
    const svcs = [b.service_id, ...(b.extra_service_ids || [])].filter(Boolean);
    const who = svcs.length ? staffForAll(svcs) : S.staff.filter((x) => x.active).map((x) => x.id);
    if (b.staff_id && !who.includes(b.staff_id)) who.unshift(b.staff_id); // já estava com essa pessoa: continua valendo
    const avisa = b.status === 'confirmed' && b.client_id, hoje = { duration_min: dur, price_cents: b.price_cents };
    const outra = () => outraConta(b, form.staff.value);
    const vale = () => (form.elements.conta?.value === 'nova' && outra()) || hoje;
    const form = sheet('Mudar horário', `<p><b>${esc(bookingName(b))}</b><br>${bkSvc(b) ? esc(bkSvc(b)) + ' · ' : ''}${esc(whenLabel(b.starts_at))}</p>
      <label>Com quem<select name="staff">${who.map((id) => `<option value="${id}" ${id === b.staff_id ? 'selected' : ''}>${esc(staffName(id))}</option>`).join('')}</select></label>
      <div id="mvConta" hidden></div>
      <label>Dia<input type="date" name="date" value="${p.date}" min="${today()}" required></label>
      <label>Horário<select name="slot"></select></label>
      <label class="other-time" hidden>Outro horário (encaixe)<input type="time" name="time" step="300"></label>
      <p class="hint" id="slotHint"></p>
      ${vagasHtml}
      ${prox.length ? `<label class="switch"><input type="checkbox" name="todos" checked><span>Mudar também ${osProx(prox.length)}</span></label>` : ''}
      ${avisa ? '<label class="switch"><input type="checkbox" name="avisar" checked><span>Avisar a pessoa no WhatsApp</span></label>' : ''}`,
    { submitText: 'Mudar', onSubmit: async (f) => {
      const day = String(f.get('date')), time = f.get('slot') === 'outro' ? String(f.get('time') || '') : String(f.get('slot') || ''), staffId = f.get('staff') || null;
      if (!/^\d{2}:\d{2}$/.test(time)) throw new Error('Escolha o horário.');
      const conta = vale(), starts = localToUtc(day, time, tz()), ends = new Date(starts.getTime() + conta.duration_min * MIN);
      if (starts.getTime() === new Date(b.starts_at).getTime() && staffId === b.staff_id) throw new Error('Escolha outro dia, horário ou profissional.');
      if (starts < new Date()) throw new Error('Esse horário já passou.');
      // O lembrete da véspera vale de novo para o horário novo. Só muda se ninguém mudou ou cancelou enquanto a tela estava aberta.
      // Pedido que espera o sinal, trazido para mais perto: o prazo encurta junto, como no link (24/12). Ficava depois do atendimento, e a rodada cancelava um horário que já tinha acontecido. Nunca aumenta.
      // A mesma conta do link e da secretária (depositMoved, em sinal.js): mais perto, encurta; de volta para longe, vale o prazo de quando marcou.
      const due = new Date(b.deposit_due_at || 0).getTime(), prazo = b.status === 'pending' && due && !b.deposit_claimed_at ? Math.min(Math.max(due, S.biz.deposit_hours > 0 && b.created_at ? new Date(b.created_at).getTime() + S.biz.deposit_hours * 60 * MIN : 0), Math.max(starts.getTime() - 60 * MIN, Date.now() + 30 * MIN)) : 0;
      const novo = { starts_at: starts.toISOString(), ends_at: ends.toISOString(), staff_id: staffId, ...(prazo && prazo !== due ? { deposit_due_at: new Date(prazo).toISOString() } : {}), reminded_at: null, reminder_message_id: null, presence_at: null, ...(conta === hoje ? {} : { price_cents: conta.price_cents }) };
      if (starts.getTime() === new Date(b.starts_at).getTime()) { delete novo.reminded_at; delete novo.reminder_message_id; delete novo.presence_at; } // 24/12: só mudou quem atende: o lembrete que já foi, e o "vou" dela, continuam valendo. A pessoa recebia outro igual uma hora depois
      if (!must(await mudaHorario(b, novo)).length) throw new Error('Esse horário acabou de ser alterado. Feche e abra de novo.');
      store.set('lembrados', JSON.stringify([...sentGet('lembrados')].filter((x) => !x.startsWith(b.id))));
      const mais = f.get('todos') ? await moveNext(prox, daysBetween(p.date, day), time, staffId, f.get('slot') === 'outro', conta === hoje ? null : { de: hoje, para: conta }) : { made: [], skipped: [], falhou: [], duvida: [] };
      if (b.status === 'confirmed') tellTeam(b.id, 'mudou', b.staff_id, mais.made.length);
      S.ins = null; S.day = day;
      closeSheet();
      const parados = [...mais.skipped.map((d) => [d, 'ocupado ou fechado']), ...mais.falhou.map((d) => [d, 'não consegui salvar']), ...mais.duvida.map((d) => [d, 'a internet caiu: não sei se mudou'])].sort((x, y) => x[0].localeCompare(y[0]));
      if (!parados.length) toast(mais.made.length ? `Mudei os ${mais.made.length + 1} horários ✅` : b.status === 'pending' ? 'Horário mudado. Falta confirmar.' : 'Horário mudado ✅', 'ok');
      go(S.tab, { quiet: true, keepScroll: true });
      const vaga = () => offerWaitlist(b); // o horário antigo ficou livre
      const soPessoa = starts.getTime() === new Date(b.starts_at).getTime(); // mesma hora, outra pessoa: antes a mensagem não dizia com quem
      const lida = parados.length ? new Promise((ok) => stayed(mais.made.length + 1, parados, p.time, ok)) : null; // antes era um aviso de passagem, e o da lista de espera cobria ele na hora
      // 02/01: o aviso esperava o "Entendi". Quem fechava o app com a janela aberta deixava o cliente sem saber que o horário mudou.
      if (f.get('avisar')) tellClient({ ...b, ...novo, trocou: !!b.staff_id && staffId !== b.staff_id }, soPessoa ? 'pessoa' : 'mudou', vaga, mais.made.length, lida).catch(fatal); else if (lida) lida.then(vaga); else vaga();
      return false;
    } });
    let seq = 0;
    const fill = async () => {
      const n = ++seq, day = form.date.value, hint = $('#slotHint', form);
      if (!day) return;
      form.slot.innerHTML = '<option value="">Carregando…</option>';
      const rows = await busyOn(day, b.id);
      if (n !== seq) return;
      const slots = freeSlots({ date: day, tz: tz(), durationMin: vale().duration_min, bufferMin: b.buffer_min, slotMinutes: S.biz.slot_minutes, hours: hoursOn(day), busy: rows, staffIds: [form.staff.value].filter(Boolean), now: new Date() });
      form.slot.innerHTML = slots.map((s) => `<option value="${s.time}">${s.time}</option>`).join('') + '<option value="outro">Outro horário (encaixe)…</option>';
      const mudou = poeHora(form, slots, form._quer || p.time);
      if (!slots.length) vagas.mostra().catch(fatal); else vagas.esconde();
      hint.textContent = slots.length ? `${mudou}${slots.length} horário${slots.length > 1 ? 's' : ''} livre${slots.length > 1 ? 's' : ''}.` : 'Sem horário livre neste dia. Use "encaixe" se quiser marcar assim mesmo.';
    };
    const vagas = bindVagas(form, () => ({ ids: [form.staff.value].filter(Boolean), dur: vale().duration_min, buf: b.buffer_min, menos: [b.id] }), (d, h) => { form.date.value = d; form._quer = h; fill().catch(fatal); });
    const caixa = $('#mvConta', form);
    const mostraConta = () => {
      const x = outra(), nome = firstName(staffName(form.staff.value)); caixa.hidden = !x;
      caixa.innerHTML = x ? `<p class="hint">Com ${esc(nome)}, o preço ou o tempo é outro. Qual vale neste horário?</p><div class="pay-opts two" role="radiogroup" aria-label="Preço e tempo deste horário"><label><input type="radio" name="conta" value="" checked><span>Como está<small>${esc(contaTxt(hoje))}</small></span></label><label><input type="radio" name="conta" value="nova"><span>De ${esc(nome)}<small>${esc(contaTxt(x))}</small></span></label></div>` : '';
    };
    caixa.onchange = form.date.onchange = () => fill().catch(fatal);
    form.staff.onchange = () => { mostraConta(); fill().catch(fatal); };
    form.slot.onchange = () => { if (form.slot.value) form._quer = form.slot.value; mostraEncaixe(form); };
    $('.other-time', form).oninput = () => { form._quer = 'outro'; };
    fill().catch(fatal);
  }

  // ---------- Minha comissão (23/12): quem é da equipe vê só a própria. A porcentagem dos colegas não chega ao aparelho dela.
  const pctTxt = (p) => `${String(Number(p)).replace('.', ',')}%`;
  /** Mesma conta do relatório do dono: soma o que os atendimentos valeram e aplica a porcentagem. */
  const myShare = (l) => Math.round((l.reduce((s, b) => s + charged(b), 0) * Number(S.eu?.pct || 0)) / 100);
  async function openMine(ym) {
    const lidos = await loadPayouts(ym), pays = (lidos || []).filter((p) => p.staff_id === S.eu.staff_id); // o banco só entrega os dela. null = não leu: "R$ 0 já recebeu" fazia a pessoa cobrar de novo (24/12)
    const l = must(await allRows(() => sb.from('bookings').select(BOOK_SEL).eq('business_id', S.biz.id).eq('staff_id', S.eu.staff_id).in('status', ['done', 'confirmed']).gte('starts_at', dayStartIso(ym + '-01')).lt('starts_at', dayStartIso(ymAdd(ym, 1) + '-01')).order('starts_at').order('id'))).filter((b) => attended(b));
    const gorj = (await soldItems(dayStartIso(ym + '-01'), dayStartIso(ymAdd(ym, 1) + '-01'))).filter((x) => x.kind === 'gorjeta').reduce((s, x) => s + x.cents, 0); // o banco só entrega as dela
    let dia = '';
    const form = sheet('Minha comissão', `<div class="rep-nav"><button type="button" class="icon-btn" data-mm="${ymAdd(ym, -1)}" aria-label="Mês anterior">‹</button><b>${esc(monthName(ym))}</b>
        <button type="button" class="icon-btn" data-mm="${ymAdd(ym, 1)}" aria-label="Próximo mês" ${ym >= ymOf(today()) ? 'disabled style="visibility:hidden"' : ''}>›</button></div>
      <div class="rep-tiles"><div class="big"><small>Comissão</small><b>${esc(money(myShare(l)))}</b><small>${esc(pctTxt(S.eu.pct))} de ${esc(money(l.reduce((s, b) => s + charged(b), 0)))}${gorj ? ` · mais ${esc(money(gorj))} de gorjeta` : ''}</small></div>
        <div><b>${lidos ? esc(money(sumCents(pays))) : '—'}</b><small>${lidos ? 'já recebeu' : 'não consegui ver o que você já recebeu'}</small></div><div><b>${l.length}</b><small>atendimento${l.length === 1 ? '' : 's'}</small></div></div>
      ${pays.length ? `<h4>O que você recebeu</h4>${pays.map((p) => `<div class="com-row"><span><b>${esc(dayLabel(p.paid_on))}</b><small>${esc(PAY[p.method] || '')}</small></span><b>${esc(money(p.cents))}</b></div>`).join('')}` : ''}
      ${[...l].reverse().map((b) => { const p = partsOf(b.starts_at), h = p.date !== dia ? `<h4>${esc(dayLabel(p.date))}</h4>` : ''; dia = p.date;
        return `${h}<div class="com-row"><span><b>${esc(bookingName(b))}</b><small>${p.time} · ${esc(bkSvc(b))}</small></span><b>${esc(money(charged(b)))}</b></div>`; }).join('') || '<p class="muted">Nenhum atendimento neste mês.</p>'}
      <p class="hint">Conta os atendimentos feitos. Horário que ainda vai acontecer não entra.</p>`);
    $$('[data-mm]', form).forEach((b) => { b.onclick = () => { b.disabled = true; openMine(b.dataset.mm).catch(fatal).finally(() => { b.disabled = false; }); }; });
  }

  // ---------- Quem mexeu (23/12): o banco anota sozinho cada mudança (quem-mexeu.sql).
  const logWho = (x) => (x.user_id && x.user_id === S.session?.user?.id ? 'Você' : { dono: x.name || 'Quem criou a conta', equipe: x.name || 'Alguém da equipe', link: 'A pessoa, pelo link,', secretaria: 'A secretária', prazo: 'Prazo do sinal:' }[x.who] || 'O Entre');
  function logText(x) {
    const d = x.det || {}, com = staffName(d.com), dia = (iso) => { const p = partsOf(iso); return `${dayLabel(p.date)} às ${p.time}`; }; // data inteira: "amanhã" envelhece
    return { marcou: () => `marcou para ${dia(d.para)}${com ? ` com ${com}` : ''}`,
      mudou: () => [d.de && d.para && new Date(d.de).getTime() !== new Date(d.para).getTime() ? `mudou de ${dia(d.de)} para ${dia(d.para)}` : '', com ? `passou para ${com}` : ''].filter(Boolean).join(' e ') || 'mudou o horário',
      confirmou: () => 'confirmou', cancelou: () => (x.who === 'prazo' ? 'não foi pago a tempo, e o horário ficou livre' : 'cancelou'), atendido: () => 'marcou como atendido', faltou: () => 'marcou falta', reabriu: () => 'reabriu o horário',
      servico: () => (d.troca ? 'trocou o serviço' : `mudou o valor de ${brl(d.de)} para ${brl(d.para)}`), recebeu: () => `registrou ${money(d.cents)}${payName(d.como) ? ` (${payName(d.como)})` : ''}`, desfez: () => `desfez um pagamento de ${money(d.cents)}`, vem: () => 'disse que vem' }[x.what]?.() || 'mudou o horário';
  }
  const LOG_SEL = 'id, booking_id, at, who, user_id, name, what, det';
  async function drawLog(box, b) {
    const { data, error } = await sb.from('booking_log').select(LOG_SEL).eq('booking_id', b.id).order('id').limit(100);
    if (error) { console.warn('histórico', error); box.innerHTML = '<p class="muted small">Não consegui carregar agora.</p>'; return; }
    box.innerHTML = data.map((x) => `<p class="log-line"><b>${esc(logWho(x))}</b> ${esc(logText(x))}<small>${esc(whenLabel(x.at))}</small></p>`).join('') || '<p class="muted small">Este horário é de antes de 23/12/2026. O registro começou depois.</p>';
  }
  /** O que a equipe mudou, para o dono. */
  async function openTeamLog() {
    const l = must(await sb.from('booking_log').select(`${LOG_SEL}, bookings(client_name, clients(name, phone, username))`).eq('business_id', S.biz.id).eq('who', 'equipe').order('id', { ascending: false }).limit(81)), mais = l.length > 80;
    let dia = '';
    sheet('O que a equipe mudou', l.slice(0, 80).map((x) => { const p = partsOf(x.at), h = p.date !== dia ? `<h4>${esc(p.date === today() ? 'Hoje' : dayLabel(p.date))}</h4>` : ''; dia = p.date;
      return `${h}<p class="log-line"><b>${esc(logWho(x))}</b> ${esc(logText(x))}<small>${esc([x.bookings ? bookingName(x.bookings) : '', `às ${p.time}`].filter(Boolean).join(' · '))}</small></p>`; }).join('') .concat(mais ? '<p class="hint">Aqui aparecem as 80 mudanças mais novas. Para ver as mais antigas, abra o horário e toque em "Quem mexeu neste horário".</p>' : '') || '<p class="muted">Ninguém da equipe mexeu na agenda ainda.</p>');
  }
  function openBooking(id) {
    const b = S.bk.get(id);
    if (!b) return;
    const p = partsOf(b.starts_at), e = partsOf(b.ends_at);
    const past = new Date(b.starts_at) < new Date();
    const phone = b.clients?.phone;
    const [lab, cls] = STATUS[b.status];
    // 02/01: em cima, só o que o dono procura (quando, serviço, com quem, valor). O resto só aparece quando existe.
    const block = b.status === 'block', horas = block && blockHours(b) ? esc(blockHours(b).join(' ').toLowerCase()) : `${p.time} às ${e.time}`, dia = relDay(p.date), svc = b.service_id ? bkSvc(b) : '', com = staffName(b.staff_id) || (block ? 'Todos' : '');
    const linha = [[svc, com].filter(Boolean).map(esc).join(' com '), !block && esc(brl(b.price_cents)), !block && b.buffer_min ? `<span class="muted">+ ${b.buffer_min} min de intervalo</span>` : ''].filter(Boolean).join(' · ');
    const chip = b.status === 'pending' ? ['Pedido, falta confirmar', 'warn'] : b.status === 'confirmed' && new Date(b.ends_at) < new Date() ? ['Já passou da hora', 'warn'] : [lab, cls];
    const deve = b.status === 'done' && unpaid(b), rows = [
      b.for_other && b.clients?.name && ['Quem marcou', esc(b.clients.name)],
      !block && b.status !== 'cancelled' && (b.package_id || b.paid_at) && ['Pagamento', b.package_id ? '<span class="paid">descontado do pacote</span>'
        : `<span class="paid">${esc(money(b.paid_cents))} · ${esc(payHow(b))}</span>${b.part1_at ? `<br><small class="muted">${esc(money(b.part1_cents))} em ${esc(dayLabel(partsOf(b.part1_at).date))} e ${esc(money(b.paid_cents - b.part1_cents))} em ${esc(dayLabel(partsOf(b.paid_at).date))}</small>` : ''}`],
      b.deposit_cents && b.status !== 'cancelled' && !(b.paid_at && b.paid_cents > b.deposit_cents) && ['Sinal', b.paid_at ? `${esc(money(b.deposit_cents))} · recebido` : `${esc(money(b.deposit_cents))} pedido · <span class="muted">${b.status === 'pending' ? esc(depositState(b)) : 'ainda não registrado'}</span>`],
      b.note && !block && ['Observação', esc(b.note)],
    ].filter(Boolean);
    const risk = noShowRisk(b);
    if (risk) rows.push(['Risco de falta', `<span class="risk r-${risk.level === 'alto' ? 'alto' : 'medio'}">${risk.level}</span> <small class="muted">${esc(risk.why.join('; '))}</small>`]);
    const acts = [];
    const future = !past && ['pending', 'confirmed'].includes(b.status);
    if (b.status === 'pending' && owesDeposit(b)) acts.push(['sinalok', 'O sinal caiu: confirmar e avisar', 'primary']);
    if (b.status === 'pending') acts.push(['confirmed', owesDeposit(b) ? 'Confirmar sem o sinal' : 'Confirmar e avisar', owesDeposit(b) ? '' : 'primary']);
    if (future) acts.push(['move', 'Mudar dia ou horário', '']);
    if (['pending', 'confirmed', 'done'].includes(b.status)) acts.push(['edit', 'Mudar serviço ou valor', '']);
    if (future && phone && !b.paid_at && !b.package_id) acts.push(['deposit', risk ? 'Pedir sinal por Pix (recomendado)' : 'Pedir sinal por Pix', risk && b.status === 'confirmed' ? 'primary' : '']);
    if (future && phone && b.status === 'confirmed') acts.push(['remind', 'Lembrar agora pelo WhatsApp', '']);
    if (b.status === 'pending') acts.push(['cancelled', 'Recusar e avisar', 'danger']);
    if (b.status === 'confirmed') {
      if (past) acts.push(['done', 'Atendimento feito', 'primary'], ['noshow', 'Faltou', '']);
      if (!past && soSinal(b)) acts.push(['resto', 'Receber o resto', '']);
      if (!b.package_id && (!past || b.paid_at)) acts.push(['pay', past && soSinal(b) ? 'Receber o resto' : b.paid_at ? 'Ver pagamento' : 'Registrar sinal recebido', '']);
      acts.push(['cancelled', b.client_id && !past ? 'Cancelar e avisar' : 'Cancelar', 'danger']);
    }
    if (b.paid_at && b.paid_cents > 0 && phone && b.status !== 'cancelled') acts.push(['receipt', 'Mandar recibo pelo WhatsApp', '']);
    if (b.package_id && b.status !== 'cancelled') acts.push(['unpack', 'Tirar do pacote', '']);
    if (b.status === 'done' && !b.package_id) acts.push(['pay', soSinal(b) ? 'Receber o resto' : b.paid_at ? 'Ver pagamento' : 'Receber pagamento', unpaid(b) ? 'primary' : '']);
    if ((b.status === 'done' || b.status === 'noshow')) acts.push(['confirmed-back', 'Desfazer', '']);
    if (b.status === 'cancelled') acts.push(['reopen', 'Voltar este horário', 'primary']);
    if (b.status === 'block') acts.push(['unblock', 'Remover bloqueio', 'danger']);
    if (b.client_id) acts.push(['conversa', 'Abrir conversa', 'ghost']);
    // Um botão principal por momento, dois ao lado, e o resto em "Mais opções" (02/01). Nenhuma ação some: só muda de lugar.
    const principal = acts.find(([, , c]) => c === 'primary') || acts.find(([x]) => x === 'move') || null;
    const quer = { pending: ['move', 'cancelled', 'edit'], confirmed: past ? ['noshow', 'conversa', 'edit'] : principal?.[0] === 'move' ? ['conversa', 'cancelled', 'edit'] : ['move', 'cancelled', 'edit'], done: unpaid(b) ? ['edit', 'conversa'] : ['pay', 'receipt', 'conversa', 'edit'], noshow: ['confirmed-back', 'conversa'], cancelled: ['conversa'], block: ['unblock'] }[b.status] || [];
    const lado = quer.map((x) => acts.find((y) => y[0] === x && y !== principal)).filter(Boolean).slice(0, 2), resto = acts.filter((x) => x !== principal && !lado.includes(x));
    const CURTO = { move: 'Mudar horário', edit: 'Mudar valor', receipt: 'Mandar recibo' }, TEMA = { confirmed: 'confirmar sem o sinal', move: 'mudar horário', edit: 'serviço e valor', deposit: 'sinal', remind: 'lembrete', cancelled: 'cancelar', resto: 'receber o resto', pay: 'pagamento', receipt: 'recibo', unpack: 'pacote', 'confirmed-back': 'desfazer', conversa: 'conversa' };
    const temas = [...new Set(resto.map(([x]) => (x === 'pay' && !b.paid_at && !past ? 'sinal' : TEMA[x])).filter(Boolean))], resumo = temas.length ? temas.slice(0, 3).join(', ') + (temas.length > 3 ? '…' : '') : 'quem mexeu neste horário', bota = ([x, t, c], cl) => `<button type="button" class="${cl} ${c === 'danger' ? 'danger' : ''}" data-act="${x}">${t}</button>`;
    const form = sheet(block ? 'Bloqueio' : bookingName(b), `<p class="fh-q">${esc(dia[0].toUpperCase() + dia.slice(1))}, ${horas}</p>
      ${linha ? `<p class="fh-s">${linha}</p>` : ''}${block && b.note ? `<p class="fh-s">${esc(b.note)}</p>` : ''}
      ${phone ? `<p class="fh-s"><a href="${waLink(phone)}" target="_blank" rel="noopener" aria-label="Abrir ${esc(phoneText(phone))} no WhatsApp">${esc(phoneText(phone))}</a></p>` : ''}
      ${block ? '' : `<div class="fh-c"><span class="chip ${chip[1]}">${chip[0]}</span>${b.presence_at ? '<span class="chip ok">disse que vem</span>' : ''}</div>`}
      <dl class="details fh-d">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>
      ${deve ? `<p class="fh-f">${soSinal(b) ? 'Falta o resto' : 'Falta receber'}<b>${esc(brl(b.price_cents == null ? null : b.price_cents - (b.paid_cents || 0)))}</b></p>` : ''}
      <div class="fh-b">${principal ? bota(principal, 'btn primary largo') : ''}${lado.map((x) => bota([x[0], CURTO[x[0]] || x[1], x[2]], `btn${lado.length === 1 ? ' largo' : ''}`)).join('')}</div>
      ${block ? '' : `<details class="mais-op"><summary><span><b>Mais opções</b><small>${resumo[0].toUpperCase() + resumo.slice(1)}</small></span></summary>
        ${resto.map((x) => bota(x, 'fh-l')).join('')}
        <details class="log"><summary>Quem mexeu neste horário</summary><div><p class="muted small">Carregando…</p></div></details>
        <p class="hint">${{ assistant: 'Marcado pela secretária, no WhatsApp.', link: 'Marcado pelo link de agendamento.' }[b.created_by] || 'Marcado pelo app.'}</p></details>`}`);
    $('.log', form)?.addEventListener('toggle', (e) => { if (e.target.open) drawLog($('.log div', form), b).catch(fatal); }, { once: true });
    let falhou = false; const fixo = future ? fixedNext(b).catch((e) => { console.warn('horário fixo', e); falhou = true; return []; }) : Promise.resolve([]);
    const proximos = async () => { const l = await fixo; return falhou ? fixedNext(b) : l; }; // a leitura falhou ao abrir: lê de novo antes de agir. "Cancelar" mexia só neste, e os próximos 8 ficavam na agenda (24/12)
    fixo.then((l) => { if (l.length && form.isConnected) $('dl', form).insertAdjacentHTML('beforeend', `<dt>Horário fixo</dt><dd>mais ${l.length} depois deste</dd>`); });
    // Tem pacote que serve? O botão entra quando a resposta chega.
    if (['pending', 'confirmed', 'done', 'noshow'].includes(b.status)) usablePackage(b).then((pk) => {
      if (!pk || !form.isConnected) return;
      $('.fh-b', form).insertAdjacentHTML('afterbegin', `<button type="button" class="btn largo" id="usePack">Descontar do pacote (${esc(leftTxt(pk.left))}${pk.expires_on && pk.expires_on < today() ? `, venceu em ${esc(dmy(pk.expires_on))}` : ''})</button>`);
      $('#usePack', form).onclick = (e) => busy(e.currentTarget, async () => { await setPackage(b, pk); toast(`Descontado do pacote. ${leftTxt(pk.left - 1, true)}.`, 'ok'); pronto(null, 'pack'); });
    }).catch((e) => console.warn('pacote', e)); // aqui é só o atalho; em "Atendimento feito" a falha aparece
    const pronto = (falta, a) => {
      S.ins = null; closeSheet(); go(S.tab, { quiet: true, keepScroll: true });
      const espera = () => { if (a === 'cancelled' && !past) offerWaitlist(b); };
      if (falta) falta(espera); else espera();
    };
    $$('[data-act]', form).forEach((btn) => {
      btn.onclick = () => busy(btn, async () => {
        const a = btn.dataset.act;
        let falta = null; // a mensagem não saiu: no fim, oferece avisar pelo WhatsApp do dono
        if (a === 'pay') return openPayment(b);
        if (a === 'resto') return openPayment(b, { falta: true });
        if (a === 'move') return moveBooking(b, await proximos());
        if (a === 'unpack') { await setPackage(b, null); toast('Tirado do pacote.', 'ok'); return pronto(null, a); }
        const fila = a === 'cancelled' && b.client_id && !past ? await proximos() : [];
        if (fila.length) return askCancelFixed(b, fila, (falta) => pronto(falta, a));
        if (a === 'edit') return editBooking(b);
        if (a === 'reopen') return askReopen(b);
        if (a === 'receipt') { window.open(waLink(phone, receiptMsg(b)), '_blank', 'noopener'); return; }
        if (a === 'deposit') return openDeposit(b);
        if (a === 'remind') { window.open(waLink(phone, remindMsg(b)), '_blank', 'noopener'); sentAdd('lembrados', remKey(b)); return; }
        if (a === 'conversa') {
          const conv = must(await sb.from('conversations').select('id').eq('business_id', S.biz.id).eq('client_id', b.client_id).maybeSingle());
          closeSheet();
          if (!conv) return toast('Essa pessoa ainda não tem conversa.', 'warn');
          S.conv = conv.id; return go('conversas');
        }
        if (a === 'sinalok') await depositPaid(b);
        if (a === 'confirmed' || a === 'sinalok' || (a === 'cancelled' && b.client_id && !past)) {
          if (a === 'cancelled' && !confirm('Cancelar este horário e avisar no WhatsApp?')) return;
          falta = await decide(b.id, a === 'sinalok' ? 'confirmed' : a, 0, b);
        } else if (a === 'unblock') {
          const junto = await blockGroup(b);
          if (junto.length > 1) return askUnblock(b, junto);
          must(await sb.from('bookings').delete().eq('id', b.id));
          toast('Bloqueio removido.', 'ok');
        } else {
          const st = a === 'confirmed-back' ? 'confirmed' : a;
          if (st === 'cancelled' && !confirm('Cancelar este horário?')) return;
          if (st !== 'cancelled') must(await sb.from('bookings').update({ status: st }).eq('id', b.id));
          else if (!must(await mudaHorario(b, { status: st })).length) throw new Error('Esse horário acabou de ser alterado. Feche e abra de novo.'); // mudaram enquanto a ficha estava aberta: o que ia cair era o horário novo (24/12)
          if (st === 'done') festa(b).catch((e) => console.warn('confete', e));
          // Atendimento feito e ainda não pago: já pergunta quanto recebeu (dá para pular)
          if (st === 'done' && !b.package_id && (!b.paid_at || soSinal(b))) {
            const pk = await usablePackage(b);
            S.ins = null;
            go(S.tab, { quiet: true, keepScroll: true });
            return pk ? askPackage({ ...b, status: 'done' }, pk) : openPayment({ ...b, status: 'done' }, { justDone: true });
          }
          toast('Pronto.', 'ok');
        }
        pronto(falta, a); // o histórico mudou
      });
    });
  }

  // ------------------------------------------------------------------ O que o app sabe de cada cliente
  // Histórico do último ano, resumido por cliente: visitas, faltas, última e próxima vez, e o costume
  // (dia da semana, hora, serviço, profissional). Serve para o risco de falta e para "Encher a agenda".
  // Guardado por 3 minutos para não pesar nas atualizações automáticas.
  async function loadInsights(force = false) {
    if (!force && S.ins && S.ins.biz === S.biz.id && Date.now() - S.ins.t < (S.insOld ? 3 : 20) * MIN) return S.ins; // é a leitura mais pesada: o histórico de um ano
    S.insOld = false;
    const [cl, bk] = await Promise.all([
      allRows(() => sb.from('clients').select('id, name, phone, username, birthday, wa_optin_at, wa_optout_at').eq('business_id', S.biz.id).order('id')),
      allRows(() => sb.from('bookings').select('client_id, created_at, starts_at, ends_at, status, service_id, staff_id, for_other').eq('business_id', S.biz.id)
        .not('client_id', 'is', null).in('status', ['pending', 'confirmed', 'done', 'noshow'])
        .gte('starts_at', dayStartIso(addDays(today(), -365))).order('starts_at').order('id')),
    ]);
    const clients = new Map(must(cl).map((c) => [c.id, c]));
    const now = Date.now();
    const stats = new Map();
    for (const b of must(bk)) {
      const x = stats.get(b.client_id) || { visits: 0, noshow: 0, last: null, next: null, past: [] };
      if (b.status === 'noshow') x.noshow++;
      else if (attended(b, now)) { x.visits++; x.last = b; x.past.push(b); } else if (new Date(b.starts_at).getTime() >= now) { x.next ||= b; if (!b.for_other) x.meu ||= b; }
      stats.set(b.client_id, x);
    }
    for (const x of stats.values()) {
      // A mãe que marca para o filho (24/12): vale o que é DELA, como em "Chamar de volta". Quem só marca para o filho continua contando por ele.
      const meus = x.past.filter((b) => !b.for_other); if (meus.length) { x.last = meus.at(-1); x.next = x.meu || null; }
      x.habit = habitOf(meus.length ? meus : x.past);
      delete x.past; delete x.meu;
    }
    S.ins = { t: Date.now(), biz: S.biz.id, clients, stats };
    return S.ins;
  }
  const modeOf = (xs) => { const m = new Map(); xs.forEach((v) => v != null && m.set(v, (m.get(v) || 0) + 1)); let best = null, n = 0; m.forEach((c, v) => { if (c > n) { best = v; n = c; } }); return [best, n]; };
  /** Costume: só com 2+ visitas no mesmo dia da semana (e pelo menos metade delas). */
  function habitOf(past) {
    if (past.length < 2) return null;
    const parts = past.map((b) => partsOf(b.starts_at));
    const [wd, n] = modeOf(parts.map((p) => p.weekday));
    if (n < 2 || n < past.length / 2) return null;
    const onDay = past.filter((_, i) => parts[i].weekday === wd);
    const mins = onDay.map((b) => { const t = partsOf(b.starts_at).time; return Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)); }).sort((a, b) => a - b);
    const mid = mins[Math.floor(mins.length / 2)];
    return { wd, min: mid, svc: modeOf(onDay.map((b) => b.service_id))[0], staff: modeOf(onDay.map((b) => b.staff_id))[0] };
  }
  const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  const hourWords = (m) => `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}`;

  /** Risco de falta de um horário marcado, pelo histórico da pessoa. null = sem risco ou sem dado. */
  function noShowRisk(b) {
    if (!S.ins || !b.client_id || b.paid_at || b.presence_at || !['pending', 'confirmed'].includes(b.status) || new Date(b.starts_at).getTime() < Date.now()) return null;
    const x = S.ins.stats.get(b.client_id) || { visits: 0, noshow: 0 };
    let score = 0;
    const why = [];
    if (x.noshow) { score += x.noshow >= 2 ? 3 : 2; why.push(`faltou ${x.noshow} ${x.noshow === 1 ? 'vez' : 'vezes'}${x.visits ? ` e veio ${x.visits}` : ''}`); }
    if (!x.visits && !x.noshow && b.created_by !== 'owner') { score += 1; why.push('primeira vez, marcou sozinho'); }
    else if (!x.visits && x.noshow) score += 1; // nunca veio, só faltou
    const ahead = daysBetween(today(), partsOf(b.starts_at).date);
    if (ahead >= 14) { score += 1; why.push(`marcado com ${ahead} dias de antecedência`); }
    const level = score >= 3 ? 'alto' : score >= 2 ? 'médio' : null;
    return level ? { level, why } : null;
  }

  // ------------------------------------------------------------------ Encher a agenda
  // Os buracos de hoje e de amanhã e quem chamar para cada um: quem está na lista de espera para o dia,
  // quem costuma vir nesse dia e horário, e quem já passou do tempo de voltar. Mensagem pronta para cada pessoa.
  function freeWindows(date, busy) {
    const act = S.services.filter((s) => s.active);
    const staffIds = S.staff.filter((p) => p.active && act.some((s) => staffFor(s.id).includes(p.id))).map((p) => p.id); // a recepção não faz serviço: a agenda dela, sempre vazia, saía como horário livre (24/12)
    if (!staffIds.length || !act.length) return [];
    const step = S.biz.slot_minutes;
    const minDur = Math.min(...act.map((s) => s.duration_min));
    const slots = freeSlots({
      date, tz: tz(), durationMin: step, slotMinutes: step, hours: hoursOn(date),
      busy, staffIds, now: new Date(), minNoticeMin: Math.max(60, S.biz.min_notice_minutes || 0),
    });
    const wins = [];
    for (const s of slots) {
      const t = new Date(s.startsAt).getTime();
      const w = wins[wins.length - 1];
      if (w && w.endMs === t) { w.endMs = t + step * MIN; w.end = localParts(new Date(w.endMs), tz()).time; s.staffIds.forEach((id) => w.staff.add(id)); }
      else wins.push({ date, start: s.time, startMs: t, endMs: t + step * MIN, end: localParts(new Date(t + step * MIN), tz()).time, staff: new Set(s.staffIds) });
    }
    return wins.filter((w) => (w.endMs - w.startMs) / MIN >= minDur);
  }
  const minOf = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  /** Escreveu "parar" para a secretária e não aceitou avisos de novo. 24/12: o app não sugere convite para essa pessoa, como já era com o pedido de avaliação. */
  const stopped = (c) => !!c?.wa_optout_at && !(c.wa_optin_at && new Date(c.wa_optin_at) > new Date(c.wa_optout_at));
  /** Plano para encher a agenda de hoje (o que resta) e de amanhã. */
  async function fillPlan(waitRows) {
    const ins = await loadInsights();
    const t = today(), days = [t, addDays(t, 1)];
    const busyBy = await Promise.all(days.map((d) => busyOn(d)));
    const windows = days.flatMap((d, i) => freeWindows(d, busyBy[i]));
    if (!windows.length) return { windows, invites: [] };
    const used = new Set();
    const invites = [];
    const add = (w, c, time, svcId, reason, kind) => {
      if (!c?.phone || used.has(c.id || c.phone)) return;
      used.add(c.id || c.phone);
      invites.push({ w, c, time, svcId, reason, kind });
    };
    /** A hora livre mais perto de `quer`, dentro da janela, em que o serviço cabe com quem faz. 24/12: a janela junta a equipe inteira, e o convite prometia três horas de serviço num buraco de meia hora. */
    const vagas = new Map(); // a conta de cada dia e serviço é feita uma vez só, e não uma por cliente
    const cabe = (w, svcId, quer, staffId = null, [p0, p1] = [0, 1440]) => {
      const k = [w.date, svcId, staffId].join(), svc = S.services.find((s) => s.id === svcId && s.active);
      if (!vagas.has(k)) {
        const ids = (svc ? staffFor(svc.id) : svcId ? [] : S.staff.filter((p) => p.active).map((p) => p.id)).filter((id) => !staffId || id === staffId); // serviço desligado não se oferece
        vagas.set(k, freeSlots({ date: w.date, tz: tz(), durationMin: svc ? svc.duration_min : S.biz.slot_minutes, durations: svc ? durMap(svc, ids) : null, bufferMin: svc?.buffer_min, slotMinutes: S.biz.slot_minutes, hours: hoursOn(w.date), busy: busyBy[days.indexOf(w.date)], staffIds: ids, now: new Date(), minNoticeMin: Math.max(60, S.biz.min_notice_minutes || 0) }));
      }
      const l = vagas.get(k).filter((x) => { const at = new Date(x.startsAt).getTime(), m = minOf(x.time); return at >= w.startMs && at < w.endMs && m >= p0 && m < p1; });
      return l.sort((a, b) => Math.abs(minOf(a.time) - quer) - Math.abs(minOf(b.time) - quer))[0]?.time || null;
    };
    // 1) Lista de espera para o dia (ou qualquer dia)
    const PER = { any: [0, 1440], manha: [0, 720], tarde: [720, 1080], noite: [1080, 1440] };
    const semDia = waitRows.filter((x) => !x.day), temHora = (x) => !!ins.stats.get(x.client_id)?.next, fica = await aindaEspera(semDia.filter(temHora)); // quem pediu um dia certo aparece em "Vagou horário"
    for (const wl of semDia.filter((x) => !temHora(x) || fica.includes(x))) {
      const hora = (x) => cabe(x, wl.service_id, 0, wl.staff_id, PER[wl.period]), w = windows.find(hora);
      if (w) add(w, { id: wl.client_id || 'w' + wl.id, name: wl.name, phone: wl.phone }, hora(w), wl.service_id, 'está na lista de espera', 'espera');
    }
    // 2) Quem costuma vir nesse dia da semana e nesse horário (e não tem nada marcado)
    const now = Date.now();
    for (const [cid, x] of ins.stats) {
      const h = x.habit;
      if (!h || x.next || stopped(ins.clients.get(cid))) continue;
      const last = x.last ? new Date(x.last.starts_at).getTime() : 0;
      if (now - last < 10 * 24 * 3600e3) continue; // acabou de vir
      const hora = (win) => weekdayOf(win.date) === h.wd && cabe(win, h.svc, h.min, null, [h.min - 60, h.min + 61]), w = windows.find(hora);
      if (!w) continue;
      add(w, ins.clients.get(cid), hora(w), h.svc, `costuma vir ${WD[h.wd].toLowerCase()} por volta das ${hourWords(h.min)}`, 'costume');
    }
    // 3) Quem passou do tempo de voltar (retorno do último serviço)
    for (const [cid, x] of ins.stats) {
      if (x.next || !x.last || stopped(ins.clients.get(cid))) continue;
      const svc = S.services.find((s) => s.id === x.last.service_id);
      if (!svc?.return_days) continue;
      const days2 = daysBetween(partsOf(x.last.starts_at).date, t);
      if (days2 < svc.return_days) continue;
      const hora = (x) => cabe(x, svc.id, 0), w = windows.find(hora);
      if (w) add(w, ins.clients.get(cid), hora(w), svc.id, `${svc.name} há ${days2} dias (retorno: ${svc.return_days})`, 'retorno');
    }
    return { windows, invites };
  }
  function inviteMsg(inv) {
    const svc = svcName(inv.svcId);
    const link = linkOn() ? `\nSe preferir outro horário, escolha por aqui: ${bookingUrl(S.biz.booking_slug)}` : '';
    return `${hi(inv.c.name)} Vagou um horário ${dayWords(inv.w.date)} às ${inv.time}${svc ? ' para ' + svc : ''}. Quer que eu reserve para você?${link}`;
  }
  const winLabel = (w) => `${dayWords(w.date)} · ${w.start} às ${w.end}${S.staff.filter((p) => p.active).length > 1 ? ' (' + [...w.staff].map(staffName).filter(Boolean).join(', ') + ')' : ''}`;
  function fillCard(plan) {
    if (!plan.windows.length) return '';
    const sent = sentGet('convites');
    const key = (inv) => `${inv.c.id || inv.c.phone}-${inv.w.date}`;
    const open = plan.invites.filter((inv) => !sent.has(key(inv)));
    if (!open.length && !linkOn()) return '';
    return `<section class="card fill-card"><h3>Encher a agenda ${open.length ? `<span class="count">${open.length}</span>` : ''}</h3>
      <p class="hint fill-lead">Horários livres de hoje e amanhã:</p>
      <p class="fill-wins">${plan.windows.slice(0, 4).map((w) => `<span>${esc(winLabel(w))}</span>`).join('')}</p>
      ${open.length ? `<p class="hint">Quem chamar para esses horários:</p>
        ${open.slice(0, 5).map((inv) => `<div class="pend"><div class="pend-info"><b>${esc(clientLabel(inv.c))}</b>
          <small>${esc(inv.reason)}</small><small class="free">Sugestão: ${esc(dayWords(inv.w.date))} às ${esc(inv.time)}${svcName(inv.svcId) ? ' · ' + esc(svcName(inv.svcId)) : ''}</small></div>
          <div class="actions"><a class="btn small primary" target="_blank" rel="noopener" data-invite="${esc(key(inv))}" href="${waLink(inv.c.phone, inviteMsg(inv))}">Convidar</a></div></div>`).join('')}
        ${open.length > 5 ? `<button type="button" class="btn ghost block" id="fillAll">Ver todos (${open.length})</button>` : ''}`
        : '<p class="hint">Ninguém da sua lista combina com esses horários agora.</p>'}
      ${linkOn() ? '<button type="button" class="btn ghost block" id="fillShare">Divulgar os horários livres</button>' : ''}
    </section>`;
  }
  function openFillAll(plan) {
    const sent = sentGet('convites');
    const key = (inv) => `${inv.c.id || inv.c.phone}-${inv.w.date}`;
    const body = plan.windows.map((w) => {
      const invs = plan.invites.filter((inv) => inv.w === w);
      return `<h4>${esc(winLabel(w))}</h4>${invs.length ? invs.map((inv) => { const done = sent.has(key(inv)); return `<div class="pend${done ? ' sent' : ''}"><div class="pend-info"><b>${esc(clientLabel(inv.c))}</b>
        <small>${esc(inv.reason)} · sugestão ${esc(inv.time)}</small></div>
        <div class="actions">${done ? '<span class="chip ok">✓ Convidado</span>' : ''}<a class="btn small ${done ? 'ghost' : 'primary'}" target="_blank" rel="noopener" data-invite="${esc(key(inv))}" href="${waLink(inv.c.phone, inviteMsg(inv))}">${done ? 'De novo' : 'Convidar'}</a></div></div>`; }).join('')
        : '<p class="muted small">Ninguém combina com este horário.</p>'}`;
    }).join('');
    const form = sheet('Encher a agenda', `<p class="hint">Horários livres de hoje e amanhã e quem costuma vir nesses horários.</p>${body}`);
    $$('[data-invite]', form).forEach((a) => { a.addEventListener('click', () => sentAdd('convites', a.dataset.invite)); });
  }
  function fillShareText(plan) {
    const byDay = {};
    plan.windows.forEach((w) => { (byDay[w.date] ||= []).push(`${w.start} às ${w.end}`); });
    const lines = Object.entries(byDay).map(([d, ws]) => `${dayWords(d).replace(/^./, (c) => c.toUpperCase())}: ${ws.join(', ')}`);
    return `Tenho horário livre 👇\n${lines.join('\n')}\nMarque pelo link: ${bookingUrl(S.biz.booking_slug)}`;
  }

  // ------------------------------------------------------------------ Caixa (pagamentos)
  /** Registrar/alterar o que foi recebido de um atendimento. `back` reabre a tela de onde veio (o caixa). */
  /** Sinal pedido e que ainda não caiu. */
  const owesDeposit = (b) => !!b.deposit_cents && !b.paid_at && ['pending', 'confirmed'].includes(b.status);
  /** Em que pé está o sinal, para o dono decidir. */
  const depositState = (b) => (b.deposit_claimed_at ? 'pode já ter pago: veja no banco' : b.deposit_due_at ? (new Date(b.deposit_due_at) > new Date() ? `espera até ${whenLabel(b.deposit_due_at)}` : 'o prazo acabou, vai ficar livre') : 'veja no banco se caiu');
  /** O dono viu o Pix cair: registra o sinal. Quem chama confirma e avisa a pessoa. */
  async function depositPaid(b) {
    must(await sb.from('bookings').update({ paid_cents: b.deposit_cents, paid_method: 'pix', paid_at: new Date().toISOString() }).eq('id', b.id).is('paid_at', null));
  }

  // ---------- Recibo pelo WhatsApp (23/12): mensagem pronta, no WhatsApp de quem está usando o app.
  const diaDe = (iso) => { const d = partsOf(iso).date; return `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`; };
  const receiptEnd = () => `\n\nAgradecemos a preferência! ${S.biz.name}\nEste recibo não é nota fiscal.`;
  function receiptMsg(b) {
    const o = [bkSvc(b) || 'atendimento', staffName(b.staff_id) ? `com ${staffName(b.staff_id)}` : ''].filter(Boolean).join(' '), quando = `${diaDe(b.starts_at)} às ${partsOf(b.starts_at).time}`, forma = (m) => (m === 'vale' ? ' com vale-presente' : m === 'outro' || !PAY[m] ? '' : ` no ${PAY[m] === 'Dinheiro' ? 'dinheiro' : PAY[m] === 'Cartão' ? 'cartão' : 'Pix'}`);
    const nome = firstName(b.client_name || b.clients?.name), falta = owed(b);
    const valor = soSinal(b) ? `Sinal recebido: ${brl(b.paid_cents)}${forma(b.paid_method)}, em ${diaDe(b.paid_at)}${b.price_cents == null ? '' : `\nFalta pagar no dia: ${brl(falta)}`}`
      : b.part1_at ? `Total recebido: ${brl(b.paid_cents)}\n${brl(b.part1_cents)}${forma(b.part1_method)}, em ${diaDe(b.part1_at)}\n${brl(b.paid_cents - b.part1_cents)}${forma(b.paid_method)}, em ${diaDe(b.paid_at)}` : `Valor recebido: ${brl(b.paid_cents)}${forma(b.paid_method)}, em ${diaDe(b.paid_at)}`;
    return `*Recibo*${nome ? ` · ${nome}` : ''}\n${o}, ${quando}\n${valor}${receiptEnd()}`;
  }
  const packReceipt = (c, x) => `*Recibo*${firstName(c.name) ? ` · ${firstName(c.name)}` : ''}\nPacote ${x.name}\nValor recebido: ${brl(x.price_cents)}, em ${diaDe(x.sold_at)}${x.expires_on ? `\nVale até ${x.expires_on.slice(8, 10)}/${x.expires_on.slice(5, 7)}/${x.expires_on.slice(0, 4)}` : ''}${receiptEnd()}`;

  /** O que entrou num período, no formato { ...horário, paid_cents, paid_method } de CADA parte: o sinal conta no dia dele, e o resto no dele. bk = o horário inteiro. */
  async function received(from, to, cols = 'id, paid_cents, paid_method, paid_at, part1_cents, part1_method, part1_at') {
    const q = (col) => allRows(() => sb.from('bookings').select(cols).eq('business_id', S.biz.id).gte(col, from).lt(col, to).order('id'));
    const [a, b] = await Promise.all([q('paid_at'), q('part1_at')]);
    return [...must(b).map((x) => ({ ...x, paid_cents: x.part1_cents, paid_method: x.part1_method, parte: 'sinal', em: x.part1_at, bk: x })),
      ...must(a).map((x) => ({ ...x, paid_cents: x.paid_cents - (x.part1_cents || 0), parte: x.part1_at ? 'resto' : '', em: x.paid_at, bk: x }))].filter((x) => x.paid_method !== 'vale').sort((x, y) => String(x.em).localeCompare(String(y.em))); // o vale-presente entrou no dia em que foi vendido
  }
  // ---------- Vale-presente (25/12). O dinheiro entra na venda; usar não entra de novo. O saldo é conta do banco (usar_vale).
  /** O horário sem a parte paga com vale: para desfazer ou para voltar um cancelado. */
  function semVale(b) {
    const limpo = { part1_cents: null, part1_method: null, part1_at: null, gift_id: null }, nada = { paid_cents: null, paid_method: null, paid_at: null, deposit_cents: null, ...limpo };
    if (b.paid_method === 'vale') return b.part1_at ? { paid_cents: b.part1_cents, paid_method: b.part1_method, paid_at: b.part1_at, ...limpo } : nada;
    if (b.part1_method === 'vale' && b.paid_cents <= b.part1_cents) return nada; // o vale pagou uma parte e o resto foi perdoado: sem o vale, não entrou nada (24/12)
    return b.part1_method === 'vale' ? { paid_cents: b.paid_cents - b.part1_cents, deposit_cents: b.paid_cents - b.part1_cents, ...limpo } : {}; // o dinheiro que ficou vale como sinal: o app volta a cobrar o resto
  }
  function paidByGift(b, back) {
    const usado = b.paid_cents - (b.part1_cents || 0), form = sheet('Pagamento', `<p class="pay-who"><b>${esc(bookingName(b))}</b><small>${esc(bkSvc(b))} · ${esc(whenLabel(b.starts_at))}</small></p>
      <div class="com-row"><span><b>Vale-presente</b><small>${esc(whenLabel(b.paid_at))}</small></span><b>${esc(money(usado))}</b></div>${b.part1_at ? `<div class="com-row"><span><b>${esc(payName(b.part1_method))}</b><small>${esc(whenLabel(b.part1_at))}</small></span><b>${esc(money(b.part1_cents))}</b></div>` : ''}
      <p class="hint">Desfazer devolve o saldo para o vale.</p><button type="button" class="btn ghost block" id="unGift">Desfazer o vale</button>`);
    $('#unGift', form).onclick = (e) => busy(e.currentTarget, async () => { if (!confirm(`Devolver ${money(usado)} para o vale?`)) return; await savePay(b, semVale(b)); toast('O saldo voltou para o vale.', 'ok'); go(S.tab, { quiet: true, keepScroll: true }); if (back) await saved(back); else closeSheet(); });
  }
  function useGift(b, { justDone, back, caixa }) {
    const form = sheet('Usar vale-presente', `<p class="pay-who"><b>${esc(bookingName(b))}</b><small>${esc(bkSvc(b))} · ${esc(brl(owed(b)))}</small></p>
      <label>Código do vale<input name="codigo" maxlength="12" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Ex.: K7P4XQ" required></label><div id="giftInfo"></div>`, { submitText: 'Conferir', onSubmit: async (f) => {
      const p_codigo = String(f.get('codigo')), chama = async (p_ver) => { const r = await sb.rpc('usar_vale', { p_horario: b.id, p_codigo, p_ver }); if (r.error) throw new Error(r.error.message); return r.data; }, box = $('#giftInfo', form), botao = $('[type=submit]', form);
      if (form._visto !== p_codigo) {
        const v = await chama(true), venceu = v.vence && v.vence < today(); form._visto = p_codigo;
        box.innerHTML = `<div class="banner ${venceu ? 'warn' : ''}"><b>Vale de ${esc(money(v.valor))}</b>${v.para ? ` para ${esc(v.para)}` : ''}${v.de ? `, de ${esc(v.de)}` : ''}.<br>Saldo: ${esc(money(v.saldo))}. Vai usar ${esc(money(v.usa))}${v.falta ? ` e ainda falta receber ${esc(money(v.falta))}` : v.sobra ? ` e sobra ${esc(money(v.sobra))} no vale` : ''}.${venceu ? `<br>Venceu em ${esc(dmy(v.vence))}. Quem decide se aceita é você.` : ''}</div>`;
        botao.textContent = `Usar ${money(v.usa)}`; return false;
      }
      const le = async () => must(await sb.from('bookings').select(BOOK_SEL).eq('id', b.id).single());
      const v = await chama(false).catch(async (e) => { // a resposta pode ter se perdido: o segundo toque dizia "Esse vale já foi todo usado", e a pessoa pagava de novo o que o vale já tinha pago (23/12)
        const x = await le(); if (x.paid_method !== 'vale') throw e; return { usa: x.paid_cents - (x.part1_cents || 0), falta: Math.max(0, x.price_cents - x.paid_cents) };
      });
      toast(`Vale usado: ${money(v.usa)} ✅${v.falta ? ` · falta receber ${money(v.falta)}` : ''}`, v.falta ? 'warn' : 'ok'); go(S.tab, { quiet: true, keepScroll: true });
      if (v.falta && (justDone || attended(b))) { await saved(async () => openPayment(await le(), { back, justDone, caixa })); return false; }
      if (back) { await saved(back); return false; }
    } });
    form.codigo.oninput = () => { form._visto = ''; $('#giftInfo', form).innerHTML = ''; $('[type=submit]', form).textContent = 'Conferir'; };
  }

  /** Grava o pagamento só se ele ainda é o que estava na tela: outra pessoa pode ter recebido enquanto a janela ficou aberta, e a segunda gravação apagava a primeira (23/12).
   *  Também vale se já é o que esta janela gravou: a resposta se perdeu no caminho e a pessoa tocou de novo. */
  async function savePay(b, muda) {
    // era = o que precisa estar gravado para valer. Na segunda tentativa, tem que ser igualzinho ao que esta janela gravou: só pela hora, duas pessoas que anotavam "entrou no dia" tinham a mesma, e a segunda apagava a primeira (24/12).
    const grava = async (era) => must(await Object.entries(era).reduce((q, [k, v]) => (v == null ? q.is(k, null) : q.eq(k, v)), sb.from('bookings').update(muda).eq('id', b.id)).select('id')).length;
    if (await grava({ paid_at: b.paid_at, package_id: b.package_id }) || await grava({ paid_at: muda.paid_at, paid_cents: muda.paid_cents, paid_method: muda.paid_method })) return;
    go(S.tab, { quiet: true, keepScroll: true }); throw new Error('Esse horário acabou de ser alterado. Feche e abra de novo.');
  }
  /** falta = a pessoa está pagando o resto antes de começar. Depois que começa, o que entra é sempre o resto (23/12: até o fim do atendimento, os R$ 70 apagavam o sinal e iam para o dia dele). */
  function openPayment(b, { justDone = false, back = null, falta = false, caixa = '' } = {}) {
    const last = store.get('payMethod'), comecou = attended(b) || (b.status === 'confirmed' && new Date(b.starts_at) < new Date());
    const resto = soSinal(b) && (falta || comecou); // com preço "sob consulta", quanto falta só o dono sabe
    // Anotando depois do dia: só o dono sabe se o dinheiro entrou naquele dia ou agora. Antes ia para o caixa de hoje sem avisar (23/12). caixa = o dia do caixa de onde veio.
    const dia = partsOf(b.starts_at).date, outroDia = dia < today() && (!b.paid_at || resto); let agora = ''; // a hora do primeiro toque vale para todas as tentativas
    if (b.paid_at && b.paid_method === 'vale' && !resto) return paidByGift(b, back);
    const sel = (!resto && b.paid_method) || (PAY[last] ? last : 'pix');
    const cedo = !b.paid_at && !comecou; // sinal que caiu antes do dia: com o preço cheio já escrito, um toque dava o serviço como todo pago (23/12)
    const val = resto ? (b.price_cents == null ? null : Math.max(0, b.price_cents - b.paid_cents)) : b.paid_at ? b.paid_cents - (b.part1_cents || 0) : cedo ? b.deposit_cents ?? null : b.price_cents;
    const what = [bkSvc(b), staffName(b.staff_id)].filter(Boolean).join(' · ');
    const form = sheet(justDone ? 'Atendimento feito ✓' : b.paid_at ? 'Pagamento' : cedo ? 'Registrar sinal' : 'Receber pagamento', `
      <p class="pay-who"><b>${esc(bookingName(b))}</b><small>${esc(what)}${what ? ' · ' : ''}${esc(whenLabel(b.starts_at))}</small></p>
      <label>${resto ? 'Quanto você recebeu agora?' : b.part1_at ? 'Valor do resto' : justDone ? 'Quanto você recebeu?' : cedo ? 'Quanto entrou?' : 'Valor recebido'}<span class="money-big"><span>R$</span><input name="value" inputmode="decimal" autocomplete="off" maxlength="12" value="${esc(centsIn(val))}" placeholder="0,00"></span></label>
      <div class="pay-opts" role="radiogroup" aria-label="Como pagou">${Object.entries(PAY).map(([k, t]) =>
        `<label><input type="radio" name="method" value="${k}" ${k === sel ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div>
      ${outroDia ? `<p class="hint">Em que dia esse dinheiro entrou?</p><div class="pay-opts two" role="radiogroup" aria-label="Em que dia esse dinheiro entrou?">${[['dia', relDay(dia).replace(/^./, (c) => c.toUpperCase())], ['hoje', 'Hoje']].map(([k, t]) =>
        `<label><input type="radio" name="quando" value="${k}" ${k === 'dia' && caixa === dia ? 'checked' : ''}><span>${esc(t)}</span></label>`).join('')}</div>` : ''}
      ${resto ? `<p class="hint">O sinal de ${esc(money(b.paid_cents))} já está registrado. Escreva só o que entrou agora, sem ele.</p>${justDone ? '<button type="button" class="btn ghost block" id="payLater">Receber depois</button>' : '<button type="button" class="btn ghost block" id="unpay">Desfazer o sinal</button>'}` : b.paid_at ? `<p class="hint">${+new Date(b.paid_at) === +new Date(b.starts_at) ? `Entrou ${esc(relDay(dia))}` : `Registrado ${esc(whenLabel(b.paid_at))}`}.${b.part1_at ? ` Antes disso entrou o sinal de ${esc(money(b.part1_cents))} (${esc(payName(b.part1_method))}).` : ''}</p><button type="button" class="btn ghost block" id="unpay">${b.part1_at ? 'Desfazer só o resto' : 'Desfazer pagamento'}</button>${b.clients?.phone && b.paid_cents > 0 ? `<a class="btn ghost block" target="_blank" rel="noopener" href="${waLink(b.clients.phone, receiptMsg(b))}">Mandar recibo pelo WhatsApp</a>` : ''}`
        : justDone ? '<button type="button" class="btn ghost block" id="payLater">Receber depois</button>' : ''}
      ${(!b.paid_at || (resto && b.paid_method !== 'vale')) && !b.package_id && b.price_cents ? '<p><button type="button" class="link-btn" id="useGift">Usar vale-presente</button></p>' : ''}`,
    { submitText: b.paid_at && !resto ? 'Salvar' : 'Recebido', onSubmit: async (f) => {
      const cents = parseMoney(f.get('value'));
      if (cents == null) throw new Error('Escreva o valor recebido (ex.: 50 ou 49,90).');
      const quando = f.get('quando'); if (outroDia && !quando) throw new Error(`Escolha em que dia o dinheiro entrou: ${relDay(dia)} ou hoje.`);
      if (resto && !comecou && cents < owed(b) && !confirm(`Ainda ficam faltando ${money(owed(b) - cents)}, e o app não vai mais cobrar. Dar o horário por pago?`)) return false;
      const method = PAY[f.get('method')] ? String(f.get('method')) : 'pix';
      // O resto vira uma segunda parte: o sinal continua no dia e na forma em que entrou.
      const partes = resto && b.paid_cents > 0 ? { part1_cents: b.paid_cents, part1_method: b.paid_method || 'pix', part1_at: b.paid_at } : {}, antes = resto ? b.paid_cents : b.part1_cents || 0;
      // 29/12: o sinal de R$ 50 nunca foi pago e, no dia, a pessoa pagou R$ 50 com desconto: o app lia como sinal e cobrava o resto. O mesmo valor quer dizer duas coisas, e só o dono sabe qual.
      const quitou = !resto && !b.paid_at && comecou && cents === b.deposit_cents && b.price_cents > cents && confirm(`Entraram ${money(cents)} de ${money(b.price_cents)}, o mesmo valor do sinal. Está tudo pago, com desconto?\n\nSe ainda falta receber o resto, toque em Cancelar.`);
      agora ||= new Date().toISOString();
      await savePay(b, { ...(quitou ? { deposit_cents: null, deposit_due_at: null } : {}), paid_cents: antes + cents, paid_method: method, paid_at: (!resto && b.paid_at) || (quando === 'dia' ? b.starts_at : agora), ...partes });
      store.set('payMethod', method);
      toast(`Recebido ${money(cents)} · ${PAY[method]}${outroDia ? `, no caixa de ${quando === 'dia' ? relDay(dia) : 'hoje'}` : ''} ✅`, 'ok');
      go(S.tab, { quiet: true, keepScroll: true });
      if (back) { await saved(back); return false; }
    } });
    $('#unpay', form)?.addEventListener('click', (e) => busy(e.currentTarget, async () => {
      if (!confirm('Desfazer este pagamento?')) return;
      await savePay(b, b.paid_method === 'vale' ? semVale(b) : b.part1_at ? { paid_cents: b.part1_cents, paid_method: b.part1_method, paid_at: b.part1_at, part1_cents: null, part1_method: null, part1_at: null } : { paid_cents: null, paid_method: null, paid_at: null });
      toast('Pagamento desfeito.', 'ok');
      go(S.tab, { quiet: true, keepScroll: true });
      if (back) await saved(back); else closeSheet();
    }));
    $('#useGift', form)?.addEventListener('click', () => useGift(b, { justDone, back, caixa }));
    $('#payLater', form)?.addEventListener('click', () => { toast('Ok, fica em "A receber" no caixa do dia.'); closeSheet(); });
  }

  /** Pedir sinal por Pix: gera o "copia e cola" com o valor e abre o WhatsApp com a mensagem pronta. */
  function openDeposit(b) {
    const phone = b.clients?.phone;
    if (!S.biz.pix_key && !isOwner()) return toast('Falta a chave Pix do negócio. Quem criou a conta cadastra em Ajustes › Dados do negócio.', 'warn');
    if (!S.biz.pix_key) {
      const form = sheet('Pedir sinal por Pix', `<p>Para pedir sinal, cadastre a sua chave Pix uma vez só.</p>
        <p class="hint">O código Pix é gerado aqui no app e o dinheiro cai direto na sua conta. O Entre não recebe esse dinheiro e não cobra taxa sobre ele.</p>
        <button type="button" class="btn primary block" id="toPix">Cadastrar chave Pix</button>`);
      $('#toPix', form).onclick = () => { closeSheet(); go('ajustes', { open: 'negocio' }); };
      return;
    }
    const price = b.price_cents || 0;
    const def = b.deposit_cents || (price ? Math.min(price, Math.max(1000, Math.round((price * 0.3) / 500) * 500)) : 2000); // o que já foi pedido; senão ~30%, arredondado de R$ 5 em R$ 5, sem passar do preço (serviço de R$ 8 vinha com sinal de R$ 10)
    const p = partsOf(b.starts_at), v = b.status === 'pending' && b.deposit_due_at && !b.deposit_claimed_at && new Date(b.deposit_due_at) > new Date() ? partsOf(b.deposit_due_at) : null; // passou do prazo, o horário fica livre sozinho: a mensagem precisa dizer até quando
    const msgFor = (cents) => {
      const code = pixCode({ key: S.biz.pix_key, name: S.biz.name, city: S.biz.pix_city || 'BRASIL', cents });
      return {
        code,
        text: `${hi(toWhom(b))} ${b.status === 'confirmed' ? 'Sobre' : 'Para segurar'} o ${whose(b)} ${dayWords(p.date)} às ${p.time}${bkSvc(b) ? ' (' + bkSvc(b) + ')' : ''}${b.status === 'confirmed' ? ', que já está confirmado:' : ','} pedimos um sinal de ${money(cents)} pelo Pix${v ? ` até ${dayWords(v.date)} às ${v.time}` : ''}. `
          + `É só copiar o código abaixo e colar no app do seu banco, em "Pix copia e cola". O valor entra como parte do pagamento.\n\n${code}`,
      };
    };
    const form = sheet('Pedir sinal por Pix', `
      <p class="pay-who"><b>${esc(bookingName(b))}</b><small>${esc(bkSvc(b))} · ${esc(whenLabel(b.starts_at))}${price ? ' · ' + esc(brl(price)) : ''}</small></p>
      <label>Valor do sinal<span class="money-big"><span>R$</span><input name="value" inputmode="decimal" autocomplete="off" maxlength="10" value="${esc(centsIn(def))}"></span></label>
      <p class="hint">O Pix vai para a sua chave (${esc(S.biz.pix_key)}). Quando cair na conta, abra o agendamento e toque em "${b.status === 'pending' ? 'O sinal caiu: confirmar e avisar' : 'Registrar sinal recebido'}".</p>
      <p class="hint">${b.deposit_cents ? 'O link da pessoa já mostra este pedido.' : 'Ao mandar ou copiar, o pedido aparece também no link da pessoa.'}</p>
      <a class="btn primary block" id="depWa" target="_blank" rel="noopener">Mandar pelo WhatsApp</a>
      <button type="button" class="btn ghost block" id="depCopy">Copiar só o código Pix</button>
      ${b.deposit_cents ? '<button type="button" class="btn ghost block" id="depOff">Não pedir mais o sinal</button>' : ''}`);
    const upd = () => {
      const cents = parseMoney(form.elements.value.value) || 0;
      const m = msgFor(cents);
      $('#depWa', form).href = waLink(phone, m.text);
      $('#depWa', form).classList.toggle('disabled', !cents);
      form._code = m.code;
    };
    form.elements.value.oninput = upd;
    upd();
    // O valor pedido fica no horário: é o que o link e a secretária dizem e o que "O sinal caiu" registra. Antes a mensagem saía com R$ 30, e o app registrava os R$ 50 do link (23/12).
    const pediu = () => {
      const cents = parseMoney(form.elements.value.value);
      if (cents > 0 && cents !== b.deposit_cents) sb.from('bookings').update({ deposit_cents: cents }).eq('id', b.id).is('paid_at', null).then(({ error }) => {
        if (error) return toast(`O valor do sinal não ficou guardado no horário. ${friendly(error)}`, 'bad');
        b.deposit_cents = cents; go(S.tab, { quiet: true, keepScroll: true });
      });
    };
    $('#depWa', form).addEventListener('click', (e) => { if (parseMoney(form.elements.value.value) > 0) return pediu(); e.preventDefault(); toast('Escreva o valor do sinal.', 'bad'); });
    // Pediu e desistiu (24/12): sem isto o link da pessoa continua dizendo "Falta o sinal", e o prazo pode liberar um horário que o dono quer manter.
    $('#depOff', form)?.addEventListener('click', (e) => busy(e.currentTarget, async () => {
      // A pessoa pode ter tocado em "Já paguei" com esta janela aberta: lê de novo antes de perguntar.
      const { data: x } = await sb.from('bookings').select('deposit_claimed_at').eq('id', b.id).maybeSingle().then((r) => r, () => ({})), avisou = x ? x.deposit_claimed_at : b.deposit_claimed_at;
      if (!confirm(avisou ? `${toWhom(b) || 'A pessoa'} avisou que já pagou este sinal. Confira no seu banco antes: se caiu, volte e registre. Mesmo assim, não pedir mais o sinal?` : 'Não pedir mais o sinal deste horário? Ele some também do link da pessoa.')) return;
      const nada = { deposit_cents: null, deposit_due_at: null, deposit_claimed_at: null }; must(await sb.from('bookings').update(nada).eq('id', b.id).is('paid_at', null));
      Object.assign(b, nada); toast('Este horário não pede mais sinal.', 'ok'); closeSheet(); go(S.tab, { quiet: true, keepScroll: true });
    }));
    $('#depCopy', form).onclick = async () => {
      pediu();
      try { await navigator.clipboard.writeText(form._code); toast('Código Pix copiado ✅', 'ok'); } catch { prompt('Copie o código Pix:', form._code); }
    };
  }

  // ---------- Fechar o caixa (24/12): contar a gaveta e ver se bate com o que o app registrou em dinheiro.
  /** Fechamentos até esse dia, do mais novo para o mais antigo. null = a tabela ainda não existe ou falhou. */
  async function closings(date) {
    if (!isOwner()) return null;
    const { data, error } = await sb.from('cash_closings').select('*').eq('business_id', S.biz.id).lte('day', date).order('day', { ascending: false }).limit(16);
    if (error) { console.warn('fechamentos indisponíveis', error); return null; }
    return data;
  }
  /** Quanto sobrou (+) ou faltou (−) na gaveta. */
  const cashDiff = (x) => x.counted_cents - (x.start_cents + x.in_cents - x.out_cents);
  const diffTxt = (d) => (d === 0 ? 'Bateu certinho ✓' : d > 0 ? `Sobrou ${money(d)}` : `Faltou ${money(-d)}`);
  /** Comissão paga em dinheiro nesse dia, que sai da gaveta: { todas, novas }. novas = o que mudou depois de o caixa ser fechado; negativo quando uma foi desfeita
   *  (23/12: corrigir de 200 para 150 tirava 350). Fechamento antigo não guardou a comissão (com_cents): nele vale a hora em que cada uma foi anotada. */
  async function cashPaidOut(date, feito) {
    const l = must(await sb.from('commission_payments').select('cents, created_at').eq('business_id', S.biz.id).eq('paid_on', date).eq('method', 'dinheiro'));
    return { todas: sumCents(l), novas: !feito ? 0 : feito.com_cents != null ? sumCents(l) - feito.com_cents : sumCents(l.filter((x) => new Date(x.created_at) > new Date(feito.closed_at))) };
  }
  async function closeCash(date, dinheiro, l, depois) {
    const feito = l.find((x) => x.day === date), antes = l.find((x) => x.day < date), dia = date === today() ? 'hoje' : dayLabel(date);
    const { todas, novas } = await cashPaidOut(date, feito), pagas = feito ? novas : todas; // refazendo: soma só o que a comissão mudou depois do fechamento, que o valor guardado não tem
    const ini = feito ? feito.start_cents : antes?.left_cents || 0, saiu = feito ? Math.max(0, feito.out_cents + novas) : todas;
    const campo = (n, t, v, dica = '') => `<label>${t}<input name="${n}" inputmode="decimal" autocomplete="off" maxlength="12" value="${esc(v == null ? '' : centsIn(v))}" placeholder="0,00">${dica ? `<small class="muted">${esc(dica)}</small>` : ''}</label>`;
    const form = sheet(`Fechar o caixa de ${dia}`, `
      ${campo('ini', 'Já estava na gaveta (R$)', ini, !feito && antes?.left_cents ? `O que ficou ${relDay(antes.day)}.` : '')}
      <div class="com-row"><span><b>Entrou em dinheiro</b><small>pela conta do app</small></span><b>${esc(money(dinheiro))}</b></div>
      ${campo('saiu', 'Tirou da gaveta (R$)', saiu || null, pagas > 0 ? `Já pus a comissão paga em dinheiro${feito ? ' depois do fechamento' : ''}.` : pagas < 0 ? `Já descontei ${money(-pagas)} de comissão desfeita depois do fechamento.` : 'Compras, comissão, depósito no banco.')}
      ${campo('contou', 'Quanto tem na gaveta agora? (R$)', feito?.counted_cents)}
      <p class="banner" id="caixaConta" role="status"></p>
      ${campo('fica', 'Vai ficar de troco para o próximo dia (R$)', feito ? feito.left_cents : ini || null)}
      <label>Observação <span class="muted small">(opcional)</span><input name="nota" maxlength="200" value="${esc(feito?.note || '')}"></label>
      ${l.some((x) => x.day !== date) ? `<details class="own"><summary>Fechamentos anteriores</summary>${l.filter((x) => x.day !== date).map((x) => { const d = cashDiff(x); return `<div class="com-row"><span><b>${esc(dayLabel(x.day))}</b><small>tinha ${esc(money(x.counted_cents))}${x.note ? ` · ${esc(x.note)}` : ''}</small></span><b class="${d < 0 ? 'neg' : ''}">${esc(diffTxt(d))}</b></div>`; }).join('')}</details>` : ''}`,
    { submitText: feito ? 'Guardar de novo' : 'Fechar o caixa', onSubmit: async () => {
      const x = conta(); if (x.erro) throw new Error(x.erro);
      if (x.counted_cents == null) throw new Error('Conte o dinheiro da gaveta e escreva quanto tem.');
      if (x.left_cents > x.counted_cents) throw new Error('O troco não pode ser maior do que o que tem na gaveta.');
      delete x.erro;
      const linha = { business_id: S.biz.id, day: date, ...x, note: form.nota.value.trim(), closed_at: new Date().toISOString() }, guarda = (l) => sb.from('cash_closings').upsert(l, { onConflict: 'business_id,day' });
      const r = await guarda({ ...linha, com_cents: todas }); must(semTabela(r.error) ? await guarda(linha) : r); // banco ainda sem com_cents: fecha como antes
      toast(`Caixa fechado. ${diffTxt(cashDiff(x))}`, cashDiff(x) < 0 ? 'warn' : 'ok'); await saved(depois); return false;
    } });
    const conta = () => {
      const le = (n) => parseMoney(form[n].value);
      for (const n of ['ini', 'saiu', 'contou', 'fica']) if (form[n].value.trim() && le(n) == null) return { erro: 'Confira os valores, por exemplo 80 ou 80,50.' };
      return { start_cents: le('ini') || 0, in_cents: dinheiro, out_cents: le('saiu') || 0, counted_cents: le('contou'), left_cents: le('fica') || 0 };
    };
    let mexeu = !!feito; form.fica.oninput = () => { mexeu = true; };
    const mostra = () => {
      if (!mexeu && ini) form.fica.value = centsIn(Math.min(ini, parseMoney(form.contou.value) ?? ini)); // o troco de sempre, sem passar do que tem
      const x = conta(), el = $('#caixaConta', form), deve = x.erro ? 0 : x.start_cents + x.in_cents - x.out_cents, d = x.counted_cents == null || x.erro ? null : cashDiff(x);
      el.textContent = x.erro || (deve < 0 ? 'Saiu mais do que tinha. Confira os valores.' : `Deveria ter ${money(deve)}.${d == null ? '' : ` ${diffTxt(d)}`}`); el.classList.toggle('warn', !!x.erro || deve < 0 || d < 0);
    };
    ['ini', 'saiu', 'contou'].forEach((n) => { form[n].oninput = mostra; }); mostra();
  }

  /** Caixa de um dia: o que entrou (por forma de pagamento) e o que ainda falta receber. */
  async function openCash(date = today()) {
    const from = dayStartIso(date), to = dayStartIso(addDays(date, 1));
    const [fech, avulsas, vendidos, paid, dayRes] = await Promise.all([
      closings(date),
      soldItems(from, to),
      soldPackages(from, to),
      received(from, to, BOOK_SEL),
      sb.from('bookings').select(BOOK_SEL).eq('business_id', S.biz.id).in('status', ['pending', 'confirmed', 'done'])
        .gte('starts_at', from).lt('starts_at', to).order('starts_at'),
    ]);
    const dayRows = must(dayRes);
    const now = Date.now();
    const toGet = dayRows.filter((b) => attended(b, now) && unpaid(b));
    const coming = dayRows.filter((b) => !attended(b, now) && unpaid(b));
    const entrou = [...paid, ...vendidos, ...avulsas], total = entrou.reduce((s, b) => s + (b.paid_cents || 0), 0);
    const byM = Object.keys(PAY).map((k) => [k, entrou.filter((b) => b.paid_method === k).reduce((s, b) => s + (b.paid_cents || 0), 0)]).filter(([, v]) => v);
    const toGetSum = toGet.reduce((s, b) => s + owed(b), 0);
    const dinheiro = byM.find(([k]) => k === 'dinheiro')?.[1] || 0, fechado = fech?.find((x) => x.day === date);
    const comingSum = coming.reduce((s, b) => s + owed(b), 0), saiuDepois = fechado ? (await cashPaidOut(date, fechado)).novas : 0;
    const isToday = date === today();
    [...dayRows, ...paid.map((x) => x.bk)].forEach((b) => S.bk.set(b.id, b));
    const line = (b, btn) => `<div class="pend"><button type="button" class="pend-info" data-pay="${b.id}"><b>${esc(bookingName(b))}</b>
        <small>${esc([partsOf(b.starts_at).time, bkSvc(b), staffName(b.staff_id)].filter(Boolean).join(' · '))}</small></button>
        ${btn}</div>`;
    const body = `<div class="rep-nav">
        <button type="button" class="icon-btn" data-cash="${addDays(date, -1)}" aria-label="Dia anterior">‹</button>
        <b>${isToday ? 'Hoje' : esc(dayLabel(date))}</b>
        <button type="button" class="icon-btn" data-cash="${addDays(date, 1)}" aria-label="Próximo dia" ${isToday ? 'disabled style="visibility:hidden"' : ''}>›</button>
      </div>
      <div class="rep-tiles">
        <div class="big"><small>Recebido</small><b>${esc(money(total))}</b>
          <small>${byM.length ? byM.map(([k, v]) => `${PAY[k]} ${esc(money(v))}`).join(' · ') : 'nada registrado ainda'}</small></div>
        <div><b>${esc(money(toGetSum))}</b><small>a receber (${toGet.length} atendido${toGet.length === 1 ? '' : 's'})</small></div>
        <div><b>${esc(money(comingSum))}</b><small>${isToday ? 'ainda na agenda hoje' : 'não atendido'}</small></div>
      </div>
      ${toGet.length ? `<h4>A receber</h4>${toGet.map((b) => line(b, `<div class="actions"><b class="amt">${esc(brl(soSinal(b) && b.price_cents != null ? owed(b) : b.price_cents))}</b><button type="button" class="btn small primary" data-pay="${b.id}">Receber</button></div>`)).join('')}` : ''}
      ${paid.length ? `<h4>Recebido</h4>${paid.map((b) => line(b, `<div class="actions"><span class="paid amt">${b.parte ? `${b.parte} ` : ''}${esc(money(b.paid_cents))} · ${esc(PAY[b.paid_method] || '')}</span></div>`)).join('')}` : ''}
      ${vendidos.length ? `<h4>${vendidos.every((x) => x.vale) ? 'Vales-presente vendidos' : vendidos.some((x) => x.vale) ? 'Pacotes e vales vendidos' : 'Pacotes vendidos'}</h4>${vendidos.map((x) => `<div class="pend"><div class="pend-info"><b>${esc(clientLabel(x.clients))}</b><small>${esc(x.name)}</small></div><div class="actions"><span class="paid amt">${esc(money(x.paid_cents))} · ${esc(PAY[x.paid_method] || '')}</span></div></div>`).join('')}` : ''}
      ${avulsas.length ? `<h4>Vendas avulsas</h4>${avulsas.map((x) => `<div class="com-row"><span><b>${esc(x.what)}</b><small>${esc([x.kind === 'gorjeta' ? `para ${staffName(x.staff_id)}` : '', PAY[x.method]].filter(Boolean).join(' · '))}</small></span><b>${esc(money(x.cents))}</b><button type="button" class="icon-btn" data-sx="${x.id}" aria-label="Remover ${esc(x.what)}">✕</button></div>`).join('')}` : ''}
      ${!toGet.length && !entrou.length ? '<p class="muted">Nenhum pagamento neste dia.</p>' : ''}
      <button type="button" class="btn ghost block" id="addSale">+ Venda avulsa (produto ou gorjeta)</button>
      ${fechado ? `<div class="banner ${cashDiff(fechado) < 0 ? 'warn' : ''}"><b>Caixa fechado ${partsOf(fechado.closed_at).date === date ? `às ${partsOf(fechado.closed_at).time}` : relDay(partsOf(fechado.closed_at).date)}.</b> ${esc(diffTxt(cashDiff(fechado)))}${fechado.note ? ` · ${esc(fechado.note)}` : ''}
        ${dinheiro !== fechado.in_cents ? `<br>Depois disso, o dinheiro do dia mudou de ${esc(money(fechado.in_cents))} para ${esc(money(dinheiro))}. Feche de novo.` : ''}${saiuDepois ? `<br>Depois disso, ${saiuDepois > 0 ? `saiu ${esc(money(saiuDepois))} de comissão em dinheiro` : `a comissão em dinheiro diminuiu ${esc(money(-saiuDepois))}`}. Feche de novo.` : ''}</div>` : ''}
      ${fech ? `<button type="button" class="btn ghost block" id="closeDay">${fechado ? 'Refazer o fechamento' : 'Fechar o caixa'}</button>` : ''}
      <p class="hint">Para registrar: toque no atendimento › "Receber pagamento". Quando você marca "Atendimento feito", o app já pergunta quanto recebeu.</p>`;
    const form = sheet('Caixa do dia', body);
    const reopen = () => openCash(date); // quem grava chama com saved()
    $('#closeDay', form)?.addEventListener('click', (e) => busy(e.currentTarget, () => closeCash(date, dinheiro, fech, reopen)));
    $('#addSale', form).onclick = (e) => busy(e.currentTarget, () => newSale(date, reopen));
    $$('[data-sx]', form).forEach((b) => { b.onclick = () => { const x = avulsas.find((y) => y.id === b.dataset.sx); if (confirm(`Remover "${x.what}" (${money(x.cents)}) do caixa?`)) busy(b, async () => { must(await sb.from('sales').delete().eq('id', x.id)); toast('Venda removida.', 'ok'); if (S.tab === 'inicio') go('inicio', { quiet: true, keepScroll: true }); await saved(reopen); }); }; });
    $$('[data-pay]', form).forEach((el) => { el.onclick = () => openPayment(S.bk.get(el.dataset.pay), { back: reopen, caixa: date }); });
    $$('[data-cash]', form).forEach((el) => { el.onclick = () => { el.disabled = true; openCash(el.dataset.cash).catch(fatal).finally(() => { el.disabled = false; }); }; });
  }

  // ------------------------------------------------------------------ Início
  function checklist() {
    const act = S.services.filter((s) => s.active);
    const activeStaff = S.staff.filter((p) => p.active);
    return [
      [act.length > 0, 'Ativar seus serviços com preço e duração', 'servicos'],
      [activeStaff.length > 0, 'Cadastrar quem atende (pode ser só você)', 'equipe'],
      [act.length > 0 && act.every((s) => S.links.some((l) => l.service_id === s.id && activeStaff.some((p) => p.id === l.staff_id))), 'Dizer quem faz cada serviço', 'servicos'],
      [S.hours.length > 0, 'Definir os horários de funcionamento', 'horarios'],
      [!!S.biz.owner_whatsapp, 'Informar seu WhatsApp para receber avisos', 'negocio'],
      [!!S.biz.wa_phone_number_id, 'Conectar o WhatsApp do negócio', 'whatsapp'],
    ];
  }

  // ---- Começo guiado: os passos que faltam depois das perguntas, na ordem, cada um numa janela só. Só para negócio criado a partir de GUIA_DE e ainda sem WhatsApp conectado.
  const GUIA_DE = '2026-12-28'; // o dia em que isto foi ao ar
  const GUIA_VERBO = { servicos: 'Pôr o preço', horarios: 'Escolher os horários', link: 'Ligar o meu link', teste: 'Ver a secretária responder', whatsapp: 'Pedir para conectar' };
  function guiaPassos() {
    const b = S.biz; if (!isOwner() || b.wa_phone_number_id || String(b.created_at || '') < GUIA_DE) return null;
    const act = S.services.filter((s) => s.active), com = act.filter((s) => s.price_cents != null), l = [
      ['servicos', 'Um serviço com preço', com.length > 0, com.length ? `${com[0].name}, ${com[0].price_cents ? money(com[0].price_cents) : 'grátis'}${act.length > 1 ? ` e mais ${act.length - 1}` : ''}` : 'A secretária só fala o que você cadastrar'],
      ['horarios', 'Seus horários', S.hours.length > 0, S.hours.length ? horasTxt(S.hours.map((h) => [h.weekday, h.opens, h.closes])) : 'Quando você atende'],
      ['link', 'Link para os clientes marcarem', linkOn(), linkOn() ? 'Ligado' : 'Já fica pronto. É só ligar'],
      ['teste', 'Ver a secretária responder', store.get('testou.' + b.id) === '1', 'Uma amostra com os seus preços'],
      ['whatsapp', 'Pedir para conectar o WhatsApp', !!b.wa_ask, b.wa_ask ? `Pedido enviado em ${billDm(b.wa_ask.at)}` : 'Num número só para ela. Pode ser um chip novo'],
    ];
    return l.every((x) => x[2]) ? null : l;
  }
  function guiaHtml(l) {
    const falta = l.filter((x) => !x[2]).length, prox = l.find((x) => !x[2]);
    return `<section class="card setup-banner" id="guia"><b class="sb-title">${falta === 1 ? 'Falta 1 passo' : `Faltam ${falta} passos`}</b>
      <span class="sb-sub">No fim, a equipe Entre chama você para ligar a secretária.</span>
      <div class="progress"><i style="width:${Math.round(((l.length - falta) / l.length) * 100)}%"></i></div>
      <button type="button" class="btn primary block" id="guiaGo" data-guia="${prox[0]}">${GUIA_VERBO[prox[0]]}</button>
      ${l.map(([k, t, ok, sub], i) => `<button type="button" class="check ${ok ? 'ok' : ''} ${k === prox[0] ? 'agora' : ''}" data-guia-ir="${k}"><i>${ok ? '✓' : i + 1}</i><span>${esc(t)}<small>${esc(sub)}</small></span><b>›</b></button>`).join('')}</section>`;
  }
  /** Abre o passo. Serviço e link têm janela própria; horário e WhatsApp usam as telas que já existem em Ajustes. */
  function guiaAbre(k, feito) {
    if (k === 'horarios' || k === 'whatsapp' || (feito && k !== 'teste')) { setTimeout(closeSheet, 350); return go('ajustes', { open: k }); } // fecha um instante depois: num toque duplo, o segundo caía na barra de baixo
    return { servicos: guiaServicos, link: guiaLink, teste: guiaTeste }[k]();
  }
  const guiaSegue = () => { const prox = guiaPassos()?.find((x) => !x[2]); if (prox?.[0] !== 'whatsapp') go('inicio', { quiet: true }); if (prox) guiaAbre(prox[0]); else closeSheet(); };
  function guiaServicos() {
    const items = S.services.map((s) => ({ id: s.id, name: s.name, price: s.price_cents, dur: s.duration_min, ret: s.return_days, obs: '', on: true }));
    const form = sheet('Quanto custa?', `<div data-passo="servicos"><p>Ponha o preço de pelo menos um. Pode trocar o nome também.</p>${menuReviewHtml(items)}
      <p class="hint">Sem preço, o serviço fica desligado. Para deixar “sob consulta”, abra o serviço em Ajustes › Serviços e preços.</p></div>`, { submitText: 'Salvar e continuar', onSubmit: async () => {
      const vai = items.filter((it) => it.on && it.name.trim().length >= 2 && lerPreco(it.cru ?? (it.price == null ? '' : String(it.price / 100).replace('.', ',')), it.name.trim()) != null);
      if (!vai.length) throw new Error('Ponha o preço de pelo menos um serviço.');
      for (const it of vai) must(await sb.from('services').update({ name: it.name.trim(), price_cents: it.price, duration_min: it.dur, active: true, ...(menorDe(it.cru) != null ? { notes: comNota(S.services.find((s) => s.id === it.id)?.notes) } : {}) }).eq('id', it.id));
      await loadBizData(); guiaSegue(); return false;
    } });
    $$('.money-in input', form).forEach((x) => { x.placeholder = '0,00'; });
    bindMenuReview(form, items);
  }
  /** Endereço do link a partir do nome. Nome curto demais ganha o ramo; endereço de outro negócio ganha um número. */
  function guiaSlug(n = 1) {
    let s = slugify(S.biz.name).slice(0, 36).replace(/-+$/, ''); if (s.length < 3) s = slugify(`${s} ${KIND_SHORT[S.biz.kind] || 'agenda'}`);
    return S.biz.booking_slug || (n > 1 ? `${s}-${n}` : s);
  }
  function guiaLink() {
    const form = sheet('Seu link de agendamento', `<div data-passo="link"><p>É uma página sua. A pessoa escolhe o serviço, o dia e a hora, e o pedido chega aqui para você confirmar.</p>
      <div class="link-box" id="guUrl">${esc(bookingUrl(guiaSlug()))}</div>
      <button type="button" class="btn primary block" id="guLink">Ligar o meu link</button>
      <p class="hint">Depois, dá para mudar o endereço ou desligar em Ajustes › Link de agendamento.</p></div>`);
    $('#guLink', form).onclick = (e) => busy(e.currentTarget, async () => {
      for (let n = 1; ; n++) {
        const { error } = await sb.from('businesses').update({ booking_slug: guiaSlug(n), booking_link_enabled: true }).eq('id', S.biz.id);
        if (!error) break; if (error.code !== '23505' || n > 20) throw new Error(friendly(error));
      }
      await reloadBiz();
      $('[data-passo]', form).innerHTML = `<p><span class="chip ok">Link ligado</span></p><div class="link-box">${esc(bookingUrl(S.biz.booking_slug))}</div>
        <div class="link-actions"><button type="button" class="btn small" id="guCopia">Copiar link</button><a class="btn small" target="_blank" rel="noopener" href="${esc(bookingUrl(S.biz.booking_slug))}">Ver a página</a></div>
        <p class="hint">Bom para a bio do Instagram. Ele também fica em Ajustes.</p><button type="button" class="btn primary block" id="guNext">Continuar</button>`;
      $('[data-passo]', form).dataset.passo = 'link-ok';
      $('#guCopia', form).onclick = () => copyText(bookingUrl(S.biz.booking_slug)); $('#guNext', form).onclick = guiaSegue;
      go('inicio', { quiet: true });
    });
  }
  // Um pedido comum do ramo que não vem nos serviços de exemplo: mostra o que ela faz quando não sabe.
  const GUIA_FORA = { salao: 'progressiva', manicure: 'spa dos pés', barbearia: 'platinado', estetica: 'micropigmentação', clinica: 'exame de sangue', dentista: 'aparelho', pet: 'hotel para cachorro', academia: 'aula de dança', spa: 'acupuntura', tatuagem: 'remoção a laser', terapia: 'terapia de casal', outro: 'entrega' };
  /** Amostra: monta as respostas com os preços e horários do negócio. Não usa IA e não manda mensagem para ninguém. */
  function guiaTeste() {
    const b = S.biz, act = S.services.filter((s) => s.active), svc = act.find((s) => s.price_cents != null), fora = act.some((s) => normName(s.name).includes(normName(GUIA_FORA[b.kind] || 'entrega'))) ? 'outro serviço' : GUIA_FORA[b.kind] || 'entrega';
    const d = wizDemo({ name: b.name, linhas: S.hours.map((h) => [h.weekday, h.opens.slice(0, 5), h.closes.slice(0, 5)]), menu: { items: svc ? [{ on: true, name: svc.name, price: svc.price_cents, dur: svc.duration_min }] : [] } });
    const P = [[d.msgs[0].html, d.msgs[1].html, ''], [d.msgs[2].html, d.msgs[3].html, 'Esse pedido aparece no seu Início, e você confirma com um toque.'],
      [`Vocês fazem ${esc(fora)}?`, `Isso não está na minha lista. Vou confirmar com ${esc(S.staff.filter((p) => p.active).length === 1 ? firstName(b.owner_name) || 'a equipe' : 'a equipe')}, e alguém te responde por aqui.`, 'Quando ela não sabe, não inventa: chama você.']];
    let feitas = 0;
    const form = sheet('Veja a secretária respondendo', `<div data-passo="teste"><p>Toque numa pergunta, como se você fosse o cliente.</p>
      <div class="gu-chat" id="guChat" aria-live="polite"><p class="vazio">A conversa aparece aqui.</p></div><p class="hint" id="guNota" hidden></p>
      <div class="qr-chips" id="guPerg"></div>
      <p class="hint">É uma amostra, com os seus preços e horários. No WhatsApp, cada pessoa escreve do jeito dela.</p>
      <button type="button" class="btn ${S.biz.wa_ask ? 'ghost' : 'primary'} block" id="guNext">${S.biz.wa_ask ? 'Pronto' : 'Continuar'}</button></div>`);
    const chips = () => { $('#guPerg', form).innerHTML = P.map((x, i) => (i === 1 && !P[0].foi ? '' : x.foi ? '' : `<button type="button" class="btn small" data-perg="${i}">${x[0]}</button>`)).join('');
      $$('[data-perg]', form).forEach((x) => { x.onclick = () => { const p = P[Number(x.dataset.perg)], c = $('#guChat', form); p.foi = true; if (!feitas++) c.innerHTML = ''; tick();
        c.insertAdjacentHTML('beforeend', `<p class="in">${p[0]}</p><p class="out">${p[1]}</p>`); c.lastElementChild.scrollIntoView({ block: 'nearest' }); const n = $('#guNota', form); n.hidden = !p[2]; n.textContent = p[2]; chips(); }; }); };
    chips();
    $('#guNext', form).onclick = () => { if (Date.now() - sheetEm < 400) return; store.set('testou.' + b.id, '1'); guiaSegue(); }; // o toque duplo no botão de antes não pula esta tela
  }

  /** WhatsApp ainda não ligado: o dono pede, e a equipe Entre chama. 22/12: a tela só dizia "a equipe faz com você", sem jeito de
   *  pedir, e os 7 dias de teste corriam com a pessoa esperando. */
  function connectHtml(b, editing) {
    const a = b.wa_ask, gratis = billState(b).stage === 'trial_wait' ? '<p class="hint">Os seus 7 dias grátis só começam a contar depois de conectar.</p>' : '';
    if (a?.at && !editing) return `<p><span class="chip ok">Pedido enviado em ${esc(billDm(a.at))}</span></p>
      <p>A equipe Entre vai chamar você no <b class="nowrap">${esc(phoneText(b.owner_whatsapp))}</b>${WHEN[a.when] ? ` ${WHEN[a.when]}` : ''} para conectar. Leva uns 15 minutos.</p>
      <p class="hint">${a.chip ? 'Deixe por perto o celular com o número da secretária.' : 'Quando tiver o chip, toque em "Mudar o pedido" e escolha "Já tenho".'} Enquanto isso, ${linkOn() ? 'o link de agendamento e a agenda já funcionam' : 'a agenda já funciona. O link de agendamento está desligado: ligue em Ajustes'}.</p>${gratis}
      <button type="button" class="btn ghost block" id="askAgain">Mudar o pedido</button>`;
    const opt = (v, t, on) => `<option value="${v}" ${on ? 'selected' : ''}>${t}</option>`;
    return `<p><span class="chip warn">Ainda não conectado</span></p>
      <p>A secretária precisa de <b>um número de WhatsApp só para ela</b>. Pode ser um chip pré-pago novo. O seu WhatsApp de sempre continua igual no seu celular.</p>
      <form id="askForm">
        <label>Você já tem esse número?<select name="chip">${opt('1', 'Já tenho', !a || a.chip)}${opt('0', 'Ainda vou comprar o chip', a && !a.chip)}</select></label>
        <label>Quando a equipe pode chamar você?<select name="quando">${opt('', 'Em qualquer horário', !a?.when)}${opt('manha', 'De manhã', a?.when === 'manha')}${opt('tarde', 'À tarde', a?.when === 'tarde')}${opt('noite', 'À noite', a?.when === 'noite')}</select></label>
        <label>Seu WhatsApp, para a equipe chamar<input name="tel" type="tel" inputmode="tel" autocomplete="tel" maxlength="20" placeholder="(11) 91234-5678" required value="${esc(phoneText(b.owner_whatsapp))}"></label>
        <p class="hint">Os avisos do Entre também vão para este número.</p>
        <p class="hint">Se o chip for novo, não instale o WhatsApp nele. A equipe Entre conecta com você em uns 15 minutos, pelo celular.</p>${gratis}
        <button type="submit" class="btn primary block">Pedir para conectar</button>
      </form>`;
  }
  function bindConnect(box) {
    if (!box) return;
    $('#askAgain', box)?.addEventListener('click', () => { box.innerHTML = connectHtml(S.biz, true); bindConnect(box); });
    const form = $('#askForm', box);
    if (form) form.onsubmit = async (e) => {
      e.preventDefault();
      await busy($('button[type=submit]', form), async () => {
        const f = new FormData(form), tel = phoneDigits(f.get('tel'));
        if (!/^55\d{10,11}$/.test(tel)) throw new Error('Confira o seu WhatsApp: DDD e número, por exemplo (11) 91234-5678.');
        if (tel !== S.biz.owner_whatsapp) must(await sb.from('businesses').update({ owner_whatsapp: tel }).eq('id', S.biz.id));
        must(await sb.rpc('pedir_conexao', { p_business: S.biz.id, p_chip: f.get('chip') === '1', p_quando: String(f.get('quando') || '') }));
        sb.functions.invoke('avisar', { body: { resumo: true } }).catch(() => { /* a fila sai na próxima hora */ });
        await reloadBiz();
        S.bizList = S.bizList.map((x) => (x.id === S.biz.id ? S.biz : x));
        box.innerHTML = connectHtml(S.biz); bindConnect(box);
        toast('Pedido enviado ✅', 'ok');
      });
    };
  }

  /** O negócio estava aberto neste instante? (pelos horários de funcionamento) */
  function wasOpen(iso) {
    const p = partsOf(iso);
    return hoursOn(p.date).some((h) => h.opens.slice(0, 5) <= p.time && p.time < h.closes.slice(0, 5));
  }
  /** "Feito pela secretária": mostra em reais o que ela marcou sozinha (e quanto foi com o negócio fechado). */
  function winCard(rows) {
    if (!rows.length) return '';
    const total = rows.reduce((s, b) => s + (b.price_cents || 0), 0);
    const night = rows.filter((b) => !wasOpen(b.created_at));
    const nightTotal = night.reduce((s, b) => s + (b.price_cents || 0), 0);
    // nota de dinheiro (duas notas, a da frente na cor do tema) e lua desenhada: nada de emoji
    const NOTE = `<svg class="win-note" viewBox="0 0 64 42" aria-hidden="true"><rect class="n2" x="9" y="2" width="53" height="30" rx="4"/><rect class="n1" x="2" y="10" width="53" height="30" rx="4"/>
      <circle class="nl" cx="28.5" cy="25" r="7.5"/><path class="nl" d="M28.5 20.6v8.8M31.2 22.3h-3.6a1.6 1.6 0 0 0 0 3.2h1.8a1.6 1.6 0 0 1 0 3.2h-3.6"/><circle class="nd" cx="9.5" cy="17" r="1.7"/><circle class="nd" cx="47.5" cy="33" r="1.7"/></svg>`;
    const MOON = '<svg class="moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M19.5 14.8A7.8 7.8 0 1 1 9.2 4.5a6.2 6.2 0 0 0 10.3 10.3z"/><path class="st" d="M17 4.2l.5 1.3 1.3.5-1.3.5-.5 1.3-.5-1.3-1.3-.5 1.3-.5z"/></svg>';
    return `<section class="card win-card"><div class="win-head"><h3>Feito pela secretária</h3>${NOTE}</div>
      <b class="win-val" style="--n:${money(total).length}">${esc(money(total))}</b>
      <p class="win-sub">${rows.length} horário${rows.length === 1 ? '' : 's'} em 7 dias · sem você responder</p>
      ${night.length ? `<p class="win-night">${MOON}<span>${night.length === rows.length && rows.length > 1 ? 'Todos' : night.length} ${night.length === 1 ? 'foi marcado' : 'foram marcados'} com o negócio fechado${nightTotal ? ` (${esc(money(nightTotal))})` : ''}.</span></p>` : ''}
    </section>`;
  }

  /** Caixa de hoje (resumo; o toque abre o caixa completo). 24/12: aparece sempre; antes sumia sem pagamento no dia, e de manhã não dava para abrir o caixa de ontem nem vender um produto. */
  function cashCard(H, paidToday) {
    const now = Date.now();
    const toGet = H.filter((b) => b.status !== 'block' && attended(b, now) && unpaid(b));
    const got = paidToday.reduce((s, b) => s + (b.paid_cents || 0), 0);
    const toGetSum = toGet.reduce((s, b) => s + owed(b), 0);
    const byM = Object.keys(PAY).map((k) => [k, paidToday.filter((b) => b.paid_method === k).reduce((s, b) => s + (b.paid_cents || 0), 0)]).filter(([, v]) => v);
    return `<button type="button" class="card rep-card cash-card" id="toCash">
      <span class="grow"><small>Caixa de hoje</small><b>${esc(money(got))} <span class="muted small">recebido</span></b>
      <small>${toGet.length ? `<span class="due">${esc(money(toGetSum))} a receber (${toGet.length})</span>` : paidToday.length ? 'Tudo recebido ✓' : 'Nada registrado ainda. Dá para ver outros dias.'}${byM.length ? ' · ' + byM.map(([k, v]) => `${PAY[k]} ${esc(money(v))}`).join(' · ') : ''}</small></span><b class="go">›</b></button>`;
  }
  /** O que fica marcado ao tocar em "Lembrar": o horário e a hora dele. 24/12: era só o horário, e quem mudava de dia pelo link aparecia como lembrado na véspera do dia novo. */
  const remKey = (b) => `${b.id}@${new Date(b.starts_at).getTime()}`;
  /** Lembrar quem vem amanhã (só confirmados com WhatsApp; some quando todos foram lembrados). */
  function remindCard(rows) {
    const marked = sentGet('lembrados');
    // reminded_at = a secretária já mandou o lembrete automático (função lembretes, quando a Meta liberar). Só o código, sem a hora, é a marca do app de antes de 24/12.
    const sent = { has: (id) => marked.has(remKey(S.bk.get(id))) || marked.has(id) || !!S.bk.get(id)?.reminded_at || !!S.bk.get(id)?.presence_at };
    const list = rows.filter((b) => b.status === 'confirmed' && b.clients?.phone);
    list.forEach((b) => S.bk.set(b.id, b));
    if (!list.length || list.every((b) => sent.has(b.id))) return '';
    const left = list.filter((b) => !sent.has(b.id)).length, sozinha = waState() === 'connected' && tplOf(S.biz, 'lembrete') === 'APPROVED' && S.biz.auto_remind !== false && localParts(new Date(), tz()).time < '18:00'; // sem dizer, o dono lembrava todo mundo às 10h e a pessoa recebia outro às 18h
    return `<section class="card"><h3>Lembrar quem vem amanhã <span class="count">${left}</span></h3>
      <p class="hint">${(() => { const k = list.filter((b) => b.presence_at).length; return k ? `${k} de ${list.length} já ${k === 1 ? 'disse' : 'disseram'} que ${k === 1 ? 'vem' : 'vêm'}.` : sozinha ? 'Às 18h a secretária lembra sozinha quem já conversou com ela ou aceitou avisos. Aqui você adianta, ou lembra quem ficar de fora.' : 'Lembrar diminui as faltas.'; })()}</p>
      ${list.map((b) => { S.bk.set(b.id, b); const done = sent.has(b.id); return `<div class="pend${done ? ' sent' : ''}"><button type="button" class="pend-info" data-booking="${b.id}"><b>${esc(bookingName(b))}</b>
        <small>${esc(partsOf(b.starts_at).time)}${bkSvc(b) ? ' · ' + esc(bkSvc(b)) : ''}</small></button>
        <div class="actions">${done ? `<span class="chip ok">${b.presence_at ? '✓ Disse que vem' : b.reminded_at ? '✓ Lembrado pela secretária' : '✓ Lembrado'}</span>` : ''}<a class="btn small ${done ? 'ghost' : 'primary'}" target="_blank" rel="noopener" data-remind="${remKey(b)}" href="${waLink(b.clients.phone, remindMsg(b))}">${done ? 'De novo' : 'Lembrar'}</a></div></div>`; }).join('')}
    </section>`;
  }
  /** Aniversários dos próximos 7 dias; o botão de parabéns aparece no dia. */
  function bdayCard(clients) {
    const up = upcomingBirthdays(clients);
    if (!up.length) return '';
    const year = today().slice(0, 4);
    const sent = sentGet('parabens');
    return `<section class="card"><h3>Aniversários 🎂 <span class="count">${up.length}</span></h3>
      ${up.slice(0, 12).map(({ c, d, i }) => { const key = c.id + '-' + year; const done = sent.has(key); return `<div class="pend"><button type="button" class="pend-info" data-client-open="${c.id}"><b>${esc(clientLabel(c))}</b>
        <small>${i === 0 ? '<b class="today-tag">hoje</b>' : esc(dayWords(d))}</small></button>
        <div class="actions">${i === 0 && c.phone ? `${done ? '<span class="chip ok">✓ Enviado</span>' : ''}<a class="btn small ${done ? 'ghost' : 'primary'}" target="_blank" rel="noopener" data-bday="${esc(key)}" href="${waLink(c.phone, bdayMsg(c))}">${done ? 'De novo' : 'Dar parabéns'}</a>` : ''}</div></div>`; }).join('')}
    </section>`;
  }
  /** Vagou horário no dia que alguém da lista de espera queria. */
  function waitCard(rows, slots) {
    const hits = rows.filter((w) => slots.has(w.id));
    if (!hits.length) return '';
    return `<section class="card wait-card"><h3>Vagou horário · lista de espera <span class="count">${hits.length}</span></h3>
      ${hits.map((w) => { const sl = slots.get(w.id); return `<div class="pend"><div class="pend-info"><b>${esc(w.name || phoneText(w.phone))}</b>
        <small>${esc(waitSub(w))}${w.note ? ' · ' + esc(w.note) : ''}</small><small class="free">Livre: ${esc(sl.slice(0, 4).map((s) => s.time).join(', '))}${sl.length > 4 ? '…' : ''}</small></div>
        <div class="actions">${w.phone ? `<a class="btn small primary" target="_blank" rel="noopener" href="${waLink(w.phone, waitMsg(w, sl))}">Avisar</a>` : ''}<button type="button" class="btn small ghost" data-wbook="${w.id}">Marcar</button></div></div>`; }).join('')}
      <button type="button" class="btn ghost block" data-open-wait>Ver lista de espera</button>
    </section>`;
  }

  /** O histórico de um ano é a leitura mais pesada do app. Na primeira vez o Início aparece sem ele e se completa quando ele chega ("Encher a agenda" e o risco de falta). */
  let insVem = false;
  function insDepois() {
    if (insVem) return null;
    const biz = S.biz.id; insVem = true;
    loadInsights().then(() => { insVem = false; if (S.biz?.id !== biz || S.tab !== 'inicio') return; if (livre()) go('inicio', { quiet: true, keepScroll: true }); else S.fullAt = 0; })
      .catch((e) => { insVem = false; console.warn('histórico indisponível', e); });
    return null;
  }
  VIEWS.inicio = async (opts = {}) => {
    // Antes de ler o banco. Ficava depois: se o Início se renovasse sozinho nesse meio (o histórico chegou, ou deu a hora), o toque em "Entrou hoje" voltava para o Início, e a tela do dinheiro aparecia sozinha na volta seguinte.
    if (!opts.quiet) S.homeSub = opts.sub || '';
    const id = S.biz.id, t = today(), ym = ymOf(t);
    const [pend, hoje, convs, mes, sec, pago, amanha, aniv, espera] = await Promise.all([
      sb.from('bookings').select(BOOK_SEL).eq('business_id', id).eq('status', 'pending').gte('starts_at', new Date().toISOString()).order('starts_at').limit(50),
      sb.from('bookings').select(BOOK_SEL).eq('business_id', id).gte('starts_at', dayStartIso(t)).lt('starts_at', dayStartIso(addDays(t, 1))).in('status', ['pending', 'confirmed', 'done', 'noshow', 'block']).order('starts_at'),
      sb.from('conversations').select('id, last_message_at, paused_until, clients(name, phone, username)').eq('business_id', id).eq('needs_human', true).order('last_message_at', { ascending: false }).limit(20),
      allRows(() => sb.from('bookings').select('starts_at, ends_at, status, price_cents, paid_cents, paid_at, deposit_cents, package_id, part1_at, staff_id').eq('business_id', id).in('status', ['done', 'confirmed'])
        .gte('starts_at', dayStartIso(ym + '-01')).lt('starts_at', new Date().toISOString()).order('id')),
      // O que a secretária (WhatsApp) e o link marcaram sozinhos nos últimos 7 dias
      sb.from('bookings').select('created_at, price_cents').eq('business_id', id).in('created_by', ['assistant', 'link'])
        .neq('status', 'cancelled').gte('created_at', dayStartIso(addDays(t, -6))).limit(1000),
      // Caixa: o que foi recebido hoje (de atendimentos de qualquer dia, inclusive sinal)
      received(dayStartIso(t), dayStartIso(addDays(t, 1))),
      sb.from('bookings').select(BOOK_SEL_PAROU).eq('business_id', id).eq('status', 'confirmed')
        .gte('starts_at', dayStartIso(addDays(t, 1))).lt('starts_at', dayStartIso(addDays(t, 2))).order('starts_at').limit(100),
      allRows(() => sb.from('clients').select('id, name, phone, username, birthday, wa_optin_at, wa_optout_at').eq('business_id', id).not('birthday', 'is', null).order('id')),
      allRows(() => sb.from('waitlist').select('*').eq('business_id', id).eq('status', 'waiting').order('created_at').order('id'), 5000), // todos, como em waiting()
      S.ins ? loadInsights().catch((e) => { console.warn('histórico indisponível', e); return null; }) : insDepois(),
    ]);
    const eu = S.eu?.staff_id; // da equipe e atende: o Início mostra o que é dela
    const P = soDe(must(pend), eu), H = soDe(must(hoje), eu), C = must(convs), M = must(mes).filter((b) => attended(b)), W = must(sec);
    const PG = pago, AM = soDe(must(amanha), eu), BD = must(aniv), WL = must(espera);
    const noDinheiro = (opts.quiet ? S.homeSub : opts.sub) === 'dinheiro'; // o Início se renova a cada 30 s: gastos e acertos só são lidos na tela deles
    const [GF, VM, META, CP, PV, GA, AV, FER, WS, FP] = await Promise.all([
      noDinheiro && isOwner() ? loadGifts().catch(() => null) : null,
      isOwner() ? soldItems(dayStartIso(ym + '-01'), dayStartIso(ymAdd(ym, 1) + '-01')) : [], // vendas avulsas do mês
      noDinheiro ? loadGoal(ym).catch((e) => { console.warn('meta', e); return null; }) : null,
      isOwner() && noDinheiro && (S.staff.length > 1 || S.staff.some((p) => p.commission_pct != null)) ? loadPayouts(ym) : null,
      soldPackages(dayStartIso(t), dayStartIso(addDays(t, 1))),
      noDinheiro ? loadExpenses(ym).catch(() => null) : null,
      reviewRows().catch((e) => { console.warn('avaliação', e); return []; }),
      holidaySoon().catch((e) => { console.warn('feriado', e); return null; }),
      WL.length ? waitSlots(WL) : new Map(),
      S.ins ? fillPlan(WL).catch((e) => { console.warn('encher a agenda indisponível', e); return { windows: [], invites: [] }; }) : { windows: [], invites: [] },
    ]);
    const TX = noDinheiro && GA && hasFee() ? await feesIn(dayStartIso(ym + '-01'), dayStartIso(ymAdd(ym, 1) + '-01'), VM) : 0; // taxa da maquininha do mês
    PG.push(...PV, ...VM.filter((x) => partsOf(x.at).date === t)); // pacote e venda avulsa de hoje também entraram hoje
    const mesTotal = M.reduce((s, b) => s + charged(b), 0);
    const list = checklist();
    const done = list.filter((x) => x[0]).length;
    const hojeAtend = H.filter((b) => b.status !== 'block');
    const total = hojeAtend.filter((b) => b.status !== 'noshow').reduce((s, b) => s + (b.price_cents || 0), 0);
    const hr = Number(localParts(new Date(), tz()).time.slice(0, 2));
    const hello = hr < 5 ? 'Boa noite' : hr < 12 ? 'Bom dia' : hr < 18 ? 'Boa tarde' : 'Boa noite';

    const who = firstName(isOwner() ? S.biz.owner_name : S.eu?.nome);
    const dateLong = (() => { const p = localParts(new Date(), tz()); return `${WD[p.weekday]}, ${Number(p.date.slice(8, 10))} de ${MONTHS[Number(p.date.slice(5, 7)) - 1]}`; })();
    // 24/11 (pedido do Eduardo, desenho aprovado no Claude Design): o Início mostra só o que precisa da pessoa agora.
    // Dinheiro (caixa, mês, secretária) e Avisar clientes (lembrar, aniversários, vaga, encher a agenda) viram telas
    // próprias dentro do Início, abertas pelo "Ver mais". Nada saiu do app: só mudou de lugar.
    const dono = isOwner(); // a equipe não vê dinheiro, plano nem o que falta configurar
    const sub = !dono && S.homeSub === 'dinheiro' ? '' : S.homeSub;
    const recebidoHoje = PG.reduce((s, b) => s + (b.paid_cents || 0), 0);
    const avisarParts = [remindCard(AM.filter((b) => !stopped(b.clients))), bdayCard(BD.filter((c) => !stopped(c))), /* 27/12: quem escreveu "parar" não entra em sugestão nenhuma */ waitCard(WL, WS), fillCard(FP), reviewCard(AV)];
    // Mensagens prontas = o número de cada cartão; nos aniversários, só os de hoje (os próximos ainda não têm botão).
    const avisarCount = avisarParts.reduce((s, h, i) => s + (i === 1 ? (h.match(/data-bday="/g) || []).length : Number((/class="count">(\d+)</.exec(h) || [])[1] || 0)), 0);
    const chev = '<svg class="go-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
    let html = '';

    if (sub === 'dinheiro') {
      html += hero({ title: 'Dinheiro', back: 'Início', backAttr: 'data-home-back', art: ART.money, small: true });
      html += '<div class="paper">';
      html += cashCard(H, PG);
      html += `<button type="button" class="card rep-card" id="toReport">
        <span class="grow"><small>${esc(MONTHS[Number(ym.slice(5, 7)) - 1])} até agora</small><b>${esc(money(mesTotal))}</b>
        <small>${M.length} atendimento${M.length === 1 ? '' : 's'} · ver relatório do mês</small></span><b class="go">›</b></button>`;
      if (META) html += goalCard(META, mesTotal + soProdutos(VM), ym);
      if (GA) { const g = sumCents(GA), sobra = mesTotal + soProdutos(VM) - commissionOf(M) - g - TX;
        html += `<button type="button" class="card rep-card" id="toExp"><span class="grow"><small>Gastos de ${esc(MONTHS[Number(ym.slice(5, 7)) - 1])}</small><b>${esc(money(g))}</b>
        <small>${g ? `Sobrou até agora: <b class="${sobra < 0 ? 'neg' : 'pos'}">${esc(signed(sobra))}</b>` : 'Anote aluguel, produtos e contas para ver quanto sobra'}</small></span><b class="go">›</b></button>`; }
      if (CP) { const rs = payoutRows(M, CP, VM), falta = rs.reduce((s, r) => s + Math.max(0, r.falta), 0);
        if (rs.length) html += `<button type="button" class="card rep-card" id="toCom"><span class="grow"><small>Comissões de ${esc(MONTHS[Number(ym.slice(5, 7)) - 1])}</small><b>${esc(money(rs.reduce((s, r) => s + r.ganhou, 0)))}</b>
        <small>${falta ? `<span class="due">Falta pagar ${esc(money(falta))}</span>` : 'Tudo pago ✓'}</small></span><b class="go">›</b></button>`; }
      if (GF?.length) { const ab = GF.filter((g) => g.usado < g.cents), soma = ab.reduce((s, g) => s + g.cents - g.usado, 0); html += `<button type="button" class="card rep-card" id="toGifts"><span class="grow"><small>Vales-presente</small><b>${esc(money(soma))}</b><small>${ab.length ? `${ab.length} com saldo para usar` : 'todos já usados'}</small></span><b class="go">›</b></button>`; }
      html += winCard(W) || '<p class="muted">Quando a secretária ou o link marcarem horários sozinhos, o valor aparece aqui.</p>';
      html += '</div>';
    } else if (sub === 'avisar') {
      html += hero({ title: 'Avisar clientes', back: 'Início', backAttr: 'data-home-back', art: ART.chat, small: true,
        sub: 'Cada botão abre o <b>seu</b> WhatsApp com a mensagem já escrita.' });
      html += '<div class="paper">';
      const parts = avisarParts.filter(Boolean);
      html += parts.length ? parts.join('') : '<p class="muted card">Nada para avisar agora. Quando alguém tiver horário amanhã, fizer aniversário ou uma vaga abrir, aparece aqui.</p>';
      html += '</div>';
    } else {
      const on = botOn();
      html += hero({ title: `${hello}${who ? ', ' + who : ''}`, sub: esc(dateLong), art: ART.home, cover: S.biz.cover_url,
        top: `<div class="hero-top"><span class="hero-av">${bizAvatar()}</span><button type="button" class="hero-chip ${on ? 'on' : 'off'}" data-bot><i></i>Secretária${S.biz.wa_phone_number_id ? ' ' : ': '}${botWord()}</button></div>` });
      html += '<div class="paper">';
      // Cobrança (06/12): fim do teste chegando, cartão recusado ou secretária parada. Vem antes de tudo.
      if (dono) html += billCardHtml('inicio') + waBannerHtml() + holidayCard(FER);
      // Um aviso só no topo: o que falta para a secretária funcionar (ou, depois, o "termine de configurar").
      const fin = finishList();
      const finDone = fin.filter((x) => x[0]).length;
      const guia = guiaPassos();
      if (guia) html += guiaHtml(guia);
      else if (dono && done < list.length) {
        const next = list.find(([ok]) => !ok), ask = next[2] === 'whatsapp' && S.biz.wa_ask; // já pediu: agora é com a equipe
        html += `<section class="card setup-banner"><b class="sb-title">${ask ? 'Falta só conectar o WhatsApp' : 'Falta pouco para a secretária funcionar'}</b>
          <span class="sb-sub">${ask ? `Pedido enviado em ${esc(billDm(ask.at))}. A equipe Entre vai chamar você no ${esc(phoneText(S.biz.owner_whatsapp))}${WHEN[ask.when] ? ` ${WHEN[ask.when]}` : ''}.`
            : `${done} de ${list.length} passos feitos. Próximo: ${esc(next[1].charAt(0).toLowerCase() + next[1].slice(1))}.`}</span>
          <div class="progress"><i style="width:${Math.round((done / list.length) * 100)}%"></i></div>
          <button type="button" class="btn ${ask ? 'ghost' : 'primary'} block" data-goto="${next[2]}">${ask ? 'Ver o pedido' : 'Continuar'}</button>
          <details class="sb-all"><summary>Ver todos os passos</summary>
          ${list.map(([ok, txt, sec]) => `<button type="button" class="check ${ok ? 'ok' : ''}" data-goto="${sec}"><i>${ok ? '✓' : ''}</i><span>${esc(txt)}</span>${ok ? '' : '<b>›</b>'}</button>`).join('')}</details>
        </section>`;
      } else if (dono && finDone < fin.length && !store.get('fimcfg.' + S.biz.id)) {
        const next = fin.find(([ok]) => !ok);
        html += `<section class="card setup-banner fim-cfg"><b class="sb-title">Termine de configurar</b>
          <span class="sb-sub">${finDone} de ${fin.length} feitos. Com isso a secretária responde mais coisas sem te chamar. Próximo: ${esc(next[1].charAt(0).toLowerCase() + next[1].slice(1))}.</span>
          <div class="progress"><i style="width:${Math.round((finDone / fin.length) * 100)}%"></i></div>
          <div class="two-btn"><button type="button" class="btn primary" data-goto="${next[2]}">Continuar</button>
          <button type="button" class="btn ghost" id="fimLater">Esconder</button></div>
        </section>`;
      }
      if (dono && !on && waState() === 'connected' && billState().ok) html += `<div class="banner warn">A secretária está <b>desligada</b>: ninguém está respondendo automaticamente. Toque em "Secretária desligada", lá em cima, para ligar.</div>`;

      const FA = await faltaAvisar().catch((e) => { console.warn('falta avisar', e); return []; }); S.falta = FA;
      html += faltaCard(FA);
      // Uma coisa de cada vez: pedidos e conversas que precisam da pessoa, um cartão por vez.
      // "Depois" esconde só até sair do app (fica guardado na memória desta tela, não no banco).
      S.homeSkip ||= new Set();
      const queue = [...P.map((b) => ({ key: 'b:' + b.id, b })), ...C.map((c) => ({ key: 'c:' + c.id, c }))].filter((x) => !S.homeSkip.has(x.key));
      const skipped = P.length + C.length - queue.length;
      if (queue.length) {
        const q = queue[0];
        const dots = `<span class="focus-dots" aria-label="${queue.length} para resolver">${queue.slice(0, 6).map((_, i) => `<i class="${i === 0 ? 'on' : ''}"></i>`).join('')}</span>`;
        const deco = '<svg class="focus-deco" viewBox="0 0 190 150" aria-hidden="true"><path d="M60 20h100a24 24 0 0124 24v40a24 24 0 01-24 24H98l-26 20v-20H60a24 24 0 01-24-24V44a24 24 0 0124-24z"/><circle cx="86" cy="64" r="7"/><circle cx="110" cy="64" r="7"/><circle cx="134" cy="64" r="7"/></svg>';
        if (q.b) {
          const b = q.b;
          S.bk.set(b.id, b);
          const staff = staffName(b.staff_id);
          html += `<section class="focus">${deco}
            <div class="focus-top"><span class="focus-tag">${b.created_by === 'link' ? 'Pedido pelo link' : 'Pedido novo'}</span>${dots}</div>
            <button type="button" class="focus-main" data-booking="${b.id}"><b>${esc(bookingName(b))}</b>
              <span>${esc(bkSvc(b) || 'Atendimento')}${staff ? ' com ' + esc(staff) : ''}</span>
              <strong>${esc(whenLabel(b.starts_at))}${b.price_cents ? ' · ' + esc(money(b.price_cents)) : ''}</strong>${owesDeposit(b) ? `<span>Sinal de ${esc(money(b.deposit_cents))}: ${esc(depositState(b))}</span>` : ''}</button>
            <div class="focus-btns"><button type="button" class="btn" data-decide="cancelled" data-id="${b.id}">Recusar</button>
              <button type="button" class="btn go" data-decide="confirmed" ${owesDeposit(b) ? 'data-sinal="1"' : ''} data-id="${b.id}">${owesDeposit(b) ? 'Caiu, confirmar' : 'Confirmar'}</button></div></section>`;
        } else {
          const c = q.c;
          html += `<section class="focus">${deco}
            <div class="focus-top"><span class="focus-tag">Conversa para você</span>${dots}</div>
            <button type="button" class="focus-main" data-conv="${c.id}"><b>${esc(clientLabel(c.clients))}</b>
              <span>${c.paused_until && new Date(c.paused_until) > new Date() ? 'Escreveu e espera a sua resposta' : 'A secretária pediu a sua ajuda'}</span><strong>${esc(ago(c.last_message_at))}</strong></button>
            <div class="focus-btns"><button type="button" class="btn" data-skip="${esc(q.key)}">Depois</button>
              <button type="button" class="btn go" data-conv="${c.id}">Responder</button></div></section>`;
        }
      } else if (!guia) {
        html += `<section class="card done-card">${ART.done}<span class="grow"><b>Tudo em dia</b>
          <small>${skipped ? `${skipped} ${skipped === 1 ? 'ficou' : 'ficaram'} para depois.` : 'Nada esperando você agora.'}</small>
          ${skipped ? '<button type="button" class="link-btn" data-unskip>Ver de novo</button>' : '<button type="button" class="link-btn" data-caixinha>Abrir a Caixinha</button>'}</span></section>`;
      }

      // Quadrados coloridos: hoje, dinheiro, mensagens prontas e o que a secretária fez.
      const nowMs = Date.now();
      const next = hojeAtend.find((b) => ['pending', 'confirmed'].includes(b.status) && new Date(b.ends_at).getTime() > nowMs);
      const nightN = W.filter((b) => !wasOpen(b.created_at)).length;
      html += `<div class="tiles">
        <button type="button" class="tile t-copper" id="toAgenda"><span class="tile-h"><span>Hoje</span><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="4" opacity=".2"/><rect x="3" y="5" width="18" height="5" rx="2.5" opacity=".5"/></svg></span>
          <span class="tile-big"><b>${hojeAtend.length}</b><small>${hojeAtend.length === 1 ? 'atendimento' : 'atendimentos'}</small></span>
          <span class="tile-foot">${next ? `${next.status === 'pending' ? 'A confirmar' : 'Próximo'} ${esc(partsOf(next.starts_at).time)} · ${esc(firstName(bookingName(next)) || bookingName(next))}` : hojeAtend.length ? 'Por hoje é só' : 'Agenda livre'}</span></button>
        ${dono ? `<button type="button" class="tile t-mint" data-home-sub="dinheiro"><span class="tile-h"><span>Entrou hoje</span><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path class="cut" d="M12 7v10M14.5 9.3c-.4-.8-1.4-1.3-2.5-1.3-1.5 0-2.5.8-2.5 1.9 0 2.6 5 1.3 5 4 0 1.1-1.1 1.9-2.5 1.9-1.2 0-2.2-.5-2.6-1.4"/></svg></span>
          <span class="tile-val" style="--n:${money(recebidoHoje).length}">${esc(money(recebidoHoje))}</span>
          <span class="tile-foot">${esc(money(mesTotal))} no mês</span></button>` : ''}
        <button type="button" class="tile t-white short" data-home-sub="avisar"><svg class="tile-ic" viewBox="0 0 34 28" aria-hidden="true"><path d="M6 2h22a5 5 0 015 5v10a5 5 0 01-5 5H14l-7 5v-5H6a5 5 0 01-5-5V7a5 5 0 015-5z"/><circle cx="11" cy="12" r="2"/><circle cx="17" cy="12" r="2"/><circle cx="23" cy="12" r="2"/></svg>
          <span><b>${avisarCount ? `${avisarCount} ${avisarCount === 1 ? 'mensagem' : 'mensagens'}` : 'Avisar clientes'}</b><small>${avisarCount ? 'prontas para mandar' : 'nada para mandar agora'}</small></span></button>
        ${dono ? `<button type="button" class="tile t-navy short" data-home-sub="dinheiro"><svg class="tile-ic" viewBox="0 0 64 40" aria-hidden="true"><path d="M22 4a16 16 0 1016 20A13 13 0 0122 4z" fill="#FFD66B"/><circle cx="46" cy="8" r="2" fill="#fff"/><circle cx="56" cy="20" r="1.5" fill="#fff" opacity=".7"/><circle cx="40" cy="30" r="1.2" fill="#fff" opacity=".6"/></svg>
          <span><b>${W.length ? `${W.length} ${W.length === 1 ? 'marcado' : 'marcados'}` : 'Secretária'}</b><small>${W.length ? (nightN ? `${nightN} com o negócio fechado` : 'por ela e pelo link em 7 dias') : 'ainda não marcou nada'}</small></span></button>` : ''}
      </div>`;
      if (hasNews()) html += `<section class="card news-card"><div class="grow"><b>Novidades no app</b><small>Semana inteira, fechar o caixa, produtos e mais</small></div><button type="button" class="btn small primary" id="newsGo">Ver</button><button type="button" class="icon-btn" id="newsNo" aria-label="Esconder as novidades">✕</button></section>`;
      if (eu && S.eu.pct != null) { const l = M.filter((b) => b.staff_id === eu);
        html += `<button type="button" class="card rep-card" id="toMine"><span class="grow"><small>Minha comissão em ${esc(MONTHS[Number(ym.slice(5, 7)) - 1])}</small><b>${esc(money(myShare(l)))}</b>
        <small>${l.length} atendimento${l.length === 1 ? '' : 's'} · ${esc(pctTxt(S.eu.pct))}</small></span><b class="go">›</b></button>`; }
      html += '</div>';
    }

    if (stale(opts)) return;
    const v = $('#view');
    v.innerHTML = html;
    $('#newsGo', v)?.addEventListener('click', () => openNews().catch(fatal));
    $('#newsNo', v)?.addEventListener('click', () => { store.set('novidades', NEWS.id); $('.news-card', v)?.remove(); });
    $('[data-caixinha]', v)?.addEventListener('click', () => openBox().catch(fatal));
    $$('[data-falta]', v).forEach((el) => { el.onclick = () => { const x = (S.falta || []).find((y) => y.b.id === el.dataset.falta); if (x) tellByHand(x.b, x.st, () => { if (S.tab === 'inicio') go('inicio', { quiet: true, keepScroll: true }); }, '', x.prox); }; });
    $$('[data-ja-avisei]', v).forEach((el) => { el.onclick = () => { jaAvisei(el.dataset.jaAvisei); go('inicio', { quiet: true, keepScroll: true }); }; });
    $('#toMine', v)?.addEventListener('click', (e) => { const b = e.currentTarget; b.disabled = true; openMine(ym).catch(fatal).finally(() => { b.disabled = false; }); });
    bindBookingRows(v);
    $$('[data-goto]', v).forEach((b) => { b.onclick = () => go('ajustes', { open: b.dataset.goto }); });
    $$('[data-guia-ir], #guiaGo', v).forEach((b) => { b.onclick = () => guiaAbre(b.dataset.guia || b.dataset.guiaIr, b.classList.contains('ok')); });
    $('#fimLater', v)?.addEventListener('click', () => { store.set('fimcfg.' + S.biz.id, '1'); $('.fim-cfg', v)?.remove(); });
    $$('[data-conv]', v).forEach((b) => { b.onclick = () => { S.conv = b.dataset.conv; go('conversas'); }; });
    $('#toAgenda', v)?.addEventListener('click', () => go('agenda'));
    $('#ferFecha', v)?.addEventListener('click', () => newBlock(FER.date, { dias: true, note: FER.name }));
    $('#ferAbre', v)?.addEventListener('click', () => { sentAdd('feriados.' + S.biz.id, FER.date); $('.fer-card', v)?.remove(); });
    $$('[data-home-sub]', v).forEach((b) => { b.onclick = () => go('inicio', { sub: b.dataset.homeSub }); });
    $('[data-home-back]', v)?.addEventListener('click', () => go('inicio'));
    $('[data-bot]', v)?.addEventListener('click', () => $('#botPill').click());
    $$('[data-skip]', v).forEach((b) => { b.onclick = () => { S.homeSkip.add(b.dataset.skip); go('inicio', { quiet: true }); }; });
    $('[data-unskip]', v)?.addEventListener('click', () => { S.homeSkip.clear(); go('inicio', { quiet: true }); });
    $('#toGifts', v)?.addEventListener('click', (e) => { const b = e.currentTarget; if (b.disabled) return; b.disabled = true; openGifts().catch(fatal).finally(() => { b.disabled = false; }); });
    $('#toGoal', v)?.addEventListener('click', (e) => { const b = e.currentTarget; if (b.disabled) return; b.disabled = true; openGoal(ym, META.meta).catch(fatal).finally(() => { b.disabled = false; }); });
    $('#toExp', v)?.addEventListener('click', (e) => { const b = e.currentTarget; if (b.disabled) return; b.disabled = true; openExpenses(ymOf(today())).catch(fatal).finally(() => { b.disabled = false; }); });
    $('#toCom', v)?.addEventListener('click', (e) => { const b = e.currentTarget; b.disabled = true; openPayouts(ymOf(today())).catch(fatal).finally(() => { b.disabled = false; }); });
    $('#toCash')?.addEventListener('click', (e) => {
      const b = e.currentTarget;
      if (b.disabled) return;
      b.disabled = true;
      openCash().catch(fatal).finally(() => { b.disabled = false; });
    });
    // Abriu o WhatsApp: marca como lembrado/parabenizado (neste aparelho) e atualiza o cartão
    $$('[data-remind]', v).forEach((a) => { a.addEventListener('click', () => { sentAdd('lembrados', a.dataset.remind); setTimeout(() => S.tab === 'inicio' && go('inicio', { quiet: true, keepScroll: true }), 800); }); });
    $$('[data-review]', v).forEach((a) => { a.addEventListener('click', () => { // abriu o WhatsApp: não pede de novo para essa pessoa
      sb.from('clients').update({ review_asked_at: new Date().toISOString() }).eq('id', a.dataset.review).then(({ error }) => { if (error) console.warn(error); setTimeout(() => S.tab === 'inicio' && go('inicio', { quiet: true, keepScroll: true }), 800); });
    }); });
    $$('[data-bday]', v).forEach((a) => { a.addEventListener('click', () => { sentAdd('parabens', a.dataset.bday); setTimeout(() => S.tab === 'inicio' && go('inicio', { quiet: true, keepScroll: true }), 800); }); });
    $$('[data-client-open]', v).forEach((el) => { el.onclick = () => openClientById(el.dataset.clientOpen).catch(fatal); });
    $$('[data-wbook]', v).forEach((el) => { el.onclick = () => { const w = WL.find((x) => x.id === el.dataset.wbook); bookFromWait(w, WS.get(w.id)); }; });
    $('[data-open-wait]', v)?.addEventListener('click', () => openWaitlist().catch(fatal));
    // Encher a agenda: convite enviado some do cartão; "Ver todos" e "Divulgar"
    $$('[data-invite]', v).forEach((a) => { a.addEventListener('click', () => { sentAdd('convites', a.dataset.invite); setTimeout(() => S.tab === 'inicio' && go('inicio', { quiet: true, keepScroll: true }), 800); }); });
    $('#fillAll', v)?.addEventListener('click', () => openFillAll(FP));
    $('#fillShare', v)?.addEventListener('click', async () => {
      const text = fillShareText(FP);
      try { if (navigator.share) { await navigator.share({ text }); return; } } catch { return; }
      try { await navigator.clipboard.writeText(text); toast('Texto copiado. Cole no status do WhatsApp ou no Instagram.', 'ok'); } catch { prompt('Copie o texto:', text); }
    });
    $('#toReport', v)?.addEventListener('click', (e) => {
      const b = e.currentTarget;
      if (b.disabled) return;
      b.disabled = true;
      openReport(ym).catch(fatal).finally(() => { b.disabled = false; });
    });
    $$('[data-decide]', v).forEach((btn) => {
      btn.onclick = () => busy(btn, async () => {
        if (btn.dataset.decide === 'cancelled' && !confirm('Recusar este pedido? A pessoa recebe uma mensagem pedindo para escolher outro horário.')) return;
        if (btn.dataset.sinal) await depositPaid(S.bk.get(btn.dataset.id));
        const falta = await decide(btn.dataset.id, btn.dataset.decide);
        go('inicio', { quiet: true });
        const espera = () => { if (btn.dataset.decide === 'cancelled' && S.bk.get(btn.dataset.id)) offerWaitlist(S.bk.get(btn.dataset.id)); };
        if (falta) falta(espera); else espera();
      });
    });
  };

  // ------------------------------------------------------------------ Relatório do mês
  // Atendido = marcado como "Atendimento feito" ou confirmado com horário que já passou (muita gente não marca).
  // Faltas e cancelados ficam fora do faturamento.
  // ---------- Gastos do mês e quanto sobrou (22/12). Só quem criou a conta vê.
  const isOwner = () => S.biz.owner_id === S.session?.user?.id;
  const pctOf = (sid) => { const v = S.staff.find((p) => p.id === sid)?.commission_pct; return v == null ? null : Number(v); };
  /** Comissões sobre os atendimentos da lista, por pessoa e arredondadas como no relatório. */
  function commissionOf(list) {
    const m = new Map();
    for (const b of list) if (b.staff_id) m.set(b.staff_id, (m.get(b.staff_id) || 0) + charged(b));
    return [...m].reduce((s, [id, c]) => s + (pctOf(id) == null ? 0 : Math.round((c * pctOf(id)) / 100)), 0);
  }
  /** Os gastos que contam num mês: os dele, e os de todo mês que já começaram e não pararam. */
  const expensesIn = (list, ym) => list.filter((x) => (x.monthly ? ymOf(x.day) <= ym && (!x.until || ymOf(x.until) >= ym) : ymOf(x.day) === ym)).sort((a, b) => a.day.slice(8) - b.day.slice(8) || a.what.localeCompare(b.what));
  // ---------- Meta do mês (24/12): quanto falta, e quanto precisa entrar por dia aberto.
  /** null = a tabela ainda não existe ou falhou. marcado = o que ainda está na agenda deste mês. */
  async function loadGoal(ym) {
    if (!isOwner()) return null;
    const [g, ag, bl] = await Promise.all([
      sb.from('month_goals').select('month, cents').eq('business_id', S.biz.id).lte('month', ym + '-01').order('month', { ascending: false }).limit(1),
      allRows(() => sb.from('bookings').select('starts_at, ends_at, status, price_cents, paid_cents, paid_at, deposit_cents, package_id, part1_at').eq('business_id', S.biz.id).in('status', ['pending', 'confirmed']).gte('starts_at', dayStartIso(today())).lt('starts_at', dayStartIso(ymAdd(ym, 1) + '-01')).order('id')),
      allRows(() => sb.from('bookings').select('starts_at, ends_at').eq('business_id', S.biz.id).eq('status', 'block').is('staff_id', null).gt('ends_at', dayStartIso(today())).lt('starts_at', dayStartIso(ymAdd(ym, 1) + '-01')).order('id')),
    ]);
    if (g.error || ag.error || bl.error) { console.warn('meta indisponível', g.error || ag.error || bl.error); return null; }
    // Feriado e férias do negócio todo são bloqueio, e não horário da semana: contavam como dia aberto, e a meta pedia menos por dia do que precisava (24/12).
    const fechado = (d) => bl.data.some((b) => new Date(b.starts_at) <= new Date(dayStartIso(d)) && new Date(b.ends_at) >= new Date(dayStartIso(addDays(d, 1))));
    let dias = 0; for (let d = today(); ymOf(d) === ym; d = addDays(d, 1)) if (hoursOn(d).length && !fechado(d)) dias++;
    return { meta: g.data[0]?.cents || 0, marcado: ag.data.filter((b) => !attended(b)).reduce((s, b) => s + charged(b), 0), dias };
  }
  const goalMath = (feito, { meta, marcado, dias }) => ({ pct: Math.floor((feito / meta) * 100), falta: Math.max(0, meta - feito), previsto: feito + marcado, porDia: dias && feito < meta ? Math.ceil((meta - feito) / dias / 100) * 100 : 0 });
  function goalCard(g, feito, ym) {
    const mes = MONTHS[Number(ym.slice(5, 7)) - 1];
    if (!g.meta) return `<button type="button" class="card rep-card" id="toGoal"><span class="grow"><small>Meta de ${esc(mes)}</small><b class="muted">Sem meta</b><small>Escolha quanto quer faturar e veja quanto falta</small></span><b class="go">›</b></button>`;
    const x = goalMath(feito, g), bateu = feito >= g.meta;
    return `<button type="button" class="card rep-card" id="toGoal"><span class="grow"><small>Meta de ${esc(mes)}: ${esc(money(g.meta))}</small><b>${bateu ? 'Meta batida! 🎉' : `Faltam ${esc(money(x.falta))}`}</b>
      <span class="progress goal" role="img" aria-label="${x.pct}% da meta"><i style="width:${Math.min(100, x.pct)}%"></i></span>
      <small>${x.pct}% feito${bateu ? ` · ${esc(money(feito - g.meta))} acima` : `${x.porDia ? ` · ${esc(money(x.porDia))} por dia, em ${g.dias} dia${g.dias === 1 ? '' : 's'}` : ''}${g.marcado ? `<br>Com o que já está marcado, chega a ${esc(money(x.previsto))}${x.previsto >= g.meta ? ' ✓' : ''}` : ''}`}</small></span><b class="go">›</b></button>`;
  }
  async function openGoal(ym, meta) {
    const m0 = ymAdd(ym, -1), [bk, pr] = await Promise.all([feitosNoMes(m0), soldItems(dayStartIso(m0 + '-01'), dayStartIso(ym + '-01'))]), antes = bk.filter((b) => attended(b)).reduce((s, b) => s + charged(b), 0) + soProdutos(pr);
    const redondo = (c) => Math.round(c / 10000) * 10000, ideias = antes >= 10000 ? [['Igual', antes], ['10% a mais', antes * 1.1], ['20% a mais', antes * 1.2]].map(([t, c]) => [t, redondo(c)]) : [];
    const guarda = async (cents) => { must(await sb.from('month_goals').upsert({ business_id: S.biz.id, month: ym + '-01', cents }, { onConflict: 'business_id,month' })); closeSheet(); toast(cents ? 'Meta guardada ✅' : 'Meta retirada.', 'ok'); go('inicio', { quiet: true, keepScroll: true }); };
    const form = sheet('Meta do mês', `<label>Quanto você quer faturar em ${esc(MONTHS[Number(ym.slice(5, 7)) - 1])}?<span class="money-big"><span>R$</span><input name="valor" inputmode="decimal" autocomplete="off" maxlength="12" value="${esc(meta ? centsIn(meta) : '')}" placeholder="0,00"></span></label>
      ${ideias.length ? `<p class="hint">Em ${esc(MONTHS[Number(m0.slice(5, 7)) - 1])} foram ${esc(money(antes))}.</p><div class="qr-chips">${ideias.map(([t, c]) => `<button type="button" class="btn small ghost" data-meta="${c}">${t}: ${esc(money(c))}</button>`).join('')}</div>` : ''}
      <p class="hint">Conta os atendimentos feitos e os produtos vendidos. Vale também para os próximos meses, até você mudar. Só você vê.</p>
      ${meta ? '<button type="button" class="btn ghost block" id="semMeta">Tirar a meta</button>' : ''}`, { submitText: 'Guardar meta', onSubmit: async (f) => { const c = Math.round(parseBR(f.get('valor')) * 100); if (!(c > 0 && c <= 1e9)) throw new Error('Escreva a meta, por exemplo 10.000.'); await guarda(c); return false; } });
    $$('[data-meta]', form).forEach((b) => { b.onclick = () => { form.valor.value = centsIn(Number(b.dataset.meta)); }; });
    $('#semMeta', form)?.addEventListener('click', (e) => busy(e.currentTarget, () => guarda(0)));
  }

  /** null = não é o dono, ou a tabela ainda não existe: a tela segue sem os gastos. */
  async function loadExpenses(ym) {
    if (!isOwner()) return null;
    const { data, error } = await allRows(() => sb.from('expenses').select('id, day, what, cents, monthly, until').eq('business_id', S.biz.id).lt('day', ymAdd(ym, 1) + '-01').order('day').order('id'));
    if (error) { console.warn('gastos indisponíveis', error); return null; }
    return expensesIn(data, ym);
  }
  const sumCents = (l) => l.reduce((s, x) => s + x.cents, 0);
  const signed = (c) => (c < 0 ? '− ' : '') + money(Math.abs(c));
  // ---------- Taxa da maquininha (25/12): sai do que entrou no cartão (e no Pix, se cobrarem). Pelo dia em que o dinheiro entrou.
  const feePct = (m) => Number((m === 'cartao' ? S.biz.card_fee_pct : m === 'pix' ? S.biz.pix_fee_pct : 0) || 0);
  const hasFee = () => feePct('cartao') > 0 || feePct('pix') > 0;
  const feeOf = (rows) => Math.round(rows.reduce((s, x) => s + ((x.paid_cents || 0) * feePct(x.paid_method)) / 100, 0));
  /** Taxas de um período. vendas = as avulsas, que quem chama já leu. Sem taxa cadastrada, não lê nada. */
  async function feesIn(from, to, vendas) {
    if (!hasFee()) return 0;
    const [pg, pac] = await Promise.all([received(from, to), soldPackages(from, to)]);
    return feeOf([...pg, ...pac, ...vendas]);
  }
  const feeLabel = () => [feePct('cartao') ? `${pctTxt(feePct('cartao'))} no cartão` : '', feePct('pix') ? `${pctTxt(feePct('pix'))} no Pix` : ''].filter(Boolean).join(' e ');
  function openFees(depois) {
    const v = (x) => (x == null || !Number(x) ? '' : String(Number(x)).replace('.', ','));
    sheet('Taxa da maquininha', `<p>Quanto a maquininha fica de cada venda? O app desconta em "Quanto sobrou".</p>
      <div class="two"><label>Cartão (%)<input name="cartao" inputmode="decimal" maxlength="5" autocomplete="off" value="${esc(v(S.biz.card_fee_pct))}" placeholder="Ex.: 3,5"></label><label>Pix (%)<input name="pix" inputmode="decimal" maxlength="5" autocomplete="off" value="${esc(v(S.biz.pix_fee_pct))}" placeholder="0"></label></div>
      <p class="hint">Se débito e crédito têm taxas diferentes, ponha a média. Pix direto na sua conta costuma não ter taxa. Vale também para os meses que já passaram.</p>`, { onSubmit: async (f) => {
      const le = (k) => { const t = String(f.get(k) || '').replace('%', '').replace(',', '.').trim(); if (!t) return null; const n = Number(t); if (!(n >= 0 && n <= 20)) throw new Error('A taxa precisa ser um número de 0 a 20.'); return Math.round(n * 100) / 100 || null; };
      const muda = { card_fee_pct: le('cartao'), pix_fee_pct: le('pix') };
      must(await sb.from('businesses').update(muda).eq('id', S.biz.id)); Object.assign(S.biz, muda);
      toast('Taxa guardada ✅', 'ok'); if (S.tab === 'inicio') go('inicio', { quiet: true, keepScroll: true }); await saved(depois); return false;
    } });
  }

  /** As contas do "quanto sobrou". */
  const leftRows = (rev, com, gastos, vendas = 0, taxas = 0) => `<div class="com-list"><div class="com-row"><span><b>Faturamento</b></span><b>${esc(money(rev))}</b></div>
      ${vendas ? `<div class="com-row"><span><b>Produtos vendidos</b></span><b>${esc(money(vendas))}</b></div>` : ''}
      ${com ? `<div class="com-row"><span><b>Comissões</b></span><b>${esc(signed(-com))}</b></div>` : ''}
      ${taxas ? `<div class="com-row"><span><b>Taxa da maquininha</b><small>${esc(feeLabel())}</small></span><b>${esc(signed(-taxas))}</b></div>` : ''}
      <div class="com-row"><span><b>Gastos</b></span><b>${gastos ? esc(signed(-gastos)) : esc(money(0))}</b></div>
      <div class="com-row total"><span><b>Sobrou</b></span><b class="${rev + vendas - com - gastos - taxas < 0 ? 'neg' : ''}">${esc(signed(rev + vendas - com - gastos - taxas))}</b></div></div>`;

  // ---------- Acerto da comissão (23/12): quanto cada um ganhou no mês, quanto já recebeu e quanto falta.
  async function loadPayouts(ym) {
    const { data, error } = await sb.from('commission_payments').select('id, staff_id, cents, method, paid_on').eq('business_id', S.biz.id).eq('month', ym + '-01').order('paid_on').order('id').limit(500);
    if (error) { console.warn('acertos indisponíveis', error); return null; }
    return data;
  }
  /** Por pessoa com comissão (ou que já recebeu): ganhou, recebeu, falta (negativo = recebeu a mais). */
  function payoutRows(list, pays, vendas = []) {
    const m = new Map(), de = (id) => { if (!m.has(id)) m.set(id, { id, n: 0, c: 0, pagos: [] }); return m.get(id); };
    for (const b of list) if (b.staff_id && pctOf(b.staff_id) != null) { const r = de(b.staff_id); r.n++; r.c += charged(b); }
    for (const v of vendas) if (v.kind === 'gorjeta' && v.staff_id) { const r = de(v.staff_id); r.gorj = (r.gorj || 0) + v.cents; }
    for (const p of pays) de(p.staff_id).pagos.push(p);
    return [...m.values()].map((r) => { const ganhou = Math.round((r.c * (pctOf(r.id) || 0)) / 100) + (r.gorj || 0), recebeu = sumCents(r.pagos); return { ...r, ganhou, recebeu, falta: ganhou - recebeu }; }).sort((a, b) => b.ganhou - a.ganhou);
  }
  const feitosNoMes = async (ym) => must(await allRows(() => sb.from('bookings').select('id, starts_at, ends_at, status, price_cents, paid_cents, paid_at, deposit_cents, package_id, part1_at, staff_id').eq('business_id', S.biz.id).in('status', ['done', 'confirmed']).gte('starts_at', dayStartIso(ym + '-01')).lt('starts_at', dayStartIso(ymAdd(ym, 1) + '-01')).order('id'))).filter((b) => attended(b));
  async function openPayouts(ym) {
    const cur = ymOf(today()), [pays, feitos, vendas] = await Promise.all([loadPayouts(ym), feitosNoMes(ym), soldItems(dayStartIso(ym + '-01'), dayStartIso(ymAdd(ym, 1) + '-01'))]);
    if (!pays) throw new Error('Não consegui abrir os acertos. Tente de novo.');
    const rows = payoutRows(feitos, pays, vendas), falta = rows.reduce((s, r) => s + Math.max(0, r.falta), 0);
    const form = sheet('Comissões', `<div class="rep-nav"><button type="button" class="icon-btn" data-pm="${ymAdd(ym, -1)}" aria-label="Mês anterior">‹</button><b>${esc(monthName(ym))}</b>
        <button type="button" class="icon-btn" data-pm="${ymAdd(ym, 1)}" aria-label="Próximo mês" ${ym >= cur ? 'disabled style="visibility:hidden"' : ''}>›</button></div>
      <div class="rep-tiles"><div class="big"><small>Falta pagar</small><b>${esc(money(falta))}</b>${ym === cur && rows.length ? '<small>até agora; o mês ainda não acabou</small>' : ''}</div></div>
      ${rows.map((r) => `<div class="com-row"><span><b>${esc(staffName(r.id) || '—')}</b><small>ganhou ${esc(money(r.ganhou))}${r.gorj ? ` (${esc(money(r.gorj))} de gorjeta)` : ''}${r.recebeu ? ` · recebeu ${esc(money(r.recebeu))}` : ''}</small></span>
        ${r.falta > 0 ? `<button type="button" class="btn small primary" data-pagar="${r.id}">Pagar ${esc(money(r.falta))}</button>` : `<span class="chip ${r.falta < 0 ? 'warn' : 'ok'}">${r.falta < 0 ? `${esc(money(-r.falta))} a mais` : 'Tudo pago ✓'}</span>`}</div>
        ${r.pagos.map((p) => `<div class="com-row sub"><span><small>${esc(dayLabel(p.paid_on))} · ${esc(PAY[p.method] || '')}</small></span><small>${esc(money(p.cents))}</small><button type="button" class="icon-btn" data-despaga="${p.id}" aria-label="Desfazer pagamento de ${esc(money(p.cents))}">✕</button></div>`).join('')}`).join('')
        || '<p class="muted">Nenhuma comissão neste mês. Cadastre a porcentagem em Ajustes › Quem atende › Editar.</p>'}
      <p class="hint">O pagamento da comissão não entra nos gastos: em "Quanto sobrou" ela já é descontada.${ym < cur ? ' A conta usa a porcentagem de hoje.' : ''}</p>`);
    $$('[data-pm]', form).forEach((b) => { b.onclick = () => { b.disabled = true; openPayouts(b.dataset.pm).catch(fatal).finally(() => { b.disabled = false; }); }; });
    $$('[data-pagar]', form).forEach((b) => { b.onclick = () => payStaff(rows.find((r) => r.id === b.dataset.pagar), ym); });
    $$('[data-despaga]', form).forEach((b) => { b.onclick = () => { const p = pays.find((x) => x.id === b.dataset.despaga); if (confirm(`Desfazer o pagamento de ${money(p.cents)}?`)) busy(b, async () => { must(await sb.from('commission_payments').delete().eq('id', p.id)); toast('Pagamento desfeito.', 'ok'); await openPayouts(ym); }); }; });
  }
  function payStaff(r, ym) {
    const id = newId(), last = store.get('payMethod'), sel = PAY[last] ? last : 'pix', nome = staffName(r.id);
    sheet(`Pagar ${firstName(nome) || nome}`, `<p>Comissão de ${esc(monthName(ym))}: ganhou ${esc(money(r.ganhou))}${r.recebeu ? ` e já recebeu ${esc(money(r.recebeu))}` : ''}.</p>
      <label>Quanto você pagou?<span class="money-big"><span>R$</span><input name="value" inputmode="decimal" autocomplete="off" maxlength="12" value="${esc(centsIn(r.falta))}"></span></label>
      <div class="pay-opts" role="radiogroup" aria-label="Como pagou">${Object.entries(PAY).map(([k, t]) => `<label><input type="radio" name="method" value="${k}" ${k === sel ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div>
      <label>Dia<input name="day" type="date" value="${today()}" max="${today()}" required></label>
      <p class="hint">Aqui você só anota. O dinheiro você manda pelo seu banco.</p>`, { submitText: 'Anotar pagamento', onSubmit: async (f) => {
      const cents = parseMoney(f.get('value')), dia = String(f.get('day'));
      if (!cents) throw new Error('Confira o valor, por exemplo 80 ou 80,50.');
      if (!/^\d{4}-\d\d-\d\d$/.test(dia)) throw new Error('Escolha o dia.');
      await putOnce('commission_payments', { id, business_id: S.biz.id, staff_id: r.id, month: ym + '-01', cents, method: PAY[f.get('method')] ? String(f.get('method')) : 'pix', paid_on: dia });
      toast(`Anotado: ${money(cents)} para ${firstName(nome) || nome} ✅`, 'ok');
      await saved(() => openPayouts(ym));
      if (S.tab === 'inicio') go('inicio', { quiet: true, keepScroll: true });
      return false;
    } });
  }

  async function openExpenses(ym) {
    const cur = ymOf(today()), [vendas, gastos, bk] = await Promise.all([soldItems(dayStartIso(ym + '-01'), dayStartIso(ymAdd(ym, 1) + '-01')), loadExpenses(ym),
      allRows(() => sb.from('bookings').select('id, starts_at, ends_at, status, price_cents, paid_cents, paid_at, deposit_cents, package_id, part1_at, staff_id').eq('business_id', S.biz.id).in('status', ['done', 'confirmed']).gte('starts_at', dayStartIso(ym + '-01')).lt('starts_at', dayStartIso(ymAdd(ym, 1) + '-01')).order('id'))]);
    if (!gastos) throw new Error('Não consegui abrir os gastos. Tente de novo.');
    const id = newId(), feitos = must(bk).filter((b) => attended(b)), rev = feitos.reduce((s, b) => s + charged(b), 0), t = today(), taxas = await feesIn(dayStartIso(ym + '-01'), dayStartIso(ymAdd(ym, 1) + '-01'), vendas);
    const form = sheet('Gastos do mês', `<div class="rep-nav">
        <button type="button" class="icon-btn" data-gm="${ymAdd(ym, -1)}" aria-label="Mês anterior">‹</button><b>${esc(monthName(ym))}</b>
        <button type="button" class="icon-btn" data-gm="${ymAdd(ym, 1)}" aria-label="Próximo mês" ${ym >= cur ? 'disabled style="visibility:hidden"' : ''}>›</button></div>
      ${leftRows(rev, commissionOf(feitos), sumCents(gastos), soProdutos(vendas), taxas)}
      <p><button type="button" class="link-btn" id="goFees">${hasFee() ? 'Mudar a taxa da maquininha' : 'Descontar a taxa da maquininha'}</button></p>
      ${ym === cur ? '<p class="hint">Faturamento até agora. Os gastos são os do mês inteiro.</p>' : ''}
      ${gastos.length ? `<h4>Anotados</h4><div class="com-list">${gastos.map((x) => `<div class="com-row"><span><b>${esc(x.what)}</b><small>dia ${Number(x.day.slice(8))}${x.monthly ? ' · todo mês' : ''}</small></span><b>${esc(money(x.cents))}</b><button type="button" class="icon-btn" data-gx="${x.id}" aria-label="Remover ${esc(x.what)}">✕</button></div>`).join('')}</div>` : ''}
      <h4>Anotar um gasto</h4>
      <label>O que foi<input name="what" maxlength="80" required placeholder="Ex.: aluguel, produtos, luz"></label>
      <div class="two"><label>Valor (R$)<input name="valor" inputmode="decimal" maxlength="12" required placeholder="0,00"></label>
        <label>Dia<input name="day" type="date" value="${ym === cur ? t : ym + '-01'}" min="${ym}-01" max="${addDays(ymAdd(ym, 1) + '-01', -1)}" required></label></div>
      <label class="switch"><input type="checkbox" name="monthly"><span>Todo mês (aluguel, internet, salário…)</span></label>`, { submitText: 'Anotar', onSubmit: async (f) => {
      const cents = parseMoney(f.get('valor')), what = String(f.get('what')).trim();
      if (!what) throw new Error('Escreva o que foi.');
      if (!cents) throw new Error('Confira o valor, por exemplo 80 ou 80,50.');
      await putOnce('expenses', { id, business_id: S.biz.id, day: String(f.get('day')), what, cents, monthly: !!f.get('monthly') });
      toast('Gasto anotado ✅', 'ok');
      await saved(() => openExpenses(ym));
      if (S.tab === 'inicio') go('inicio', { quiet: true, keepScroll: true });
      return false;
    } });
    $('#goFees', form).onclick = () => openFees(() => openExpenses(ym));
    const depois = async () => { await openExpenses(ym); if (S.tab === 'inicio') go('inicio', { quiet: true, keepScroll: true }); };
    $$('[data-gm]', form).forEach((b) => { b.onclick = () => { b.disabled = true; openExpenses(b.dataset.gm).catch(fatal).finally(() => { b.disabled = false; }); }; });
    $$('[data-gx]', form).forEach((b) => { b.onclick = () => {
      const x = gastos.find((g) => g.id === b.dataset.gx), apaga = async () => must(await sb.from('expenses').delete().eq('id', x.id));
      const seguiu = x.monthly && ym < cur && (!x.until || ymOf(x.until) > ym); // aberto no mês em que começou: apagar aqui tira também dos meses seguintes, e o app não dizia
      if (!x.monthly || ymOf(x.day) === ym) { if (confirm(`Remover "${x.what}" (${money(x.cents)})?${seguiu ? ' É um gasto de todo mês: ele some também dos meses seguintes.' : ''}`)) apaga().then(depois).catch(fatal); return; }
      // De todo mês, e já contou em outros: parar daqui para a frente não mexe no que passou.
      const g = sheet('Remover gasto de todo mês', `<p><b>${esc(x.what)}</b> · ${esc(money(x.cents))} por mês, desde ${esc(monthName(ymOf(x.day)))}.</p><div class="stack">
        <button type="button" class="btn danger block" data-gr="para">Parar a partir de ${esc(monthName(ym))}</button><button type="button" class="btn ghost block" data-gr="tudo">Apagar de todos os meses</button><button type="button" class="btn ghost block" data-gr="">Voltar</button></div>`);
      $$('[data-gr]', g).forEach((r) => { r.onclick = () => busy(r, async () => {
        if (r.dataset.gr === 'tudo') await apaga(); else if (r.dataset.gr === 'para') must(await sb.from('expenses').update({ until: addDays(ym + '-01', -1) }).eq('id', x.id));
        await depois();
      }); });
    }; });
  }

  // ---------- Quanto da agenda encheu (25/12): tempo atendido ÷ tempo aberto de cada pessoa, sem folga nem bloqueio.
  const PARTES = [['de manhã', 0, 720], ['à tarde', 720, 1080], ['à noite', 1080, 1440]];
  /** days = dias que já passaram; feitos = atendidos; blocks = folgas. Devolve minutos { aberto, cheio } no total, por pessoa, por dia da semana e por parte do dia. */
  function occupancy(days, staff, feitos, blocks) {
    const T = (x) => new Date(x).getTime(), soma = () => ({ aberto: 0, cheio: 0 }), r = { total: soma(), gente: new Map(), dia: new Map(), parte: new Map(), vezes: new Map() }, por = (m, k) => { if (!m.has(k)) m.set(k, soma()); return m.get(k); };
    const tira = (l, a, b) => l.flatMap(([s, e]) => (b <= s || a >= e ? [[s, e]] : [[s, Math.min(a, e)], [Math.max(b, s), e]].filter(([x, y]) => y > x))), cruza = (l, a, b) => l.reduce((n, [s, e]) => n + Math.max(0, Math.min(e, b) - Math.max(s, a)), 0) / MIN;
    for (const d of days) {
      const w = weekdayOf(d), hs = hoursOn(d).map((h) => [T(localToUtc(d, h.opens.slice(0, 5), tz())), T(localToUtc(d, h.closes.slice(0, 5), tz()))]); if (!hs.length) continue;
      const ini = T(dayStartIso(d)), fim = T(dayStartIso(addDays(d, 1)));
      for (const p of staff) {
        let livre = hs; for (const x of [...offHours([p], d, tz()), ...blocks.filter((b) => (!b.staff_id || b.staff_id === p.id) && T(b.starts_at) < fim && T(b.ends_at) > ini)]) livre = tira(livre, T(x.starts_at), T(x.ends_at));
        const meus = feitos.filter((b) => b.staff_id === p.id && T(b.starts_at) < fim && T(b.ends_at) > ini);
        for (const [nome, a, b] of PARTES) {
          const x = ini + a * MIN, y = ini + b * MIN, aberto = cruza(livre, x, y), cheio = meus.reduce((n, m) => n + cruza(livre, Math.max(x, T(m.starts_at)), Math.min(y, T(m.ends_at))), 0);
          if (aberto) for (const k of [r.total, por(r.gente, p.id), por(r.dia, w), por(r.parte, `${w} ${nome}`)]) { k.aberto += aberto; k.cheio += cheio; }
          if (aberto) r.vezes.set(`${w} ${nome}`, (r.vezes.get(`${w} ${nome}`) || 0) + 1);
        }
      }
    }
    return r;
  }
  const fullPct = (x) => (x.aberto ? Math.round((x.cheio / x.aberto) * 100) : 0);
  function occHtml(o) {
    if (o.total.aberto < 60) return '';
    const barra = (rows) => `<div class="rep-bars">${rows.map(([t, x]) => `<div class="rep-bar"><span>${esc(t)}</span><i style="--w:${Math.min(100, fullPct(x))}%"></i><em>${fullPct(x)}%</em></div>`).join('')}</div>`;
    const partes = [...o.parte].filter(([k, x]) => x.aberto / o.vezes.get(k) >= 120) // a última hora do dia sozinha não é uma "noite vazia"
     .map(([k, x]) => [`${WD[Number(k[0])].toLowerCase()} ${k.slice(2)}`, fullPct(x)]).sort((a, b) => a[1] - b[1]), vazio = partes[0], lotado = partes[partes.length - 1];
    return `<h4>Quanto da agenda encheu · ${fullPct(o.total)}%</h4>${o.gente.size > 1 ? barra([...o.gente].map(([id, x]) => [staffName(id), x]).sort((a, b) => fullPct(b[1]) - fullPct(a[1]))) : ''}${barra(WEEK_ORDER.filter((w) => o.dia.has(w)).map((w) => [WD[w], o.dia.get(w)]))}
      ${partes.length > 1 && vazio[1] < lotado[1] ? `<p class="hint">Mais vazio: <b>${esc(vazio[0])}</b> (${vazio[1]}%). Mais cheio: <b>${esc(lotado[0])}</b> (${lotado[1]}%).${vazio[1] < 50 ? ' <button type="button" class="link-btn" id="repCall">Chamar quem sumiu</button>' : ''}</p>` : ''}`;
  }

  async function openReport(ym) {
    const cur = ymOf(today());
    const from = dayStartIso(ymAdd(ym, -1) + '-01'), mid = dayStartIso(ym + '-01'), to = dayStartIso(ymAdd(ym, 1) + '-01');
    const [folgas, avulsas, vendidos, gastos, bk, nc, pg] = await Promise.all([
      allRows(() => sb.from('bookings').select('staff_id, starts_at, ends_at').eq('business_id', S.biz.id).eq('status', 'block').lt('starts_at', to).gt('ends_at', mid).order('id')),
      soldItems(mid, to),
      soldPackages(mid, to),
      loadExpenses(ym),
      allRows(() => sb.from('bookings').select('starts_at, ends_at, status, price_cents, paid_cents, paid_method, paid_at, service_id, extra_service_ids, staff_id, client_id, client_name, created_by, service_label, package_id, deposit_cents, part1_cents, part1_method, part1_at')
        .eq('business_id', S.biz.id).neq('status', 'block').gte('starts_at', from).lt('starts_at', to).order('id')),
      sb.from('clients').select('id', { count: 'exact', head: true }).eq('business_id', S.biz.id).is('imported_at', null).gte('created_at', mid).lt('created_at', to), // quem o dono trouxe já era cliente
      // Recebido no mês (pela data do pagamento, inclui sinal de horário de outro mês)
      received(mid, to),
    ]);
    const all = must(bk), paidRows = [...pg, ...vendidos, ...avulsas];
    if (nc.error) throw new Error(friendly(nc.error));
    const now = Date.now();
    const doMes = (b) => new Date(b.starts_at) >= new Date(mid); // como texto, o horário da meia-noite do dia 1º caía no mês anterior: o banco escreve +00:00 e o app, .000Z
    const inMonth = all.filter(doMes);
    // 24/12: no mês que ainda não acabou, compara com o mesmo pedaço do mês passado. Antes, no dia 5, aparecia "▼ 80%".
    const nowP = localParts(new Date(), tz()), antes = ymAdd(ym, -1), fimAntes = addDays(ym + '-01', -1), mesmoDia = `${antes}-${nowP.date.slice(8)}`;
    const corte = ym === cur ? localToUtc(mesmoDia < fimAntes ? mesmoDia : fimAntes, nowP.time, tz()).getTime() : Infinity;
    const prevRev = all.filter((b) => !doMes(b) && attended(b, now) && new Date(b.starts_at).getTime() < corte).reduce((s, b) => s + charged(b), 0);
    const A = inMonth.filter((b) => attended(b, now));
    const rev = A.reduce((s, b) => s + charged(b), 0);
    const ahead = inMonth.filter((b) => ['pending', 'confirmed'].includes(b.status) && new Date(b.starts_at).getTime() >= now);
    const aheadRev = ahead.reduce((s, b) => s + (b.price_cents || 0), 0);
    const noshow = inMonth.filter((b) => b.status === 'noshow').length;
    const cancelled = inMonth.filter((b) => b.status === 'cancelled').length;
    const priced = A.filter((b) => b.paid_at || b.price_cents != null);
    const ticket = priced.length ? Math.round(priced.reduce((s, b) => s + charged(b), 0) / priced.length) : 0;
    const people = new Set(A.map((b) => b.client_id).filter(Boolean)).size;
    const diff = prevRev ? Math.round(((rev - prevRev) / prevRev) * 100) : null;

    const group = (list, key) => {
      const m = new Map();
      for (const b of list) { const k = key(b); if (k == null) continue; const x = m.get(k) || { n: 0, c: 0 }; x.n++; x.c += charged(b); m.set(k, x); }
      return m;
    };
    // Comissão: % de cada profissional sobre o valor dos atendimentos dela no mês
    const comRows = [...group(A, (b) => b.staff_id)].map(([k, v]) => ({ id: k, name: staffName(k) || '—', ...v, pct: pctOf(k) }))
      .filter((r) => r.pct != null).sort((a, b) => b.c - a.c);
    const comTotal = comRows.reduce((s, r) => s + Math.round((r.c * r.pct) / 100), 0);
    const recTotal = paidRows.reduce((s, b) => s + (b.paid_cents || 0), 0);
    const recRows = Object.keys(PAY).map((k) => ({ label: PAY[k], n: paidRows.filter((b) => b.paid_method === k).reduce((s, b) => s + (b.paid_cents || 0), 0) })).filter((r) => r.n);
    const bars = (rows, fmt = (r) => `${r.n}`) => {
      const max = Math.max(1, ...rows.map((r) => r.n));
      return `<div class="rep-bars">${rows.map((r) => `<div class="rep-bar"><span>${esc(r.label)}</span><i style="--w:${Math.round((r.n / max) * 100)}%"></i><em>${esc(fmt(r))}</em></div>`).join('')}</div>`;
    };
    // Serviços que mais saem: um horário com vários serviços (Corte + Barba) conta cada um; o valor é dividido
    // pelo preço de tabela de cada serviço (ou igual, se não tiver preço).
    const svcMap = new Map();
    for (const b of A) {
      const ids = [b.service_id, ...(b.extra_service_ids || [])].filter(Boolean);
      const prices = ids.map((id) => S.services.find((s) => s.id === id)?.price_cents || 0);
      const tot = prices.reduce((a, p) => a + p, 0);
      ids.forEach((id, i) => { const x = svcMap.get(id) || { n: 0, c: 0 }; x.n++; x.c += Math.round(charged(b) * (tot ? prices[i] / tot : 1 / ids.length)); svcMap.set(id, x); });
    }
    const bySvc = [...svcMap].map(([k, v]) => ({ label: svcName(k) || 'Serviço apagado', ...v })).sort((a, b) => b.n - a.n || b.c - a.c).slice(0, 6);
    const pm = new Map(); for (const x of avulsas) if (x.kind === 'produto') { const k = normName(saleName(x)), y = pm.get(k) || { label: saleName(x), n: 0, c: 0 }; y.n += x.qty || 1; y.c += x.cents; pm.set(k, y); }
    const prodRows = [...pm.values()].sort((a, b) => b.c - a.c).slice(0, 8);
    const byWd = group(A, (b) => partsOf(b.starts_at).weekday);
    // Só dias inteiros que já passaram, e a partir do dia em que o negócio entrou no Entre
    const entrou = partsOf(S.biz.created_at || mid).date, passados = []; for (let d = ym + '-01'; ymOf(d) === ym && d < today(); d = addDays(d, 1)) if (d >= entrou) passados.push(d);
    const occ = A.length ? occHtml(occupancy(passados, S.staff.filter((p) => p.active), A, must(folgas))) : '';
    const wdRows = WEEK_ORDER.filter((w) => byWd.has(w) || S.hours.some((h) => h.weekday === w)).map((w) => ({ label: WD[w], n: byWd.get(w)?.n || 0 }));
    const byHour = group(A, (b) => partsOf(b.starts_at).time.slice(0, 2));
    const hourRows = [...byHour].sort((a, b) => a[0].localeCompare(b[0])).map(([h, v]) => ({ label: `${Number(h)}h`, ...v }));
    const byStaff = [...group(A, (b) => b.staff_id)].map(([k, v]) => ({ label: staffName(k) || '—', ...v })).sort((a, b) => b.n - a.n);
    const valid = inMonth.filter((b) => b.status !== 'cancelled');
    const byOrigin = group(valid, (b) => b.created_by);
    const originRows = ['assistant', 'link', 'owner'].filter((k) => byOrigin.has(k)).map((k) => ({ label: ORIGIN[k], n: byOrigin.get(k).n }));
    const pct = (n, d) => (d ? Math.round((n / d) * 100) : 0);

    const body = `<div class="rep-nav">
        <button type="button" class="icon-btn" data-ym="${ymAdd(ym, -1)}" aria-label="Mês anterior">‹</button>
        <b>${esc(monthName(ym))}</b>
        <button type="button" class="icon-btn" data-ym="${ymAdd(ym, 1)}" aria-label="Próximo mês" ${ym >= cur ? 'disabled style="visibility:hidden"' : ''}>›</button>
      </div>
      <p class="center"><button type="button" class="link-btn" id="repYear">Ver ${ym.slice(0, 4)} inteiro</button></p>
      <div class="rep-tiles">
        <div class="big"><small>Faturamento${ym === cur ? ' até agora' : ''}</small><b>${esc(money(rev))}</b>
          <small>${diff == null ? '' : `<span class="${diff >= 0 ? 'up' : 'down'}">${diff >= 0 ? '▲' : '▼'} ${Math.abs(diff)}%</span> em relação a ${esc(MONTHS[Number(antes.slice(5, 7)) - 1])}${ym === cur ? ', até o mesmo dia' : ''}`}${ahead.length ? `${diff == null ? '' : ' · '}+ ${esc(money(aheadRev))} ainda agendado` : ''}</small></div>
        <div><b>${A.length}</b><small>atendimentos</small></div>
        <div><b>${people}</b><small>pessoas atendidas</small></div>
        <div><b>${esc(money(ticket))}</b><small>valor médio por atendimento</small></div>
        <div><b>${nc.count || 0}</b><small>cliente${nc.count === 1 ? ' novo' : 's novos'}</small></div>
        <div><b>${noshow}</b><small>falta${noshow === 1 ? '' : 's'}${noshow ? ` (${pct(noshow, noshow + A.length)}%)` : ''}</small></div>
        <div><b>${cancelled}</b><small>cancelados</small></div>
      </div>
      ${gastos ? `<h4>Quanto sobrou</h4>${leftRows(rev, comTotal, sumCents(gastos), soProdutos(avulsas), feeOf(paidRows))}<p><button type="button" class="link-btn" id="repExp">${gastos.length ? 'Ver e anotar gastos' : 'Anotar os gastos do mês'}</button></p>` : ''}
      ${A.length ? `<h4>Serviços que mais saem</h4>${bars(bySvc, (r) => `${r.n}× · ${money(r.c)}`)}
        ${occ}
        <h4>Atendimentos por dia</h4>${bars(wdRows)}
        <h4>Horários mais procurados</h4>${bars(hourRows)}
        ${byStaff.length > 1 ? `<h4>Quem atendeu</h4>${bars(byStaff, (r) => `${r.n} · ${money(r.c)}`)}` : ''}`
        : '<p class="muted">Nenhum atendimento neste mês.</p>'}
      ${prodRows.length ? `<h4>Produtos vendidos · ${esc(money(soProdutos(avulsas)))}</h4>${bars(prodRows, (r) => `${r.n}× · ${money(r.c)}`)}` : ''}
      ${comRows.length ? `<h4>Comissões</h4><div class="com-list">${comRows.map((r) => `<div class="com-row"><span><b>${esc(r.name)}</b><small>${r.n} atendimento${r.n === 1 ? '' : 's'} · ${esc(money(r.c))} × ${String(r.pct).replace('.', ',')}%</small></span><b>${esc(money(Math.round((r.c * r.pct) / 100)))}</b></div>`).join('')}
        ${comRows.length > 1 ? `<div class="com-row total"><span><b>Total de comissões</b></span><b>${esc(money(comTotal))}</b></div>` : ''}</div><p><button type="button" class="link-btn" id="repCom">Ver o que já paguei e o que falta</button></p>` : ''}
      ${recRows.length ? `<h4>Recebido no mês · ${esc(money(recTotal))}</h4>${bars(recRows, (r) => money(r.n))}${vendidos.length ? `<p class="hint">${esc(soldTxt(vendidos))}</p>` : ''}` : ''}
      ${originRows.length ? `<h4>De onde vieram os agendamentos</h4>${bars(originRows)}` : ''}
      <p class="hint">Conta como atendimento o que foi marcado como "Atendimento feito" ou confirmado com horário que já passou. Faltas e cancelados ficam fora do faturamento. Quando você registra o pagamento, vale o valor recebido.${comRows.length ? ' A comissão é calculada sobre esse valor.' : ''}</p>`;
    const form = sheet('Relatório do mês', body + (inMonth.length ? '<button type="button" class="btn ghost block" id="repCsv">Baixar planilha do mês</button>' : '') + '<button type="button" class="btn ghost block" id="repConta">Planilha para o contador</button>');
    $('#repYear', form).onclick = (e) => busy(e.currentTarget, () => openYear(ym.slice(0, 4)));
    $('#repConta', form).onclick = (e) => busy(e.currentTarget, () => accountantCsv(ym, ym));
    $$('[data-ym]', form).forEach((b) => { b.onclick = () => { b.disabled = true; openReport(b.dataset.ym).catch(fatal).finally(() => { b.disabled = false; }); }; });
    $('#repCom', form)?.addEventListener('click', () => openPayouts(ym).catch(fatal));
    $('#repCall', form)?.addEventListener('click', () => { closeSheet(); go('clientes', { sub: 'voltar' }); });
    $('#repExp', form)?.addEventListener('click', () => openExpenses(ym).catch(fatal));
    // Planilha (abre no Excel e no Google Planilhas): um atendimento por linha
    $('#repCsv', form)?.addEventListener('click', () => {
      saveCsv(`entre-${ym}.csv`, [BOOK_COLS, ...[...inMonth].sort((a, b) => a.starts_at.localeCompare(b.starts_at)).map(bookCells)]).catch(fatal);
    });
  }

  // ---------- O ano inteiro (24/12): os 12 meses lado a lado, e a planilha do contador.
  const spanIso = (a, b) => [dayStartIso(a + '-01'), dayStartIso(ymAdd(b, 1) + '-01')];
  async function openYear(ano) {
    const cur = ymOf(today()), [from, to] = spanIso(`${ano}-01`, `${ano}-12`), meses = Array.from({ length: 12 }, (_, i) => `${ano}-${String(i + 1).padStart(2, '0')}`).filter((m) => m <= cur);
    const [bk, vendas, gs, recs] = await Promise.all([
      allRows(() => sb.from('bookings').select('starts_at, ends_at, status, price_cents, paid_cents, paid_at, deposit_cents, package_id, part1_at, staff_id').eq('business_id', S.biz.id).in('status', ['done', 'confirmed']).gte('starts_at', from).lt('starts_at', to).order('id')),
      soldItems(from, to),
      allRows(() => sb.from('expenses').select('id, day, what, cents, monthly, until').eq('business_id', S.biz.id).lt('day', `${Number(ano) + 1}-01-01`).order('day').order('id')),
      hasFee() ? Promise.all([received(from, to), soldPackages(from, to)]).then((x) => x.flat()) : [],
    ]);
    const mesDe = (iso) => ymOf(partsOf(iso).date), feitos = must(bk).filter((b) => attended(b)), gastos = ouVazio(gs); // sem os gastos, "sobrou" sairia maior em todos os meses
    const l = meses.map((m) => {
      const A = feitos.filter((b) => mesDe(b.starts_at) === m), rev = A.reduce((s, b) => s + charged(b), 0), prod = soProdutos(vendas.filter((v) => mesDe(v.at) === m)), com = commissionOf(A), gasto = sumCents(expensesIn(gastos, m));
      const taxa = feeOf([...recs.filter((x) => mesDe(x.em || x.sold_at) === m), ...vendas.filter((v) => mesDe(v.at) === m)]);
      return { m, n: A.length, rev, prod, com, gasto, taxa };
    }).map((x) => ({ ...x, sobrou: x.rev + x.prod - x.com - x.gasto - x.taxa, vazio: !x.n && !x.prod && !x.gasto }));
    const cheios = l.filter((x) => !x.vazio), fechados = cheios.filter((x) => x.m !== cur && x.n), soma = (k) => l.reduce((s, x) => s + x[k], 0), melhor = cheios.filter((x) => x.rev).sort((a, b) => b.rev - a.rev)[0], max = Math.max(1, ...l.map((x) => x.rev));
    const nome = (m) => MONTHS[Number(m.slice(5, 7)) - 1], cap = (t) => t[0].toUpperCase() + t.slice(1);
    const form = sheet('O ano inteiro', `<div class="rep-nav"><button type="button" class="icon-btn" data-ano="${Number(ano) - 1}" aria-label="Ano anterior">‹</button><b>${ano}</b>
        <button type="button" class="icon-btn" data-ano="${Number(ano) + 1}" aria-label="Próximo ano" ${ano >= cur.slice(0, 4) ? 'disabled style="visibility:hidden"' : ''}>›</button></div>
      <div class="rep-tiles"><div class="big"><small>Faturamento${ano === cur.slice(0, 4) ? ' até agora' : ''}</small><b>${esc(money(soma('rev')))}</b><small>${soma('n')} atendimento${soma('n') === 1 ? '' : 's'}</small></div>
        <div><b>${esc(money(fechados.length ? Math.round(fechados.reduce((s, x) => s + x.rev, 0) / fechados.length / 100) * 100 : 0))}</b><small>média por mês${ano === cur.slice(0, 4) ? ' já fechado' : ''}</small></div>
        <div><b>${melhor ? esc(cap(nome(melhor.m))) : '—'}</b><small>melhor mês</small></div></div>
      ${cheios.length ? `<h4>Mês a mês</h4><div class="year">${[...l].reverse().filter((x) => !x.vazio).map((x) => `<button type="button" class="year-row" data-mes="${x.m}"><span><b>${esc(cap(nome(x.m)))}</b><b>${esc(money(x.rev))}</b></span><i style="--w:${Math.round((x.rev / max) * 100)}%"></i>
        <small>${x.n} atendimento${x.n === 1 ? '' : 's'}${x.m === cur ? ' até agora' : ''} · sobrou <b class="${x.sobrou < 0 ? 'neg' : 'pos'}">${esc(signed(x.sobrou))}</b></small></button>`).join('')}</div>
      <h4>Quanto sobrou no ano</h4>${leftRows(soma('rev'), soma('com'), soma('gasto'), soma('prod'), soma('taxa'))}` : '<p class="muted">Nada neste ano.</p>'}
      <button type="button" class="btn ghost block" id="anoConta">Planilha para o contador</button>
      <p class="hint">A comissão usa a porcentagem de hoje. Toque num mês para ver o relatório dele.</p>`);
    $$('[data-ano]', form).forEach((b) => { b.onclick = () => { b.disabled = true; openYear(b.dataset.ano).catch(fatal).finally(() => { b.disabled = false; }); }; });
    $$('[data-mes]', form).forEach((b) => { b.onclick = () => { b.disabled = true; openReport(b.dataset.mes).catch(fatal).finally(() => { b.disabled = false; }); }; });
    $('#anoConta', form).onclick = (e) => busy(e.currentTarget, () => accountantCsv(`${ano}-01`, `${ano}-12`));
  }
  /** Tudo o que entrou e saiu, pelo dia do pagamento. Sem o nome dos clientes: o contador não precisa dele. Falhou uma parte, não sai planilha pela metade. */
  async function accountantCsv(a, b) {
    const [from, to] = spanIso(a, b), t = today(), pedaco = (q) => q.then(must);
    const [vales, pg, pac, av, gs, com] = await Promise.all([
      pedaco(allRows(() => sb.from('gifts').select('id, code, cents, method, sold_at').eq('business_id', S.biz.id).gte('sold_at', from).lt('sold_at', to).order('sold_at').order('id'))),
      received(from, to, 'id, paid_cents, paid_method, paid_at, part1_cents, part1_method, part1_at, service_id, service_label'),
      pedaco(allRows(() => sb.from('packages').select('id, name, price_cents, paid_method, sold_at').eq('business_id', S.biz.id).gte('sold_at', from).lt('sold_at', to).order('sold_at').order('id'))),
      pedaco(allRows(() => sb.from('sales').select('id, kind, what, cents, method, staff_id, at').eq('business_id', S.biz.id).gte('at', from).lt('at', to).order('at').order('id'))),
      pedaco(allRows(() => sb.from('expenses').select('id, day, what, cents, monthly, until').eq('business_id', S.biz.id).lt('day', ymAdd(b, 1) + '-01').order('day').order('id'))),
      pedaco(allRows(() => sb.from('commission_payments').select('id, staff_id, cents, method, paid_on').eq('business_id', S.biz.id).gte('paid_on', a + '-01').lt('paid_on', ymAdd(b, 1) + '-01').order('paid_on').order('id'))),
    ]);
    const dia = (iso) => partsOf(iso).date, l = [
      ...pg.filter((x) => x.paid_cents).map((x) => [dia(x.em), x.parte === 'sinal' ? 'Sinal' : 'Atendimento', bkSvc(x), x.paid_method, x.paid_cents, 0]),
      ...pac.filter((x) => x.price_cents > 0).map((x) => [dia(x.sold_at), 'Pacote', x.name, x.paid_method, x.price_cents, 0]),
      ...vales.map((x) => [dia(x.sold_at), 'Vale-presente', x.code, x.method, x.cents, 0]),
      ...av.map((x) => [dia(x.at), x.kind === 'gorjeta' ? 'Gorjeta (da equipe)' : 'Produto', x.kind === 'gorjeta' ? staffName(x.staff_id) : x.what, x.method, x.cents, 0]),
      ...com.map((x) => [x.paid_on, 'Comissão paga', staffName(x.staff_id), x.method, 0, x.cents]),
    ];
    for (let m = a; m <= b; m = ymAdd(m, 1)) for (const x of expensesIn(gs, m)) { const fim = addDays(ymAdd(m, 1) + '-01', -1), d = `${m}-${x.day.slice(8)}`, em = d < fim ? d : fim; if (em <= t) l.push([em, 'Gasto', x.what, '', 0, x.cents]); }
    if (!l.length) return toast('Nada entrou nem saiu nesse período.', 'warn');
    l.sort((x, y) => x[0].localeCompare(y[0]));
    const soma = (i) => l.reduce((s, x) => s + x[i], 0);
    await saveCsv(`entre-contador-${a === b ? a : a.slice(0, 4)}.csv`, [['Data', 'Tipo', 'Descrição', 'Forma', 'Entrou', 'Saiu'], ...l.map(([d, tipo, oq, forma, e, s]) => [dmy(d), tipo, oq, PAY[forma] || '', e ? centsIn(e) : '', s ? centsIn(s) : '']), [], ['Total', '', '', '', centsIn(soma(4)), centsIn(soma(5))]]);
  }

  // ---------- Planilhas (abrem no Excel e no Google Planilhas)
  const dmy = (d) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;
  const BOOK_COLS = ['Data', 'Hora', 'Cliente', 'Serviço', 'Profissional', 'Situação', 'Preço', 'Recebido', 'Forma', 'Origem'];
  const bookCells = (b) => { const p = partsOf(b.starts_at); return [dmy(p.date), p.time, b.client_name, bkSvc(b), staffName(b.staff_id),
    STATUS[b.status]?.[0] || b.status, centsIn(b.price_cents), b.paid_at ? centsIn(b.paid_cents) : '', b.package_id ? 'Pacote' : payHow(b), ORIGIN[b.created_by] || '']; };
  function csvText(rows) {
    // Nome que começa com = + - @ viraria fórmula no Excel (qualquer um escreve o nome no link): o apóstrofo deixa como texto.
    // 24/12: também depois de vírgula, no meio do texto. No Excel em inglês é a vírgula que separa as colunas, e "Rui,=1+1" virava fórmula na coluna do lado.
    const cell = (v) => { let s = String(v ?? ''); if (/^[=+\-@\t\r\n]/.test(s)) s = "'" + s; s = s.replace(/([,\t\r\n]"*)(?=[=+\-@])/g, "$1'"); return /[;"\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    return '\ufeff' + rows.map((r) => r.map(cell).join(';')).join('\r\n');
  }
  async function saveCsv(name, rows) {
    const file = new File([csvText(rows)], name, { type: 'text/csv;charset=utf-8' });
    // No app do iPhone (ícone na tela de início) o download comum abre uma tela sem volta: ali vale o "Compartilhar", que salva em Arquivos.
    if (navigator.standalone === true && navigator.canShare?.({ files: [file] })) {
      try { return await navigator.share({ files: [file] }); } catch (e) { if (e.name === 'AbortError') return; } // fechou sem salvar; outro erro: tenta o comum
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file);
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  /** Ajustes › Minha conta: os Termos prometem a cópia dos dados em planilha a qualquer momento. */
  async function downloadClients() {
    const id = S.biz.id, now = new Date();
    const [cl, bk] = await Promise.all([
      allRows(() => sb.from('clients').select('id, name, phone, username, notes, birthday, booking_rule, created_at').eq('business_id', id).order('name').order('id')),
      allRows(() => sb.from('bookings').select('client_id, starts_at, status').eq('business_id', id).not('client_id', 'is', null).in('status', ['pending', 'confirmed', 'done', 'noshow']).order('starts_at').order('id')),
    ]);
    const info = new Map();
    for (const b of must(bk)) {
      const x = info.get(b.client_id) || info.set(b.client_id, { visits: 0, noshow: 0, last: '', next: '' }).get(b.client_id), past = new Date(b.starts_at) < now, d = dmy(partsOf(b.starts_at).date);
      if (b.status === 'noshow') x.noshow++; else if (past && b.status !== 'pending') { x.visits++; x.last = d; } else if (!past && !x.next) x.next = d;
    }
    const list = must(cl);
    if (!list.length) return toast('Ainda não há clientes para baixar.', 'warn');
    await saveCsv(`entre-clientes-${today()}.csv`, [['Nome', 'WhatsApp', 'Usuário', 'Aniversário', 'Anotações', 'Visitas', 'Faltas', 'Última visita', 'Próximo horário', 'Cliente desde'],
      ...list.map((c) => { const x = info.get(c.id) || {}; return [c.name, phoneText(c.phone), c.username || '', c.birthday ? c.birthday.split('-').reverse().join('/') : '', c.notes, x.visits || 0, x.noshow || 0, x.last, x.next, dmy(partsOf(c.created_at).date)]; })]);
  }
  async function downloadBookings() {
    const list = must(await allRows(() => sb.from('bookings').select('starts_at, status, price_cents, paid_cents, paid_method, paid_at, service_id, staff_id, client_name, created_by, service_label, note, package_id, part1_method, part1_at')
      .eq('business_id', S.biz.id).neq('status', 'block').order('starts_at').order('id')));
    if (!list.length) return toast('Ainda não há horários para baixar.', 'warn');
    await saveCsv(`entre-agenda-${today()}.csv`, [[...BOOK_COLS, 'Observação'], ...list.map((b) => [...bookCells(b), b.note])]);
  }

  // ------------------------------------------------------------------ Agenda
  // ---------- Folha do dia (24/12): a agenda no papel, ou em texto para mandar à equipe. Sem valores.
  /** Uma lista por pessoa. quem = só uma delas ('' = todas). Bloqueio do negócio todo entra em todas. */
  function dayGroups(list, quem = '') {
    const l = [...list].filter((b) => b.status !== 'cancelled').sort((a, b) => a.starts_at.localeCompare(b.starts_at)), de = (id) => l.filter((b) => b.staff_id === id || (b.status === 'block' && !b.staff_id));
    const g = S.staff.filter((p) => (quem ? p.id === quem : l.some((b) => b.staff_id === p.id))).map((p) => ({ nome: p.name, rows: de(p.id) })), soltos = quem ? [] : l.filter((b) => !b.staff_id && (b.status !== 'block' || !g.length));
    return soltos.length ? [...g, { nome: g.length ? 'Sem profissional' : S.biz.name, rows: soltos }] : g;
  }
  const dayLine = (b, tel) => {
    const [ini, fim] = [partsOf(b.starts_at).time, partsOf(b.ends_at).time], sit = { pending: 'a confirmar', noshow: 'faltou' }[b.status];
    if (b.status === 'block') { const h = blockHours(b); return { hora: h?.[1] === 'todo' ? 'Dia todo' : `${ini}–${fim}`, nome: b.note || 'Bloqueado', oque: '', obs: '', livre: true }; }
    return { hora: `${ini}–${fim}`, nome: [bookingName(b), sit && `(${sit})`].filter(Boolean).join(' '), oque: bkSvc(b), obs: b.note || '', tel: tel && b.clients?.phone ? phoneText(b.clients.phone) : '' };
  };
  function openDaySheet(d, list) {
    const pessoas = S.staff.filter((p) => p.active || list.some((b) => b.staff_id === p.id)), titulo = `${WD[weekdayOf(d)]}, ${dmy(d)}`;
    const form = sheet('Folha do dia', `<p><b>${esc(titulo)}</b></p>
      ${pessoas.length > 1 ? `<label>De quem<select name="quem"><option value="">Todo mundo</option>${pessoas.map((p) => `<option value="${p.id}" ${p.id === agStaff() ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>` : ''}
      <label class="switch"><input type="checkbox" name="tel"><span>Mostrar o telefone</span></label>
      <div class="stack"><button type="button" class="btn primary block" id="fdPrint">Imprimir</button><button type="button" class="btn ghost block" id="fdText">Mandar como texto</button></div>
      <p class="hint">Vai sem os valores. Se a impressão não abrir no seu celular, mande como texto.</p>`);
    const grupos = () => dayGroups(list, form.elements.quem?.value || '').map((g) => ({ ...g, rows: g.rows.map((b) => dayLine(b, form.tel.checked)) }));
    $('#fdPrint', form).onclick = () => {
      const g = grupos(); $('#folha')?.remove(); const f = document.createElement('div'); f.id = 'folha'; document.body.append(f); document.body.classList.add('tem-folha');
      f.innerHTML = g.length ? g.map((x) => `<section><header><b>${esc(S.biz.name)}</b><span>${esc(titulo)}</span></header><h1>${esc(x.nome)}</h1>
        <table><thead><tr><th>Hora</th><th>Nome</th><th>Serviço</th><th>Observação</th></tr></thead><tbody>${x.rows.map((r) => `<tr class="${r.livre ? 'off' : ''}"><td>${esc(r.hora)}</td><td>${esc(r.nome)}${r.tel ? `<br><small>${esc(r.tel)}</small>` : ''}</td><td>${esc(r.oque)}</td><td>${esc(r.obs)}</td></tr>`).join('')}
        ${'<tr class="blank"><td></td><td></td><td></td><td></td></tr>'.repeat(4)}</tbody></table></section>`).join('') : `<section><header><b>${esc(S.biz.name)}</b><span>${esc(titulo)}</span></header><p>Nada marcado neste dia.</p></section>`;
      closeSheet(); // a janela aberta sairia na folha
      // Some no primeiro toque depois de imprimir. O aviso "afterprint" não serve: no iPhone ele chega antes de a folha ser desenhada.
      setTimeout(() => { window.print(); setTimeout(() => document.addEventListener('pointerdown', () => { f.remove(); document.body.classList.remove('tem-folha'); }, { once: true, capture: true }), 300); }, 100);
    };
    $('#fdText', form).onclick = async () => {
      const g = grupos(), txt = `*${S.biz.name}* · ${titulo}\n\n${g.length ? g.map((x) => `*${x.nome}*\n${x.rows.map((r) => `${r.hora} ${[r.nome, r.oque, r.tel, r.obs].filter(Boolean).join(' · ')}`).join('\n')}`).join('\n\n') : 'Nada marcado neste dia.'}`;
      if (navigator.share) { try { await navigator.share({ text: txt }); } catch (e) { if (e.name !== 'AbortError') toast('Não consegui abrir. Tente de novo.', 'bad'); } return; }
      window.open('https://wa.me/?text=' + encodeURIComponent(txt), '_blank', 'noopener');
    };
  }

  VIEWS.agenda = async (opts = {}) => {
    const d = S.day || today();
    const start = addDays(d, -weekdayOf(d)); // domingo da semana
    const end = addDays(start, 7);
    const [bkRes, waitRes] = await Promise.all([
      allRows(() => sb.from('bookings').select(BOOK_SEL).eq('business_id', S.biz.id) // 24/12: numa semana com mais de 1.000 (os cancelados contam), o sábado vinha vazio
        .gte('starts_at', dayStartIso(start)).lt('starts_at', dayStartIso(end)).order('starts_at').order('id')),
      sb.from('waitlist').select('id', { count: 'exact', head: true }).eq('business_id', S.biz.id).eq('status', 'waiting'),
    ]);
    const so = agStaff(), tudo = soDe(must(bkRes), so), rows = tudo.filter((b) => b.status !== 'cancelled'), canc = tudo.filter((b) => b.status === 'cancelled' && partsOf(b.starts_at).date === d);
    const waitN = waitRes.error ? 0 : waitRes.count || 0;
    await loadInsights().catch(() => null); // para mostrar "pode faltar" nos horários
    const byDay = {};
    rows.forEach((b) => { (byDay[partsOf(b.starts_at).date] ||= []).push(b); });
    const t = today();
    const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
    const list = byDay[d] || [];
    const open = hoursOn(d);
    const m = Number(d.slice(5, 7)) - 1;
    const multi = S.staff.filter((p) => p.active).length > 1;
    const pref = store.get('agendaView'), aview = pref === 'semana' ? 'semana' : pref === 'grade' && multi ? 'grade' : 'lista', semana = aview === 'semana';
    const nSem = rows.filter((b) => b.status !== 'block').length;
    const nAt = list.filter((b) => b.status !== 'block').length;
    // Folga, feriado ou férias de todo mundo: o dia aparece fechado, com o motivo.
    const folga = (x) => (byDay[x] || []).find((b) => b.status === 'block' && !b.staff_id && blockHours(b)?.[1] === 'todo');
    const espec = specialOf(d) ? 'horário especial · ' : '';
    const dayTxt = folga(d) ? `fechado · ${folga(d).note || 'bloqueado'}${nAt ? ` · ${nAt} atendimento${nAt > 1 ? 's' : ''}` : ''}` : open.length
      ? `${espec}${open.map((h) => `${h.opens.slice(0, 5)}–${h.closes.slice(0, 5)}`).join(' e ')} · ${nAt ? `${nAt} atendimento${nAt > 1 ? 's' : ''}` : 'livre'}`
      : `fechado${nAt ? ` · ${nAt} atendimento${nAt > 1 ? 's' : ''}` : ''}`;
    const chev = '<svg class="go-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';

    if (stale(opts)) return;
    const weekHtml = `<div class="week">${days.map((x) => {
        const n = (byDay[x] || []).filter((b) => b.status !== 'block').length;
        const closed = !hoursOn(x).length || !!folga(x);
        return `<button type="button" data-day="${x}" class="${x === d ? 'sel' : ''} ${x === t ? 'today' : ''} ${closed ? 'closed' : ''}">
          <small>${WDS[weekdayOf(x)]}</small><b>${x.slice(8, 10)}</b><i>${n ? n : ''}</i></button>`;
      }).join('')}</div>`;
    const navHtml = `<div class="hero-nav">
        <button type="button" class="hero-round" id="prevW" aria-label="Semana anterior">${CHEV_L}</button>
        ${d !== t ? '<button type="button" class="hero-pill" id="todayBtn">Hoje</button>' : ''}
        <button type="button" class="hero-round flip" id="nextW" aria-label="Próxima semana">${CHEV_L}</button></div>`;
    $('#view').innerHTML = `${hero({ title: 'Agenda', kicker: `${MONTHS[m]} ${d.slice(0, 4)}`, art: ART.agenda, top: navHtml, bottom: weekHtml })}
      <div class="paper">
      <div class="day-head"><h3 class="sec-title">${semana ? `${start.slice(8, 10)}/${start.slice(5, 7)} a ${addDays(start, 6).slice(8, 10)}/${addDays(start, 6).slice(5, 7)}` : `${esc(WD[weekdayOf(d)])}, ${d.slice(8, 10)}/${d.slice(5, 7)}`}</h3><p>${semana ? `${nSem || 'nenhum'} atendimento${nSem === 1 || !nSem ? '' : 's'} na semana` : esc(dayTxt)}</p></div>
      ${multi ? staffLegend() : ''}
      <div class="seg ag-view-seg" role="group" aria-label="Como ver a agenda">${[['lista', 'Lista'], ...(multi ? [['grade', 'Por pessoa']] : []), ['semana', 'Semana']].map(([k, x]) => `<button type="button" data-aview="${k}" class="${aview === k ? 'sel' : ''}">${x}</button>`).join('')}</div>
      <section class="card">
        ${semana ? weekGrid(days, byDay, d) : multi && open.length && aview === 'grade' ? dayGrid(d, list, open)
          : list.length ? `<div class="list">${list.map((b) => bookingRow(b)).join('')}</div>` : `<p class="muted">${open.length ? (so ? `Nada marcado ${so === S.eu?.staff_id ? 'para você' : `com ${esc(staffName(so))}`} neste dia.` : 'Nenhum horário marcado neste dia.') : 'Fechado neste dia.'}</p>`}
      </section>
      ${canc.length && !semana ? `<details class="card canc"><summary>Cancelados neste dia (${canc.length})</summary><div class="list">${canc.map((b) => bookingRow(b)).join('')}</div></details>` : ''}
      <h3 class="sec-title">Ver mais</h3>
      <section class="card more-list">
        <button type="button" class="more-row" id="waitBtn"><span class="more-ic"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><path d="M17 8v4l2.5 1.5"/></svg></span>
          <span class="grow"><b>Lista de espera</b><small>${waitN ? `${waitN} pessoa${waitN > 1 ? 's' : ''} esperando vaga` : 'Ninguém esperando agora'}</small></span>
          ${waitN ? `<span class="more-count">${waitN}</span>` : ''}${chev}</button>
        <button type="button" class="more-row" id="newBlock"><span class="more-ic"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg></span>
          <span class="grow"><b>Bloquear horário</b><small>Folga, feriado, férias ou almoço</small></span>${chev}</button>
        <button type="button" class="more-row" id="absent"><span class="more-ic"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="8" r="3.5"/><path d="M3.5 20c.8-3.6 3.4-5.5 6.5-5.5 1.6 0 3.1.5 4.3 1.5"/><path d="M16.5 16.5l4 4M20.5 16.5l-4 4"/></svg></span>
          <span class="grow"><b>${multi ? 'Alguém não vem' : 'Não vou atender'}</b><small>Resolver quem já está marcado no dia</small></span>${chev}</button>
        ${isOwner() ? `<button type="button" class="more-row" id="newSpecial"><span class="more-ic"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4M12 12.5v5M9.5 15h5"/></svg></span>
          <span class="grow"><b>Abrir num dia especial</b><small>Domingo de dezembro, ou horário maior só num dia</small></span>${chev}</button>` : ''}
        <button type="button" class="more-row" id="daySheet"><span class="more-ic"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 8V3h10v5"/><path d="M7 17H4V9a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v8h-3"/><path d="M7 14h10v7H7z"/></svg></span>
          <span class="grow"><b>Folha do dia</b><small>Imprimir a agenda ou mandar para a equipe</small></span>${chev}</button>
        <button type="button" class="more-row" id="newSale"><span class="more-ic"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14l-1.2 11.5a1.5 1.5 0 0 1-1.5 1.5H7.7a1.5 1.5 0 0 1-1.5-1.5z"/><path d="M9 10V7a3 3 0 0 1 6 0v3"/></svg></span>
          <span class="grow"><b>Venda avulsa</b><small>Produto ou gorjeta, sem marcar horário</small></span>${chev}</button>
      </section>
      </div>
      <div class="fab-row"><button type="button" class="btn primary" id="newBk">+ Marcar</button></div>`;
    const v = $('#view');
    bindBookingRows(v);
    $$('[data-day]', v).forEach((b) => { b.onclick = () => { S.day = b.dataset.day; go('agenda', { quiet: true }); }; });
    $('#prevW').onclick = () => { S.day = addDays(d, -7); go('agenda', { quiet: true }); };
    $('#nextW').onclick = () => { S.day = addDays(d, 7); go('agenda', { quiet: true }); };
    $('#todayBtn')?.addEventListener('click', () => { S.day = t; go('agenda', { quiet: true }); });
    $('#newBk').onclick = () => newBooking(d);
    $('#newBlock').onclick = () => newBlock(d);
    $('#absent').onclick = () => openAbsent(d).catch(fatal);
    $('#daySheet').onclick = () => openDaySheet(d, must(bkRes).filter((b) => b.status !== 'cancelled' && partsOf(b.starts_at).date === d));
    $('#newSpecial')?.addEventListener('click', () => openSpecial(d));
    $('#newSale').onclick = () => newSale(today()).catch(fatal);
    $$('[data-ag-staff]', v).forEach((b) => { b.onclick = () => { S.agStaff = b.dataset.agStaff; go('agenda', { quiet: true, keepScroll: true }); }; });
    $$('[data-aview]', v).forEach((b) => { b.onclick = () => { store.set('agendaView', b.dataset.aview); go('agenda', { quiet: true, keepScroll: true }); }; });
    // Semana: abre no dia escolhido; toque no nome do dia volta para ele
    const wrap = $('#weekWrap', v), alvo = wrap && $('.ghead.sel', wrap)?.closest('.gcol');
    if (alvo) wrap.scrollLeft = opts.keepScroll && S.weekX != null ? S.weekX : Math.max(0, alvo.offsetLeft - wrap.offsetLeft - 40);
    wrap?.addEventListener('scroll', () => { S.weekX = wrap.scrollLeft; }, { passive: true });
    $$('[data-wday]', v).forEach((b) => { b.onclick = () => { S.day = b.dataset.wday; store.set('agendaView', 'lista'); go('agenda', { quiet: true }); }; });
    $$('[data-gday]', v).forEach((col) => col.addEventListener('click', (e) => {
      if (e.target !== col && !e.target.classList.contains('gnow')) return;
      newBooking(col.dataset.gday, { staff_id: so || undefined, time: tapTime(col.dataset.gday, Number(col.dataset.t0) + (e.clientY - col.getBoundingClientRect().top) / GRID_PX) });
    }));
    // Grade: toque num espaço vazio abre "Marcar horário" já com a pessoa e a hora
    $$('[data-gstaff]', v).forEach((col) => {
      col.addEventListener('click', (e) => {
        if (e.target !== col && !e.target.classList.contains('gnow')) return; // bloco marcado ou horário fechado: não abre
        const rect = col.getBoundingClientRect();
        const t0 = minOf(col.closest('.grid-wrap').querySelector('.gtimes span').textContent.replace('h', '').padStart(2, '0') + ':00');
        newBooking(d, { staff_id: col.dataset.gstaff, time: tapTime(d, t0 + (e.clientY - rect.top) / GRID_PX) });
      });
    });
    $('#waitBtn').onclick = (e) => { const b = e.currentTarget; if (b.disabled) return; b.disabled = true; openWaitlist().catch(fatal).finally(() => { b.disabled = false; }); };
  };

  /** A vaga em que o toque caiu. As vagas contam a partir da abertura de cada turno, e não da hora cheia. 24/12: no salão que abre às 8:30, com vaga de hora em hora, tocava nas 9:40 e a janela abria nas 8:30. */
  function tapTime(d, m) {
    const step = S.biz.slot_minutes, ini = hoursOn(d).map((h) => minOf(h.opens.slice(0, 5))).filter((x) => x <= m).pop() ?? 0;
    return hhmm(ini + Math.floor((m - ini) / step) * step);
  }
  /** Dia em colunas, uma por pessoa (como nas agendas grandes). Toque num espaço vazio = marcar ali. */
  const GRID_PX = 1.15; // pixels por minuto
  function dayGrid(d, list, open) {
    // 24/12: quem saiu da equipe ainda aparece no dia em que tem gente marcada. Sem a coluna, o horário sumia só desta tela.
    const so = agStaff(), staff = S.staff.filter((p) => (p.active || list.some((b) => b.staff_id === p.id && b.status !== 'block')) && (!so || p.id === so));
    let t0 = Math.min(...open.map((h) => minOf(h.opens.slice(0, 5)))), t1 = Math.max(...open.map((h) => minOf(h.closes.slice(0, 5))));
    const span = (b) => { const s = minOf(partsOf(b.starts_at).time); const e = partsOf(b.ends_at).date > d ? 1440 : minOf(partsOf(b.ends_at).time); return [s, Math.max(e, s + 10)]; };
    list.forEach((b) => { if (b.status === 'block') return; const [s, e] = span(b); t0 = Math.min(t0, s); t1 = Math.max(t1, e); }); // bloqueio não estica o dia
    t0 = Math.floor(t0 / 60) * 60; t1 = Math.ceil(t1 / 60) * 60;
    const H = (t1 - t0) * GRID_PX;
    const y = (m) => ((m - t0) * GRID_PX).toFixed(1);
    const shifts = [...open].sort((a, b) => a.opens.localeCompare(b.opens)).map((h) => [minOf(h.opens.slice(0, 5)), minOf(h.closes.slice(0, 5))]);
    const closedBands = [];
    let cur = t0;
    for (const [a, b] of shifts) { if (a > cur) closedBands.push([cur, a]); cur = Math.max(cur, b); }
    if (cur < t1) closedBands.push([cur, t1]);
    // Quem tem dias e horários próprios: o resto do dia aparece fechado só na coluna dela.
    const foraDoTurno = (p) => offHours([p], d, tz()).map((x) => [Math.max(t0, minOf(partsOf(x.starts_at).time)), Math.min(t1, partsOf(x.ends_at).date > d ? 1440 : minOf(partsOf(x.ends_at).time))]).filter(([a, b]) => b > a);
    const now = localParts(new Date(), tz());
    const nowLine = now.date === d ? minOf(now.time) : null;
    const hoursCol = Array.from({ length: (t1 - t0) / 60 }, (_, i) => `<span style="top:${y(t0 + i * 60)}px">${(t0 / 60) + i}h</span>`).join('');
    const col = (p) => {
      const mine = list.filter((b) => b.staff_id === p.id || (b.status === 'block' && !b.staff_id));
      return `<div class="gcol" style="--pc:${staffColor(p.id) || 'var(--hero)'}"><div class="ghead"><i class="pc-dot"></i><span>${esc(firstName(p.name))}${p.active ? '' : ' (saiu)'}</span></div>
        <div class="gbody"${p.active ? ` data-gstaff="${p.id}"` : ''} style="height:${H}px">
          ${[...closedBands, ...foraDoTurno(p)].map(([a, b]) => `<i class="gclosed" style="top:${y(a)}px;height:${((b - a) * GRID_PX).toFixed(1)}px"></i>`).join('')}
          ${nowLine != null && nowLine >= t0 && nowLine <= t1 ? `<i class="gnow" style="top:${y(nowLine)}px"></i>` : ''}
          ${mine.map((b) => { S.bk.set(b.id, b); let [s, e] = span(b); if (b.status === 'block') { s = Math.max(s, t0); e = Math.min(e, t1); if (e <= s) return ''; } const risk = noShowRisk(b);
            return `<button type="button" class="gb st-${b.status}${risk ? ' risky' : ''}" data-booking="${b.id}" style="top:${y(s)}px;height:${Math.max(20, (e - s) * GRID_PX - 2).toFixed(1)}px">
              <b>${blockHours(b) ? '' : partsOf(b.starts_at).time + ' '}${comes(b) ? '✓ ' : ''}${esc(bookingName(b))}</b>${b.status !== 'block' ? `<small>${esc(bkSvc(b))}${b.package_id ? ' · pacote' : soSinal(b) ? ' · sinal pago' : b.paid_at ? ' · pago' : ''}</small>` : ''}</button>`; }).join('')}
        </div></div>`;
    };
    return `<div class="grid-wrap"><div class="gtimes" style="height:${H}px;margin-top:28px">${hoursCol}</div>
      <div class="gcols" style="--cols:${staff.length}">${staff.map(col).join('')}</div></div>
      <p class="hint">Toque num espaço vazio para marcar ali.</p>`;
  }

  // ---------- A semana inteira (25/12): 7 dias lado a lado, com a cor de cada pessoa.
  /** Quem se cruza no mesmo dia fica lado a lado. spans = [[início, fim]] em minutos → [{ faixa, de }] na mesma ordem. */
  function lanes(spans) {
    const out = spans.map(() => null), ordem = spans.map((_, i) => i).sort((a, b) => spans[a][0] - spans[b][0] || spans[b][1] - spans[a][1]);
    let grupo = [], fim = -1, livre = [];
    const fecha = () => { grupo.forEach((i) => { out[i].de = livre.length; }); grupo = []; livre = []; };
    for (const i of ordem) {
      const [s, e] = spans[i]; if (s >= fim) fecha();
      let f = livre.findIndex((x) => x <= s); if (f < 0) f = livre.length; livre[f] = e; out[i] = { faixa: f, de: 1 }; grupo.push(i); fim = Math.max(fim, e);
    }
    fecha(); return out;
  }
  function weekGrid(days, byDay, sel) {
    const t = today(), span = (b, d) => { const s = minOf(partsOf(b.starts_at).time), e = partsOf(b.ends_at).date > d ? 1440 : minOf(partsOf(b.ends_at).time); return [s, Math.max(e, s + 10)]; };
    const cols = days.map((d) => ({ d, open: hoursOn(d), l: (byDay[d] || []) })), hs = cols.flatMap((c) => c.open.flatMap((h) => [minOf(h.opens.slice(0, 5)), minOf(h.closes.slice(0, 5))])).concat(cols.flatMap((c) => c.l.filter((b) => b.status !== 'block').flatMap((b) => span(b, c.d))));
    if (!hs.length) return '<p class="muted">Nenhum dia aberto nesta semana.</p>';
    const t0 = Math.floor(Math.min(...hs) / 60) * 60, t1 = Math.ceil(Math.max(...hs) / 60) * 60, H = (t1 - t0) * GRID_PX, y = (m) => ((m - t0) * GRID_PX).toFixed(1), now = localParts(new Date(), tz()), nowM = minOf(now.time);
    const col = ({ d, open, l }) => {
      const fechado = []; let cur = t0; for (const h of open) { const [a, b] = [minOf(h.opens.slice(0, 5)), minOf(h.closes.slice(0, 5))]; if (a > cur) fechado.push([cur, a]); cur = Math.max(cur, b); } if (cur < t1) fechado.push([cur, t1]);
      const geral = l.filter((b) => b.status === 'block' && !b.staff_id), vis = l.filter((b) => !geral.includes(b)).map((b) => [b, ...span(b, d)]).map(([b, s, e]) => [b, b.status === 'block' ? Math.max(s, t0) : s, b.status === 'block' ? Math.min(e, t1) : e]).filter(([, s, e]) => e > s), lado = lanes(vis.map(([, s, e]) => [s, e]));
      return `<div class="gcol wk"><button type="button" class="ghead${d === t ? ' hoje' : ''}${d === sel ? ' sel' : ''}" data-wday="${d}">${WDS[weekdayOf(d)]} ${d.slice(8, 10)}</button>
        <div class="gbody" data-gday="${d}" data-t0="${t0}" style="height:${H}px">${fechado.map(([a, b]) => `<i class="gclosed" style="top:${y(a)}px;height:${((b - a) * GRID_PX).toFixed(1)}px"></i>`).join('')}
          ${geral.map((b) => { S.bk.set(b.id, b); const [s, e] = span(b, d), a = Math.max(s, t0), z = Math.min(e, t1); return z > a ? `<button type="button" class="gb st-block" data-booking="${b.id}" style="top:${y(a)}px;height:${((z - a) * GRID_PX - 2).toFixed(1)}px"><b>${esc(bookingName(b))}</b></button>` : ''; }).join('')}
          ${d === t && nowM >= t0 && nowM <= t1 ? `<i class="gnow" style="top:${y(nowM)}px"></i>` : ''}
          ${vis.map(([b, s, e], i) => { S.bk.set(b.id, b); const { faixa, de } = lado[i]; return `<button type="button" class="gb st-${b.status}" data-booking="${b.id}" title="${esc([bkSvc(b), staffName(b.staff_id)].filter(Boolean).join(' · '))}" style="--pc:${staffColor(b.staff_id) || 'var(--hero)'};top:${y(s)}px;height:${Math.max(18, (e - s) * GRID_PX - 2).toFixed(1)}px;left:${((faixa / de) * 100).toFixed(2)}%;right:auto;width:calc(${(100 / de).toFixed(2)}% - 2px)"><b>${esc(b.status === 'block' ? bookingName(b) : firstName(bookingName(b)) || bookingName(b))}</b>${b.status === 'block' ? '' : `<small>${partsOf(b.starts_at).time}</small>`}</button>`; }).join('')}
        </div></div>`;
    };
    const maxDe = Math.max(1, ...cols.map((c) => Math.max(0, ...lanes(c.l.filter((b) => b.staff_id).map((b) => span(b, c.d))).map((x) => x.de)))); // muita gente na mesma hora: coluna mais larga
    return `<div class="grid-wrap" id="weekWrap"><div class="gtimes" style="height:${H}px;margin-top:36px">${Array.from({ length: (t1 - t0) / 60 }, (_, i) => `<span style="top:${y(t0 + i * 60)}px">${t0 / 60 + i}h</span>`).join('')}</div>
      <div class="gcols wk" style="--cols:7;--wk:${Math.min(210, 84 + (maxDe - 1) * 42)}px">${cols.map(col).join('')}</div></div>
      <p class="hint">Toque num espaço vazio para marcar ali, ou no dia para abrir ele.</p>`;
  }

  /** menos = horário que está sendo mudado: ele não ocupa o próprio lugar. Lê 2 horas antes e 12 depois: o intervalo atravessa a meia-noite, e o atendimento também pode. */
  async function busyOn(date, menos = '') {
    const h2 = 2 * 60 * MIN, de = new Date(new Date(dayStartIso(date)).getTime() - h2).toISOString(), ate = new Date(new Date(dayStartIso(addDays(date, 1))).getTime() + 12 * 60 * MIN).toISOString();
    return must(await sb.from('bookings').select('id, staff_id, starts_at, ends_at, buffer_min').eq('business_id', S.biz.id)
      .in('status', ['pending', 'confirmed', 'block']).lt('starts_at', ate).gt('ends_at', de)).filter((x) => x.id !== menos).concat(offHours(S.staff, date, tz(), 2)); // fora do turno da pessoa = ocupado
  }
  /** Um dia de um horário que se repete: essa pessoa atende nessa hora? A mesma conta das vagas (turno, dia especial, folga e intervalo). Encaixe: só não pode bater com outro horário nem cair com o negócio fechado. */
  async function fits(d, time, dur, buf, staffId, encaixe, menos = '') {
    const busy = (await busyOn(d, menos)).filter((x) => !encaixe || x.id).map((x) => (encaixe ? { ...x, buffer_min: 0 } : x));
    const hours = hoursOn(d).filter((h) => h.opens.slice(0, 5) <= time && time < h.closes.slice(0, 5)).map((h) => ({ ...h, opens: time }));
    return !!freeSlots({ date: d, tz: tz(), durationMin: dur, bufferMin: encaixe ? 0 : buf || 0, slotMinutes: 1440, hours, busy, staffIds: [staffId], now: new Date() }).length;
  }
  const staffFor = (serviceId) => S.links.filter((l) => l.service_id === serviceId).map((l) => l.staff_id).filter((sid) => S.staff.some((p) => p.id === sid && p.active));

  /** Vários serviços num horário só (22/12: pelo link e pela secretária já dava). Mesma conta de combo() em agendar/index.ts. */
  const MAX_SVCS = 4;
  function joinServices(list) {
    list = [...new Set(list)].slice(0, MAX_SVCS);
    if (list.length < 2) return { ...list[0], ids: list.map((s) => s.id), more: {} };
    const label = list.map((s) => s.name).join(' + ').slice(0, 200), ids = list.map((s) => s.id);
    return {
      id: ids[0], ids, name: label, more: { extra_service_ids: ids.slice(1), service_label: label },
      duration_min: list.reduce((a, s) => a + s.duration_min, 0), buffer_min: Math.max(...list.map((s) => s.buffer_min || 0)),
      price_cents: list.every((s) => s.price_cents != null) ? list.reduce((a, s) => a + s.price_cents, 0) : null, // um "sob avaliação" deixa o total sob avaliação
    };
  }
  /** O mesmo serviço (ou vários juntos) com o preço e o tempo dessa pessoa (24/12). Sem valor próprio, vale o do serviço. */
  function svcWith(svc, sid) {
    const l = (svc.ids || [svc.id]).map((id) => { const s = S.services.find((x) => x.id === id) || {}, k = S.links.find((x) => x.service_id === id && x.staff_id === sid); return { d: k?.duration_min ?? s.duration_min, p: k?.price_cents ?? s.price_cents ?? null }; });
    return { ...svc, duration_min: l.reduce((a, x) => a + x.d, 0), price_cents: l.every((x) => x.p != null) ? l.reduce((a, x) => a + x.p, 0) : null };
  }
  const durMap = (svc, ids) => Object.fromEntries(ids.map((id) => [id, svcWith(svc, id).duration_min]));
  const staffForAll = (ids) => ids.map(staffFor).reduce((a, x) => a.filter((id) => x.includes(id)));

  /** Os selects de serviço de "Marcar horário" e "Mudar serviço": o primeiro, mais os que o dono juntar. */
  const svcOptions = (list, sel) => list.map((s) => `<option value="${s.id}" ${s.id === sel ? 'selected' : ''}>${esc(s.name)} · ${s.duration_min} min · ${esc(brl(s.price_cents))}</option>`).join('');
  const svcPickHtml = (act, sel = '') => `<label>Serviço<select name="service">${svcOptions(act, sel)}</select></label>
      <div id="moreSvc"></div>
      ${act.length > 1 ? '<p><button type="button" class="link-btn" id="joinSvc">+ Outro serviço no mesmo horário</button></p>' : ''}`;
  /** Liga os selects. Devolve a função que lê a escolha (joinServices). `extras` = serviços que já vêm juntos. */
  function bindSvcPick(form, act, onChange, extras = []) {
    const chosen = () => joinServices([form.service.value, ...$$('[data-svc]', form).map((x) => x.value)].map((id) => act.find((s) => s.id === id)).filter(Boolean));
    const box = $('#moreSvc', form), btn = $('#joinSvc', form);
    const add = (sel = '') => {
      const usados = chosen().ids, l = document.createElement('label');
      l.innerHTML = `Mais um serviço<select data-svc><option value="">Escolha (ou deixe vazio)</option>${svcOptions(act.filter((s) => !usados.includes(s.id)), sel)}</select>`;
      box.append(l);
      if (btn) btn.hidden = box.children.length >= Math.min(MAX_SVCS, act.length) - 1;
      $('select', l).onchange = onChange;
      return $('select', l);
    };
    extras.forEach((id) => add(id));
    btn?.addEventListener('click', () => add().focus());
    form.service.onchange = onChange;
    return chosen;
  }

  /** Trocar o serviço, o tempo ou o valor de um horário já marcado (22/12). O dia e a hora ficam; para isso existe "Mudar dia ou horário". */
  function editBooking(b) {
    const meus = [b.service_id, ...(b.extra_service_ids || [])].filter(Boolean), act = S.services.filter((s) => s.active || meus.includes(s.id));
    const min = Math.round((new Date(b.ends_at) - new Date(b.starts_at)) / MIN), futuro = ['pending', 'confirmed'].includes(b.status);
    if (!act.length) { toast('Ative pelo menos um serviço em Ajustes primeiro.', 'warn'); return; }
    const form = sheet('Mudar serviço ou valor', `<p><b>${esc(bookingName(b))}</b><br>${esc(whenLabel(b.starts_at))}</p>
      ${svcPickHtml(act, b.service_id)}
      <div class="two"><label>Tempo (min)<input name="min" type="number" inputmode="numeric" min="5" max="600" step="1" value="${min}" required></label>
        <label>Valor (R$)<input name="valor" inputmode="decimal" maxlength="12" value="${esc(centsIn(b.price_cents))}" placeholder="sob consulta"></label></div>
      <p class="hint" id="edInfo" hidden></p>
      ${b.package_id ? '<p class="hint">Está descontado de um pacote. Se trocar o serviço, a sessão volta para o pacote.</p>' : ''}${b.paid_at ? `<p class="hint">O pagamento já registrado (${esc(money(b.paid_cents))}) não muda.</p>` : ''}`, { submitText: 'Salvar', onSubmit: async (f) => {
      const svc = chosen(), t = Number(f.get('min')), bruto = String(f.get('valor') || '').trim(), valor = parseMoney(bruto);
      if (!Number.isInteger(t) || t < 5 || t > 600) throw new Error('O tempo precisa ser de 5 a 600 minutos.');
      if (bruto && valor == null) throw new Error('Confira o valor, por exemplo 80 ou 80,50.');
      const muda = { service_id: svc.id, extra_service_ids: svc.ids.slice(1), service_label: svc.more.service_label || null, price_cents: valor, buffer_min: svc.buffer_min || 0 };
      if (b.package_id && (svc.id !== b.service_id || svc.ids.length > 1)) muda.package_id = null; // outro serviço: a sessão volta para o pacote
      // 28/12: trocou por um mais barato que o sinal que falta pagar: o link continuava pedindo o Pix de R$ 60 por um corte de R$ 50. A mesma regra da secretária (sinalQueCabe): nunca pede mais do que o preço novo, e quem já disse que pagou fica com o valor que mandou.
      if (valor != null && b.deposit_cents > valor && !b.paid_at && !b.deposit_claimed_at) muda.deposit_cents = valor || null;
      if (futuro) muda.ends_at = new Date(new Date(b.starts_at).getTime() + t * MIN).toISOString(); // atendimento que já passou não muda de tamanho
      const r = await sb.from('bookings').update(muda).eq('id', b.id).eq('starts_at', b.starts_at).eq('status', b.status).select('id');
      if (r.error?.code === '23P01') throw new Error('Com esse tempo, bate no próximo horário dessa pessoa. Diminua o tempo ou mude o horário.');
      if (!must(r).length) throw new Error('Esse horário acabou de ser alterado. Feche e abra de novo.');
      toast('Salvo.', 'ok');
      S.ins = null; go(S.tab, { quiet: true, keepScroll: true });
    } });
    const info = () => {
      const svc = chosen(), n = b.staff_id && !staffForAll(svc.ids).includes(b.staff_id) ? `${staffName(b.staff_id)} não está na lista de quem faz ${svc.ids.length > 1 ? 'todos esses serviços' : 'esse serviço'}. Confira em Ajustes › Serviços.` : '';
      $('#edInfo', form).hidden = !n; $('#edInfo', form).textContent = n;
    };
    const chosen = bindSvcPick(form, act, () => { const svc = svcWith(chosen(), b.staff_id); form.elements.min.value = svc.duration_min; form.elements.valor.value = centsIn(svc.price_cents); info(); }, meus.slice(1));
    form.elements.min.closest('label').hidden = !futuro;
  }

  // ---------- "Quando tem vaga?" (22/12): antes o dono abria dia por dia para responder quem liga.
  const VAGA_DIAS = 30;
  /** Próximos dias com vaga a partir de `from`: [{ date, times }]. Uma consulta só para o período. menos = horários que não contam como ocupados. */
  async function nextFree({ ids, dur, durs = null, buf = 0, from, max = 5, menos = [] }) {
    if (!ids.length) return [];
    const ate = addDays(from, VAGA_DIAS), h2 = 2 * 36e5, rows = (await bookedBetween(addDays(from, -1), addDays(ate, 2))).filter((b) => !menos.includes(b.id)), out = []; // como em busyOn: o intervalo atravessa a meia-noite, e a vaga das 00:00 sumia ao ser tocada (24/12)
    for (let d = from; d <= ate && out.length < max; d = addDays(d, 1)) {
      const ini = new Date(dayStartIso(d)).getTime(), fim = new Date(dayStartIso(addDays(d, 1))).getTime();
      const busy = rows.filter((b) => new Date(b.starts_at) < fim + 12 * 36e5 && new Date(b.ends_at) > ini - h2).concat(offHours(S.staff, d, tz(), 2));
      const l = freeSlots({ date: d, tz: tz(), durationMin: dur, durations: durs, bufferMin: buf, slotMinutes: S.biz.slot_minutes, hours: hoursOn(d), busy, staffIds: ids, now: new Date() }).map((s) => s.time);
      if (l.length) out.push({ date: d, times: spread(l, 3) });
    }
    return out;
  }
  /** Até n horários espalhados pelo dia (e não os primeiros da manhã). */
  const spread = (l, n) => (l.length <= n ? l : Array.from({ length: n }, (_, i) => l[Math.round((i * (l.length - 1)) / (n - 1))]));
  const vagasHtml = '<div id="vagas"><button type="button" class="link-btn" id="verVagas">Ver as próximas vagas</button></div>';
  /** Liga "Ver as próximas vagas". pedido() = { ids, dur, menos }; escolhe(dia, hora) preenche a tela. Devolve { mostra, esconde }. */
  function bindVagas(form, pedido, escolhe) {
    const box = $('#vagas', form), botao = box.innerHTML; let seq = 0;
    const liga = () => { $('#verVagas', box).onclick = () => mostra().catch(fatal); };
    const esconde = () => { seq++; box.innerHTML = botao; liga(); };
    const mostra = async () => {
      const n = ++seq, day = form.date.value && form.date.value > today() ? form.date.value : today();
      box.innerHTML = '<p class="hint">Procurando vagas…</p>';
      const l = await nextFree({ ...pedido(), from: day });
      if (n !== seq) return;
      box.innerHTML = l.length ? `<p class="hint">Próximas vagas. Toque para escolher:</p>${l.map((d) => `<div class="vaga"><b>${esc(relDay(d.date))}</b>${d.times.map((h) => `<button type="button" class="btn small ghost" data-vaga="${d.date} ${h}">${h}</button>`).join('')}</div>`).join('')}`
        : `<p class="hint">Sem vaga nos próximos ${VAGA_DIAS} dias.</p>`;
      $$('[data-vaga]', box).forEach((x) => { x.onclick = () => { esconde(); escolhe(...x.dataset.vaga.split(' ')); }; });
    };
    liga();
    return { mostra, esconde };
  }

  /** O campo do encaixe só vale quando aparece: escondido, uma hora como 14:07 travava o botão sem dizer nada (24/12). */
  const mostraEncaixe = (form) => { const o = $('.other-time', form); o.hidden = form.slot.value !== 'outro'; form.elements.time.disabled = o.hidden; };
  /** A hora que a pessoa escolheu continua escolhida quando o dia, o serviço ou quem atende muda (24/12). Antes o campo ia calado para a primeira
   *  hora do dia, e o cliente era avisado dela. Se a hora não cabe mais, pede para escolher. Devolve o que dizer embaixo do campo. */
  function poeHora(form, slots, quer) {
    const falta = slots.length && quer && quer !== 'outro' && !slots.some((s) => s.time === quer);
    if (falta) form.slot.insertAdjacentHTML('afterbegin', '<option value="">Escolha o horário</option>');
    if (!slots.length || quer) form.slot.value = !slots.length ? 'outro' : falta ? '' : quer;
    mostraEncaixe(form);
    return falta ? `${quer} não está livre: escolha outra hora. ` : '';
  }

  /** A parte visual de "Marcar horário" (02/01/2027): botões de hora e a busca de quem já veio. Quem grava continua lendo os campos do formulário. */
  function bindMarcar(form) {
    const horas = $('#horas', form), nome = form.elements.name, fone = form.elements.phone, caixa = $('#jaVeio', form), foneBox = $('#foneBox', form);
    let todas = false, aviso = false, gente = null, deQuem = '', seq = 0;
    const junta = $('#joinSvc', form)?.parentElement; if (junta) $('.mais-op summary', form).after(junta); // raro: sai do meio do caminho
    // ---- Horas: as 3 primeiras livres (ou a escolhida), e "Mais" abre o dia inteiro. O select escondido continua sendo quem vale.
    form._horas = (mudou = aviso) => {
      aviso = mudou;
      const esperando = form.slot.options.length === 1 && form.slot.value.startsWith('Carregando'), sel = form.slot.value;
      horas.classList.toggle('espera', esperando);
      if (esperando) { if (!horas.children.length) horas.innerHTML = '<span class="hint">Procurando horários…</span>'; return; } // os botões de antes ficam no lugar: a janela não pula
      const livres = [...form.slot.options].map((o) => o.value).filter((v) => /^\d\d:\d\d$/.test(v));
      let l = todas ? livres : livres.slice(0, 3);
      if (!todas && livres.includes(sel) && !l.includes(sel)) l = [...l.slice(0, 2), sel];
      const mais = !todas && livres.length > 3;
      horas.innerHTML = l.map((h) => `<button type="button" class="btn small ${h === sel ? 'primary' : 'ghost'}" data-hora="${h}" aria-pressed="${h === sel}">${h}</button>`).join('')
        + (mais ? '<button type="button" class="btn small ghost" data-mais>Mais</button>' : `<button type="button" class="btn small ${sel === 'outro' ? 'primary' : 'ghost'}" data-hora="outro" aria-pressed="${sel === 'outro'}">Encaixe</button>`);
      form.classList.toggle('mostra-vagas', todas || !livres.length);
      $('#slotHint', form).hidden = !(todas || aviso || !livres.length); // dia comum: os botões já dizem tudo
      const quem = form.staff.value ? [] : form._slots.find((x) => x.time === sel)?.staffIds || [], q = $('#quemHora', form);
      q.hidden = quem.length < 1 || form.staff.closest('label').hidden;
      q.textContent = q.hidden ? '' : `Às ${sel}: ${quem.map(staffName).join(' ou ')}.`;
    };
    horas.onclick = (e) => {
      const b = e.target.closest('button'); if (!b || horas.classList.contains('espera')) return;
      if (b.dataset.mais != null) { todas = true; form._horas(); $('button', horas)?.focus(); return; }
      form.slot.value = b.dataset.hora; aviso = false; form.slot.onchange();
      if (b.dataset.hora === 'outro') form.elements.time.focus(); else $(`[data-hora="${b.dataset.hora}"]`, horas)?.focus();
    };
    // ---- Quem já veio: aparece ao digitar 2 letras do nome ou 4 números do telefone.
    const lista = () => (gente ??= allRows(() => sb.from('clients').select('id, name, phone, username').eq('business_id', S.biz.id).order('id')).then((r) => { if (r.error) { gente = null; return []; } return r.data; }, () => { gente = null; return []; }));
    const fecha = () => { caixa.innerHTML = ''; foneBox.hidden = false; };
    const usa = (c) => {
      seq++; nome.value = c.name || clientLabel(c); fone.value = c.phone ? phoneText(c.phone) : ''; deQuem = fone.value; form._cli = c.id;
      fecha(); fone.dispatchEvent(new Event('input'));
    };
    const procura = async () => {
      const t = normName(nome.value), d = /[a-z]/i.test(nome.value) ? '' : nome.value.replace(/\D/g, ''), n = ++seq;
      if (t.length < 2 || (d && d.length < 4)) return fecha();
      const todos = await lista(); if (n !== seq || !form.isConnected) return;
      const l = todos.filter((c) => (d ? String(c.phone || '').includes(d) : ` ${normName(c.name || c.username)}`.includes(` ${t}`))).slice(0, 3);
      if (!l.length) return fecha();
      foneBox.hidden = !fone.value;
      caixa.innerHTML = l.map((c) => `<button type="button" class="ja-veio" data-cli="${c.id}"><span><b>${esc(clientLabel(c))}</b><small>${esc(c.phone ? phoneText(c.phone) : 'sem telefone')}</small></span><i>Usar</i></button>`).join('');
      $$('[data-cli]', caixa).forEach((b) => { b.onclick = () => usa(l.find((c) => c.id === b.dataset.cli)); });
      // Quantas vezes veio: ajuda a separar duas pessoas com o mesmo nome. Se falhar, fica sem o número.
      const { data } = await sb.from('bookings').select('client_id').eq('business_id', S.biz.id).eq('status', 'done').in('client_id', l.map((c) => c.id)).limit(1000);
      if (n !== seq || !data) return;
      for (const c of l) { const v = data.filter((x) => x.client_id === c.id).length, e = $(`[data-cli="${c.id}"] small`, caixa); if (v && e) e.textContent += ` · veio ${v} ${v === 1 ? 'vez' : 'vezes'}`; }
    };
    nome.addEventListener('input', () => {
      // Trocou o nome depois de escolher alguém: o telefone daquela pessoa sai junto, senão o horário iria para a ficha errada.
      if (form._cli) { form._cli = null; if (fone.value === deQuem) { fone.value = ''; fone.dispatchEvent(new Event('input')); } }
      procura().catch(() => fecha());
    });
    fone.addEventListener('input', () => { if (form._cli && fone.value !== deQuem) form._cli = null; });
    // Digitou um telefone que ainda não está na lista: ele vai para o campo certo, e o nome fica por escrever.
    nome.addEventListener('change', () => { const v = nome.value.trim(); if (/^[\d\s()+.-]+$/.test(v) && v.replace(/\D/g, '').length >= 10 && !caixa.children.length && !fone.value) { fone.value = v; nome.value = ''; fone.dispatchEvent(new Event('input')); } });
  }

  function newBooking(date, pre = {}) {
    const act = S.services.filter((s) => s.active);
    if (!act.length) { toast('Ative pelo menos um serviço em Ajustes primeiro.', 'warn'); return go('ajustes', { open: 'servicos' }); }
    // Veio da agenda em colunas: começa por um serviço que essa pessoa faz
    if (!pre.service_id && pre.staff_id) pre = { ...pre, service_id: act.find((s) => staffFor(s.id).includes(pre.staff_id))?.id };
    const novoId = newId();
    // 02/01/2027 (desenho aprovado pelo Eduardo): o cliente vem primeiro, as horas são botões e o que é raro fica em "Mais opções".
    // Os campos são os mesmos de antes; quem desenha os botões e procura o cliente é o bindMarcar.
    const form = sheet('Marcar horário', `
      <label>Cliente<input name="name" required maxlength="80" autocomplete="off" placeholder="Nome ou telefone" value="${esc(pre.name || '')}"></label>
      <div id="jaVeio" aria-live="polite"></div>
      <label id="foneBox">WhatsApp (opcional)<input name="phone" inputmode="tel" placeholder="(11) 91234-5678" value="${esc(pre.phone ? phoneText(pre.phone) : '')}"></label>
      <label class="switch" id="tellNew" hidden><input type="checkbox" name="avisar" ${pre.waitId || store.get('avisarNovo') === '1' ? 'checked' : ''}><span>Avisar a pessoa no WhatsApp</span></label>
      ${svcPickHtml(act, pre.service_id)}
      <p class="hint" id="svcTotal" hidden></p>
      <label ${(S.staff || []).filter((p) => p.active).length > 1 ? '' : 'hidden'}>Com quem<select name="staff"></select></label>
      <label>Dia<input type="date" name="date" value="${date}" required></label>
      <p class="label" id="horasT">Horário</p>
      <div id="horas" role="group" aria-labelledby="horasT"></div>
      <select name="slot" hidden aria-hidden="true" tabindex="-1"></select>
      <label class="other-time" hidden>Que horas? (encaixe)<input type="time" name="time" step="300"></label>
      <p class="hint" id="quemHora" hidden></p>
      <p class="hint" id="slotHint"></p>
      ${vagasHtml}
      <button type="button" class="btn ghost block" id="toWait" hidden>Colocar na lista de espera</button>
      <details class="mais-op"><summary><span><b>Mais opções</b><small>Repetir toda semana, outro serviço, observação…</small></span></summary>
        <div class="two"><label>Repetir<select name="repeat"><option value="0">Não repetir</option><option value="7">Toda semana</option><option value="14">A cada 2 semanas</option><option value="28">A cada 4 semanas</option></select></label>
          <label class="rep-times" hidden>Quantas vezes<select name="times">${[2, 3, 4, 5, 6, 8, 10, 12].map((n) => `<option value="${n}" ${n === 4 ? 'selected' : ''}>${n} vezes</option>`).join('')}</select></label></div>
        <label class="switch"><input type="checkbox" name="outra"><span>É para outra pessoa (filho, mãe…)</span></label>
        <label id="paraBox" hidden>Nome de quem vem<input name="para" maxlength="80" autocomplete="off"></label>
        <label>Observação (opcional)<input name="note" maxlength="200"></label>
      </details>`, { submitText: 'Marcar', onSubmit: async (f) => {
      let svc = chosen();
      const chosenStaff = f.get('staff') || null;
      const day = String(f.get('date'));
      let time, staffId;
      if (f.get('slot') === 'outro') {
        time = String(f.get('time') || '');
        if (!/^\d{2}:\d{2}$/.test(time)) throw new Error('Escolha o horário do encaixe.');
        staffId = chosenStaff || staffForAll(svc.ids)[0] || null;
        // Sem profissional, o horário travaria a agenda de todo mundo (vira um bloqueio geral).
        if (!staffId) throw new Error(svc.ids.length > 1 ? NO_ONE : 'Ninguém está marcado para fazer esse serviço. Ajuste em Ajustes › Serviços.');
      } else {
        const slot = form._slots.find((s) => s.time === f.get('slot'));
        if (!slot) throw new Error('Escolha um horário.');
        time = slot.time;
        staffId = chosenStaff || slot.staffIds[0];
      }
      svc = svcWith(svc, staffId); // o preço e o tempo de quem vai atender
      const starts = localToUtc(day, time, tz());
      const ends = new Date(starts.getTime() + svc.duration_min * MIN);
      const name = String(f.get('name')).trim(), para = f.get('outra') ? String(f.get('para') || '').trim() : '';
      if (f.get('outra') && para.length < 2) throw new Error('Escreva o nome de quem vem.');
      const note = [String(f.get('note') || '').trim(), para && !phoneDigits(f.get('phone')) ? `Quem marcou: ${name}` : ''].filter(Boolean).join(' · '); // sem telefone não há ficha para guardar esse nome
      const fone = foneCerto(f.get('phone')), clientId = fone ? await clientFor(fone, name) : form._cli || (pre.phone ? null : pre.client_id || null); // da lista de espera, quem esconde o número no WhatsApp: sem isto o horário ficava sem ficha
      const avisa = !$('#tellNew', form).hidden && !!f.get('avisar') && starts > new Date();
      if (!$('#tellNew', form).hidden && !pre.waitId) store.set('avisarNovo', f.get('avisar') ? '1' : ''); // lembra a escolha neste aparelho
      const linha = {
        id: novoId, business_id: S.biz.id, client_id: clientId, service_id: svc.id, staff_id: staffId,
        starts_at: starts.toISOString(), ends_at: ends.toISOString(), status: 'confirmed',
        client_name: para || name, for_other: !!para, price_cents: svc.price_cents, note, created_by: 'owner', buffer_min: svc.buffer_min || 0, ...svc.more,
      }, cols = 'id, starts_at, ends_at, client_id, client_name, for_other, staff_id, service_id, service_label';
      let posto = await sb.from('bookings').insert(linha).select(cols).single();
      if (jaGravou(posto)) posto = await sb.from('bookings').update({ extra_service_ids: [], service_label: null, ...linha }).eq('id', novoId).select(cols).single(); // antes aparecia "já está ocupado", e quem ocupava era a própria pessoa (23/12)
      const novo = must(posto);
      if (pre.waitId) await sb.from('waitlist').update({ status: 'done' }).eq('id', pre.waitId); // saiu da lista de espera
      tellTeam(novo.id, 'novo');
      S.ins = null;
      // Horário fixo: repete no mesmo dia da semana e hora, pulando as datas que já estão ocupadas.
      const every = Number(f.get('repeat')) || 0;
      if (every) {
        const times = Math.min(12, Math.max(2, Number(f.get('times')) || 4));
        const made = [day], skipped = [], falhou = [], duvida = [];
        for (let k = 1; k < times; k++) {
          const d = addDays(day, every * k);
          const s = localToUtc(d, time, tz()), e = new Date(s.getTime() + svc.duration_min * MIN);
          let cabe; try { cabe = await fits(d, time, svc.duration_min, svc.buffer_min, staffId, f.get('slot') === 'outro'); } catch { falhou.push(d); continue; } // caiu numa data: segue nas outras
          if (!cabe) { skipped.push(d); continue; }
          const outro = { ...linha, id: newId(), starts_at: s.toISOString(), ends_at: e.toISOString() };
          let r = await sb.from('bookings').insert(outro);
          if (r.error && semRede(r.error)) r = await sb.from('bookings').insert(outro); // o mesmo código: se a primeira gravou e só a resposta se perdeu, não dobra
          if (!r.error || jaGravou(r)) made.push(d); else (r.error.code === '23P01' ? skipped : semRede(r.error) ? duvida : falhou).push(d); // só 23P01 é "ocupado"
        }
        const fora = [...skipped.map((d) => [d, 'ocupado ou fechado']), ...falhou.map((d) => [d, 'não consegui salvar: marque de novo']), ...duvida.map((d) => [d, 'a internet caiu: confira na agenda'])].sort((x, y) => x[0].localeCompare(y[0]));
        S.day = day;
        go('agenda', { quiet: true });
        if (fora.length) { leftOut(made.length, times, fora, time); return false; } // antes era um aviso que sumia em 4 segundos, e as datas que faltavam não ficavam em lugar nenhum (24/12)
        toast(`Marcado ${made.length} vezes ✅`, 'ok');
        return;
      }
      toast('Horário marcado ✅', 'ok');
      S.day = day;
      closeSheet();
      go('agenda', { quiet: true });
      if (avisa) tellClient({ ...novo, clients: { phone: fone, name } }, 'marcado').catch(fatal);
      return false;
    } });
    // Só pergunta quando há telefone. Em horário repetido não: seria um aviso para cada data.
    const askTell = () => { const x = form.elements.phone.value; $('#tellNew', form).hidden = !(x ? /^55\d{10,11}$/.test(foneDe(x)) : pre.client_id && !pre.phone) || form.repeat.value !== '0'; };
    form.elements.phone.addEventListener('input', askTell); askTell();
    form.outra.onchange = () => { $('#paraBox', form).hidden = !form.outra.checked; if (form.outra.checked) form.para.focus(); };

    const NO_ONE = 'Ninguém faz todos esses serviços. Marque um horário para cada um.';
    form._slots = [];
    let fillSeq = 0;
    const fill = async () => {
      const seq = ++fillSeq; // se a pessoa trocar de dia/serviço rápido, só a última consulta vale
      const svc = chosen(), many = svc.ids.length > 1;
      const ids = staffForAll(svc.ids);
      const prevStaff = form.staff.value || form._preStaff;
      form._preStaff = null;
      const conta = (id) => { const x = svcWith(svc, id); return `${x.duration_min} min · ${brl(x.price_cents)}`; }, muda = ids.some((id) => conta(id) !== `${svc.duration_min} min · ${brl(svc.price_cents)}`); // alguém tem preço ou tempo próprio
      form.staff.innerHTML = `<option value="">Qualquer pessoa disponível</option>` + ids.map((sid) => `<option value="${sid}">${esc(staffName(sid))}${muda ? ` · ${esc(conta(sid))}` : ''}</option>`).join('');
      if (ids.includes(prevStaff)) form.staff.value = prevStaff;
      const tot = $('#svcTotal', form), com = form.staff.value; tot.hidden = !many && !muda;
      tot.textContent = com ? `${many ? 'Junto, com' : 'Com'} ${staffName(com)}: ${conta(com)}` : muda ? 'O tempo e o preço mudam conforme quem atende.' : many ? `Junto: ${svc.duration_min} min · ${brl(svc.price_cents)}` : '';
      const day = form.date.value;
      const hint = $('#slotHint', form);
      if (!day) return;
      form.slot.innerHTML = '<option>Carregando…</option>'; form._horas?.();
      const staffIds = form.staff.value ? [form.staff.value] : ids;
      const busyRows = await busyOn(day);
      if (seq !== fillSeq) return;
      const slots = freeSlots({
        date: day, tz: tz(), durationMin: svc.duration_min, durations: durMap(svc, staffIds), bufferMin: svc.buffer_min, slotMinutes: S.biz.slot_minutes,
        hours: hoursOn(day), busy: busyRows, staffIds, now: new Date(),
      });
      form._slots = slots;
      form.slot.innerHTML = slots.map((s) => `<option value="${s.time}">${s.time}${form.staff.value ? '' : ' · ' + esc(s.staffIds.map(staffName).join(', '))}</option>`).join('') + '<option value="outro">Outro horário (encaixe)…</option>';
      const mudou = poeHora(form, slots, form._quer);
      hint.textContent = !ids.length ? many ? NO_ONE : 'Ninguém está marcado para fazer esse serviço (Ajustes › Serviços).' : slots.length ? `${mudou}${slots.length} horário${slots.length > 1 ? 's' : ''} livre${slots.length > 1 ? 's' : ''}.` : 'Sem horário livre neste dia. Use "encaixe" se quiser marcar assim mesmo.';
      form._horas?.(!!mudou);
      $('#toWait', form).hidden = !!slots.length || !ids.length || !!pre.waitId;
      $('#vagas', form).hidden = !ids.length;
      if (!slots.length && ids.length) vagas.mostra().catch(fatal); else vagas.esconde(); // dia lotado: já mostra
    };
    const vagas = bindVagas(form, () => { const svc = chosen(), ids = form.staff.value ? [form.staff.value] : staffForAll(svc.ids); return { ids, dur: svc.duration_min, durs: durMap(svc, ids), buf: svc.buffer_min }; },
      (d, h) => { form.date.value = d; form._quer = h; fill().catch(fatal); });
    form._preStaff = pre.staff_id || null;
    form._quer = pre.time || '';
    const chosen = bindSvcPick(form, act, () => fill().catch(fatal));
    form.staff.onchange = fill; form.date.onchange = fill;
    form.slot.onchange = () => { if (form.slot.value) form._quer = form.slot.value; mostraEncaixe(form); form._horas?.(); };
    $('.other-time', form).oninput = () => { form._quer = 'outro'; };
    form.repeat.onchange = () => { $('.rep-times', form).hidden = form.repeat.value === '0'; askTell(); };
    $('#toWait', form).onclick = () => openWaitAdd({
      service_id: form.service.value, staff_id: form.staff.value || null, day: form.date.value, note: chosen().ids.length > 1 ? `Junto com: ${chosen().ids.slice(1).map(svcName).join(' + ')}` : '',
      name: form.elements.name.value.trim(), phone: foneDe(form.elements.phone.value) || form.elements.phone.value.replace(/\D/g, ''),
    });
    bindMarcar(form);
    fill().catch(fatal);
  }

  /** Feriados nacionais do ano, com os que andam pela Páscoa. [data, nome] */
  function holidays(y) {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, g = Math.floor((8 * b + 13) / 25), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 19 * l) / 433), mes = Math.floor((h + l - 7 * m + 90) / 25), dia = (h + l - 7 * m + 33 * mes + 19) % 32;
    const pascoa = `${y}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
    return [['01-01', 'Ano Novo'], ['04-21', 'Tiradentes'], ['05-01', 'Dia do Trabalho'], ['09-07', 'Independência'], ['10-12', 'Nossa Senhora Aparecida'], ['11-02', 'Finados'], ['11-15', 'Proclamação da República'], ['11-20', 'Consciência Negra'], ['12-25', 'Natal']].map(([x, n]) => [`${y}-${x}`, n])
      .concat([[addDays(pascoa, -47), 'Carnaval'], [addDays(pascoa, -2), 'Sexta-feira Santa'], [addDays(pascoa, 60), 'Corpus Christi']]).sort((p, q) => p[0].localeCompare(q[0]));
  }
  /** Feriado nos próximos 10 dias, em dia que o negócio abriria, sem bloqueio e ainda sem resposta. Sem a pergunta, a secretária ofereceria o Natal. */
  async function holidaySoon() {
    const t = today(), fim = addDays(t, 10), ja = sentGet('feriados.' + S.biz.id);
    const l = [...holidays(Number(t.slice(0, 4))), ...holidays(Number(fim.slice(0, 4)))].filter(([d], i, all) => d >= t && d <= fim && !ja.has(d) && hoursOn(d).length > 0 && !specialOf(d) && all.findIndex((x) => x[0] === d) === i);
    if (!l.length) return null;
    const blk = must(await sb.from('bookings').select('starts_at, ends_at').eq('business_id', S.biz.id).eq('status', 'block').is('staff_id', null).gte('ends_at', dayStartIso(addDays(l[0][0], 1))).lt('starts_at', dayStartIso(addDays(fim, 1))));
    const livre = l.find(([d]) => !blk.some((b) => b.starts_at && new Date(b.starts_at) <= new Date(dayStartIso(d)) && new Date(b.ends_at) >= new Date(dayStartIso(addDays(d, 1)))));
    return livre ? { date: livre[0], name: livre[1] } : null;
  }
  const holidayCard = (f) => (f ? `<section class="card setup-banner fer-card"><b class="sb-title">${esc(f.name)} é ${f.date === today() ? 'hoje' : f.date === addDays(today(), 1) ? 'amanhã' : `${WD[weekdayOf(f.date)].toLowerCase()}, ${f.date.slice(8, 10)}/${f.date.slice(5, 7)}`}. Você vai abrir?</b>
      <span class="sb-sub">Se for fechar, bloqueie o dia. Sem isso, a secretária e o link oferecem horário.</span>
      <div class="two-btn"><button type="button" class="btn primary" id="ferFecha">Vou fechar</button><button type="button" class="btn ghost" id="ferAbre">Vou abrir</button></div></section>` : '');

  const MAX_BLOCK_DAYS = 60;
  /** Horários já marcados entre dois dias (inclusive), de uma pessoa ou de todos. */
  const bookedBetween = async (from, to, staff) => must(await allRows(() => {
    const q = sb.from('bookings').select('id, staff_id, starts_at, ends_at, buffer_min, status').eq('business_id', S.biz.id).in('status', ['pending', 'confirmed', 'block']).lt('starts_at', dayStartIso(addDays(to, 1))).gt('ends_at', dayStartIso(from)).order('id');
    return staff ? q.eq('staff_id', staff) : q;
  }));
  /** Uma linha por dia, de meia-noite a meia-noite: aparece em cada dia da agenda e dá para tirar um só. */
  async function blockDays(from, to, staff, note) {
    const taken = await bookedBetween(from, to, staff), rows = [];
    for (let d = from; d <= to; d = addDays(d, 1)) {
      if (!hoursOn(d).length) continue; // já não abre
      const ini = new Date(dayStartIso(d)).getTime(), fim = new Date(dayStartIso(addDays(d, 1))).getTime();
      const meus = taken.filter((b) => (staff ? true : b.status === 'block' && !b.staff_id)).map((b) => [new Date(b.starts_at).getTime(), new Date(b.ends_at).getTime()]).filter(([s, e]) => s < fim && e > ini).sort((a, b) => a[0] - b[0]);
      if (!staff) { if (!meus.some(([s, e]) => s <= ini && e >= fim)) rows.push([ini, fim]); continue; } // o negócio todo pode ficar por cima dos horários marcados
      let t = ini; // o banco não deixa dois horários da mesma pessoa se cruzarem: bloqueia o que sobra em volta dos marcados
      for (const [s, e] of [...meus, [fim, fim]]) { if (s > t) rows.push([t, Math.min(s, fim)]); t = Math.max(t, e); }
    }
    if (!rows.length) throw new Error('O negócio já está fechado ou bloqueado nesses dias.');
    must(await sb.from('bookings').insert(rows.map(([s, e]) => ({ business_id: S.biz.id, staff_id: staff, status: 'block', created_by: 'owner', starts_at: new Date(s).toISOString(), ends_at: new Date(e).toISOString(), note }))));
  }
  /** Os bloqueios criados juntos têm a mesma hora de criação (uma gravação só). */
  async function blockGroup(b) {
    const x = must(await sb.from('bookings').select('created_at').eq('id', b.id).maybeSingle()); if (!x) return []; // o primeiro toque já removeu, e só a resposta se perdeu: aparecia um erro do banco, em inglês (24/12)
    return must(await sb.from('bookings').select('id, starts_at').eq('business_id', S.biz.id).eq('status', 'block').eq('created_at', x.created_at).limit(500));
  }
  function askUnblock(b, junto) {
    const dia = partsOf(b.starts_at).date, doDia = junto.filter((x) => partsOf(x.starts_at).date === dia).map((x) => x.id), dias = new Set(junto.map((x) => partsOf(x.starts_at).date)).size;
    const form = sheet('Remover bloqueio', `<p><b>${esc(b.note || 'Bloqueado')}</b>${dias > 1 ? ` · ${dias} dias` : ''}</p><div class="stack">
      ${dias > 1 ? `<button type="button" class="btn danger block" data-un="todos">Remover os ${dias} dias</button>` : ''}
      <button type="button" class="btn ${dias > 1 ? 'ghost' : 'danger'} block" data-un="dia">Remover só ${esc(dayLabel(dia))}</button></div>`);
    $$('[data-un]', form).forEach((x) => { x.onclick = () => busy(x, async () => {
      must(await sb.from('bookings').delete().eq('status', 'block').in('id', x.dataset.un === 'dia' ? doDia : junto.map((k) => k.id)));
      closeSheet(); toast('Bloqueio removido.', 'ok'); go(S.tab, { quiet: true, keepScroll: true });
    }); });
  }

  /** Um dia com horário próprio, no lugar do da semana. Vale para a secretária, o link e o app. */
  function openSpecial(date) {
    const t = today(), dia = date < t ? t : date, at = specialOf(dia), base = hoursOn(dia), act = S.staff.filter((p) => p.active), r = (i, k) => base[i]?.[k].slice(0, 5) || '', prox = S.special.filter((x) => x.day >= t);
    // No dia especial vale o horário do dia, e não o turno da pessoa: quem folga vinha ligado, e a secretária oferecia essa pessoa na folga (24/12).
    const turno = (p) => (at || !base.length ? null : workRanges(p, weekdayOf(dia))), folga = (p) => turno(p)?.length === 0, meio = (p) => { const w = (turno(p) || []).map((x) => x.join('–')).join(' e '); return w && w !== base.map((h) => `${h.opens.slice(0, 5)}–${h.closes.slice(0, 5)}`).join(' e ') ? w : ''; };
    const form = sheet('Abrir num dia especial', `<p class="hint">Vale só nesse dia, no lugar do horário da semana. A secretária e o link já passam a oferecer.</p>
      <label>Dia<input name="day" type="date" value="${dia}" min="${t}" required></label>
      <div class="two"><label>Das<input name="a" type="time" value="${r(0, 'opens') || '09:00'}" required></label><label>Até<input name="b" type="time" value="${r(0, 'closes') || '18:00'}" required></label></div>
      <div class="two"><label>2º turno <span class="muted small">(opcional)</span><input name="c" type="time" value="${r(1, 'opens')}"></label><label>Até<input name="d" type="time" value="${r(1, 'closes')}"></label></div>
      ${act.length > 1 ? `<fieldset><legend>Quem trabalha nesse dia</legend>${act.map((p) => `<label class="switch"><input type="checkbox" name="staff" value="${p.id}" ${folga(p) || (at?.staff_ids?.length && !at.staff_ids.includes(p.id)) ? '' : 'checked'}><span>${esc(p.name)}${folga(p) ? ' <small class="muted">não costuma atender neste dia</small>' : meio(p) ? ` <small class="muted">costuma atender ${esc(meio(p))}; aqui vale o horário todo</small>` : ''}</span></label>`).join('')}</fieldset>` : ''}
      <p class="hint" id="spInfo" hidden></p>
      ${prox.length ? `<h4>Já cadastrados</h4>${prox.map((x) => `<div class="com-row"><span><b>${esc(dayLabel(x.day))}</b><small>${esc([hoursOn(x.day).map((h) => `${h.opens}–${h.closes}`).join(' e '), x.staff_ids?.length ? x.staff_ids.map((id) => firstName(staffName(id))).filter(Boolean).join(', ') : ''].filter(Boolean).join(' · '))}</small></span><button type="button" class="icon-btn" data-spx="${esc(x.day)}" aria-label="Remover ${esc(dayLabel(x.day))}">✕</button></div>`).join('')}` : ''}`, { submitText: 'Salvar', onSubmit: async (f) => {
      const day = String(f.get('day')), [a, b, c, d] = ['a', 'b', 'c', 'd'].map((k) => String(f.get(k) || '')), quem = f.getAll('staff').map(String);
      if (!/^\d{4}-\d\d-\d\d$/.test(day) || day < t) throw new Error('Escolha um dia de hoje em diante.');
      if (!a || !b || b <= a) throw new Error(b && b <= '08:00' && a > b ? `Para passar da meia-noite, ponha até 23:59 neste dia e abra o dia seguinte das 00:00 às ${b}.` : 'O fechamento precisa ser depois da abertura.');
      if ((c || d) && (!c || !d || d <= c || c < b)) throw new Error('Confira o 2º turno: ele começa depois do 1º terminar.');
      if (act.length > 1 && !quem.length) throw new Error('Marque quem trabalha nesse dia.');
      const folga = must(await sb.from('bookings').select('id, note').eq('business_id', S.biz.id).eq('status', 'block').is('staff_id', null).lte('starts_at', dayStartIso(day)).gte('ends_at', dayStartIso(addDays(day, 1))).limit(1));
      if (folga.length) throw new Error(`Esse dia está bloqueado (${folga[0].note || 'bloqueado'}). Remova o bloqueio na Agenda primeiro.`);
      must(await sb.from('special_days').upsert({ business_id: S.biz.id, day, ranges: c ? [[a, b], [c, d]] : [[a, b]], staff_ids: act.length > 1 && quem.length < act.length ? quem : null }, { onConflict: 'business_id,day' }));
      await loadBizData(); S.day = day; toast(`${dayLabel(day)}: horário especial salvo ✅`, 'ok'); go('agenda', { quiet: true });
    } });
    form.day.onchange = () => { if (form.day.value >= t) openSpecial(form.day.value); };
    // Como na folga: quem já está marcado não muda sozinho. Conta quem fica fora das horas novas, ou com alguém que não vem nesse dia.
    const marcados = bookedBetween(dia, dia).then((l) => l.filter((b) => b.status !== 'block' && partsOf(b.starts_at).date === dia));
    const fora = async () => {
      const l = await marcados, v = (k) => form.elements[k].value, quem = $$('[name=staff]:checked', form).map((x) => x.value), hora = (iso) => partsOf(iso).time;
      const q = l.filter((b) => (quem.length && b.staff_id && !quem.includes(b.staff_id)) || ![['a', 'b'], ['c', 'd']].some(([x, y]) => v(x) && v(y) && v(x) <= hora(b.starts_at) && new Date(b.ends_at) <= localToUtc(dia, v(y) === '23:59' ? '24:00' : v(y), tz()))).length, info = $('#spInfo', form);
      info.hidden = !q; info.innerHTML = q ? `<b>${q === 1 ? '1 horário já marcado fica' : `${q} horários já marcados ficam`} fora disso</b> e não ${q === 1 ? 'muda' : 'mudam'} sozinho${q === 1 ? '' : 's'}. Veja na agenda se vai atender, mudar ou cancelar.` : '';
    };
    form.addEventListener('change', () => fora().catch(fatal)); fora().catch(fatal);
    $$('[data-spx]', form).forEach((x) => { x.onclick = () => { if (confirm(`${dayLabel(x.dataset.spx)} volta ao horário da semana. O que já está marcado continua. Remover?`)) busy(x, async () => { must(await sb.from('special_days').delete().eq('business_id', S.biz.id).eq('day', x.dataset.spx)); await loadBizData(); toast('Horário especial removido.', 'ok'); go('agenda', { quiet: true, keepScroll: true }); openSpecial(dia); }); }; });
  }

  function newBlock(date, pre = {}) {
    const id = newId(), form = sheet('Bloquear horário', `
      <p class="hint">A secretária e o link não oferecem horários bloqueados.</p>
      <label>Quanto tempo<select name="tipo"><option value="horas">Algumas horas</option><option value="dias" ${pre.dias ? 'selected' : ''}>O dia inteiro ou vários dias</option></select></label>
      <div class="two"><label><span id="blkIni">Dia</span><input type="date" name="date" value="${date}" required></label>
        <label data-dias>Até<input type="date" name="ate" value="${pre.ate || date}"></label></div>
      <div class="two" data-horas><label>Das<input type="time" name="from" value="12:00"></label><label>Até<input type="time" name="to" value="13:00"></label></div>
      <label>Para quem<select name="staff"><option value="">Todo o negócio</option>${S.staff.filter((p) => p.active).map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select></label>
      <label>Motivo (só você vê)<input name="note" maxlength="80" value="${esc(pre.note || '')}" placeholder="Ex.: almoço, férias, feriado"></label>
      <p class="hint" id="blkInfo" hidden></p>`, { submitText: 'Bloquear', onSubmit: async (f) => {
      const day = String(f.get('date')), staff = f.get('staff') || null, note = String(f.get('note') || '').trim() || 'Bloqueado';
      if (f.get('tipo') === 'dias') {
        const ate = String(f.get('ate') || day);
        if (ate < day) throw new Error('O último dia precisa ser depois do primeiro.');
        if (daysBetween(day, ate) >= MAX_BLOCK_DAYS) throw new Error(`Bloqueie até ${MAX_BLOCK_DAYS} dias por vez.`);
        await blockDays(day, ate, staff, note);
        toast(ate > day ? 'Dias bloqueados.' : 'Dia bloqueado.', 'ok');
      } else {
        const from = String(f.get('from')), to = String(f.get('to'));
        if (!from || !to || to <= from) throw new Error('O fim precisa ser depois do início.');
        await putOnce('bookings', { // do negócio todo, o banco aceitaria dois iguais: a trava de horário só vale para uma pessoa
          id, business_id: S.biz.id, staff_id: staff, status: 'block', created_by: 'owner',
          starts_at: localToUtc(day, from, tz()).toISOString(), ends_at: localToUtc(day, to, tz()).toISOString(), note,
        });
        toast('Horário bloqueado.', 'ok');
      }
      S.day = day;
      go('agenda', { quiet: true });
    } });
    let seq = 0;
    const muda = async () => {
      const dias = form.tipo.value === 'dias', n = ++seq, info = $('#blkInfo', form), el = form.elements;
      $$('[data-dias]', form).forEach((x) => { x.hidden = !dias; }); $$('[data-horas]', form).forEach((x) => { x.hidden = dias; });
      $('#blkIni', form).textContent = dias ? 'Do dia' : 'Dia';
      if (el.ate.value < el.date.value) el.ate.value = el.date.value; // também escondido: data inválida ali travava o botão sem dizer nada
      el.ate.min = el.date.value;
      info.hidden = true;
      if (!el.date.value || (dias ? daysBetween(el.date.value, el.ate.value) >= MAX_BLOCK_DAYS : el.staff.value)) return; // algumas horas de uma pessoa só: o banco já recusa em cima de cliente
      const [ini, fim] = [el.from.value, el.to.value].map((h) => h && localToUtc(el.date.value, h, tz())), bate = (b) => dias || (ini && fim && new Date(b.starts_at) < fim && new Date(b.ends_at) > ini); // 28/12: só pela hora, quem sai à meia-noite (00:00) ou depois dela ficava fora da conta, aqui e no dia especial
      const q = (await bookedBetween(el.date.value, dias ? el.ate.value : el.date.value, el.staff.value || null)).filter((b) => b.status !== 'block' && bate(b)).length;
      if (n !== seq || !q) return;
      info.hidden = false; info.innerHTML = `<b>${q === 1 ? '1 horário já está marcado' : `${q} horários já estão marcados`}</b> nesse período e não ${q === 1 ? 'muda' : 'mudam'}. Veja na agenda se vai atender, mudar ou cancelar.`;
    };
    for (const k of ['tipo', 'date', 'ate', 'staff', 'from', 'to']) form.elements[k].addEventListener('change', () => muda().catch(fatal));
    muda().catch(fatal);
  }


  // ---------- "Não vem hoje" (25/12): a pessoa faltou, e os clientes dela precisam de outro lugar.
  const ABS_DIAS = 14;
  /** Para cada horário: quem pode ficar com ele na mesma hora, e os dois próximos dias com vaga da própria pessoa, na hora mais perto.
   *  O que já foi oferecido a um conta como ocupado para os outros. */
  function absentPlan(l, staffId, day, hoje, depois, now = new Date(), conta = () => null) {
    const T = (x) => new Date(x).getTime(), novos = []; // lugares já oferecidos neste plano
    const livre = (rows, id, s, e, pausa) => ![...rows, ...novos].some((r) => (r.staff_id === id || r.staff_id == null) && T(r.starts_at) + (r.fora ? pausa : 0) < e + pausa && T(r.ends_at) + (Number(r.buffer_min) || 0) * MIN > s); // como em freeSlots: no fim do turno, só o intervalo pode passar da hora
    return l.map((b) => {
      const s = T(b.starts_at), dur = (T(b.ends_at) - s) / MIN, buf = Number(b.buffer_min) || 0, e = s + dur * MIN, hora = minOf(partsOf(b.starts_at).time);
      const svcs = [b.service_id, ...(b.extra_service_ids || [])].filter(Boolean), quem = (svcs.length ? staffForAll(svcs) : S.staff.filter((p) => p.active).map((p) => p.id)).filter((id) => id !== staffId);
      const troca = quem.filter((id) => livre(hoje, id, s, e, buf * MIN)), dias = [];
      // Com o preço e o tempo de quem vai ficar: só se forem outros, e se o tempo couber na agenda e antes de fechar.
      const aberto = (fim) => hoursOn(day).some((h) => T(localToUtc(day, h.opens.slice(0, 5), tz())) <= s && fim <= T(h.vira ? localToUtc(addDays(day, 1), h.vira === '23:59' ? '24:00' : h.vira, tz()) : localToUtc(day, h.closes.startsWith('23:59') ? '24:00' : h.closes.slice(0, 5), tz()))); // 23:59 é meia-noite, como nas vagas
      const nova = quem.map((id) => ({ id, ...conta(b, id) })).filter((x) => x.duration_min && livre(hoje, x.id, s, s + x.duration_min * MIN, buf * MIN) && aberto(s + x.duration_min * MIN));
      for (let k = 1; k <= ABS_DIAS && dias.length < 2; k++) {
        const d = addDays(day, k), ini = T(dayStartIso(d)), fim = T(dayStartIso(addDays(d, 1)));
        const busy = [...depois.filter((r) => T(r.starts_at) < fim + 12 * 36e5 && T(r.ends_at) > ini), ...novos, ...offHours(S.staff, d, tz(), 2)];
        const v = freeSlots({ date: d, tz: tz(), durationMin: dur, bufferMin: buf, slotMinutes: S.biz.slot_minutes, hours: hoursOn(d), busy, staffIds: [staffId], now }).sort((x, y) => Math.abs(minOf(x.time) - hora) - Math.abs(minOf(y.time) - hora) || x.time.localeCompare(y.time))[0];
        if (v) dias.push({ d, time: v.time });
      }
      const lugar = troca[0] ? { staff_id: troca[0], starts_at: b.starts_at, ends_at: b.ends_at, buffer_min: buf } : dias[0] && { staff_id: staffId, starts_at: localToUtc(dias[0].d, dias[0].time, tz()).toISOString(), ends_at: new Date(localToUtc(dias[0].d, dias[0].time, tz()).getTime() + dur * MIN).toISOString(), buffer_min: buf };
      if (lugar) novos.push(lugar);
      return { b, troca, nova, dias, dur };
    });
  }
  async function openAbsent(date) {
    const act = S.staff.filter((p) => p.active), t = today(), d0 = date < t ? t : date;
    if (!act.length) return toast('Cadastre quem atende em Ajustes primeiro.', 'warn');
    const form = sheet(act.length > 1 ? 'Alguém não vem' : 'Não vou atender', `
      ${act.length > 1 ? `<label>Quem não vem<select name="staff"><option value="">Escolha</option>${act.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select></label>` : ''}
      <label>Dia<input type="date" name="date" value="${d0}" min="${t}" required></label>
      <div id="absBox"></div>
      <label class="switch"><input type="checkbox" name="bloq" checked><span>Bloquear o resto do dia dessa pessoa</span></label>
      <label class="switch" id="absTell" hidden><input type="checkbox" name="avisar" checked><span>Avisar os clientes no WhatsApp</span></label>`, { submitText: 'Resolver', onSubmit: async (f) => {
      const staffId = quem(), dia = form.date.value;
      if (!staffId) throw new Error('Escolha quem não vem.');
      if (pronto !== `${staffId} ${dia}`) { mostra().catch(fatal); throw new Error('Ainda estou vendo quem está marcado. Espere a lista aparecer e toque de novo.'); }
      const r = await saveAbsent(plano.map((x) => ({ ...x, para: String(f.get('p_' + x.b.id) || '') })), staffId, dia, { avisa: !!f.get('avisar'), bloqueia: !!f.get('bloq') });
      S.ins = null; S.day = dia; go('agenda', { quiet: true }); absentDone(r, staffId); return false;
    } });
    let plano = [], seq = 0, pronto = ''; // pronto = de quem e de que dia é a lista na tela
    const quem = () => (act.length > 1 ? form.staff.value : act[0].id);
    const mostra = async () => {
      const n = ++seq, id = quem(), dia = form.date.value, box = $('#absBox', form); plano = []; pronto = ''; $('#absTell', form).hidden = true;
      if (!id || !dia) { box.innerHTML = ''; return; }
      box.innerHTML = '<p class="hint">Vendo quem está marcado…</p>';
      const [doDia, hoje, depois] = await Promise.all([
        sb.from('bookings').select(BOOK_SEL).eq('business_id', S.biz.id).eq('staff_id', id).in('status', ['pending', 'confirmed']).gte('starts_at', dayStartIso(dia)).lt('starts_at', dayStartIso(addDays(dia, 1))).order('starts_at'),
        busyOn(dia), bookedBetween(addDays(dia, 1), addDays(dia, ABS_DIAS + 1))]);
      if (n !== seq) return;
      const l = must(doDia).filter((b) => new Date(b.starts_at) > new Date());
      plano = absentPlan(l, id, dia, hoje.filter((r) => !l.some((b) => b.id === r.id)), depois, new Date(), outraConta);
      box.innerHTML = l.length ? `<h4>${l.length === 1 ? '1 horário marcado' : `${l.length} horários marcados`}</h4>${plano.map(({ b, troca, nova, dias, dur }) => `<div class="abs-row"><b>${esc(partsOf(b.starts_at).time)} ${esc(bookingName(b))}</b><small>${esc(bkSvc(b))}${b.status === 'pending' ? ' · a confirmar' : ''}</small>
        <select name="p_${b.id}" aria-label="O que fazer com ${esc(bookingName(b))}">${troca.map((x) => `<option value="s:${x}">Passar para ${esc(staffName(x))}, na mesma hora${outraConta(b, x) ? `, como está: ${esc(contaTxt({ duration_min: dur, price_cents: b.price_cents }))}` : ''}</option>`).join('')}${nova.map((x) => `<option value="n:${x.id}">Passar para ${esc(staffName(x.id))} com o preço e o tempo de ${esc(firstName(staffName(x.id)))}: ${esc(contaTxt(x))}</option>`).join('')}${dias.map((x) => `<option value="d:${x.d} ${x.time}">Mudar para ${esc(relDay(x.d))} às ${x.time}</option>`).join('')}<option value="x">Cancelar</option><option value="" ${troca.length ? '' : 'selected'}>Deixar como está</option></select></div>`).join('')}`
        : `<p class="hint">Ninguém marcado com ${act.length > 1 ? 'essa pessoa' : 'você'}${dia === t ? ' daqui para a frente' : ''} nesse dia.</p>`;
      $('#absTell', form).hidden = !l.some((b) => b.clients?.phone || b.client_id); pronto = `${id} ${dia}`;
    };
    if (act.length > 1) form.staff.onchange = () => mostra().catch(fatal);
    form.date.onchange = () => mostra().catch(fatal); mostra().catch(fatal);
  }
  /** Grava o plano, um por um. Devolve o que deu certo, o que ficou como estava e quem falta avisar. */
  async function saveAbsent(plano, staffId, dia, { avisa, bloqueia }) {
    const r = { passou: 0, mudou: 0, cancelou: 0, ficou: [], duvida: [], falta: [], bloqueou: false };
    for (const { b, dur, para, nova = [] } of plano) {
      if (!para) { r.ficou.push(b); continue; }
      const novo = { reminded_at: null, reminder_message_id: null, presence_at: null }; let tipo;
      if (para === 'x') tipo = 'cancelled';
      else if (para.startsWith('s:')) { tipo = 'pessoa'; novo.staff_id = para.slice(2); }
      else if (para.startsWith('n:')) { const x = nova.find((y) => y.id === para.slice(2)); tipo = 'pessoa'; Object.assign(novo, { staff_id: x.id, price_cents: x.price_cents, ends_at: new Date(new Date(b.starts_at).getTime() + x.duration_min * MIN).toISOString() }); }
      else { const [d, h] = para.slice(2).split(' '), s = localToUtc(d, h, tz()); tipo = 'mudou'; Object.assign(novo, { starts_at: s.toISOString(), ends_at: new Date(s.getTime() + dur * MIN).toISOString() }); }
      if (tipo === 'pessoa') { delete novo.reminded_at; delete novo.reminder_message_id; delete novo.presence_at; } // a hora é a mesma: o lembrete que já foi, e o "vou" dela, continuam valendo (24/12)
      if (tipo === 'cancelled' && avisa) { // a função cancela, avisa a pessoa e quem atende
        const { data, error } = await sb.functions.invoke('enviar', { body: { agendamento_id: b.id, status: 'cancelled', visto: b.starts_at } }).catch((error) => ({ error })), ja = !error || await jaEsta(b, { status: 'cancelled' });
        if (!ja) { (ja === null ? r.duvida : r.ficou).push(b); continue; }
        r.cancelou++; if (!data?.avisada) r.falta.push([b, tipo]); continue;
      }
      const ok = await mudaHorario(b, tipo === 'cancelled' ? { status: 'cancelled' } : novo);
      if (ok.error || !ok.data.length) { (ok.error?.duvida ? r.duvida : r.ficou).push(b); continue; } // ocuparam o lugar, ou alguém mudou enquanto a tela estava aberta
      r[{ cancelled: 'cancelou', pessoa: 'passou', mudou: 'mudou' }[tipo]]++;
      if (tipo === 'mudou') store.set('lembrados', JSON.stringify([...sentGet('lembrados')].filter((x) => !x.startsWith(b.id)))); // o lembrete vale de novo para o dia novo
      if (b.status !== 'confirmed') { r.falta.push([{ ...b, ...novo }, tipo]); continue; } // pedido sem confirmar: a mensagem de quando confirmarem não diz com quem é, e ela chegava esperando a outra pessoa (24/12)
      tellTeam(b.id, tipo === 'cancelled' ? 'cancelou' : 'mudou', staffId);
      if (!avisa || !(b.client_id || b.clients?.phone)) continue;
      const { data } = await sb.functions.invoke('enviar', { body: { agendamento_id: b.id, avisar: tipo } }).catch(() => ({}));
      if (!data?.avisada) r.falta.push([{ ...b, ...novo }, tipo]);
    }
    r.falta = avisa ? r.falta.filter(([b]) => b.clients?.phone || b.client_id) : [];
    if (bloqueia) r.bloqueou = await blockDays(dia, dia, staffId, 'Não vem').then(() => true, (e) => { if (!/já está fechado ou bloqueado/.test(e.message)) r.naoBloqueou = e.message || 'erro'; return false; });
    return r;
  }
  function absentDone(r, staffId) {
    const quais = (l) => esc(l.map((b) => `${partsOf(b.starts_at).time} ${bookingName(b)}`).join(', ')), n = (q, um, varios) => (q ? `<div class="com-row"><span>${q === 1 ? um : varios}</span><b>${q}</b></div>` : '');
    sheet('Pronto', `<div class="com-list">${n(r.passou, 'passou para outra pessoa', 'passaram para outra pessoa')}${n(r.mudou, 'mudou de dia', 'mudaram de dia')}${n(r.cancelou, 'cancelado', 'cancelados')}${n(r.ficou.length, 'ficou como estava', 'ficaram como estavam')}</div>
      ${r.ficou.length ? `<p class="hint">Como estavam: ${quais(r.ficou)}.</p>` : ''}
      ${r.duvida.length ? `<div class="banner warn">A internet caiu, e não sei se ${r.duvida.length === 1 ? 'este horário mudou' : 'estes horários mudaram'}: ${quais(r.duvida)}. Confira na Agenda.</div>` : ''}
      ${r.bloqueou ? `<p class="hint">O resto do dia de ${esc(staffName(staffId))} ficou bloqueado.</p>` : r.naoBloqueou ? `<div class="banner warn">Não consegui bloquear o resto do dia: ${esc(r.naoBloqueou.replace(/\.$/, ''))}. Tente em “Bloquear horário”. Enquanto isso, a secretária e o link continuam oferecendo.</div>` : ''}
      ${r.falta.length ? `<h4>Falta avisar</h4><p class="hint">A secretária não conseguiu escrever para ${r.falta.length === 1 ? 'esta pessoa' : 'estas pessoas'}. Cada botão abre o seu WhatsApp com a mensagem escrita.${r.falta.some(([b]) => !b.clients?.phone) ? ' Quem está sem número, avise pela conversa.' : ''}</p>
        ${r.falta.map(([b, tipo]) => `<div class="com-row"><span><b>${esc(bookingName(b))}</b>${b.clients?.phone ? '' : '<small>sem número</small>'}</span>${b.clients?.phone ? `<a class="btn small primary" target="_blank" rel="noopener" href="${waLink(b.clients.phone, handMsg(b, tipo))}">Avisar</a>` : ''}</div>`).join('')}` : ''}`);
  }

  /** O WhatsApp digitado, com a regra de "Adicionar cliente" (24/12): sem DDD ganha o do negócio, e o que não fecha não passa. Antes 91234-5678 virava 55912345678,
   *  um número que não existe: a pessoa ficava com duas fichas, e a secretária não achava o horário dela. */
  // "21/98888-2222" e "21: 98888-2222": o DDD vem junto. Sem isto, o número ganhava o DDD do negócio, e a mensagem ia para um estranho.
  const foneDe = (raw) => parsePeople(`x ${String(raw || '').replace(/[\u2010-\u2015]/g, '-').replace(/^(\D*(?:55\D*)?0?[1-9]{2})\D+(?=(9\D?)?\d{4}\D?\d{4}\D*$)/, '$1 ')}`, (/^55(\d\d)/.exec(S.biz.owner_whatsapp || '') || [])[1] || '').people[0]?.phone || '';
  const foneCerto = (raw) => { const p = foneDe(raw); if (!p && String(raw || '').trim()) throw new Error('Confira o WhatsApp: DDD e número, por exemplo (11) 91234-5678.'); return p; };
  /** Acha a cliente pelo telefone (com e sem o 9) ou cadastra. Sem telefone, devolve null. */
  async function clientFor(phone, name) {
    if (!phone) return null;
    const found = must(await sb.from('clients').select('id, name').eq('business_id', S.biz.id).in('phone', phoneVariants(phone)).order('created_at').limit(1).maybeSingle());
    if (found) { if (!found.name && name) await sb.from('clients').update({ name }).eq('id', found.id); return found.id; }
    return must(await sb.from('clients').insert({ business_id: S.biz.id, phone, name }).select('id').single()).id;
  }

  // ------------------------------------------------------------------ Lista de espera
  // Quem queria um horário que estava cheio. Quando vaga (cancelamento, falta de pedido…), o app mostra
  // no Início e um toque abre o WhatsApp do dono com a mensagem pronta.
  const PERIODS = { any: 'Qualquer horário', manha: 'Manhã', tarde: 'Tarde', noite: 'Noite' };
  const inPeriod = (time, p) => (p === 'manha' ? time < '12:00' : p === 'tarde' ? time >= '12:00' && time < '18:00' : p === 'noite' ? time >= '18:00' : true);
  const dayWords = (d) => { const r = relDay(d); return r === 'hoje' || r === 'amanhã' ? r : `${WD[weekdayOf(d)].toLowerCase()} (${d.slice(8, 10)}/${d.slice(5, 7)})`; };
  const joinOr = (xs) => (xs.length <= 1 ? xs.join('') : xs.slice(0, -1).join(', ') + ' ou ' + xs[xs.length - 1]);

  /** Todos os que esperam. 24/12: vinham só os 100 (ou 200) primeiros. Ninguém sai da lista sozinho, e com meses de pedidos velhos quem pediu hoje não aparecia. */
  const waiting = () => allRows(() => sb.from('waitlist').select('*').eq('business_id', S.biz.id).eq('status', 'waiting').order('created_at').order('id'), 5000);
  /** 24/12: recebeu o aviso, marcou pelo link e continuava em "Vagou horário", para ser chamada de novo. Quem marcou o serviço que queria (no dia que queria, se pediu um)
   *  DEPOIS de entrar na lista sai da conta; quem já tinha marcado e pediu "se vagar mais cedo, me chama" continua. */
  async function aindaEspera(l) {
    const quem = [...new Set(l.map((w) => w.client_id).filter(Boolean))]; if (!quem.length) return l;
    const { data: tem } = await sb.from('bookings').select('client_id, created_at, starts_at, service_id, extra_service_ids, for_other').eq('business_id', S.biz.id).in('client_id', quem).in('status', ['pending', 'confirmed']).gte('starts_at', dayStartIso(today())).limit(1000);
    return l.filter((w) => !(tem || []).some((b) => b.client_id === w.client_id && !b.for_other && !(new Date(b.created_at) < new Date(w.created_at)) && (!w.day || partsOf(b.starts_at).date === w.day) && (!w.service_id || [b.service_id, ...(b.extra_service_ids || [])].includes(w.service_id))));
  }
  /** Horários livres no dia que cada pessoa da lista queria (só quem escolheu um dia, de hoje em diante). */
  async function waitSlots(entries, maxDays = 6) {
    const t = today();
    const withDay = await aindaEspera(entries.filter((w) => w.day && w.day >= t));
    const days = [...new Set(withDay.map((w) => w.day))].sort().slice(0, maxDays);
    const busyBy = new Map(await Promise.all(days.map(async (d) => [d, await busyOn(d)])));
    const out = new Map();
    for (const w of withDay) {
      if (!busyBy.has(w.day)) continue;
      const svc = S.services.find((s) => s.id === w.service_id && s.active);
      const staffIds = (svc ? staffFor(svc.id) : w.service_id ? [] : S.staff.filter((p) => p.active).map((p) => p.id)).filter((id) => !w.staff_id || id === w.staff_id); // 24/12: serviço desligado não se oferece, nem com quem não faz
      const slots = freeSlots({
        date: w.day, tz: tz(), durationMin: svc ? svc.duration_min : S.biz.slot_minutes, durations: svc ? durMap(svc, staffIds) : null, bufferMin: svc?.buffer_min, slotMinutes: S.biz.slot_minutes,
        hours: hoursOn(w.day), busy: busyBy.get(w.day), staffIds,
        now: new Date(), minNoticeMin: S.biz.min_notice_minutes || 0,
      }).filter((s) => inPeriod(s.time, w.period));
      if (slots.length) out.set(w.id, slots);
    }
    return out;
  }
  function waitMsg(w, slots) {
    const svc = svcName(w.service_id);
    const times = (slots || []).slice(0, 3).map((s) => s.time);
    const link = linkOn() ? `\nSe preferir, escolha por aqui: ${bookingUrl(S.biz.booking_slug)}` : '';
    if (w.day && w.day < today()) return `${hi(w.name)} Você queria um horário${svc ? ' para ' + svc : ''} ${dayWords(w.day)} e não deu. Quer ver outro dia?${link}`; // 24/12: dizia "abriu um horário segunda (21/12)" depois do dia
    if (w.day && !times.length) return `${hi(w.name)} Você está na nossa lista de espera${svc ? ' para ' + svc : ''} ${dayWords(w.day)}. Ainda quer um horário?${link}`; // nada vagou: dizia "abriu um horário" (24/12)
    return `${hi(w.name)} Abriu um horário${svc ? ' para ' + svc : ''}${w.day ? ' ' + dayWords(w.day) : ''}${times.length ? ' às ' + joinOr(times) : ''}. Quer que eu reserve para você?${link}`;
  }
  const waitSub = (w) => [svcName(w.service_id) || 'Qualquer serviço', w.staff_id && staffName(w.staff_id) ? 'com ' + staffName(w.staff_id) : '',
    w.day ? dayWords(w.day) : 'qualquer dia', w.period !== 'any' ? PERIODS[w.period]?.toLowerCase() : ''].filter(Boolean).join(' · ');
  const bookFromWait = (w, slots) => { closeSheet(); newBooking(w.day && w.day >= today() ? w.day : today(), { service_id: w.service_id, staff_id: w.staff_id, name: w.name, phone: w.phone, client_id: w.client_id, waitId: w.id, time: slots?.[0]?.time }); };

  async function openWaitlist() {
    const rows = must(await waiting());
    const slots = await waitSlots(rows, 10);
    const t = today();
    const rank = (w) => (slots.has(w.id) ? 0 : w.day && w.day < t ? 3 : w.day ? 1 : 2);
    rows.sort((a, b) => rank(a) - rank(b) || String(a.day || '9').localeCompare(String(b.day || '9')));
    const body = `<p class="hint">Quem queria um horário que estava cheio. Quando vagar, aparece no Início e você avisa com um toque.</p>
      <button type="button" class="btn primary block" id="waitAdd">+ Colocar alguém na lista</button>
      ${rows.length ? rows.map((w) => {
        const sl = slots.get(w.id);
        const past = w.day && w.day < t;
        return `<div class="pend wait-item${past ? ' past' : ''}"><div class="pend-info"><b>${esc(w.name || phoneText(w.phone) || 'Sem nome')}</b>
          <small>${esc(waitSub(w))}${w.note ? ' · ' + esc(w.note) : ''}</small>
          ${sl ? `<small class="free">Vagou: ${esc(sl.slice(0, 4).map((s) => s.time).join(', '))}${sl.length > 4 ? '…' : ''}</small>` : past ? '<small class="muted">O dia já passou</small>' : `<small class="muted">Na lista desde ${esc(relDay(partsOf(w.created_at).date))}</small>`}</div>
          <div class="actions">${w.phone ? `<a class="btn small ${sl ? 'primary' : 'ghost'}" target="_blank" rel="noopener" href="${waLink(w.phone, waitMsg(w, sl))}">Avisar</a>` : ''}
            <button type="button" class="btn small ghost" data-wbook="${w.id}">Marcar</button>
            <button type="button" class="icon-btn small" data-wdel="${w.id}" aria-label="Tirar da lista" title="Tirar da lista">✕</button></div></div>`;
      }).join('') : '<p class="muted center">Ninguém na lista agora.</p>'}`;
    const form = sheet('Lista de espera', body);
    $('#waitAdd', form).onclick = () => openWaitAdd();
    $$('[data-wbook]', form).forEach((el) => { el.onclick = () => { const w = rows.find((x) => x.id === el.dataset.wbook); bookFromWait(w, slots.get(w.id)); }; });
    $$('[data-wdel]', form).forEach((el) => { el.onclick = () => busy(el, async () => {
      must(await sb.from('waitlist').update({ status: 'done' }).eq('id', el.dataset.wdel));
      toast('Saiu da lista.', 'ok');
      await openWaitlist();
      if (['inicio', 'agenda'].includes(S.tab)) go(S.tab, { quiet: true, keepScroll: true });
    }); });
  }

  function openWaitAdd(pre = {}) {
    const act = S.services.filter((s) => s.active);
    const staff = S.staff.filter((p) => p.active), id = newId();
    const form = sheet('Colocar na lista de espera', `
      <label>Nome<input name="name" required maxlength="80" value="${esc(pre.name || '')}"></label>
      <label>WhatsApp<input name="phone" inputmode="tel" placeholder="(11) 91234-5678" value="${esc(pre.phone ? phoneText(pre.phone) : '')}"></label>
      <label>Serviço<select name="service"><option value="">Qualquer serviço</option>${act.map((s) => `<option value="${s.id}" ${s.id === pre.service_id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>
      ${staff.length > 1 ? `<label>Com quem<select name="staff"><option value="">Qualquer pessoa</option>${staff.map((p) => `<option value="${p.id}" ${p.id === pre.staff_id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>` : ''}
      <label>Dia que queria <span class="muted small">(vazio = qualquer dia)</span><input type="date" name="day" min="${today()}" value="${esc(pre.day || '')}"></label>
      <div class="seg" role="radiogroup" aria-label="Período">${Object.entries(PERIODS).map(([k, t]) => `<label class="seg-opt"><input type="radio" name="period" value="${k}" ${k === 'any' ? 'checked' : ''}><span>${k === 'any' ? 'Qualquer' : t}</span></label>`).join('')}</div>
      <label>Observação (opcional)<input name="note" maxlength="200" value="${esc((pre.note || '').slice(0, 200))}" placeholder="Ex.: só depois das 17h"></label>`,
    { submitText: 'Colocar na lista', onSubmit: async (f) => {
      const name = String(f.get('name')).trim();
      if (!name) throw new Error('Escreva o nome.');
      const phone = foneCerto(f.get('phone'));
      const day = String(f.get('day') || '') || null;
      if (day && day < today()) throw new Error('Escolha um dia de hoje em diante.');
      const clientId = await clientFor(phone, name);
      await putOnce('waitlist', { // o mesmo id nas duas tentativas: com a internet ruim, a pessoa entrava duas vezes
        id, business_id: S.biz.id, client_id: clientId, name, phone: phone || null, service_id: f.get('service') || null,
        staff_id: f.get('staff') || null, day, period: PERIODS[f.get('period')] ? String(f.get('period')) : 'any', note: String(f.get('note') || '').trim(),
      });
      toast('Na lista de espera ✅ Quando vagar, aparece no Início.', 'ok');
      if (['inicio', 'agenda'].includes(S.tab)) go(S.tab, { quiet: true, keepScroll: true });
    } });
    return form;
  }

  /** Depois de cancelar um horário: se tem gente esperando por aquele dia (ou qualquer dia), mostra a lista. */
  async function offerWaitlist(b) {
    try {
      const d = partsOf(b.starts_at).date;
      const rows = must(await waiting());
      const n = rows.filter((w) => !w.day || w.day === d).length;
      if (!n) return;
      toast(`Vagou um horário e tem ${n} pessoa${n > 1 ? 's' : ''} na lista de espera.`, 'ok');
      await openWaitlist();
    } catch (err) { console.error(err); }
  }

  // ------------------------------------------------------------------ Lembretes e aniversários
  // Enquanto a Meta não libera mensagem automática, o app abre o WhatsApp do dono com o texto pronto.
  function remindMsg(b) {
    const p = partsOf(b.starts_at);
    const svc = bkSvc(b), pro = staffName(b.staff_id);
    const many = S.staff.filter((x) => x.active).length > 1;
    return `${hi(toWhom(b))} Passando para lembrar do ${whose(b)} ${dayWords(p.date)} às ${p.time}${svc ? ': ' + svc : ''}${pro && many ? ' com ' + pro : ''}.`
      + `${S.biz.address ? `\n📍 ${S.biz.address}` : ''}\nSe precisar remarcar, é só responder aqui. Até lá!`;
  }
  // ---------- Avaliação no Google (22/12)
  /** Confere o link que o dono colou. '' = apagou; null = não é do Google. */
  const reviewLink = (raw) => {
    let u = String(raw || '').trim(); if (!u) return '';
    if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
    u = u.replace(/^http:/i, 'https:');
    return u.length <= 300 && !/[\s"<>]/.test(u) && /^https:\/\/(g\.page|g\.co|goo\.gl|maps\.app\.goo\.gl|share\.google|((www|search|maps)\.)?google\.com(\.br)?)\//i.test(u) ? u : null;
  };
  const reviewMsg = (c) => `${hi(c.name)} Obrigado pela visita! Pode avaliar a gente no Google? Leva um minutinho e ajuda muito:\n${S.biz.review_url}`;
  /** Quem foi atendido de ontem para cá e ainda não recebeu o pedido. Cada pessoa uma vez só; quem pediu para parar fica de fora. */
  async function reviewRows() {
    if (!S.biz.review_url) return [];
    const l = must(await sb.from('bookings').select('id, client_id, starts_at, ends_at, status, service_id, service_label, clients(id, name, phone, username, review_asked_at, wa_optout_at)').eq('business_id', S.biz.id)
      .in('status', ['confirmed', 'done']).not('client_id', 'is', null).gte('starts_at', dayStartIso(addDays(today(), -1))).lt('starts_at', new Date().toISOString()).order('starts_at', { ascending: false }).limit(200));
    const vistos = new Set();
    return l.filter((b) => attended(b) && b.clients?.phone && !b.clients.review_asked_at && !b.clients.wa_optout_at && !vistos.has(b.client_id) && vistos.add(b.client_id));
  }
  function reviewCard(rows) {
    if (!S.biz.review_url) return !isOwner() ? '' : `<section class="card"><h3>Avaliação no Google</h3><p class="hint">Cole o seu link e peça a avaliação de quem foi atendido com um toque. Ajuda quem procura no Google a escolher você.</p>
      <button type="button" class="btn ghost block" data-goto="negocio">Colocar o meu link</button></section>`;
    if (!rows.length) return '';
    return `<section class="card"><h3>Pedir avaliação no Google <span class="count">${rows.length}</span></h3><p class="hint">Atendidos de ontem para cá. Cada pessoa aparece uma vez só.</p>
      ${rows.slice(0, 15).map((b) => `<div class="pend"><div class="pend-info"><b>${esc(clientLabel(b.clients))}</b><small>${esc([relDay(partsOf(b.starts_at).date), bkSvc(b)].filter(Boolean).join(' · '))}</small></div>
        <div class="actions"><a class="btn small primary" target="_blank" rel="noopener" data-review="${b.client_id}" href="${waLink(b.clients.phone, reviewMsg(b.clients))}">Pedir avaliação</a></div></div>`).join('')}</section>`;
  }
  const bdayMsg = (c) => `Feliz aniversário${c.name ? ', ' + firstName(c.name) : ''}! 🎉 Desejamos um dia incrível e um ano cheio de coisas boas. Um abraço de ${S.biz.name}!`;
  const mdOf = (d) => d.slice(5, 10);
  const isLeap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  /** Essa pessoa faz aniversário no dia `d`? 29/02 cai em 28/02 nos anos que não são bissextos. */
  const niverEm = (c, d) => (c.birthday === '02-29' && !isLeap(Number(d.slice(0, 4))) ? '02-28' : c.birthday) === mdOf(d);
  /** Aniversários de hoje até daqui a `n` dias. */
  function upcomingBirthdays(clients, n = 6) {
    const t = today();
    const out = [];
    for (let i = 0; i <= n; i++) {
      const d = addDays(t, i);
      for (const c of clients) if (niverEm(c, d)) out.push({ c, d, i });
    }
    return out;
  }

  // ------------------------------------------------------------------ Conversas
  VIEWS.conversas = async (opts = {}) => (S.conv ? viewThread(opts) : viewConvList(opts));

  /** Áudio e figurinha ficam no WhatsApp; aqui aparece só o que é. A foto abre com um toque (ligaFotos, 28/12). O banco guarda "[audio]" (da pessoa) ou "[áudio]" (do celular do dono), e o app mostrava assim mesmo (24/12). */
  const MIDIA = { foto: '📷 Foto', image: '📷 Foto', audio: '🎤 Áudio', 'áudio': '🎤 Áudio', video: '🎬 Vídeo', 'vídeo': '🎬 Vídeo', document: '📎 Arquivo', arquivo: '📎 Arquivo', sticker: '😀 Figurinha', figurinha: '😀 Figurinha',
    location: '📍 Localização', 'localização': '📍 Localização', contacts: '👤 Contato', contato: '👤 Contato' };
  const semColchete = (body) => String(body ?? '').replace(/^\[([^\]]+)\]/, (tudo, t) => (typeof MIDIA[t] === 'string' ? MIDIA[t] : tudo));
  function msgBody(body) {
    const s = String(body ?? ''), v = semColchete(s), fim = s.indexOf(']') + 1;
    return v === s ? esc(s) : `<span class="msg-photo">${v.slice(0, v.length - s.length + fim)}</span>${esc(s.slice(fim))}`;
  }
  /** 28/12: a foto que a pessoa mandou, buscada no WhatsApp quando o dono toca. Fica só na memória da tela aberta: nada é guardado. */
  const FOTOS = new Map();
  const fotoHtml = (m) => (FOTOS.has(m.id) ? `<button type="button" class="msg-foto" data-abre="${esc(m.id)}" aria-label="Ver a foto maior"><img src="${FOTOS.get(m.id)}" alt="Foto que a pessoa mandou"></button>`
    : `<button type="button" class="btn small ghost" data-foto="${esc(m.id)}">📷 Ver foto</button>`);
  /** O balão: com foto, o botão (ou a imagem) no lugar da etiqueta, e a legenda embaixo. */
  const msgHtml = (m) => { if (!m.media_id || m.author !== 'client') return `<p>${msgBody(m.body)}</p>`; const leg = String(m.body ?? '').replace(/^\[[^\]]*\]\s*/, ''); return fotoHtml(m) + (leg ? `<p>${esc(leg)}</p>` : ''); };
  function ligaFotos(el) {
    $$('[data-abre]', el).forEach((b) => { b.onclick = () => { sheet('Foto', `<img class="foto-grande" src="${FOTOS.get(b.dataset.abre)}" alt="Foto que a pessoa mandou">`); }; });
    $$('[data-foto]', el).forEach((b) => { b.onclick = () => busy(b, async () => {
      const id = b.dataset.foto, { data, error } = await sb.functions.invoke('enviar', { body: { foto: id } });
      if (error || !data?.dados) { let msg = 'Não consegui abrir a foto agora. Tente de novo.'; try { msg = (await error.context.json()).erro || msg; } catch { /* sem detalhe */ } throw new Error(msg); }
      if (!/^image\/(jpeg|png|webp)$/.test(data.tipo)) throw new Error('Este tipo de foto não abre por aqui.');
      const bin = atob(data.dados), by = Uint8Array.from(bin, (c) => c.charCodeAt(0));
      FOTOS.set(id, URL.createObjectURL(new Blob([by], { type: data.tipo })));
      const caixa = b.parentElement; if (!caixa) return; // a conversa foi redesenhada enquanto a foto vinha
      b.outerHTML = fotoHtml({ id }); ligaFotos(caixa);
    }); });
  }
  async function viewConvList(opts = {}) {
    const id = S.biz.id;
    // 01/01: eram só as 100 mais novas, sem dizer, e "Precisam de você" procurava dentro delas: quem esperava há mais tempo sumia do filtro. Agora ele pergunta ao banco, e o resto abre em "Ver mais".
    const ajuda = S.convFilter === 'ajuda', max = S.convMax || 100, lista = () => sb.from('conversations').select('id, needs_human, paused_until, bot_off, last_message_at, clients(name, phone, username)').eq('business_id', id).order('last_message_at', { ascending: false });
    const [cv, nd] = await Promise.all([ajuda ? { data: [] } : lista().limit(max + 1), lista().eq('needs_human', true).limit(500)]);
    const convs = must(cv), espera = must(nd), need = espera.length;
    const shown = ajuda ? espera : convs.slice(0, max), last = await lastMsgs(shown.map((c) => c.id));
    const who = { client: '', assistant: 'Secretária: ', owner: 'Você: ' };
    if (stale(opts)) return;
    $('#view').innerHTML = `${hero({ title: 'Clientes', art: ART.people, bottom: cliSeg('conversas') })}
      <div class="paper">
      <div class="seg">
        <button type="button" data-f="todas" class="${S.convFilter === 'todas' ? 'sel' : ''}">Todas</button>
        <button type="button" data-f="ajuda" class="${S.convFilter === 'ajuda' ? 'sel' : ''}">Precisam de você${need ? ` (${need})` : ''}</button>
      </div>
      ${shown.length ? `<div class="card list flush">${shown.map((c) => {
        const m = last[c.id];
        const paused = c.paused_until && new Date(c.paused_until) > new Date();
        return `<button type="button" class="row conv ${c.needs_human ? 'need' : ''}" data-conv="${c.id}">
          <span class="avatar">${esc(initials(clientLabel(c.clients)))}</span>
          <span class="grow"><b>${esc(clientLabel(c.clients))}</b><small>${m ? esc((who[m.author] + semColchete(m.body)).slice(0, 90)) : ''}</small></span>
          <span class="meta"><small>${esc(ago(c.last_message_at))}</small>${c.needs_human ? '<i class="chip warn">Você</i>' : c.bot_off ? '<i class="chip muted">Sem secretária</i>' : paused ? '<i class="chip muted">Pausada</i>' : ''}</span></button>`;
      }).join('')}</div>${!ajuda && convs.length > max ? '<button type="button" class="btn ghost block" id="convMais">Ver mais conversas</button><p class="hint">Para achar alguém, busque o nome ou o telefone em Pessoas.</p>' : ''}` : `<div class="empty">${S.convFilter === 'ajuda' ? 'Nenhuma conversa esperando você. 🎉' : 'Ainda não há conversas. Quando alguém mandar mensagem no WhatsApp do negócio, a conversa aparece aqui.'}</div>`}
      </div>`;
    bindCliSeg();
    $('#convMais')?.addEventListener('click', (e) => busy(e.target, async () => { S.convMax = max + 100; await go('conversas', { quiet: true, keepScroll: true }); }));
    $$('[data-f]').forEach((b) => { b.onclick = () => { S.convFilter = b.dataset.f; go('conversas', { quiet: true }); }; });
    $$('[data-conv]').forEach((b) => { b.onclick = () => { S.conv = b.dataset.conv; go('conversas'); }; });
  }

  /** A última mensagem de cada conversa. Lê em grupos pequenos e repete só para quem ainda falta: uma conversa comprida não esconde a das outras. */
  async function lastMsgs(ids) {
    const last = {}; let falta = ids;
    for (let vez = 0; vez < 8 && falta.length; vez++) {
      const lotes = Array.from({ length: Math.ceil(falta.length / 20) }, (_, i) => falta.slice(i * 20, i * 20 + 20)), lim = vez ? 1000 : 200, vazias = new Set();
      await Promise.all(lotes.map(async (l) => {
        const ms = must(await sb.from('messages').select('conversation_id, author, body, created_at').in('conversation_id', l).order('created_at', { ascending: false }).limit(lim));
        for (const m of ms) last[m.conversation_id] ||= m;
        if (ms.length < lim) l.forEach((x) => vazias.add(x)); // leu tudo deste grupo
      }));
      falta = falta.filter((x) => !last[x] && !vazias.has(x));
    }
    return last;
  }

  /** Com ou sem o 55 e o 9, é o mesmo número? */
  function mesmoNumero(a, b) {
    const c = (x) => { const d = String(x || '').replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, ''); return d.length < 10 ? '' : d.slice(0, 2) + d.slice(-8); };
    return !!c(a) && c(a) === c(b);
  }

  // Erros comuns da Meta em português
  function sendErrorText(e) {
    const s = String(e);
    if (s.startsWith('desconectado')) return !S.biz?.wa_status ? 'Não deu para falar com o WhatsApp nessa hora. Tente de novo.' : 'Seu WhatsApp está desconectado do Entre. Conecte de novo em Ajustes › WhatsApp do negócio.';
    if (s.includes('131047')) return 'Passou de 24 h desde a última mensagem da pessoa; o WhatsApp bloqueia.';
    if (s.includes('131026')) return 'Esse número não recebe mensagens (pode não ter WhatsApp).';
    if (s.includes('131042')) return !S.biz?.wa_status ? 'Problema na conta do WhatsApp. Avise a equipe Entre.' : 'Falta um cartão na conta do WhatsApp na Meta, ou ele foi recusado. Veja em Ajustes › WhatsApp do negócio.';
    if (s.includes('131056')) return 'Muitas mensagens seguidas para essa pessoa. Espere um pouco.';
    if (s.includes('131031')) return 'A conta do WhatsApp do negócio está bloqueada ou restrita pela Meta. Avise a equipe Entre.';
    if (/^(190|10|200)\b/.test(s)) return 'Problema na conexão com o WhatsApp. Avise a equipe Entre.';
    return s;
  }

  // ---------- Respostas prontas (24/12): o dono escreve uma vez; ele e a equipe usam com um toque. Nada sai sem apertar Enviar.
  const quickList = () => (Array.isArray(S.biz.quick_replies) ? S.biz.quick_replies.filter((x) => typeof x === 'string' && x.trim()) : []);
  /** Troca {nome}, {link}, {pix} e {endereco} pelo valor de agora. O que não existe some, sem deixar a chave no texto. */
  function fillReply(texto, nome) {
    const v = { nome: firstName(nome) || '', link: linkOn() ? bookingUrl(S.biz.booking_slug) : '', pix: S.biz.pix_key || '', endereco: S.biz.address || '' };
    return texto.replace(/(, ?| )?\{(nome|link|pix|endereco)\}/g, (_, antes = '', k) => (v[k] ? antes + v[k] : '')).trim();
  }
  /** Ideias para começar: só o que o negócio tem de verdade. */
  const quickIdeas = () => ['Oi, {nome}! Vi a sua mensagem e já respondo.', linkOn() && 'Dá para escolher o melhor horário por aqui: {link}', S.biz.address && 'Estamos em {endereco}.', S.biz.pix_key && 'Nossa chave Pix é {pix}. Quando pagar, me manda o comprovante?', 'Oi, {nome}! Estou com um pequeno atraso. Tudo bem chegar 15 minutos depois?', 'Combinado, {nome}! Até lá.'].filter((x) => x && !quickList().includes(x));
  const saveQuick = async (l) => { must(await sb.from('businesses').update({ quick_replies: l }).eq('id', S.biz.id)); S.biz.quick_replies = l; };
  function openQuick(nome) {
    const l = quickList(), dono = isOwner(), form = sheet('Respostas prontas', `${l.length ? `<div class="qr-list">${l.map((x, i) => `<div class="qr-item"><button type="button" data-usa="${i}">${esc(fillReply(x, nome))}</button>${dono ? `<button type="button" class="link-btn" data-muda="${i}">Mudar</button>` : ''}</div>`).join('')}</div>
        <p class="hint">Toque para pôr no texto. Você ainda pode mudar antes de enviar.</p>` : `<p class="muted">${dono ? 'Escreva uma vez o que você responde todo dia e use com um toque.' : 'Ainda não há respostas prontas. Quem criou a conta pode escrever.'}</p>`}
      ${dono && l.length < 30 ? `<button type="button" class="btn ghost block" id="qNova">+ Nova resposta</button>` : ''}
      ${dono && l.length < 4 ? `<p class="label">Ideias</p><div class="qr-list">${quickIdeas().map((x, i) => `<div class="qr-item idea"><span>${esc(fillReply(x, nome))}</span><button type="button" class="btn small ghost" data-ideia="${i}">Guardar</button></div>`).join('')}</div>` : ''}`);
    const ideias = quickIdeas();
    $$('[data-usa]', form).forEach((el) => { el.onclick = () => {
      const ta = $('#composer textarea'), x = fillReply(l[Number(el.dataset.usa)], nome); closeSheet(); if (!ta) return;
      ta.value = (ta.value.trim() ? ta.value.trimEnd() + '\n' : '') + x; ta.oninput?.(); ta.focus();
    }; });
    $$('[data-muda]', form).forEach((el) => { el.onclick = () => editQuick(Number(el.dataset.muda), nome); });
    $$('[data-ideia]', form).forEach((el) => { el.onclick = () => busy(el, async () => { await saveQuick([...quickList(), ideias[Number(el.dataset.ideia)]]); openQuick(nome); }); });
    $('#qNova', form)?.addEventListener('click', () => editQuick(-1, nome));
  }
  function editQuick(i, nome) {
    const l = quickList(), novo = i < 0, form = sheet(novo ? 'Nova resposta' : 'Mudar resposta', `<label>Texto<textarea name="texto" rows="4" maxlength="800" required>${esc(novo ? '' : l[i])}</textarea></label>
      <p class="hint">Toque para pôr no texto. Na hora de usar, vira o valor certo:</p>
      <div class="qr-chips">${[['nome', 'Nome da pessoa'], linkOn() && ['link', 'Link de agendamento'], S.biz.pix_key && ['pix', 'Chave Pix'], S.biz.address && ['endereco', 'Endereço']].filter(Boolean).map(([k, t]) => `<button type="button" class="btn small ghost" data-poe="{${k}}">${t}</button>`).join('')}</div>
      ${novo ? '' : '<button type="button" class="btn danger block" id="qApaga">Apagar esta resposta</button>'}`, { onSubmit: async (f) => {
      const x = String(f.get('texto') || '').trim(); if (!x) throw new Error('Escreva a resposta.');
      const n = [...quickList()]; if (novo) n.push(x); else n[i] = x;
      await saveQuick(n); openQuick(nome); return false;
    } });
    const ta = form.elements.texto;
    $$('[data-poe]', form).forEach((el) => { el.onclick = () => { const a = ta.selectionStart ?? ta.value.length, antes = ta.value.slice(0, a), poe = (antes && !/\s$/.test(antes) ? ' ' : '') + el.dataset.poe; ta.value = antes + poe + ta.value.slice(ta.selectionEnd ?? a); ta.focus(); ta.selectionStart = ta.selectionEnd = a + poe.length; }; });
    $('#qApaga', form)?.addEventListener('click', (e) => busy(e.currentTarget, async () => { if (!confirm('Apagar esta resposta?')) return; await saveQuick(quickList().filter((_, k) => k !== i)); openQuick(nome); }));
  }

  async function viewThread(opts = {}) {
    const [cv, ms] = await Promise.all([
      sb.from('conversations').select('id, client_id, needs_human, paused_until, bot_off, clients(name, phone, username)').eq('id', S.conv).single(),
      sb.from('messages').select('id, author, body, media_id, created_at, send_error').eq('conversation_id', S.conv).order('created_at', { ascending: false }).limit(200),
    ]);
    const c = must(cv);
    const msgs = must(ms).reverse();
    const paused = c.paused_until && new Date(c.paused_until) > new Date();
    const lastClient = [...msgs].reverse().find((m) => m.author === 'client');
    const expired = !lastClient || Date.now() - new Date(lastClient.created_at).getTime() > 24 * 3600e3;
    const phone = c.clients?.phone;
    const label = { client: '', assistant: 'Secretária', owner: 'Você' };
    let lastDay = '';
    const bubbles = msgs.map((m) => {
      const p = partsOf(m.created_at);
      const sep = p.date !== lastDay ? `<div class="day-sep">${esc(relDay(p.date))}</div>` : '';
      lastDay = p.date;
      return `${sep}<div class="msg ${m.author}">${label[m.author] ? `<small class="who">${label[m.author]}</small>` : ''}${msgHtml(m)}
        <small class="at">${p.time}${m.send_error ? ' · <b class="err">não entregue</b>' : ''}</small>${m.send_error ? `<small class="err">${esc(sendErrorText(m.send_error))}</small>` : ''}</div>`;
    }).join('');

    if (stale(opts)) return;
    const draft = $('#composer textarea')?.value || '', doc = document.documentElement;
    const noFim = !opts.keepScroll || (!!$('#thread') && doc.scrollHeight - window.innerHeight - window.scrollY < 40); // lendo o fim, acompanha o que chega; lendo o começo, a tela não pula
    $('#view').innerHTML = `<div class="thread-head">
        <button type="button" class="icon-btn" id="back" aria-label="Voltar">‹</button>
        <span class="avatar">${esc(initials(clientLabel(c.clients)))}</span>
        <span class="grow"><b>${esc(clientLabel(c.clients))}</b><small>${phone ? `<a href="${waLink(phone)}" target="_blank" rel="noopener">${esc(phoneText(phone))}</a>` : ''}</small></span>
      </div>
      <div class="thread-tools">
        ${c.needs_human ? `<div class="banner warn">${paused && !c.bot_off ? 'Esta pessoa escreveu e espera a sua resposta.' : 'A secretária pediu sua ajuda nesta conversa.'} <button type="button" class="btn small" id="resolve">Resolvido</button></div>` : ''}
        ${c.bot_off ? '<div class="banner">A secretária não responde esta pessoa. Se ela tiver horário, o lembrete da véspera continua saindo. <button type="button" class="btn small" id="botOn">Voltar a responder</button></div>'
          : paused ? `<div class="banner">Secretária em silêncio aqui até ${esc(whenLabel(c.paused_until))}. <button type="button" class="btn small" id="resume">Devolver para a secretária</button></div>`
          : '<button type="button" class="btn small ghost" id="pause">Assumir esta conversa (secretária fica quieta 12 h)</button>'}
        ${c.bot_off ? '' : '<button type="button" class="btn small ghost" id="botOff">Não responder esta pessoa</button>'}
      </div>
      <div class="thread" id="thread">${bubbles || '<p class="muted center">Sem mensagens.</p>'}</div>
      <form id="composer" class="composer">
        ${expired ? `<p class="hint">Passaram 24 h desde a última mensagem da pessoa: o WhatsApp não deixa responder por aqui. ${phone ? `<a href="${waLink(phone)}" target="_blank" rel="noopener">Chamar pelo seu WhatsApp</a>` : ''}</p>` : ''}
        <button type="button" class="link-btn" id="quick">Respostas prontas</button>
        <div class="compose-row"><textarea name="texto" rows="1" maxlength="4000" aria-label="Sua resposta" placeholder="Escreva sua resposta…">${esc(draft)}</textarea>
        <button type="submit" class="btn primary">Enviar</button></div>
        ${c.bot_off ? '' : '<small class="hint">Quando você responde, a secretária fica em silêncio nesta conversa por 12 h.</small>'}
      </form>`;
    if (noFim) window.scrollTo(0, doc.scrollHeight); // até a caixa de resposta: indo só até a última mensagem, as 3 ou 4 finais ficavam atrás dela (24/12)
    $('#back').onclick = () => { S.conv = null; go('conversas'); };
    const upd = async (patch, msg) => { must(await sb.from('conversations').update(patch).eq('id', c.id)); toast(msg, 'ok'); go('conversas', { quiet: true }); };
    $('#resolve')?.addEventListener('click', (e) => busy(e.target, () => upd({ needs_human: false }, 'Marcado como resolvido.')));
    $('#resume')?.addEventListener('click', (e) => busy(e.target, () => upd({ paused_until: null }, 'A secretária voltou a responder aqui.')));
    $('#botOff')?.addEventListener('click', (e) => busy(e.target, () => upd({ bot_off: true, needs_human: false }, 'A secretária não responde mais esta pessoa. O lembrete de horário continua.')));
    $('#botOn')?.addEventListener('click', (e) => busy(e.target, () => upd({ bot_off: false, paused_until: null }, 'A secretária voltou a responder esta pessoa.')));
    $('#pause')?.addEventListener('click', (e) => busy(e.target, () => upd({ paused_until: new Date(Date.now() + 12 * 3600e3).toISOString() }, 'Você assumiu. A secretária fica quieta por 12 h.')));
    $('#quick').onclick = () => openQuick(c.clients?.name);
    ligaFotos($('#thread'));
    const ta = $('#composer textarea');
    ta.oninput = () => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 160) + 'px'; };
    $('#composer').onsubmit = async (e) => {
      e.preventDefault();
      const texto = ta.value.trim();
      if (!texto) return;
      await busy($('#composer button[type=submit]'), async () => {
        const { error } = await sb.functions.invoke('enviar', { body: { conversa_id: c.id, texto } });
        if (error) {
          let msg = 'Não consegui enviar.';
          try { msg = (await error.context.json()).erro || msg; } catch { /* sem detalhe */ }
          throw new Error(msg);
        }
        ta.value = '';
        await go('conversas', { quiet: true });
      });
    };
  }

  // ------------------------------------------------------------------ Clientes
  // ---------- Quem mais vem (24/12). O valor só aparece para o dono.
  /** Visitas e valor por pessoa. por = 'n' (visitas) ou 'v' (valor); empate: quem veio por último. */
  function topClients(list, clients, por, now = Date.now()) {
    const m = new Map();
    for (const b of list) if (b.client_id && attended(b, now)) { const x = m.get(b.client_id) || { n: 0, v: 0, last: '' }; x.n++; x.v += charged(b); if (b.starts_at > x.last) x.last = b.starts_at; m.set(b.client_id, x); }
    return [...m].map(([id, x]) => ({ c: clients.find((c) => c.id === id), ...x })).filter((r) => r.c).sort((a, b) => b[por] - a[por] || b.n - a.n || b.last.localeCompare(a.last));
  }
  /** De quantos em quantos dias a pessoa costuma vir (o do meio, para uma ausência longa não distorcer). null = veio menos de 3 dias diferentes. */
  function visitPace(dias) {
    const d = [...new Set(dias)].sort(); if (d.length < 3) return null;
    const v = d.slice(1).map((x, i) => daysBetween(d[i], x)).sort((a, b) => a - b), k = v.length >> 1;
    return v.length % 2 ? v[k] : Math.round((v[k - 1] + v[k]) / 2);
  }
  async function viewTop(clients, back, opts) {
    const dono = isOwner(), meses = Number(S.topMeses ?? 12), por = dono && S.topPor === 'v' ? 'v' : 'n', t = today();
    const q = () => { const x = sb.from('bookings').select('client_id, starts_at, ends_at, status, price_cents, paid_cents, paid_at, deposit_cents, package_id, part1_at').eq('business_id', S.biz.id).not('client_id', 'is', null).in('status', ['done', 'confirmed']).lt('starts_at', new Date().toISOString()); return (meses ? x.gte('starts_at', dayStartIso(addDays(t, -Math.round(meses * 30.4)))) : x).order('id'); };
    const l = topClients(must(await allRows(q)), clients, por).slice(0, 30);
    if (stale(opts)) return; // já foi para outra tela
    const zap = ({ c }) => waLink(c.phone, `${hi(c.name)} Passando para agradecer a sua preferência. É um prazer atender você. Até a próxima! 💚`);
    $('#view').innerHTML = `${hero({ title: 'Quem mais vem', back: 'Clientes', backAttr: 'data-cli-back', art: ART.people, small: true })}
      <div class="paper"><section class="card">
        <div class="seg gone-seg" role="group" aria-label="Período">${[[3, '3 meses'], [12, '12 meses'], [0, 'Tudo']].map(([n, x]) => `<button type="button" data-top-m="${n}" class="${meses === n ? 'sel' : ''}">${x}</button>`).join('')}</div>
        ${dono ? `<div class="seg gone-seg" role="group" aria-label="Ordem">${[['n', 'Por visitas'], ['v', 'Por valor']].map(([k, x]) => `<button type="button" data-top-p="${k}" class="${por === k ? 'sel' : ''}">${x}</button>`).join('')}</div>` : ''}
        ${l.map((r, i) => `<div class="top-row"><span class="top-n">${i + 1}</span><button type="button" class="pend-info" data-client="${r.c.id}"><b>${esc(clientLabel(r.c))}</b><small>${r.n} visita${r.n === 1 ? '' : 's'} · última ${esc(relDay(partsOf(r.last).date))}${dono ? `<br>${esc(money(r.v))}` : ''}</small></button>
          ${r.c.phone ? `<a class="btn small ghost" target="_blank" rel="noopener" href="${zap(r)}">Agradecer</a>` : ''}</div>`).join('') || '<p class="muted">Ninguém veio nesse período.</p>'}
      </section><p class="hint">"Agradecer" abre o seu WhatsApp com a mensagem já escrita.</p></div>`;
    $('[data-cli-back]').onclick = back;
    $$('[data-top-m]').forEach((b) => { b.onclick = () => { S.topMeses = Number(b.dataset.topM); go('clientes', { quiet: true, keepScroll: true }); }; });
    $$('[data-top-p]').forEach((b) => { b.onclick = () => { S.topPor = b.dataset.topP; go('clientes', { quiet: true, keepScroll: true }); }; });
    $$('[data-client]').forEach((b) => { b.onclick = () => openClient(b.dataset.client).catch(fatal); });
  }

  VIEWS.clientes = async (opts = {}) => {
    const id = S.biz.id;
    // 01/01: a busca filtra o que esta tela já leu. Cada letra baixava de novo todas as pessoas e todos os horários.
    const [cl, bk] = (opts.local && S.cliRaw?.id === id && S.cliRaw.l) || await Promise.all([
      allRows(() => sb.from('clients').select('id, name, phone, username, notes, birthday, booking_rule, created_at, wa_optin_at, wa_optout_at').eq('business_id', id).order('name').order('id')),
      allRows(() => sb.from('bookings').select('client_id, starts_at, status, service_id, for_other, client_name').eq('business_id', id).not('client_id', 'is', null).in('status', ['pending', 'confirmed', 'done', 'noshow']).order('starts_at').order('id')),
    ]);
    const clients = must(cl), books = must(bk);
    S.cliRaw = { id, l: [cl, bk] };
    const now = new Date(), t = today();
    const info = new Map(clients.map((c) => [c.id, { visits: 0, noshow: 0, last: null, next: null }]));
    for (const b of books) {
      const x = info.get(b.client_id);
      if (!x) continue;
      const past = new Date(b.starts_at) < now;
      if (b.status === 'noshow') x.noshow++;
      else if (past && (b.status === 'done' || b.status === 'confirmed')) { x.visits++; x.last = b; if (!b.for_other) x.mine = b; } else if (!past) { x.next ||= b; if (!b.for_other) x.mineNext ||= b; }
    }
    // A mãe que marca para o filho (24/12): vale a última vez DELA. Antes o corte do filho escondia o retorno dela, e a mensagem dizia que o atendimento dele era o dela.
    const ult = (x) => x.mine || x.last, vem = (x) => (x.mine ? x.mineNext : x.next);
    const due = clients.map((c) => {
      const x = info.get(c.id), u = ult(x);
      const svc = u && S.services.find((s) => s.id === u.service_id);
      if (!svc?.return_days || vem(x) || !c.phone || stopped(c)) return null;
      const lastDay = partsOf(u.starts_at).date;
      const days = daysBetween(lastDay, t);
      return days >= svc.return_days ? { c, svc, days, de: u.for_other ? firstName(u.client_name) : '' } : null;
    }).filter(Boolean).sort((a, b) => b.days - a.days);
    // Clientes sumidas: já vieram, não voltam há N dias e não têm horário marcado (quem já está em "chamar de volta" não repete).
    const goneDays = Number(S.goneDays || store.get('goneDays') || 60);
    const dueIds = new Set(due.map((d) => d.c.id));
    const gone = clients.map((c) => {
      const x = info.get(c.id), u = ult(x);
      if (!u || vem(x) || !c.phone || stopped(c) || dueIds.has(c.id)) return null;
      const days = daysBetween(partsOf(u.starts_at).date, t);
      return days >= goneDays ? { c, x, u, days } : null;
    }).filter(Boolean).sort((a, b) => b.x.visits - a.x.visits || b.days - a.days);
    const everCame = clients.some((c) => info.get(c.id).last);
    S.clientCache = { clients, info, books };

    // 24/12: "jose" não achava José, e o espaço que o teclado do celular põe depois do nome escondia a pessoa. Número só procura no telefone quando não há letra: "Ana 2" trazia todo mundo.
    const q = S.clientQuery.trim().toLowerCase(), qn = normName(q), qd = /\p{L}/u.test(q) ? '' : q.replace(/\D/g, '');
    const shown = clients.filter((c) => !q || [c.name, c.username].some((x) => (x || '').toLowerCase().includes(q) || (qn && normName(x).includes(qn))) || (qd && (c.phone || '').includes(qd)));
    const linkLine = linkOn() ? `\nSe preferir, escolha o melhor horário por aqui: ${bookingUrl(S.biz.booking_slug)}` : '';
    const dueShown = S.dueAll ? due : due.slice(0, 30);
    const msgFor = ({ c, svc, days, de }) => `${hi(c.name)} Já faz ${days} dias desde o ${de ? `último atendimento de ${de}` : 'seu último atendimento'} (${svc.name}). Quer que eu reserve um horário para você?${linkLine}`;
    const goneMsg = ({ c }) => `${hi(c.name)} Faz tempo que você não aparece, sentimos sua falta! Quer que eu reserve um horário para você?${linkLine}`;
    const goneShown = S.goneAll ? gone : gone.slice(0, 8);
    // "Principal + Ver mais": a lista é a tela principal; chamar de volta / quem sumiu ficam numa página própria.
    if (!opts.quiet) S.cliSub = opts.sub || '';
    const sub = S.cliSub === 'voltar' && (due.length || everCame) ? 'voltar' : '';
    if (S.cliSub === 'melhores') { if (!stale(opts)) await viewTop(clients, () => go('clientes'), opts); return; }
    const voltarN = due.length + gone.length;
    const chev = '<svg class="go-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
    const back = `<button type="button" class="back-btn" data-cli-back><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>Clientes</button>`;

    const twins = S.biz.owner_id === S.session?.user?.id ? twinPairs(clients).filter((p) => !store.get(twinKey(...p))) : [];

    if (stale(opts)) return;
    if (!sub) {
      $('#view').innerHTML = `${hero({ title: 'Clientes', art: ART.people, bottom: `${cliSeg('pessoas')}
        <label class="hero-search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/></svg><input type="search" id="cq" placeholder="Buscar nome ou telefone" aria-label="Buscar cliente" value="${esc(S.clientQuery)}"></label>` })}
      <div class="paper">
      ${!q && (due.length || everCame) ? `<button type="button" class="cta-copper${voltarN ? '' : ' quiet'}" data-cli-sub="voltar"><span class="cta-ic"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4h4"/></svg></span>
          <span class="grow"><b>Chamar de volta</b><small>${voltarN ? `${voltarN} ${voltarN === 1 ? 'pessoa já passou do tempo' : 'pessoas já passaram do tempo'}` : 'Ninguém para chamar agora'}</small></span>
          ${voltarN ? `<span class="cta-n">${voltarN}</span>` : chev}</button>` : ''}
      <h3 class="sec-title small">${q ? 'Resultado' : 'Todas as pessoas'} · ${q ? shown.length : clients.length}</h3>
      ${q ? '' : '<p class="add-cli"><button type="button" class="link-btn" id="addCli">+ Adicionar quem já é cliente</button></p>'}
      ${!q && everCame ? '<p class="add-cli"><button type="button" class="link-btn" data-cli-sub="melhores">Ver quem mais vem</button></p>' : ''}
      ${!q && twins.length ? `<button type="button" class="card twin" id="twins"><b>${esc(clientLabel(twins[0][0]))} parece ter duas fichas</b><small>Toque para conferir e juntar.</small></button>` : ''}
      ${shown.length ? `<div class="card list flush">${shown.slice(0, 300).map((c) => {
        const x = info.get(c.id);
        const sub2 = [niverEm(c, t) ? 'aniversário hoje 🎂' : '', x.next ? 'próxima ' + whenLabel(x.next.starts_at) : x.last ? 'última ' + relDay(partsOf(x.last.starts_at).date) : 'sem visitas ainda', x.noshow ? `${x.noshow} falta${x.noshow > 1 ? 's' : ''}` : ''].filter(Boolean).join(' · ');
        return `<button type="button" class="row" data-client="${c.id}"><span class="avatar">${esc(initials(clientLabel(c)))}</span>
          <span class="grow"><b>${esc(clientLabel(c))}</b><small>${esc(sub2)}</small></span><b class="go">›</b></button>`;
      }).join('')}</div>${shown.length > 300 ? '<p class="hint">Aqui aparecem as 300 primeiras. Para achar as outras, use a busca.</p>' : ''}` : `<div class="empty">${clients.length ? 'Ninguém encontrado.' : 'As pessoas aparecem aqui sozinhas quando mandam mensagem ou são marcadas.'}</div>`}
      </div>`;
      bindCliSeg();
      const cq = $('#cq');
      cq.oninput = () => { S.clientQuery = cq.value; clearTimeout(cq.t); cq.t = setTimeout(() => S.tab === 'clientes' && go('clientes', { quiet: true, local: true }).then(() => { const n = $('#cq'); if (!n || S.tab !== 'clientes') return; n.focus(); n.setSelectionRange(n.value.length, n.value.length); }), 250); };
      $('#addCli')?.addEventListener('click', () => addPeople());
      $('#twins')?.addEventListener('click', () => joinClients(...twins[0], true));
      $$('[data-client]').forEach((b) => { b.onclick = () => openClient(b.dataset.client).catch(fatal); }); // sem internet, o toque não abria nada nem dizia por quê
      $$('[data-cli-sub]').forEach((b) => { b.onclick = () => go('clientes', { sub: b.dataset.cliSub }); });
      return;
    }
    $('#view').innerHTML = `${hero({ title: 'Chamar de volta', back: 'Clientes', backAttr: 'data-cli-back', art: ART.chat, small: true,
        sub: 'Cada botão abre o <b>seu</b> WhatsApp com a mensagem já escrita.' })}
      <div class="paper">
      ${due.length ? `<section class="card"><h3>Hora de voltar <span class="count">${due.length}</span></h3>
        <p class="hint">Já passou o tempo de retorno do serviço e não têm horário marcado.</p>
        ${dueShown.map((d) => `<div class="pend"><div class="pend-info"><b>${esc(clientLabel(d.c))}</b><small>${esc(d.svc.name)}${d.de ? ` de ${esc(d.de)}` : ''} há ${d.days} dias · retorno sugerido: ${d.svc.return_days} dias</small></div>
          <div class="actions"><a class="btn small primary" target="_blank" rel="noopener" href="${waLink(d.c.phone, msgFor(d))}">Chamar no WhatsApp</a></div></div>`).join('')}
        ${due.length > dueShown.length ? `<button type="button" class="btn ghost block" id="dueAll">Ver todas (${due.length})</button>` : ''}
      </section>` : ''}
      ${everCame ? `<section class="card"><h3>Quem sumiu ${gone.length ? `<span class="count">${gone.length}</span>` : ''}</h3>
        <p class="hint">Já vieram, não voltam há mais de ${goneDays} dias e não têm horário marcado.${linkOn() ? ' A mensagem vai com o seu link de agendamento.' : ''}</p>
        <div class="seg gone-seg" role="group" aria-label="Sumiu há quanto tempo">${[30, 60, 90].map((n) => `<button type="button" data-gone="${n}" class="${goneDays === n ? 'sel' : ''}">${n} dias</button>`).join('')}</div>
        ${gone.length ? goneShown.map((g) => `<div class="pend"><div class="pend-info"><b>${esc(clientLabel(g.c))}</b><small>${g.x.visits} visita${g.x.visits === 1 ? '' : 's'} · última há ${g.days} dias (${esc(dayLabel(partsOf(g.u.starts_at).date))})</small></div>
          <div class="actions"><a class="btn small primary" target="_blank" rel="noopener" href="${waLink(g.c.phone, goneMsg(g))}">Chamar no WhatsApp</a></div></div>`).join('')
          + (gone.length > goneShown.length ? `<button type="button" class="btn ghost block" id="goneAll">Ver todas (${gone.length})</button>` : '')
        : `<p class="muted">Ninguém sumido há mais de ${goneDays} dias. 🎉</p>`}
      </section>` : ''}
      </div>`;
    $('[data-cli-back]')?.addEventListener('click', () => go('clientes'));
    $('#dueAll')?.addEventListener('click', () => { S.dueAll = true; go('clientes', { quiet: true, keepScroll: true }); });
    $$('[data-gone]').forEach((b) => { b.onclick = () => { S.goneDays = Number(b.dataset.gone); store.set('goneDays', b.dataset.gone); S.goneAll = false; go('clientes', { quiet: true, keepScroll: true }); }; });
    $('#goneAll')?.addEventListener('click', () => { S.goneAll = true; go('clientes', { quiet: true, keepScroll: true }); });
  };

  /** Abre a ficha de qualquer cliente (de fora da aba Clientes, ex.: aniversários no Início). */
  // ---------- Trazer quem já é cliente (22/12)
  /** Texto colado, planilha (.csv) ou contatos do celular (.vcf) → [{ name, phone }] e as linhas que ficaram de fora.
   *  ddd = o do dono, para número guardado sem DDD. */
  function parsePeople(text, ddd = '') {
    const people = [], out = [];
    text = String(text || ''); if (!/BEGIN:VCARD/i.test(text)) text = text.replace(/(^|[^\d/])(0?[1-9][1-9]) ?[/:] ?(?=(?:9\d{4}[-. ]?|[2-9]\d{3}[-.]?)\d{4}(?!\d))/gm, '$1$2 '); // "21/98888-2222": o DDD vem com barra. Ganhava o do dono, e virava o número de outra pessoa (24/12)
    const fone = (raw, area = ddd) => {
      const t = String(raw || '').trim().replace(/^'(?=\+)/, ''); let d = t.replace(/\D/g, '');
      if (/^(\d{3}\.\d{3}\.\d{3} ?- ?\d{2}|\d{1,2}\.\d{3}\.\d{3}( ?- ?\d)?|\d{2}\.?\d{3}-\d{3})$/.test(t)) return ''; // CPF, RG e CEP têm tamanho de telefone
      if (/^(\d{4}[.\- ]\d{1,2}[.\- ]\d{1,2}|\d{1,2}[.\- ]\d{1,2}[.\- ]\d{4})$/.test(t)) return ''; // data, e não telefone
      if (t.startsWith('+') && !d.startsWith('55')) return d.length >= 10 && d.length <= 15 ? d : ''; // de outro país
      d = d.replace(/^0+/, '').replace(/^55(?=\d{10,11}$)/, '');
      if (/^(9\d{8}|[2-9]\d{7})$/.test(d) && area) d = area + d;
      return /^[1-9][1-9](9\d{8}|[2-9]\d{7})$/.test(d) ? '55' + d : '';
    };
    const nome = (s) => String(s || '').replace(/["\t;|]+/g, ' ').replace(/\s+/g, ' ').replace(/^[\s,:.\-–•*]+|[\s,:.\-–(+]+$/g, '').slice(0, 80);
    const celular = (tels) => tels.find((t) => /^55\d\d9/.test(t)) || tels[0]; // celular antes de fixo
    /** Planilha com cabeçalho (Google Contatos, Outlook, outro sistema): usa as colunas de nome e telefone. null = não é uma. */
    const tabela = (txt) => {
      const cab = txt.trimStart().split(/\r?\n/, 1)[0], sep = [';', '\t', ','].sort((a, b) => cab.split(b).length - cab.split(a).length)[0];
      const rows = [[]]; let s = '', aspas = false; txt = txt.trimStart();
      const fim = () => { rows[rows.length - 1].push(s.trim()); s = ''; };
      for (let i = 0; i < txt.length; i++) {
        const c = txt[i];
        if (aspas) { if (c !== '"') s += c; else if (txt[i + 1] === '"') { s += c; i++; } else aspas = false; }
        else if (c === '"' && !s.trim()) { aspas = true; s = ''; } else if (c === sep) fim(); else if (c === '\n') { fim(); rows.push([]); } else s += c;
      }
      fim();
      const h = rows[0].map((x) => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')), acha = (re) => h.map((x, i) => (re.test(x) ? i : -1)).filter((i) => i >= 0);
      const inteiro = acha(/^(nome|name|nome completo|full name|display name|nome de exibicao|cliente|nome do cliente|contato)$/)[0], partes = acha(/^((first|given|middle|last|family) name|(primeiro|segundo|ultimo) nome|nome do meio|sobrenome)$/);
      const tels = acha(/(\btel(?!eg)|fone|phone|celular|whats|movel|mobile)/).filter((i) => !/label|type|tipo|rotulo|phonetic|fax/.test(h[i]));
      if (!tels.length || (inteiro == null && !partes.length)) return null;
      const cols = inteiro == null ? partes : acha(/^((first|given) name|primeiro nome)$/).length ? [inteiro] : [inteiro, ...partes]; // "Nome" + "Sobrenome" separados
      // 24/12: planilha com o DDD numa coluna só dele ("DDD" e "Telefone"). Sem olhar para ela, o número ganhava o DDD do dono e virava o de outra pessoa.
      const areas = acha(/\bddd\b/), area = (r, i) => { const v = areas.map((j) => [j, (/^\(?0?([1-9][1-9])\)?$/.exec(r[j] || '') || [])[1]]).filter(([j, a]) => a && j !== i); return (v.filter(([j]) => j < i).pop() || v[0] || [])[1]; };
      for (const r of rows.slice(1)) {
        const n = nome(cols.map((i) => r[i]).filter(Boolean).join(' ')), phone = celular(tels.flatMap((i) => String(r[i] || '').split(/:::|[/;,\n]/).map((x) => fone(x, area(r, i)))).filter(Boolean));
        if (phone) people.push({ name: n, phone }); else if (r.some(Boolean)) out.push(n || r.filter(Boolean).join(' ').slice(0, 60));
      }
      return { people, out };
    };
    /** A planilha que sai de outro sistema às vezes traz um título em cima ("Clientes do Studio Bela"). 24/12: sem achar o cabeçalho, o DDD da coluna não era usado, e o número virava o de outra pessoa.
     *  Só pula linha sem telefone: quem está antes de um cabeçalho no meio de uma lista colada não some. */
    const comTitulo = (txt) => {
      const l = txt.split(/\r?\n/), topo = [];
      for (let k = 0; k < Math.min(8, l.length); k++) {
        if (l[k].trim() && tabela(l.slice(k).join('\n'))) { out.unshift(...topo); return true; }
        if (/\d{4}\D?\d{4}/.test(l[k].replace(/\d{1,2}\/\d{1,2}\/\d{4}/g, ''))) return false;
        const t = l[k].replace(/[;\t,"]+/g, ' ').trim(); if (t) topo.push(t.slice(0, 60));
      }
      return false;
    };
    text = text.replace(/^\ufeff/, '');
    if (/BEGIN:VCARD/i.test(text)) {
      // Android antigo manda os acentos em "quoted-printable" (=C3=A3) e quebra linhas compridas.
      const qp = (s) => { try { return decodeURIComponent(s.replace(/%/g, '%25').replace(/=([0-9A-F]{2})/gi, '%$1')); } catch { return s; } };
      for (const card of text.replace(/=\r?\n/g, '').replace(/\r?\n[ \t]/g, '').split(/BEGIN:VCARD/i).slice(1)) {
        const campo = (k) => card.split(/\r?\n/).filter((l) => new RegExp(`^(item\\d+\\.)?${k}[;:]`, 'i').test(l)).map((l) => { const i = l.indexOf(':'), v = l.slice(i + 1).trim(); return /QUOTED-PRINTABLE/i.test(l.slice(0, i)) ? qp(v) : v; });
        const n = nome((campo('FN')[0] || (campo('N')[0] || '').split(';').slice(0, 2).reverse().join(' ')).replace(/\\([,;])/g, '$1')), tels = campo('TEL').map((t) => fone(t.replace(/^tel:/i, ''))).filter(Boolean);
        const phone = celular(tels);
        if (phone) people.push({ name: n, phone }); else if (n) out.push(n);
      }
    } else if (!comTitulo(text)) {
      for (const line of text.split(/\r?\n/)) {
        if (!line.trim()) continue;
        const acha = (l) => (l.match(/\+?\(?\d[\d ().\-]{6,}\d/g) || []).map((t) => [t, fone(t)]).find(([, f]) => f);
        // CPF colado no telefone só por um espaço vira um número comprido demais (A5): tira o CPF e procura de novo; sem pontos, procura o celular no meio.
        let l = line, hit = acha(l);
        if (!hit) { l = line.replace(/(\b(CPF|RG|CEP)\b:?\s*)?(\d{3}\.\d{3}\.\d{3} ?- ?\d{2}|\d{1,2}\.\d{3}\.\d{3} ?- ?[\dx])(?!\d)/gi, ' ; '); hit = acha(l); }
        if (!hit) { const t = /(?:^|\D)((?:\+?55 ?)?\(?[1-9][1-9]\)? ?9 ?\d{4}[ .\-]?\d{4})(?!\d)/.exec(l)?.[1]; if (t && fone(t)) hit = [t, fone(t)]; }
        if (hit) { const [antes, depois] = [l.slice(0, l.indexOf(hit[0])), l.slice(l.indexOf(hit[0]) + hit[0].length)]; people.push({ name: nome((/\p{L}/u.test(antes) ? antes : depois).replace(/[^\s;,]+@[^\s;,]+/g, ' ').replace(/(^|[\s;,])\d{1,2}[/-]\d{1,2}[/-](\d{4}|\d\d)(?!\d)/g, ' ').replace(/\d{9,}/g, ' ').replace(/(\b(CPF|RG|CEP)\b:?\s*)?(\d{3}\.\d{3}\.\d{3} ?- ?\d{2}|\d{1,2}\.\d{3}\.\d{3}( ?- ?[\dx])?|\d{2}\.?\d{3}-\d{3})/gi, ' ').replace(/^\W*\d{1,6}\s*[.);,\-\t ]\s*(?=\p{L})/u, '')), phone: hit[1] }); } else out.push(line.trim().slice(0, 60));
      }
    }
    return { people, out };
  }

  /** Um contato do celular em uma linha, com o celular antes do fixo (24/12): entrava o fixo, e a secretária não reconhecia a pessoa. */
  const contactLine = (c) => { const cel = (t) => /^(55)?0?(\d\d)?9\d{8}$/.test(String(t).replace(/\D/g, '')); return `${c.name?.[0] || ''}; ${[...(c.tel || [])].sort((a, b) => cel(b) - cel(a)).join('; ')}`; };
  function addPeople() {
    const ddd = (/^55(\d\d)/.exec(S.biz.owner_whatsapp || '') || [])[1] || '', contatos = 'contacts' in navigator && 'select' in navigator.contacts;
    const form = sheet('Adicionar quem já é cliente', `<p class="hint">Ninguém recebe mensagem por isso. A secretária passa a reconhecer a pessoa pelo nome.</p>
      <label>Nome<input name="name" maxlength="80" autocomplete="off"></label>
      <label>WhatsApp<input name="phone" type="tel" inputmode="tel" maxlength="20" placeholder="(11) 91234-5678" autocomplete="off"></label>
      <label>Anotações <span class="muted small">(a equipe e a secretária veem)</span><textarea name="notes" rows="2" maxlength="500"></textarea></label>
      <h4>Tem muita gente?</h4>
      ${contatos ? '<button type="button" class="btn ghost block" id="pickCt">Escolher dos meus contatos</button>' : ''}
      <button type="button" class="btn ghost block" id="pasteCt">Colar uma lista ou abrir um arquivo</button>`,
    { submitText: 'Adicionar', onSubmit: async (f) => {
      const { people: [p] } = parsePeople(`${String(f.get('name')).replace(/\d/g, '')} ${f.get('phone')}`, ddd), name = String(f.get('name')).trim();
      if (!name) throw new Error('Coloque o nome.');
      if (!p) throw new Error('Confira o WhatsApp: DDD e número, por exemplo (11) 91234-5678.');
      const ja = must(await sb.from('clients').select('id, name').eq('business_id', S.biz.id).in('phone', phoneVariants(p.phone)).limit(1).maybeSingle());
      if (ja) throw new Error(`Esse número já está na lista${ja.name ? `: ${ja.name}` : ''}.`);
      must(await sb.from('clients').insert({ business_id: S.biz.id, phone: p.phone, name, notes: String(f.get('notes') || '').trim(), imported_at: new Date().toISOString() }));
      toast(`${firstName(name) || 'Cliente'} na lista ✅`, 'ok');
      S.ins = null; go('clientes', { quiet: true, keepScroll: true });
    } });
    $('#pickCt', form)?.addEventListener('click', async () => {
      try { const l = await navigator.contacts.select(['name', 'tel'], { multiple: true });
        if (l.length) await reviewPeople(l.map(contactLine).join('\n'), ddd); } catch (e) { console.warn(e); toast('Não consegui abrir os contatos. Cole a lista.', 'warn'); }
    });
    $('#pasteCt', form).onclick = () => {
      const g = sheet('Trazer uma lista', `<label>Uma pessoa por linha, com nome e telefone<textarea name="list" rows="8" placeholder="Ana Souza, (11) 91234-5678&#10;Bruno Lima, (11) 99876-5432"></textarea></label>
        <label>Ou abra um arquivo de contatos ou planilha<input type="file" name="file" accept=".csv,.txt,.vcf,text/csv,text/plain,text/vcard,text/x-vcard"></label>
        <p class="hint">Traga só quem é cliente do negócio.${ddd ? ` Número sem DDD entra com o ${ddd}.` : ''}</p>`, { submitText: 'Conferir', onSubmit: async (f) => { await reviewPeople(String(f.get('list') || ''), ddd); return false; } });
      g.elements.file.onchange = async () => {
        const x = g.elements.file.files[0]; if (!x) return;
        if (x.size > 5e6) return toast('Arquivo grande demais (até 5 MB).', 'warn');
        const buf = await x.arrayBuffer(); let txt;
        try { txt = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { txt = new TextDecoder('windows-1252').decode(buf); } // planilha salva pelo Excel antigo
        g.elements.list.value = txt; reviewPeople(txt, ddd).catch((e) => toast(friendly(e), 'bad'));
      };
    };
  }

  /** Mostra o que entendeu antes de gravar. Quem já está no Entre não é mexido. */
  async function reviewPeople(text, ddd) {
    const { people, out } = parsePeople(text, ddd);
    if (!people.length) throw new Error('Não achei nenhum telefone. Escreva o nome e o número com DDD, uma pessoa por linha.');
    const tem = new Set(must(await allRows(() => sb.from('clients').select('id, phone').eq('business_id', S.biz.id).not('phone', 'is', null).order('id'))).flatMap((c) => phoneVariants(c.phone)));
    const novos = []; let ja = 0;
    for (const p of people) { const v = phoneVariants(p.phone); if (v.some((x) => tem.has(x))) ja++; else { v.forEach((x) => tem.add(x)); novos.push(p); } }
    const max = 2000, vai = novos.slice(0, max), n = (q, um, mais) => `${q} ${q === 1 ? um : mais}`;
    sheet('Conferir a lista', `<p><b>${n(vai.length, 'pessoa nova', 'pessoas novas')}</b>${ja ? ` · ${n(ja, 'já estava no Entre ou repetida', 'já estavam no Entre ou repetidas')}` : ''}${out.length ? ` · ${n(out.length, 'linha sem telefone ficou', 'linhas sem telefone ficaram')} de fora` : ''}</p>
      ${novos.length > max ? `<p class="hint">Entram ${max} por vez. Depois, traga a mesma lista de novo para o resto.</p>` : ''}
      ${vai.length ? `<div class="card list flush">${vai.slice(0, 30).map((p) => `<div class="row"><span class="grow"><b>${esc(p.name || 'Sem nome')}</b><small>${esc(phoneText(p.phone))}</small></span></div>`).join('')}</div>${vai.length > 30 ? `<p class="hint">E mais ${vai.length - 30}.</p>` : ''}` : ''}
      ${out.length ? `<p class="hint">De fora: ${esc(out.slice(0, 5).join(' · '))}${out.length > 5 ? '…' : ''}</p>` : ''}`,
    vai.length ? { submitText: `Adicionar ${n(vai.length, 'pessoa', 'pessoas')}`, onSubmit: async () => {
      const at = new Date().toISOString(), rows = vai.map((p) => ({ business_id: S.biz.id, phone: p.phone, name: p.name, imported_at: at })); let pos = 0;
      for (let i = 0; i < rows.length; i += 200) {
        const { error } = await sb.from('clients').insert(rows.slice(i, i + 200));
        if (!error) { pos += Math.min(200, rows.length - i); continue; }
        if (error.code !== '23505') { if (pos) toast(`Entraram ${pos}. Traga a lista de novo para o resto.`, 'warn'); must({ error }); }
        for (const r of rows.slice(i, i + 200)) { const { error: e } = await sb.from('clients').insert(r); if (!e) pos++; else if (e.code !== '23505') must({ error: e }); } // alguém escreveu para a secretária neste instante
      }
      toast(`${n(pos, 'pessoa adicionada', 'pessoas adicionadas')} ✅`, 'ok');
      S.ins = null; go('clientes', { quiet: true });
    } } : {});
  }

  async function openClientById(id) {
    if (!S.clientCache?.clients.some((c) => c.id === id)) {
      const c = must(await sb.from('clients').select('id, name, phone, username, notes, birthday, booking_rule, created_at').eq('id', id).single());
      const bk = must(await sb.from('bookings').select('starts_at, status').eq('client_id', id).in('status', ['confirmed', 'done', 'noshow']).limit(1000));
      const now = new Date(), x = { visits: 0, noshow: 0, last: null, next: null };
      for (const b of bk) { if (b.status === 'noshow') x.noshow++; else if (new Date(b.starts_at) < now) x.visits++; }
      S.clientCache = { clients: [c], info: new Map([[id, x]]), books: [] };
    }
    return openClient(id);
  }

  async function openClient(id) {
    const { clients, info } = S.clientCache;
    // 24/12: a lista é de quando a tela abriu. Com ela, a ficha vinha sem a anotação que a equipe escreveu depois, e salvar o aniversário apagava a anotação.
    const agora = must(await sb.from('clients').select('id, name, phone, username, notes, birthday, booking_rule, created_at').eq('id', id).maybeSingle());
    if (!agora) throw new Error('Essa ficha não existe mais: foi apagada ou juntada com outra.');
    const c = Object.assign(clients.find((x) => x.id === id), agora), tela = { ...agora };
    const x = info.get(id);
    const hist = must(await sb.from('bookings').select(BOOK_SEL).eq('client_id', id).order('starts_at', { ascending: false }).limit(30));
    const conv = must(await sb.from('conversations').select('id').eq('business_id', S.biz.id).eq('client_id', id).maybeSingle()), packs = await clientPackages(id);
    const veio = must(await sb.from('bookings').select('starts_at, ends_at, status, price_cents, paid_cents, paid_at, deposit_cents, package_id, part1_at, staff_id, for_other').eq('client_id', id).in('status', ['done', 'confirmed']).order('starts_at', { ascending: false }).limit(1000)).filter((b) => attended(b));
    const dela = veio.filter((b) => !b.for_other), gastou = veio.reduce((s, b) => s + charged(b), 0), ritmo = visitPace((dela.length ? dela : veio).map((b) => partsOf(b.starts_at).date)), cont = {}; veio.forEach((b) => { if (b.staff_id) cont[b.staff_id] = (cont[b.staff_id] || 0) + 1; });
    const fav = veio.length > 2 ? Object.entries(cont).sort((a, b) => b[1] - a[1])[0] : null;
    const [bm, bd] = c.birthday ? c.birthday.split('-').map(Number) : [0, 0];
    const form = sheet(clientLabel(c), `
      <label>Nome<input name="name" value="${esc(c.name)}" maxlength="80"></label>
      <div class="bday-row"><span>Aniversário <span class="muted small">(opcional)</span></span>
        <div class="two"><select name="bd" aria-label="Dia"><option value="">Dia</option>${Array.from({ length: 31 }, (_, i) => `<option value="${i + 1}" ${bd === i + 1 ? 'selected' : ''}>${i + 1}</option>`).join('')}</select>
        <select name="bm" aria-label="Mês"><option value="">Mês</option>${MONTHS.map((m, i) => `<option value="${i + 1}" ${bm === i + 1 ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select></div></div>
      <label>Anotações <span class="muted small">(a equipe e a secretária veem)</span>
        <textarea name="notes" rows="2" maxlength="500" placeholder="Ex.: prefere horário cedo; tem alergia a…; gosta de conversar">${esc(c.notes || '')}</textarea></label>
      <label>Quando essa pessoa marcar sozinha<select name="rule">${[['', 'Como todo mundo'], ...(S.biz.noshow_limit || c.booking_rule === 'livre' ? [['livre', 'Confirmar mesmo com faltas']] : []), ['espera', 'Esperar eu confirmar'], ['nao', 'Não deixar marcar']].map(([k, t]) => `<option value="${k}" ${(c.booking_rule || '') === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <p class="hint">Vale para o link e para a secretária. A pessoa não fica sabendo.</p>
      <dl class="details">
        ${c.phone ? `<dt>WhatsApp</dt><dd><a href="${waLink(c.phone)}" target="_blank" rel="noopener">${esc(phoneText(c.phone))}</a></dd>` : ''}
        ${c.username ? `<dt>Usuário</dt><dd>@${esc(c.username)}</dd>` : ''}
        <dt>Visitas</dt><dd>${x.visits}</dd><dt>Faltas</dt><dd>${x.noshow}</dd>
        ${isOwner() && gastou ? `<dt>Já gastou</dt><dd>${esc(money(gastou))} <small class="muted">(${esc(money(Math.round(gastou / veio.length / 100) * 100))} por visita)</small></dd>` : ''}
        ${ritmo ? `<dt>Costuma vir</dt><dd>a cada ${ritmo === 1 ? 'dia' : `${ritmo} dias`}</dd>` : ''}
        ${fav && S.staff.length > 1 && staffName(fav[0]) ? `<dt>Mais vezes com</dt><dd>${esc(staffName(fav[0]))} <small class="muted">(${fav[1]} de ${veio.length})</small></dd>` : ''}
        <dt>Cliente desde</dt><dd>${esc(dayLabel(partsOf(c.created_at).date))}/${partsOf(c.created_at).date.slice(0, 4)}</dd>
      </dl>
      ${conv ? '<button type="button" class="btn ghost block" id="openConv">Abrir conversa</button>' : ''}
      <h4>Pacotes</h4>
      ${packs.map((x) => `<div class="com-row"><span><b>${esc(x.name)}</b><small>${esc(packTxt(x))}</small>${x.sold_at && c.phone && x.price_cents ? `<a class="link-btn" target="_blank" rel="noopener" href="${waLink(c.phone, packReceipt(c, x))}">Mandar recibo</a>` : ''}</span>${isOwner() ? `<button type="button" class="icon-btn" data-px="${x.id}" aria-label="Remover pacote ${esc(x.name)}">✕</button>` : ''}</div>`).join('')}
      <p><button type="button" class="link-btn" id="sellPack">+ Vender ou anotar um pacote</button></p>
      <h4>Histórico</h4>
      ${hist.length ? `<div class="list">${hist.map((b) => bookingRow(b, { showDay: true })).join('')}</div>` : '<p class="muted">Nenhum agendamento ainda.</p>'}
      ${S.biz.owner_id === S.session?.user?.id ? '<p><button type="button" class="link-btn" id="cliJoin">Juntar com outra ficha</button></p><p><button type="button" class="link-btn" id="cliDel">Apagar os dados desta pessoa</button></p>' : ''}`,
    { submitText: 'Salvar', onSubmit: async (f) => {
      const d = Number(f.get('bd')) || 0, m = Number(f.get('bm')) || 0;
      if (!!d !== !!m) throw new Error('Para o aniversário, escolha o dia e o mês (ou deixe os dois vazios).');
      if (d && d > [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1]) throw new Error(`Esse dia não existe em ${MONTHS[m - 1]}.`);
      const birthday = d ? `${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}` : null;
      const novo = { name: String(f.get('name')).trim(), notes: String(f.get('notes') || '').trim().slice(0, 500), birthday, booking_rule: f.get('rule') || null }, muda = soMudou(tela, novo);
      if (muda) must(await sb.from('clients').update(muda).eq('id', id));
      toast('Salvo.', 'ok');
      go(S.tab, { quiet: true, keepScroll: true });
    } });
    $('#openConv', form)?.addEventListener('click', () => { closeSheet(); S.conv = conv.id; go('conversas'); });
    $('#sellPack', form).onclick = () => sellPackage(c);
    $$('[data-px]', form).forEach((x) => { x.onclick = () => { const k = packs.find((y) => y.id === x.dataset.px); const fica = k.used > k.used_before, pend = k.sched ? ' Os horários marcados voltam ao preço normal do serviço.' : '';
      if (confirm(fica ? `Encerrar o pacote "${k.name}"? As sessões que sobraram deixam de valer.${pend} O que já foi atendido e recebido continua nos relatórios. Devolveu dinheiro? Anote em Gastos.` : `Remover o pacote "${k.name}"?${pend}${k.sold_at ? ` A venda de ${money(k.price_cents)}, de ${dmy(partsOf(k.sold_at).date)}, sai do caixa daquele dia.` : ''}`)) busy(x, async () => { await dropPackage(k); toast(fica ? 'Pacote encerrado.' : 'Pacote removido.', 'ok'); await openClient(id); }); }; });
    $('#cliDel', form)?.addEventListener('click', () => eraseClient(c));
    $('#cliJoin', form)?.addEventListener('click', (e) => busy(e.currentTarget, () => pickTwin(c)));
    bindBookingRows(form);
  }

  // ---------- Pacotes de sessões (23/12)
  /** Pacotes da pessoa com as contas: used = feitas (e faltas), sched = marcadas, left = o que sobra para marcar. */
  async function clientPackages(clientId) {
    const data = ouVazio(await sb.from('packages').select('id, name, service_id, total, used_before, price_cents, sold_at, expires_on').eq('business_id', S.biz.id).eq('client_id', clientId).order('created_at').limit(50));
    if (!data.length) return [];
    const bk = must(await sb.from('bookings').select('id, package_id, status, starts_at, ends_at').in('package_id', data.map((x) => x.id)).neq('status', 'cancelled').limit(1000));
    return data.map((p) => { const m = bk.filter((b) => b.package_id === p.id), feitas = m.filter((b) => b.status === 'noshow' || attended(b)).length; return { ...p, used: p.used_before + feitas, sched: m.length - feitas, left: Math.max(0, p.total - p.used_before - m.length) }; });
  }
  const leftTxt = (n, cap = false) => { const s = n === 0 ? 'acabou' : n === 1 ? 'falta 1' : `faltam ${n}`; return cap ? s[0].toUpperCase() + s.slice(1) : s; };
  const packTxt = (x) => [`usou ${x.used} de ${x.total}`, x.sched ? (x.sched === 1 ? '1 marcada' : `${x.sched} marcadas`) : '', leftTxt(x.left), x.expires_on ? `${x.expires_on < today() ? 'venceu' : 'vale até'} ${dmy(x.expires_on)}` : ''].filter(Boolean).join(' · ');
  /** O pacote que serve para este horário: mesmo serviço (sozinho) e com sessão sobrando. O mais antigo primeiro, e o vencido só se não houver outro:
   *  com 1 sessão sobrando no vencido, o pacote novo que a pessoa comprou nunca era oferecido. */
  async function usablePackage(b) {
    if (!b.client_id || b.package_id || b.paid_at || (b.extra_service_ids || []).length) return null;
    const l = (await clientPackages(b.client_id)).filter((x) => x.left > 0 && (!x.service_id || x.service_id === b.service_id));
    return l.find((x) => !x.expires_on || x.expires_on >= today()) || l[0] || null;
  }
  /** Liga o horário ao pacote (o valor vira o da sessão) ou desliga (volta o preço do serviço). */
  async function setPackage(b, pk) {
    // A última sessão pode ter sido usada em outro horário enquanto esta ficha estava aberta: ficavam 11 sessões num pacote de 10 (24/12).
    // Descontou, e só a resposta se perdeu: o segundo toque dizia "não tem mais sessão", e o dono podia cobrar à parte de quem já tinha usado o pacote (24/12).
    const ja = async () => !!pk && must(await sb.from('bookings').select('package_id').eq('id', b.id).maybeSingle())?.package_id === pk.id;
    if (pk && !(await clientPackages(b.client_id)).some((x) => x.id === pk.id && x.left > 0)) { if (await ja()) return; throw new Error('Esse pacote não tem mais sessão. Feche e abra de novo.'); }
    const preco = pk ? Math.round(pk.price_cents / pk.total) : svcWith({ id: b.service_id }, b.staff_id).price_cents;
    const q = sb.from('bookings').update({ package_id: pk ? pk.id : null, price_cents: preco, ...(pk ? { deposit_cents: null, deposit_due_at: null } : {}) }).eq('id', b.id);
    const ok = must(await (pk ? q.is('paid_at', null).is('package_id', null) : q).select('id')); // outra pessoa recebeu enquanto a janela estava aberta: descontar também cobraria duas vezes
    if (!ok.length && !(await ja())) throw new Error('Esse horário acabou de ser alterado. Feche e abra de novo.');
  }
  /** Remover o pacote: primeiro solta os horários, com o preço do serviço. Antes ficavam valendo a sessão, e o dono cobrava R$ 4,50 num corte de R$ 60 (24/12). */
  // 01/01: pacote já usado não some, é encerrado. Apagar mudava o faturamento e a comissão de meses que já tinham fechado. Só os horários que ainda vão acontecer são soltos.
  async function dropPackage(k) {
    const l = must(await sb.from('bookings').select('id, service_id, staff_id, status, starts_at, ends_at').eq('package_id', k.id)), feitas = l.filter((b) => b.status === 'noshow' || attended(b));
    for (const b of l) if (!feitas.includes(b)) await setPackage(b, null);
    if (feitas.length) return must(await sb.from('packages').update({ total: k.used_before + feitas.length }).eq('id', k.id));
    must(await sb.from('packages').delete().eq('id', k.id));
  }
  function askPackage(b, pk) {
    const form = sheet('Atendimento feito ✓', `<p><b>${esc(bookingName(b))}</b> tem o pacote <b>${esc(pk.name)}</b>: ${esc(leftTxt(pk.left))}.${pk.expires_on && pk.expires_on < today() ? ` Venceu em ${esc(dmy(pk.expires_on))}.` : ''}</p>
      <div class="stack"><button type="button" class="btn primary block" data-pk="usa">Descontar 1 do pacote</button><button type="button" class="btn ghost block" data-pk="">Cobrar à parte</button></div>`);
    $$('[data-pk]', form).forEach((x) => { x.onclick = () => busy(x, async () => {
      if (!x.dataset.pk) return openPayment(b, { justDone: true });
      await setPackage(b, pk); closeSheet(); toast(`Descontado do pacote. ${leftTxt(pk.left - 1, true)}.`, 'ok'); go(S.tab, { quiet: true, keepScroll: true });
    }); });
  }
  // ---------- Venda avulsa (23/12): produto ou gorjeta, sem horário.
  /** Vendas avulsas de um período, no formato dos pagamentos do caixa. O banco só entrega à equipe as próprias gorjetas. */
  async function soldItems(from, to) {
    const data = ouVazio(await allRows(() => sb.from('sales').select('id, kind, what, cents, method, staff_id, at, product_id, qty').eq('business_id', S.biz.id).gte('at', from).lt('at', to).order('at').order('id')));
    return data.map((x) => ({ ...x, paid_cents: x.cents, paid_method: x.method }));
  }
  const soProdutos = (l) => l.filter((x) => x.kind === 'produto').reduce((s, x) => s + x.cents, 0);
  // ---------- Produtos (25/12): preço e estoque simples. O banco desconta na venda e devolve se ela for removida.
  /** null = a tabela ainda não existe ou falhou. venda = vai descontar do estoque: a falha tem que aparecer. */
  async function loadProducts(venda = false) {
    const { data, error } = await sb.from('products').select('id, name, price_cents, stock, low_at').eq('business_id', S.biz.id).order('name').limit(500);
    if (error && venda && !semTabela(error)) throw new Error(friendly(error));
    if (error) { console.warn('produtos indisponíveis', error); return null; }
    return data;
  }
  const isLow = (p) => p.stock != null && p.stock <= p.low_at;
  const stockTxt = (p) => (p.stock == null ? 'sem contar estoque' : p.stock < 0 ? `vendeu ${-p.stock} a mais do que tinha: confira` : p.stock === 0 ? 'acabou' : `${p.stock === 1 ? 'resta' : 'restam'} ${p.stock}`);
  function editProduct(p) {
    const novo = !p, temAntes = p?.stock == null ? '' : String(Math.max(0, p.stock)), form = sheet(novo ? 'Novo produto' : 'Editar produto', `<label>Nome<input name="nome" maxlength="80" required value="${esc(p?.name || '')}" placeholder="Ex.: shampoo 300 ml"></label>
      <label>Preço de venda (R$)<input name="preco" inputmode="decimal" maxlength="12" value="${esc(centsIn(p?.price_cents))}" placeholder="0,00"></label>
      <div class="two"><label>Quantos você tem<input name="tem" type="number" inputmode="numeric" step="1" min="0" max="999999" value="${temAntes}" placeholder="não contar"></label><label>Avisar quando tiver<input name="min" type="number" inputmode="numeric" step="1" min="0" max="9999" value="${p?.low_at ?? 2}"></label></div>
      <p class="hint">Deixe "Quantos você tem" vazio se não quiser contar o estoque. Cada venda desconta sozinha.</p>
      ${novo ? '' : '<button type="button" class="btn danger block" id="prDel">Apagar produto</button>'}`, { onSubmit: async (f) => {
      const name = String(f.get('nome')).trim(), bruto = String(f.get('preco') || '').trim(), price_cents = bruto ? parseMoney(bruto) : null, tem = String(f.get('tem') || '').trim();
      if (bruto && price_cents == null) throw new Error('Confira o preço, por exemplo 35 ou 35,90.');
      const row = { name, price_cents, low_at: Number(f.get('min') || 0), ...(novo || tem !== temAntes || p.stock < 0 ? { stock: tem === '' ? null : Number(tem) } : {}) }; // não mexeu no estoque: não grava por cima do que venderam enquanto a tela estava aberta. Negativo grava: a tela mostra 0, e "confira" não saía nunca para quem conferiu e tem 0 mesmo
      const r = novo ? await sb.from('products').insert({ business_id: S.biz.id, ...row }).select('id') : await sb.from('products').update(row).eq('id', p.id).select('id');
      if (r.error?.code === '23505') throw new Error('Já existe um produto com esse nome.');
      must(r); toast('Produto salvo ✅', 'ok'); go('ajustes', { quiet: true, open: 'produtos' });
    } });
    $('#prDel', form)?.addEventListener('click', (e) => busy(e.currentTarget, async () => { if (!confirm(`Apagar "${p.name}"? O que já foi vendido continua no caixa.`)) return; must(await sb.from('products').delete().eq('id', p.id)); closeSheet(); toast('Produto apagado.', 'ok'); go('ajustes', { quiet: true, open: 'produtos' }); }));
  }
  /** "2× Shampoo" → "Shampoo". */
  const saleName = (x) => String(x.what).replace(/^\d+× /, '');

  /** date = dia do caixa em que entra. depois() roda quando a venda foi guardada. */
  async function newSale(date, depois) {
    const id = newId(), act = S.staff.filter((p) => p.active), last = store.get('payMethod'), sel = PAY[last] ? last : 'pix';
    const antes = isOwner() ? (await soldItems(dayStartIso(addDays(today(), -120)), dayStartIso(addDays(today(), 1)))).filter((x) => x.kind === 'produto') : [];
    const lista = (await loadProducts(true)) || [], achaP = (t) => lista.find((p) => normName(p.name) === normName(t));
    // Primeiro os produtos cadastrados; depois o que já foi vendido sem cadastro, com o último preço
    const nomes = [...lista.map((p) => ({ what: p.name, cents: p.price_cents })), ...[...new Map(antes.map((x) => [normName(saleName(x)), { what: saleName(x), cents: Math.round(x.cents / (x.qty || 1)) }])).values()].reverse().filter((x) => !achaP(x.what))].slice(0, 200);
    const form = sheet('Venda avulsa', `${date !== today() ? `<p>Entra no caixa de <b>${esc(dayLabel(date))}</b>.</p>` : ''}
      <label>O que foi<select name="kind"><option value="produto">Produto</option>${act.length ? '<option value="gorjeta">Gorjeta</option>' : ''}<option value="vale">Vale-presente</option></select></label>
      <div class="two sale-two" data-prod><label>Produto<input name="what" maxlength="80" list="saleNames" autocomplete="off" placeholder="Ex.: shampoo"></label><label>Quantos<input name="qty" type="number" inputmode="numeric" min="1" max="999" step="1" value="1"></label></div><p class="hint" id="saleStock" data-prod hidden></p><datalist id="saleNames">${nomes.map((x) => `<option value="${esc(x.what)}"></option>`).join('')}</datalist>
      <label data-gorj hidden>Para quem<select name="staff">${act.map((p) => `<option value="${p.id}" ${p.id === S.eu?.staff_id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>
      <label>Valor<span class="money-big"><span>R$</span><input name="valor" inputmode="decimal" autocomplete="off" maxlength="12" placeholder="0,00"></span></label>
      <div class="pay-opts" role="radiogroup" aria-label="Como pagou">${Object.entries(PAY).map(([k, t]) => `<label><input type="radio" name="method" value="${k}" ${k === sel ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div>
      <p class="hint" data-gorj hidden>A gorjeta entra no caixa e no que falta pagar a essa pessoa.</p>`, { submitText: 'Guardar', onSubmit: async (f) => {
      const g = f.get('kind') === 'gorjeta', what = g ? 'Gorjeta' : String(f.get('what') || '').trim(), cents = parseMoney(f.get('valor')), method = PAY[f.get('method')] ? String(f.get('method')) : 'pix';
      if (!what) throw new Error('Escreva qual foi o produto.');
      const qty = g ? 1 : Number(f.get('qty')), p = g ? null : achaP(what);
      if (!Number.isInteger(qty) || qty < 1 || qty > 999) throw new Error('A quantidade precisa ser de 1 a 999.');
      if (!cents) throw new Error('Confira o valor, por exemplo 35 ou 35,90.');
      await putOnce('sales', { id, business_id: S.biz.id, kind: g ? 'gorjeta' : 'produto', what: `${qty > 1 ? `${qty}× ` : ''}${p?.name || what}`.slice(0, 80), cents, method, qty, product_id: p?.id || null, staff_id: g ? f.get('staff') : null, at: date === today() ? new Date().toISOString() : localToUtc(date, '12:00', tz()).toISOString() });
      store.set('payMethod', method); const sobra = p && p.stock != null ? { ...p, stock: p.stock - qty } : null; toast(`${g ? 'Gorjeta' : `${qty > 1 ? `${qty}× ` : ''}${p?.name || what}`}: ${money(cents)} ✅${sobra ? ` · ${stockTxt(sobra)}` : ''}`, sobra && isLow(sobra) ? 'warn' : 'ok');
      if (S.tab === 'inicio') go('inicio', { quiet: true, keepScroll: true });
      if (depois) { await saved(depois); return false; }
    } });
    form.kind.onchange = () => { if (form.kind.value === 'vale') return sellGift(date, depois); const g = form.kind.value === 'gorjeta'; $$('[data-prod]', form).forEach((x) => { x.hidden = g || (x.id === 'saleStock' && !x.textContent); }); $$('[data-gorj]', form).forEach((x) => { x.hidden = !g; }); };
    let posto = ''; // o valor que o app pôs: se a pessoa digitou outro, não mexe
    const preco = () => {
      const x = nomes.find((y) => normName(y.what) === normName(form.what.value)), p = achaP(form.what.value), n = Math.max(1, Number(form.qty.value) || 1), dica = $('#saleStock', form);
      if (x?.cents != null && (!form.valor.value || form.valor.value === posto)) form.valor.value = posto = centsIn(x.cents * n);
      dica.textContent = p && p.stock != null ? (p.stock < n ? `Atenção: ${stockTxt(p)}.` : `No estoque: ${p.stock}.`) : ''; dica.hidden = !dica.textContent;
    };
    form.what.onchange = form.qty.oninput = preco;
  }

  // Sem O, 0, I, 1 e L: o código é lido em voz alta e digitado
  const giftCode = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), (n) => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[n % 31]).join('');
  function sellGift(date, depois) {
    const id = newId(), last = store.get('payMethod'), sel = PAY[last] ? last : 'pix';
    sheet('Vale-presente', `${date !== today() ? `<p>Entra no caixa de <b>${esc(dayLabel(date))}</b>.</p>` : ''}
      <label>Valor do vale<span class="money-big"><span>R$</span><input name="valor" inputmode="decimal" autocomplete="off" maxlength="12" placeholder="0,00" required></span></label>
      <div class="pay-opts" role="radiogroup" aria-label="Como pagou">${Object.entries(PAY).map(([k, t]) => `<label><input type="radio" name="method" value="${k}" ${k === sel ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div>
      <div class="two"><label>De <span class="muted small">(opcional)</span><input name="de" maxlength="60" autocomplete="off"></label><label>Para <span class="muted small">(opcional)</span><input name="para" maxlength="60" autocomplete="off"></label></div>
      <label>Vale até <span class="muted small">(opcional)</span><input name="ate" type="date" min="${today()}"></label>
      <p class="hint">O dinheiro entra no caixa agora. Quando a pessoa usar, não entra de novo.</p>`, { submitText: 'Criar vale', onSubmit: async (f) => {
      const cents = parseMoney(f.get('valor')); if (!cents) throw new Error('Confira o valor, por exemplo 100 ou 100,00.');
      const method = PAY[f.get('method')] ? String(f.get('method')) : 'pix', row = { id, business_id: S.biz.id, cents, method, de: String(f.get('de') || '').trim(), para: String(f.get('para') || '').trim(), expires_on: f.get('ate') || null, sold_at: date === today() ? new Date().toISOString() : localToUtc(date, '12:00', tz()).toISOString() };
      let r; for (let i = 0; i < 5; i++) {
        r = await sb.from('gifts').insert({ ...row, code: giftCode() }).select('*').single(); if (r.error?.code !== '23505') break; // o código sorteado já existe: sorteia outro
        if (jaGravou(r)) { if (i) { r = await sb.from('gifts').select('*').eq('id', id).single(); break; } await sb.from('gifts').delete().eq('id', id); } // como em putOnce: a tentativa de antes tinha gravado
      }
      const g = must(r); store.set('payMethod', method); toast(`Vale de ${money(g.cents)} criado ✅`, 'ok'); if (S.tab === 'inicio') go('inicio', { quiet: true, keepScroll: true }); await saved(() => showGift(g, depois)); return false;
    } });
  }
  const giftMsg = (g) => `🎁 *Vale-presente ${S.biz.name}*\nValor: ${money(g.cents)}${g.para ? `\nPara: ${g.para}` : ''}${g.de ? `\nDe: ${g.de}` : ''}\nCódigo: *${g.code}*${g.expires_on ? `\nVale até ${dmy(g.expires_on)}` : ''}\n\nPara usar, é só dizer o código no dia do atendimento.${linkOn() ? ` Marque por aqui: ${bookingUrl(S.biz.booking_slug)}` : ''}`;
  async function showGift(g, depois = null) {
    await loadExtra('qr.js');
    const form = sheet('Vale-presente', `<canvas id="gift" class="poster gift" role="img" aria-label="Vale-presente de ${esc(money(g.cents))}, código ${esc(g.code)}"></canvas>
      <div class="stack"><a class="btn primary block" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(giftMsg(g))}">Mandar pelo WhatsApp</a><button type="button" class="btn ghost block" id="giftImg">${navigator.canShare ? 'Salvar ou mandar a imagem' : 'Baixar a imagem'}</button></div>
      <p class="hint">Quem tiver o código usa o vale. Mande só para quem comprou ou ganhou.</p>`);
    const cv = $('#gift', form); window.entreVale(cv, { nome: S.biz.name, valor: money(g.cents), de: g.de, para: g.para, codigo: g.code, ate: g.expires_on ? dmy(g.expires_on) : '' });
    $('#giftImg', form).onclick = (e) => busy(e.currentTarget, () => saveCanvas(cv, `vale-${g.code}.png`));
    if (depois) { const d = $('#sheet'), fechou = () => { if (d.open) return; d.removeEventListener('close', fechou); saved(depois); }; d.addEventListener('close', fechou); }
  }
  /** null = a tabela ainda não existe ou falhou. Cada vale com o que já foi usado. */
  async function loadGifts() {
    const { data, error } = await allRows(() => sb.from('gifts').select('*').eq('business_id', S.biz.id).order('sold_at', { ascending: false }).order('id')); // 24/12: parava em 300, e o saldo dos mais antigos sumia do total
    if (error) { console.warn('vales indisponíveis', error); return null; }
    const usos = data.length ? must(await allRows(() => sb.from('bookings').select('id, status, gift_id, paid_cents, paid_method, part1_cents, part1_method, part1_at').eq('business_id', S.biz.id).not('gift_id', 'is', null).order('id'))) : [];
    return data.map((g) => ({ ...g, soltos: usos.filter((b) => b.gift_id === g.id && b.status === 'cancelled'), usado: usos.filter((b) => b.gift_id === g.id && b.status !== 'cancelled').reduce((s, b) => s + (b.part1_method === 'vale' ? b.part1_cents : 0) + (b.paid_method === 'vale' ? b.paid_cents - (b.part1_cents || 0) : 0), 0) }));
  }
  async function openGifts() {
    const l = await loadGifts(); if (!l) throw new Error('Não consegui abrir os vales. Tente de novo.');
    const aberto = l.filter((g) => g.usado < g.cents), form = sheet('Vales-presente', `<div class="rep-tiles"><div class="big"><small>Ainda para usar</small><b>${esc(money(aberto.reduce((s, g) => s + g.cents - g.usado, 0)))}</b><small>${aberto.length} vale${aberto.length === 1 ? '' : 's'} com saldo</small></div></div>
      ${[...aberto, ...l.filter((g) => g.usado >= g.cents)].map((g) => `<div class="com-row"><span><b>${esc(g.code)}${g.para ? ` · ${esc(g.para)}` : ''}</b><small>${g.usado >= g.cents ? 'todo usado' : `saldo ${esc(money(g.cents - g.usado))} de ${esc(money(g.cents))}`} · ${esc(dayLabel(partsOf(g.sold_at).date))}${g.expires_on ? ` · ${g.expires_on < today() ? 'venceu' : 'vale até'} ${esc(dmy(g.expires_on))}` : ''}</small></span>${g.usado < g.cents ? `<button type="button" class="btn small ghost" data-gver="${g.id}">Mandar</button>` : ''}${isOwner() && !g.usado ? `<button type="button" class="icon-btn" data-gdel="${g.id}" aria-label="Apagar o vale ${esc(g.code)}">✕</button>` : ''}</div>`).join('') || '<p class="muted">Nenhum vale ainda.</p>'}
      <button type="button" class="btn ghost block" id="giftNew">+ Vender um vale-presente</button>`);
    $('#giftNew', form).onclick = () => sellGift(today(), null);
    $$('[data-gver]', form).forEach((b) => { b.onclick = () => showGift(l.find((g) => g.id === b.dataset.gver)).catch(fatal); });
    $$('[data-gdel]', form).forEach((b) => { b.onclick = () => { const g = l.find((x) => x.id === b.dataset.gdel); if (confirm(`Apagar o vale ${g.code}? Os ${money(g.cents)} saem do caixa.`)) busy(b, async () => { for (const x of g.soltos) must(await sb.from('bookings').update(semVale(x)).eq('id', x.id).eq('status', 'cancelled')); /* horário cancelado ainda aponta para o vale, e o banco não deixaria apagar */ must(await sb.from('gifts').delete().eq('id', g.id)); toast('Vale apagado.', 'ok'); await openGifts(); go(S.tab, { quiet: true, keepScroll: true }); }); }; });
  }

  /** Pacotes e vales-presente vendidos num período, no formato dos pagamentos do caixa. A tabela ainda não existe? Fica de fora. */
  async function soldPackages(from, to) {
    const pac = ouVazio(await allRows(() => sb.from('packages').select('id, name, price_cents, paid_method, sold_at, clients(name, phone, username)').eq('business_id', S.biz.id).gte('sold_at', from).lt('sold_at', to).order('sold_at').order('id')));
    const vales = ouVazio(await allRows(() => sb.from('gifts').select('id, code, cents, method, de, para, sold_at').eq('business_id', S.biz.id).gte('sold_at', from).lt('sold_at', to).order('sold_at').order('id')));
    return [...pac.filter((x) => x.price_cents > 0).map((x) => ({ ...x, paid_cents: x.price_cents })), ...vales.map((g) => ({ id: g.id, vale: true, name: `Vale-presente ${g.code}`, clients: { name: g.de || g.para || 'Vale-presente' }, paid_cents: g.cents, price_cents: g.cents, paid_method: g.method, sold_at: g.sold_at }))];
  }
  /** A linha do relatório sobre o que entrou no caixa e ainda não é faturamento. Antes, o vale-presente vendido saía como "1 pacote vendido". */
  const soldTxt = (l) => { const v = l.filter((x) => x.vale).length, p = l.length - v; return `Inclui ${[p ? `${p} pacote${p === 1 ? '' : 's'}` : '', v ? `${v} ${v === 1 ? 'vale-presente' : 'vales-presente'}` : ''].filter(Boolean).join(' e ')} vendido${l.length === 1 ? '' : 's'} (${money(l.reduce((s, x) => s + x.paid_cents, 0))}). No faturamento, ${[p ? 'cada sessão conta quando é feita' : '', v ? 'o vale conta quando é usado' : ''].filter(Boolean).join(', e ')}.`; };
  function sellPackage(c) {
    const act = S.services.filter((s) => s.active);
    if (!act.length) return toast('Ative pelo menos um serviço em Ajustes primeiro.', 'warn');
    const id = newId(), last = store.get('payMethod'), sel = PAY[last] ? last : 'pix';
    const form = sheet('Pacote de sessões', `<p>Para <b>${esc(clientLabel(c))}</b></p>
      <label>Serviço<select name="service">${act.map((s) => `<option value="${s.id}">${esc(s.name)} · ${esc(brl(s.price_cents))}</option>`).join('')}</select></label>
      <div class="two"><label>Sessões<input name="total" type="number" inputmode="numeric" min="1" max="200" value="10" required></label>
        <label>Valor do pacote (R$)<input name="valor" inputmode="decimal" maxlength="12" required></label></div>
      <p class="hint" id="pkInfo"></p>
      <div class="pay-opts" role="radiogroup" aria-label="Como pagou">${Object.entries(PAY).map(([k, t]) => `<label><input type="radio" name="method" value="${k}" ${k === sel ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div>
      <div class="two"><label>Já usou antes<input name="before" type="number" inputmode="numeric" min="0" max="200" value="0"></label><label>Vale até <span class="muted small">(opcional)</span><input name="exp" type="date"></label></div>
      <label class="switch"><input type="checkbox" name="old"><span>Já recebi antes (não somar no caixa de hoje)</span></label>`, { submitText: 'Guardar pacote', onSubmit: async (f) => {
      const total = Number(f.get('total')), before = Number(f.get('before') || 0), cents = parseMoney(f.get('valor')), svc = act.find((s) => s.id === f.get('service'));
      if (!Number.isInteger(total) || total < 1 || total > 200) throw new Error('O pacote precisa ter de 1 a 200 sessões.');
      if (!Number.isInteger(before) || before < 0 || before > total) throw new Error('As sessões já usadas não podem passar do total.');
      if (cents == null) throw new Error('Confira o valor, por exemplo 450 ou 450,00.');
      await putOnce('packages', { id, business_id: S.biz.id, client_id: c.id, service_id: svc.id, name: `${total}× ${svc.name}`.slice(0, 80), total, used_before: before, price_cents: cents, paid_method: String(f.get('method')), sold_at: f.get('old') ? null : new Date().toISOString(), expires_on: f.get('exp') || null });
      toast('Pacote guardado ✅', 'ok'); await saved(() => openClient(c.id)); go(S.tab, { quiet: true, keepScroll: true });
      return false;
    } });
    const info = () => { const n = Number(form.total.value) || 0, svc = act.find((s) => s.id === form.service.value), v = parseMoney(form.valor.value), cheio = svc?.price_cents != null ? svc.price_cents * n : null;
      $('#pkInfo', form).textContent = [cheio ? `Avulso, ${n} sessões dariam ${money(cheio)}.` : '', v && n ? `No pacote, cada uma sai ${money(Math.round(v / n))}.` : ''].filter(Boolean).join(' '); };
    ['service', 'total', 'valor'].forEach((k) => form[k].addEventListener('input', info)); info();
  }

  /** A pessoa pediu para apagar os dados dela (LGPD). Só o dono; a regra está no banco (apagar_cliente). */
  function eraseClient(c) {
    const nome = firstName(c.name);
    const form = sheet(`Apagar os dados ${nome ? 'de ' + nome : 'desta pessoa'}?`, `<p>Use quando a pessoa pedir. <b>Não dá para desfazer.</b></p>
      <p>Somem o nome, o WhatsApp, o aniversário, as anotações e a conversa inteira.</p>
      <p>Os atendimentos que já passaram continuam no caixa, sem o nome.</p>
      <button type="button" class="btn ghost block" id="cliKeep">Voltar</button>`,
    { submitText: 'Apagar de vez', onSubmit: async () => {
      must(await sb.rpc('apagar_cliente', { p_cliente: c.id })); guardouEm = 0; // a cópia da agenda neste aparelho também perde o nome
      S.clientCache = null; S.ins = null;
      toast('Dados apagados.', 'ok');
      go(S.tab, { quiet: true });
    } });
    $('[type=submit]', form).className = 'btn danger block';
    $('#cliKeep', form).onclick = () => openClient(c.id).catch(fatal);
  }

  // ---------- Juntar duas fichas da mesma pessoa (23/12). A regra está no banco (juntar_clientes).
  const twinKey = (a, b) => 'dif:' + [a.id, b.id].sort().join();
  /** O mesmo celular com e sem o 9 da frente (o WhatsApp de alguns estados vem sem). */
  const noNine = (tel) => String(tel || '').replace(/^55(\d\d)9(\d{8})$/, '55$1$2');
  /** Fichas que parecem da mesma pessoa: o mesmo número com e sem o 9, ou o mesmo nome completo com uma delas sem telefone. */
  function twinPairs(clients) {
    const tel = new Map(), nome = new Map(), out = [];
    for (const c of clients) {
      if (c.phone) { const k = noNine(c.phone); if (tel.has(k)) out.push([tel.get(k), c]); else tel.set(k, c); }
      const n = normName(c.name);
      if (c.phone && n.includes(' ')) nome.set(n, nome.has(n) ? null : c); // dois com telefone e o mesmo nome: não dá para saber de quem é
    }
    for (const c of clients) { const o = !c.phone && nome.get(normName(c.name)); if (o) out.push([o, c]); }
    return out;
  }
  const whoIs = (c) => [c.phone ? phoneText(c.phone) : '', c.username ? '@' + c.username : ''].filter(Boolean).join(' · ') || 'sem telefone';
  /** Escolher a outra ficha: primeiro quem parece ser a mesma pessoa. */
  async function pickTwin(c) {
    const todos = must(await allRows(() => sb.from('clients').select('id, name, phone, username, notes, birthday, booking_rule, created_at').eq('business_id', S.biz.id).order('name').order('id'))).filter((x) => x.id !== c.id);
    if (!todos.length) return toast('Não há outra ficha para juntar.', 'warn');
    const n = normName(c.name), prim = n.split(' ')[0], nota = (x) => { const m = normName(x.name); return (c.phone && x.phone && noNine(x.phone) === noNine(c.phone) ? 4 : 0) + (n && m === n ? 2 : 0) + (prim && m.split(' ')[0] === prim ? 1 : 0); };
    const ordem = todos.map((x) => [nota(x), x]).sort((a, b) => b[0] - a[0]).map((x) => x[1]);
    const form = sheet('Juntar com qual ficha?', `<p>A outra ficha de <b>${esc(clientLabel(c))}</b> <span class="muted">(${esc(whoIs(c))})</span></p>
      <label>Buscar<input type="search" id="twQ" placeholder="Nome ou telefone" autocomplete="off"></label><div class="card list flush" id="twList"></div>`);
    const lista = () => {
      const q = normName($('#twQ', form).value), qd = $('#twQ', form).value.replace(/\D/g, '');
      const v = ordem.filter((x) => !q || normName(x.name).includes(q) || normName(x.username).includes(q) || (qd && (x.phone || '').includes(qd))).slice(0, 20);
      $('#twList', form).innerHTML = v.map((x) => `<button type="button" class="row" data-tw="${x.id}"><span class="avatar">${esc(initials(clientLabel(x)))}</span><span class="grow"><b>${esc(clientLabel(x))}</b><small>${esc(whoIs(x))}</small></span><b class="go">›</b></button>`).join('') || '<div class="empty">Ninguém encontrado.</div>';
      $$('[data-tw]', form).forEach((b) => { b.onclick = () => joinClients(c, todos.find((x) => x.id === b.dataset.tw)); });
    };
    $('#twQ', form).oninput = lista; lista();
  }
  /** Fica a ficha que tem telefone; se as duas têm, a primeira. */
  function joinClients(a, b, sugestao = false) {
    const [f, s] = !a.phone && b.phone ? [b, a] : [a, b], dois = f.phone && s.phone && f.phone !== s.phone;
    const linha = (c) => `<div class="com-row"><span><b>${esc(clientLabel(c))}</b><small>${esc(whoIs(c))}</small></span></div>`;
    const form = sheet('É a mesma pessoa?', `${linha(f)}${linha(s)}
      <p>Vira uma ficha só, com os horários, os pacotes, as anotações e a conversa das duas. <b>Não dá para separar depois.</b></p>
      ${dois ? `<p class="hint">As duas têm telefone. Fica o ${esc(phoneText(f.phone))}, e o outro vai para as anotações. ${noNine(f.phone) === noNine(s.phone) ? '' : 'Se a pessoa escrever pelo outro número, aparece uma ficha nova.'}</p>` : f.username && s.username && f.username !== s.username ? `<p class="hint">Fica o usuário @${esc(f.username)}. Se a pessoa escrever pelo outro, aparece uma ficha nova.</p>` : ''}
      <button type="button" class="btn ghost block" id="twNo">${sugestao ? 'São pessoas diferentes' : 'Voltar'}</button>`,
    { submitText: 'Juntar as duas', onSubmit: async () => {
      const l = must(await sb.from('clients').select('id, notes, booking_rule').in('id', [f.id, s.id])), a1 = l.find((c) => c.id === f.id), a2 = l.find((c) => c.id === s.id);
      if (a1 && a2) { // só uma: já juntou na tentativa de antes, e a resposta se perdeu
        // O banco guarda 500 letras e corta o resto calado, e não tem volta (24/12).
        if ([a1.notes, a2.notes !== a1.notes && a2.notes, dois && `Outro WhatsApp: ${s.phone.replace(/^55/, '')}`].filter(Boolean).join('\n').length > 500) throw new Error('As anotações das duas fichas, juntas, passam de 500 letras. Encurte uma delas antes de juntar.');
        const regra = ['nao', 'espera', 'livre'].find((r) => l.some((c) => c.booking_rule === r)) || null; // a mais dura das duas fica, e antes de juntar: se a internet cair no meio, "Não deixar marcar" não se perde
        if (regra !== (a1.booking_rule || null)) must(await sb.from('clients').update({ booking_rule: regra }).eq('id', f.id));
        must(await sb.rpc('juntar_clientes', { p_fica: f.id, p_some: s.id }));
      }
      S.clientCache = null; S.ins = null; if (S.conv) S.conv = null; // a conversa aberta pode ser a que sumiu
      toast('Fichas juntas ✅', 'ok');
      await go(S.tab, { quiet: true, keepScroll: true });
      await openClientById(f.id);
      return false;
    } });
    $('#twNo', form).onclick = () => { if (!sugestao) return openClient(a.id).catch(fatal); store.set(twinKey(a, b), '1'); closeSheet(); go(S.tab, { quiet: true, keepScroll: true }); };
  }

  // ------------------------------------------------------------------ Ajustes
  /** Um dia da semana com até dois turnos. `padrao` = horas mostradas quando o dia está desligado. */
  function hoursRowOf(w, hs, padrao = null) {
    const v = (i, k) => (hs[i] ? hs[i][k].slice(0, 5) : !hs.length && padrao?.[i] ? padrao[i][k].slice(0, 5) : '');
    return `<div class="hours-row" data-w="${w}">
        <label class="switch"><input type="checkbox" name="open${w}" ${hs.length ? 'checked' : ''}><span>${WD[w]}</span></label>
        <div class="ranges">
          <span><input type="time" name="a${w}" aria-label="${WD[w]}: abre" value="${v(0, 'opens') || '09:00'}"> às <input type="time" name="b${w}" aria-label="${WD[w]}: fecha" value="${v(0, 'closes') || '18:00'}"></span>
          <span class="second"><input type="time" name="c${w}" aria-label="${WD[w]}: 2º turno, começa" value="${v(1, 'opens')}"> às <input type="time" name="d${w}" aria-label="${WD[w]}: 2º turno, termina" value="${v(1, 'closes')}"><small>2º turno (opcional)</small></span>
        </div></div>`;
  }
  /** Lê hoursRowOf: [[dia, abre, fecha], ...]. Erro com o nome do dia. */
  function readHours(f) {
    const rows = [];
    for (const w of WEEK_ORDER) {
      if (!f.get('open' + w)) continue;
      const a = f.get('a' + w), b = f.get('b' + w), c = f.get('c' + w), d = f.get('d' + w);
      if (!a || !b || b <= a) throw new Error(b && b <= '08:00' && a > b ? `${WD[w]}: para passar da meia-noite, ponha ${WD[w]} até 23:59 e ${WD[(w + 1) % 7]} das 00:00 às ${b}.` : `${WD[w]}: o fechamento precisa ser depois da abertura.`);
      rows.push([w, a, b]);
      if (!c && !d) continue;
      if (!c || !d || d <= c) throw new Error(`${WD[w]}: confira o 2º turno.`);
      if (c < b) throw new Error(`${WD[w]}: o 2º turno precisa começar depois do 1º terminar.`);
      rows.push([w, c, d]);
    }
    return rows;
  }
  /** "ter e qui · 14:00 às 20:00"; vazio = todo o horário do negócio. */
  function workSummary(p) {
    if (!workRanges(p, 0)) return '';
    const l = WEEK_ORDER.map((w) => [w, workRanges(p, w)]).filter(([, r]) => r.length), txt = (r) => r.map(([a, b]) => `${a} às ${b}`).join(' e ');
    if (!l.length) return 'nenhum dia';
    const dias = l.map(([w]) => WDS[w]).join(', ').replace(/, ([^,]*)$/, ' e $1');
    return l.every(([, r]) => txt(r) === txt(l[0][1])) ? `${dias} · ${txt(l[0][1])}` : `${dias} · horários variados`;
  }

  /** Resumo dos horários para a lista de Ajustes: "Seg a sáb · 9h às 18h". */
  function hoursSummary() {
    if (!S.hours.length) return 'Ainda não definido';
    const ranges = (w) => S.hours.filter((h) => h.weekday === w).sort((a, c) => a.opens.localeCompare(c.opens));
    const key = (w) => ranges(w).map((h) => h.opens.slice(0, 5) + '-' + h.closes.slice(0, 5)).join(',');
    const days = WEEK_ORDER.filter((w) => ranges(w).length);
    const idx = days.map((w) => WEEK_ORDER.indexOf(w));
    const contiguous = idx.every((x, i) => i === 0 || x === idx[i - 1] + 1);
    const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
    const dayTxt = days.length === 7 ? 'Todos os dias' : contiguous && days.length > 2
      ? `${cap(WDS[days[0]])} a ${WDS[days[days.length - 1]]}` : days.map((w, i) => (i ? WDS[w] : cap(WDS[w]))).join(', ');
    if (!days.every((w) => key(w) === key(days[0]))) return `${dayTxt} · horários variados`;
    const hh = (t) => { const [h, m] = t.split(':'); return m === '00' ? `${Number(h)}h` : `${Number(h)}h${m}`; };
    return `${dayTxt} · ${ranges(days[0]).map((h) => `${hh(h.opens.slice(0, 5))} às ${hh(h.closes.slice(0, 5))}`).join(' e ')}`;
  }

  // ---------- Avisos no celular (17/12/2026) ----------
  // A notificação chega pelo sw.js. No iPhone só funciona com o Entre aberto pelo ícone da tela de início.
  const VAPID = CFG.vapid || '';
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = () => window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;
  const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  function avisosResumo(b) {
    const max = b.plan === 'max', cel = b.plan !== 'start'; // 31/12: celular no Pro e no Max; resumo do dia no Max, da semana no Pro
    const on = [cel && b.notify_push !== false && 'celular', b.notify_whatsapp !== false && 'WhatsApp'].filter(Boolean);
    return on.length ? `No ${on.join(' e no ')}${cel && b.notify_daily !== false ? (max ? ' · resumo às 20h' : ' · resumo da semana') : ''}` : 'Desligados';
  }
  const b64ToBytes = (s) => { const p = '='.repeat((4 - (s.length % 4)) % 4), r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(r, (c) => c.charCodeAt(0)); };
  async function pushSub() {
    if (!pushSupported()) return null;
    const reg = await navigator.serviceWorker.getRegistration();
    return reg ? reg.pushManager.getSubscription() : null;
  }
  /** Os avisos do dono e os da equipe são listas separadas: os do dono falam de dinheiro (24/12). */
  const pushTable = () => (isOwner() ? 'push_subscriptions' : 'team_push');
  /** Este aparelho está ligado NESTE negócio? 22/12: a tela olhava só o aparelho e dizia "Ligada" com ele ligado em outra conta. */
  async function pushHere() {
    const sub = await pushSub();
    if (!sub) return false;
    const { data, error } = await sb.from(pushTable()).select('id').eq('endpoint', sub.endpoint).eq('business_id', S.biz.id).limit(1);
    return error ? true : data.length > 0; // banco fora do ar: vale o que o aparelho diz
  }
  async function pushOn() {
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') throw new Error('Você não deixou o Entre mandar notificação. Para liberar, vá nas configurações do navegador.');
    const reg = await navigator.serviceWorker.register('/sw.js') /* raiz: vale para / e /app/ e mantém os aparelhos já ligados */;
    await navigator.serviceWorker.ready;
    // Ligado em outra conta: o banco não deixa trocar o dono do endereço. Desliga e pega um novo; o antigo morre sozinho.
    if (!(await pushHere())) await (await reg.pushManager.getSubscription())?.unsubscribe();
    const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(VAPID) }));
    const j = sub.toJSON();
    must(await sb.from(pushTable()).upsert({ business_id: S.biz.id, endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth }, { onConflict: 'endpoint' }));
  }
  async function pushOff() {
    const sub = await pushSub();
    if (!sub) return;
    await sb.from(pushTable()).delete().eq('endpoint', sub.endpoint);
    await sub.unsubscribe();
  }
  async function drawPushBox(box) {
    if (!box) return;
    const say = (html) => { box.innerHTML = html; };
    if (!VAPID) return say('<p class="hint">A notificação no celular chega em breve. Por enquanto os avisos vão pelo WhatsApp.</p>');
    if (isIOS && !standalone()) return say(`<div class="banner"><b>No iPhone, falta um passo.</b><br>A notificação só funciona com o Entre na tela de início:
      <ol><li>Toque em <b>Compartilhar</b> (o quadrado com a seta para cima).</li><li>Toque em <b>Adicionar à Tela de Início</b>.</li><li>Abra o Entre pelo ícone novo e volte aqui.</li></ol></div>`);
    if (!pushSupported()) return say('<p class="hint">Este navegador não recebe notificação. Tente pelo Chrome no Android ou pelo app na tela de início do iPhone.</p>');
    if (Notification.permission === 'denied') return say('<p class="hint"><span class="err">As notificações estão bloqueadas para o Entre neste celular.</span> Libere nas configurações do navegador e volte aqui.</p>');
    say(await pushHere() ? '<p><span class="chip ok">Ligada neste celular</span></p><button type="button" class="btn small ghost" id="pushOff">Desligar neste celular</button>'
      : '<p class="hint">Falta ligar neste celular. Em cada aparelho é preciso ligar uma vez.</p><button type="button" class="btn small" id="pushOn">Ligar neste celular</button>');
    $('#pushOn', box)?.addEventListener('click', async (e) => {
      await busy(e.currentTarget, async () => { await pushOn(); toast('Pronto: este celular vai receber os avisos ✅', 'ok'); });
      drawPushBox(box);
    });
    $('#pushOff', box)?.addEventListener('click', async (e) => {
      await busy(e.currentTarget, async () => { await pushOff(); toast('Este celular não vai mais receber notificação.', 'ok'); });
      drawPushBox(box);
    });
  }

  /** Senha e saída: iguais para o dono e para a equipe. */
  function bindAccount() {
    $('#logout').onclick = (e) => busy(e.currentTarget, async () => {
      await Promise.race([pushOff().catch(() => null), new Promise((ok) => { setTimeout(ok, 3000); })]);
      const { error } = await sb.auth.signOut();
      if (error) throw error; // sem internet não sai: antes o botão não dizia nada
      store.set('equipe', '');
    });
    $('#changePass').onclick = () => sheet('Trocar minha senha', `
      <label>Senha nova<input name="p1" type="password" autocomplete="new-password" minlength="10" required></label>
      <label>Repita a senha nova<input name="p2" type="password" autocomplete="new-password" minlength="10" required></label>
      <p class="hint">${PASS_HINT} Não use a mesma senha de outro site.</p>`, { submitText: 'Trocar senha', onSubmit: async (f) => {
      const p1 = String(f.get('p1'));
      if (p1 !== String(f.get('p2'))) throw new Error('As duas senhas não são iguais.');
      if (!passOk(p1)) throw new Error(PASS_RULE);
      const { error } = await sb.auth.updateUser({ password: p1 });
      if (error) throw new Error(/pwned|leaked|easy to guess/i.test(error.message) ? 'Essa senha é fácil de adivinhar ou já vazou na internet. Escolha outra.' : /same|different/i.test(error.message) ? 'Escolha uma senha diferente da antiga.' : friendly(error));
      toast('Senha trocada ✅', 'ok');
    } });
  }
  const bizSelHtml = () => (S.bizList.length > 1 ? `<label class="card">Negócio<select id="bizSel">${S.bizList.map((x) => `<option value="${x.id}" ${x.id === S.biz.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>` : '');
  const bindBizSel = () => $('#bizSel')?.addEventListener('change', async (e) => {
    const antes = { biz: S.biz, eu: S.eu }; S.biz = S.bizList.find((x) => x.id === e.target.value);
    // 24/12: caiu a internet na troca? Volta para o de antes e avisa. O topo dizia um negócio, e a equipe e os serviços eram do outro.
    try { await loadBizData(); } catch (err) { Object.assign(S, antes); e.target.value = S.biz.id; return fatal(err); }
    store.set('biz', S.biz.id); store.set('equipe', isOwner() ? '' : '1'); S.clientCache = null; S.clientQuery = ''; S.ins = null; S.agStaff = undefined;
    renderTop(); go('inicio');
  });
  /** Ajustes de quem é da equipe: só o que é dela. */
  function teamSettings() {
    const eu = S.staff.find((p) => p.id === S.eu?.staff_id && p.active);
    const modo = store.get('mode') || 'auto';
    $('#view').innerHTML = `${hero({ title: 'Ajustes', art: ART.shop, bottom: `<div class="hero-biz"><span class="hero-av big">${bizAvatar()}</span><span><b>${esc(S.biz.name)}</b><small>Você é da equipe</small></span></div>` })}
      <div class="paper">${bizSelHtml()}
      <section class="card"><h3>Minha conta</h3><p class="muted">Entrou como ${esc(S.session.user.email)}</p>
        <label>Aparência<select id="teamMode">${[['auto', 'Igual ao celular'], ['light', 'Claro'], ['dark', 'Escuro']].map(([k, t]) => `<option value="${k}" ${modo === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
        <div class="stack"><button type="button" class="btn ghost block" id="teamHelp">Ajuda</button>
        <button type="button" class="btn ghost block" id="teamBox">Caixinha</button>
        <button type="button" class="btn ghost block" id="changePass">Trocar minha senha</button>
        <button type="button" class="btn ghost block" id="logout">Sair</button></div></section>
      ${eu && S.biz.plan === 'max' ? '<section class="card"><h3>Avisos neste celular</h3><p class="hint">Chega uma notificação quando marcam, mudam ou cancelam um horário com você.</p><div id="pushBox" class="push-box"></div></section>' : ''}
      ${eu && linkOn() ? `<section class="card">${staffLinkHtml(eu, 'Meu link')}</section>` : ''}
      <p class="muted small center">Serviços, horários e preços são mudados por quem criou a conta.</p></div>`;
    $('#teamHelp').onclick = () => openHelp().catch(fatal); $('#teamBox').onclick = () => openBox().catch(fatal);
    bindAccount(); bindBizSel(); if (eu) bindStaffLink($('#view'), eu); drawPushBox($('#pushBox')).catch(fatal);
    $('#teamMode').onchange = (e) => { store.set('mode', e.target.value); applyMode(); };
  }
  // ---------- Quem entra no app (23/12). As regras estão no banco (login-da-equipe.sql).
  const joinUrl = (email) => `${location.origin}/app/#equipe=${encodeURIComponent(email)}`;
  async function drawAccess(box) {
    if (!box) return;
    const { data, error } = await sb.rpc('equipe_lista', { p_negocio: S.biz.id });
    if (error) { console.warn('acessos', error); box.innerHTML = '<p class="muted">Não consegui carregar agora.</p>'; return; }
    box.innerHTML = data.map((x) => `<div class="com-row"><span><b>${esc(x.nome || x.email)}</b><small>${x.nome ? esc(x.email) + ' · ' : ''}${x.entrou ? 'tem acesso' : 'convite esperando'}</small>
      <button type="button" class="link-btn" data-quem="${x.id}">${staffName(x.staff_id) ? `atende como ${esc(staffName(x.staff_id))}` : 'não atende'} · mudar</button></span>
      ${x.entrou ? '' : `<button type="button" class="btn small ghost" data-conv-de="${x.id}">Mandar</button>`}<button type="button" class="icon-btn" data-tira="${x.id}" aria-label="Tirar o acesso de ${esc(x.nome || x.email)}">✕</button></div>`).join('') || '<p class="muted">Só você, por enquanto.</p>';
    $$('[data-conv-de]', box).forEach((el) => { el.onclick = () => sendInvite(data.find((x) => x.id === el.dataset.convDe)); });
    $$('[data-quem]', box).forEach((el) => { el.onclick = () => { const x = data.find((y) => y.id === el.dataset.quem);
      sheet(x.nome || x.email, whoSelect(x.staff_id), { onSubmit: async (f) => { must(await sb.rpc('equipe_ligar', { p_negocio: S.biz.id, p_id: x.id, p_staff: f.get('staff') || null })); toast('Salvo. Vale quando a pessoa abrir o app de novo.', 'ok'); await drawAccess(box); } }); }; });
    $$('[data-tira]', box).forEach((el) => { el.onclick = () => { const x = data.find((y) => y.id === el.dataset.tira); if (confirm(x.entrou ? `Tirar o acesso de ${x.nome || x.email}? A pessoa para de ver a agenda na hora.` : `Cancelar o convite de ${x.nome || x.email}?`)) busy(el, async () => { must(await sb.rpc('equipe_tirar', { p_negocio: S.biz.id, p_id: x.id })); toast(x.entrou ? 'Acesso tirado.' : 'Convite cancelado.', 'ok'); await drawAccess(box); }); }; });
  }
  const whoSelect = (sel) => `<label>Essa pessoa é quem na agenda?<select name="staff"><option value="">Não atende (recepção)</option>${S.staff.filter((p) => p.active || p.id === sel).map((p) => `<option value="${p.id}" ${p.id === sel ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>
      <p class="hint">Quem atende abre o app na própria agenda e vê a própria comissão, se tiver uma cadastrada.</p>`;
  function giveAccess(box) {
    sheet('Dar acesso a alguém', `<p>A pessoa entra com o próprio e-mail e senha. Ela vê a agenda, os clientes e as conversas, marca e recebe pagamento.</p>
      <p>Ela <b>não vê</b> o caixa, o relatório, os gastos nem a comissão dos outros, e não muda os ajustes.</p>
      <label>Nome<input name="nome" maxlength="60" required placeholder="Ex.: Bia"></label>
      <label>E-mail da pessoa<input name="email" type="email" inputmode="email" autocomplete="off" maxlength="120" required placeholder="bia@email.com"></label>
      ${whoSelect('')}`, { submitText: 'Criar convite', onSubmit: async (f) => {
      const x = { nome: String(f.get('nome')).trim(), email: String(f.get('email')).trim().toLowerCase() };
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x.email)) throw new Error('Confira o e-mail.');
      must(await sb.rpc('equipe_convidar', { p_negocio: S.biz.id, p_email: x.email, p_nome: x.nome, p_staff: f.get('staff') || null }));
      drawAccess(box).catch(fatal);
      sendInvite(x);
      return false;
    } });
  }
  /** O convite vai pelo WhatsApp do dono. O Entre não manda e-mail nem mensagem por ele. */
  function sendInvite(x) {
    const msg = `${hi(x.nome)} Você já pode usar a agenda de ${S.biz.name} no celular.\n\n1. Abra ${joinUrl(x.email)}\n2. Crie a sua senha com este e-mail: ${x.email}\n3. Confirme no e-mail que chegar.\n\nO convite vale 30 dias.`;
    const form = sheet('Mande o convite', `<p>${esc(x.nome || x.email)} só entra depois de abrir este convite e criar a senha.</p><p class="msg-preview">${esc(msg).replace(/\n/g, '<br>')}</p>
      <div class="stack"><a class="btn primary block" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(msg)}">Mandar pelo WhatsApp</a>
      <button type="button" class="btn ghost block" id="invCopy">Copiar</button></div>`);
    $('#invCopy', form).onclick = async () => { try { await navigator.clipboard.writeText(msg); toast('Convite copiado ✅', 'ok'); } catch { toast('Não consegui copiar. Toque e segure no texto para copiar.', 'warn'); } };
  }

  // ---------- Cartaz com o QR code do link (23/12). O desenho está em qr.js, que só carrega aqui.
  /** Partes que quase ninguém abre todo dia ficam em arquivos à parte (qr.js, ajuda.js) e só carregam quando pedidas. */
  const extras = {};
  const loadExtra = (f) => (extras[f] ||= new Promise((ok, fail) => { const s = document.createElement('script'); s.src = new URL(`${f}?v=${APP_V || '1'}`, APP_BASE).href; s.onload = ok; s.onerror = () => { delete extras[f]; s.remove(); fail(new Error('Sem internet. Tente de novo.')); }; document.head.append(s); }));

  // ---------- Caixinha (02/01): cronômetro, arte para o Story, números do mês e brincadeiras. Tudo em caixinha.js; não grava no banco.
  /** O que a pessoa atendeu no mês; da equipe, só o dela. */
  async function atendidos(ym) {
    const l = await allRows(() => sb.from('bookings').select('id, starts_at, ends_at, status, price_cents, paid_cents, paid_at, deposit_cents, package_id, part1_at, staff_id, client_id, client_name, service_id, service_label').eq('business_id', S.biz.id).in('status', ['done', 'confirmed'])
      .gte('starts_at', dayStartIso(ym + '-01')).lt('starts_at', dayStartIso(ymAdd(ym, 1) + '-01')).order('id'));
    return soDe(must(l), S.eu?.staff_id).filter((b) => attended(b));
  }
  const caixaApi = () => ({ S, WD, $, $$, esc, sheet, toast, fatal, store, money, today, relDay, partsOf, ymOf, ymAdd, monthName, isOwner, linkOn, bkSvc, charged, firstName, nextFree, staffForAll, durMap, chime, atendidos });
  async function openBox() { await loadExtra('caixinha.js'); window.entreCaixinha.abre(caixaApi()); }
  /** O último cliente de hoje foi atendido: confete. Só a partir de 3 no dia, e dá para desligar na Caixinha. */
  async function festa(b) {
    const t = today(); if (store.get('festa') === '0' || partsOf(b.starts_at).date !== t) return;
    const { data } = await sb.from('bookings').select('id, status, staff_id').eq('business_id', S.biz.id).in('status', ['pending', 'confirmed', 'done']).gte('starts_at', dayStartIso(t)).lt('starts_at', dayStartIso(addDays(t, 1)));
    const l = soDe(data || [], S.eu?.staff_id); if (l.length < 3 || l.some((x) => x.status !== 'done')) return;
    await loadExtra('caixinha.js'); window.entreCaixinha.festa();
  }
  // Cronômetro ligado antes de fechar o app: volta a contar sozinho.
  const voltaCronos = () => { try { if (JSON.parse(store.get('cronos') || '[]').length) loadExtra('caixinha.js').then(() => window.entreCaixinha.relogios(caixaApi())).catch(() => { /* sem internet: volta na próxima */ }); } catch { /* guardado estragado */ } };
  // Segredo: sete toques seguidos no logo, em Ajustes.
  let toquesLogo = 0, toqueLogoEm = 0;
  document.addEventListener('click', (e) => {
    if (!e.target.closest?.('.hero-biz .hero-av')) return;
    const n = Date.now(); toquesLogo = n - toqueLogoEm < 900 ? toquesLogo + 1 : 1; toqueLogoEm = n;
    if (toquesLogo === 7) { toquesLogo = 0; loadExtra('caixinha.js').then(() => window.entreCaixinha.tesouras()).catch(() => { /* só enfeite */ }); }
  });

  // ---------- Ajuda e novidades (25/12). Os textos estão em ajuda.js.
  const NEWS = { id: '2026-12', antes: '2026-12-25', ate: '2027-02-10' }; // só para quem já usava o Entre antes das novidades
  const hasNews = () => isOwner() && store.get('novidades') !== NEWS.id && today() <= NEWS.ate && String(S.biz.created_at || '') < NEWS.antes;
  const semAcento = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  /** Tópicos que têm todas as palavras digitadas, os do título primeiro. */
  function findHelp(topicos, busca, equipe) {
    const p = semAcento(busca).split(/[^a-z0-9]+/).filter((x) => x.length > 1), l = Object.entries(topicos).filter(([, x]) => !equipe || x.eq);
    if (!p.length) return l;
    const nota = ([, x]) => { const t = semAcento(x.t), tudo = `${t} ${semAcento(x.q)} ${semAcento(x.b.join(' '))}`; return p.every((w) => tudo.includes(w)) ? 1 + p.filter((w) => t.includes(w)).length * 2 + p.filter((w) => semAcento(x.q).includes(w)).length : 0; };
    return l.map((x) => [x, nota(x)]).filter(([, n]) => n).sort((a, b) => b[1] - a[1]).map(([x]) => x);
  }
  async function openHelp(id = '') {
    await loadExtra('ajuda.js');
    const { topicos } = window.entreAjuda, form = sheet('Ajuda', `<label>O que você quer fazer?<input type="search" name="busca" autocomplete="off" placeholder="Ex.: cancelar, comissão, feriado"></label><div id="ajLista"></div>
      <p class="hint">Não achou? Escreva para contato@useentre.com.br.</p>`);
    const mostra = (abre = '') => {
      const l = findHelp(topicos, form.busca.value, !isOwner());
      $('#ajLista', form).innerHTML = l.map(([k, x]) => `<details class="aj" ${k === abre || (form.busca.value.trim() && l.length === 1) ? 'open' : ''}><summary>${esc(x.t)}</summary><ol>${x.b.map((b) => `<li>${esc(b)}</li>`).join('')}</ol><button type="button" class="btn small ghost" data-aj="${k}">Abrir</button></details>`).join('') || '<p class="muted">Nada com essas palavras. Tente uma só, como "preço".</p>';
      $$('[data-aj]', form).forEach((b) => { b.onclick = () => { const [aba, op] = topicos[b.dataset.aj].abre; closeSheet(); go(aba, isOwner() ? { ...op } : {}); }; });
      if (abre) $('#ajLista details[open]', form)?.scrollIntoView({ block: 'center' });
    };
    form.busca.oninput = () => mostra(); mostra(id);
  }
  async function openNews() {
    await loadExtra('ajuda.js'); store.set('novidades', NEWS.id); $('.news-card')?.remove();
    const form = sheet('Novidades', `${window.entreAjuda.novidades.map(([t, x, k]) => `<div class="com-row"><span><b>${esc(t)}</b><small>${esc(x)}</small></span><button type="button" class="btn small ghost" data-como="${k}">Como usar</button></div>`).join('')}<p class="hint">Tudo isso fica também em Ajustes › Ajuda.</p>`);
    $$('[data-como]', form).forEach((b) => { b.onclick = () => openHelp(b.dataset.como).catch(fatal); });
  }
  /** Botões do link de uma pessoa: na ficha dela e nos Ajustes de quem é da equipe. */
  const staffLinkHtml = (p, titulo) => `<div class="own-link"><p class="label">${esc(titulo)}</p><p class="hint">Quem abre vê só os serviços e os horários de ${esc(p.name)}. Bom para o Instagram de quem atende.</p>
    <div class="link-actions"><button type="button" class="btn small" data-slink="copia">Copiar link</button><button type="button" class="btn small" data-slink="qr">QR code</button></div></div>`;
  function bindStaffLink(root, p) {
    $('[data-slink=copia]', root)?.addEventListener('click', () => copyText(staffUrl(p)));
    $('[data-slink=qr]', root)?.addEventListener('click', (e) => busy(e.currentTarget, () => openPoster(p)));
  }
  const copyText = async (url) => { try { await navigator.clipboard.writeText(url); toast('Link copiado ✅', 'ok'); } catch { prompt('Copie o link:', url); } };
  /** Salva ou compartilha o desenho (cartaz, vale-presente). */
  async function saveCanvas(cv, nome) {
    const blob = await new Promise((ok) => { cv.toBlob(ok, 'image/png'); }), file = new File([blob], nome, { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }).catch((err) => { if (err.name !== 'AbortError') throw err; }); return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 30000); toast('Imagem baixada ✅', 'ok');
  }
  /** p = a pessoa, quando o cartaz é do link dela. */
  async function openPoster(p = null) {
    if (!S.biz.booking_link_enabled) throw new Error('Ligue o link primeiro: marque "Deixar clientes marcarem pelo link" e salve.');
    await loadExtra('qr.js');
    const form = sheet(p ? `Cartaz de ${p.name}` : 'Cartaz para a recepção', `<canvas id="poster" class="poster" role="img" aria-label="Cartaz com o QR code do seu link"></canvas>
      <div class="stack"><button type="button" class="btn primary block" id="posSave">${navigator.canShare ? 'Salvar ou mandar a imagem' : 'Baixar a imagem'}</button>
      ${matchMedia('(hover: hover)').matches ? '<button type="button" class="btn ghost block" id="posPrint">Imprimir</button>' : ''}</div>
      <p class="hint">Imprima em A4 ou A5 e teste com a câmera antes de colar. Se você mudar o endereço do link, este código para de funcionar: imprima outro.</p>`);
    const cv = $('#poster', form);
    window.entrePoster(cv, p ? { nome: S.biz.name, url: staffUrl(p), com: p.name } : { nome: S.biz.name, url: bookingUrl(S.biz.booking_slug) });
    $('#posSave', form).onclick = (e) => busy(e.currentTarget, () => saveCanvas(cv, `cartaz-${S.biz.booking_slug}${p ? '-' + slugify(p.name) : ''}.png`));
    $('#posPrint', form)?.addEventListener('click', () => {
      const w = window.open('', '_blank'); if (!w) return toast('O navegador não deixou abrir a impressão. Baixe a imagem e imprima por ela.', 'warn');
      w.document.title = 'Cartaz'; const i = w.document.createElement('img'); i.style.cssText = 'display:block;width:100%;max-height:100vh;object-fit:contain'; w.document.body.style.margin = '0'; i.onload = () => { w.focus(); w.print(); }; i.src = cv.toDataURL('image/png'); w.document.body.append(i);
    });
  }

  VIEWS.ajustes = async (opts = {}) => {
    await loadBizData();
    if (!isOwner()) { if (!stale(opts)) teamSettings(); return; }
    const b = S.biz, prods = await loadProducts(), poucos = (prods || []).filter(isLow).length;
    const open = (k) => (opts.open === k ? 'open' : '');
    const kindOpts = Object.entries(KINDS).map(([k, v]) => `<option value="${k}" ${b.kind === k ? 'selected' : ''}>${esc(v.label)}</option>`).join('');
    const svcRows = S.services.map((s) => {
      const who = S.links.filter((l) => l.service_id === s.id).map((l) => { const n = staffName(l.staff_id), v = [l.price_cents != null ? brl(l.price_cents) : '', l.duration_min != null ? `${l.duration_min} min` : ''].filter(Boolean).join(', '); return n && v ? `${n} (${v})` : n; }).filter(Boolean);
      return `<button type="button" class="row ${s.active ? '' : 'inactive'}" data-svc="${s.id}"><span class="grow"><b>${esc(s.name)}</b>
        <small>${esc(brl(s.price_cents))} · ${s.duration_min} min${who.length ? ' · ' + esc(who.join(', ')) : ' · <span class="err">ninguém faz</span>'}</small></span>
        ${s.active ? '' : '<i class="chip muted">Desativado</i>'}<b class="go">›</b></button>`;
    }).join('');
    // Plano e conversas da secretária no mês (27/11). Uma conversa = uma pessoa atendida num dia.
    // 01/01: a conta é a do servidor (meu_uso, decisoes-01-01.sql), a mesma que para a secretária. O mês começa no dia em que a pessoa pagou.
    let usageHtml = '';
    if (PLAN_INFO[b.plan]) {
      const { data: u, error } = await sb.rpc('meu_uso', { p_business: b.id });
      if (!error && u && u.limit) {
        const st = billState(b), livre = st.stage === 'free', paga = ['active', 'cancelling'].includes(st.stage), mil = (n) => Number(n).toLocaleString('pt-BR'), pct = Math.min(100, Math.round((u.used / u.limit) * 100)), teto = u.teto || 0;
        const acabou = !!teto && u.msgs >= teto, cheio = u.used >= u.limit && !u.packs, tone = acabou || cheio ? 'full' : (pct >= 80 && !u.packs) || (teto && u.msgs >= teto * 0.8) ? 'near' : '';
        const volta = b.next_charge_at || b.paid_until, dia = b.billing_status === 'active' && !u.teste && volta && new Date(volta) > new Date() ? billDm(volta) : '';
        const zap = teto && u.msgs >= teto / 2 ? `<p class="tnum">${mil(u.msgs)} de ${mil(teto)} mensagens do WhatsApp ${u.teste ? 'no teste grátis' : 'neste mês'}.</p>` : ''; // 30/12: o teto de mensagens só aparece da metade para cima
        const mais = u.teste ? (b.billing_status === 'active' ? ` O seu plano começa em ${billDm(b.trial_ends_at)}.` : ' Para a secretária continuar, escolha um plano.') : livre ? ' Para aumentar, fale com o Entre.' : dia ? ` O limite recomeça em ${dia}.` : '';
        usageHtml = `<div class="use-card ${tone}"><div class="use-top"><b>${livre ? `Plano ${esc(PLAN_INFO[b.plan].name)}` : 'Conversas'}</b><small class="tnum">${u.used} de ${u.limit} conversas ${u.teste ? 'no teste grátis' : livre ? 'este mês' : `desde ${billDm(u.desde)}`}</small></div>
          <div class="use-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${u.limit}" aria-valuenow="${Math.min(u.used, u.limit)}" aria-label="Conversas usadas"><i style="width:${pct}%"></i></div>${u.packs ? `<p class="tnum">${u.packs === 1 ? 'Resta 1 conversa' : `Restam ${u.packs} conversas`} do pacote extra.</p>` : ''}${zap}
          ${acabou ? `<p>As mensagens ${u.teste ? 'do teste' : 'do plano'} acabaram. As conversas novas ficam para você responder.${mais}</p>` : cheio ? `<p>Chegou ao limite ${u.teste ? 'do teste' : 'do plano'}. A secretária atende só mais um pouco e depois deixa as conversas novas para você.${mais}</p>` : tone === 'near' ? `<p>Está perto do limite ${u.teste ? 'do teste grátis' : 'do plano'}.${mais}</p>` : ''}
          ${tone && paga && !u.teste ? `<button type="button" class="btn ghost block" data-bill="pacote">Mais ${PACOTE.convs} conversas por ${esc(money(PACOTE.cents))}</button>` : ''}</div>`;
      }
    }
    if (stale(opts)) return;
    const hoursRow = (w) => hoursRowOf(w, S.hours.filter((h) => h.weekday === w).sort((a, c) => a.opens.localeCompare(c.opens)));

    // 24/11 (desenho aprovado no Claude Design): Ajustes vira uma lista de itens; cada um abre a sua própria tela.
    // As seções continuam as mesmas (mesmos formulários e botões); só aparece uma por vez.
    const page = opts.open || '';
    const sec = (k) => `data-sec="${k}" ${page === k || (k === 'negocio' && page === 'secretaria') ? 'open' : 'hidden'}`;
    const actStaff = S.staff.filter((p) => p.active);
    const noWho = S.services.filter((s) => s.active && !S.links.some((l) => l.service_id === s.id && actStaff.some((p) => p.id === l.staff_id))).length;
    const off = S.services.filter((s) => !s.active).length;
    const names = actStaff.map((p) => firstName(p.name) || p.name);
    const MENU = [
      ['Seu negócio', [
        ['servicos', 'Serviços e preços', S.services.length ? `${S.services.length} serviço${S.services.length === 1 ? '' : 's'}${noWho ? ` · ${noWho} sem quem faz` : off ? ` · ${off} desligado${off === 1 ? '' : 's'}` : ''}` : 'Nenhum serviço ainda', noWho || !S.services.length, '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.5"/>'],
        ...(prods ? [['produtos', 'Produtos', prods.length ? `${prods.length} produto${prods.length === 1 ? '' : 's'}${poucos ? ` · ${poucos} acabando` : ''}` : 'Preço e estoque do que você vende', poucos > 0, '<path d="M5 8h14l-1.2 11.5a1.5 1.5 0 0 1-1.5 1.5H7.7a1.5 1.5 0 0 1-1.5-1.5z"/><path d="M9 10V7a3 3 0 0 1 6 0v3"/>']] : []),
        ['horarios', 'Horário de funcionamento', hoursSummary(), !S.hours.length, '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'],
        ['equipe', 'Quem atende', names.length ? (names.length === 1 ? names[0] : names.length === 2 ? names.join(' e ') : `${names.slice(0, 2).join(', ')} e mais ${names.length - 2}`) : 'Ninguém cadastrado', !names.length, '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.8c1.9.7 3.1 2.4 3.5 5.2"/>'],
        ['negocio', 'Dados do negócio', b.address ? 'Nome, endereço, regras e pagamento' : 'Falta o endereço', !b.address, '<path d="M4 10l1.5-5h13L20 10"/><path d="M5 10v10h14V10"/><path d="M10 20v-5h4v5"/>'],
      ]],
      ['Secretária', [
        ['secretaria', 'Jeito da secretária', `${b.assistant_enabled ? 'Ligada' : 'Desligada'} · ${b.auto_confirm ? 'confirma sozinha' : 'você confirma os pedidos'}`, !b.assistant_enabled, '<path d="M4 5h16v11H9l-5 4z"/><path d="M9 10.5h.01M12 10.5h.01M15 10.5h.01"/>'],
        ['whatsapp', 'WhatsApp do negócio', WA_WORD[waState(b)], waState(b) !== 'connected', '<path d="M5 19l2-4a8 8 0 1 1 3 3z"/>'],
      ]],
      ['Para os clientes', [
        ['link', 'Link de agendamento', b.booking_link_enabled ? 'Ligado' : 'Desligado', false, '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'],
      ]],
      ['App', [
        ['ajuda', 'Ajuda', 'Como fazer cada coisa', false, '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.6 2.2c-.8.4-1.1.9-1.1 1.8M12 17h.01"/>'],
        ['caixinha', 'Caixinha', 'Cronômetro, arte para o Story e um joguinho', false, '<path d="M4 8.5h16V20H4z"/><path d="M2.5 5h19v3.5h-19zM12 5v15"/><path d="M12 5C10 1.5 6 2 7.5 5M12 5c2-3.5 6-3 4.5 0"/>'],
        ['avisos', 'Avisos', avisosResumo(b), false, '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>'],
        ['aparencia', 'Aparência', 'Claro ou escuro, som, logo e capa', false, '<path d="M12 3a9 9 0 1 0 0 18c1.2 0 1.8-.9 1.4-1.9-.5-1.2.3-2.6 1.6-2.6H18a3 3 0 0 0 3-3A9 9 0 0 0 12 3z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10.5" cy="7" r="1"/><circle cx="15" cy="7.5" r="1"/>'],
        ['conta', 'Minha conta', 'Trocar senha e sair', false, '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4.2-6 8-6s7 2 8 6"/>'],
      ]],
    ];
    const TITLES = Object.fromEntries(MENU.flatMap(([, rows]) => rows.map(([k, t]) => [k, t])));
    const chev = '<svg class="go-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
    // Ícones em quadradinhos coloridos, como nos Ajustes do iPhone (vermelho quando falta algo).
    const IC_COLOR = { servicos: '#1F7A57', produtos: '#C2417A', horarios: '#E8872F', equipe: '#2B5C8F', negocio: '#6A3F94', secretaria: '#12241F', whatsapp: '#25A366', link: '#2BB673', ajuda: '#2B5C8F', caixinha: '#6A3F94', avisos: '#D9A21B', aparencia: '#C2417A', conta: '#7A8580' };
    const menuHtml = MENU.map(([g, rows]) => `<h3 class="sec-title small">${esc(g)}</h3><section class="card more-list">
      ${rows.map(([k, t, s, warn, ic]) => `<button type="button" class="more-row" data-set-open="${k}"><span class="more-ic${warn ? ' warn' : ''}" style="--ic:${warn ? '#E5484D' : IC_COLOR[k] || '#1F7A57'}"><svg viewBox="0 0 24 24" aria-hidden="true">${ic}</svg></span>
        <span class="grow"><b>${esc(t)}</b><small class="${warn ? 'warn-txt' : ''}">${esc(s)}</small></span>${chev}</button>`).join('')}</section>`).join('');

    $('#view').innerHTML = `
      <div id="setMenu" ${page ? 'hidden' : ''}>
        ${hero({ title: 'Ajustes', art: ART.shop, bottom: `<div class="hero-biz"><span class="hero-av big">${bizAvatar()}</span><span><b>${esc(b.name)}</b><small>${esc(KINDS[b.kind]?.label || 'Meu negócio')}</small></span></div>` })}
        <div class="paper">
        <div class="bot-card"><span class="bot-ic"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16a2 2 0 012 2v9a2 2 0 01-2 2H10l-5 4v-4H4a2 2 0 01-2-2V6a2 2 0 012-2z"/><circle cx="8" cy="10.5" r="1.3"/><circle cx="12" cy="10.5" r="1.3"/><circle cx="16" cy="10.5" r="1.3"/></svg></span>
          <span class="grow"><b>Secretária</b><small>${waState(b) === 'none' ? 'Começa quando o WhatsApp do negócio for conectado' : waState(b) !== 'connected' ? 'Parada: o WhatsApp do negócio está desconectado' : !billState().ok ? 'Parada: veja o plano logo abaixo' : b.assistant_enabled ? 'Respondendo no WhatsApp' : 'Desligada: ninguém responde sozinho'}</small></span>
          <button type="button" class="ios-switch${botOn() ? ' on' : ''}" data-bot aria-pressed="${botOn() ? 'true' : 'false'}" aria-label="${b.assistant_enabled ? 'Desligar' : 'Ligar'} a secretária"><i></i></button></div>
        ${billCardHtml('ajustes')}
        ${usageHtml}
        ${bizSelHtml()}
        ${menuHtml}
        <p class="muted small center">Entre · painel versão 3</p>
        </div>
      </div>
      <div id="setHead" ${page ? '' : 'hidden'}>${hero({ title: TITLES[page] || '', back: 'Ajustes', backAttr: 'id="setBack"', small: true })}</div>
      <div class="paper set-pages">
      <details class="card set-page" ${sec('aparencia')}><summary>Aparência do app</summary>
        <form id="lookForm">
          <p class="label">Claro ou escuro (vale para este aparelho)</p>
          ${modePickerHtml()}
          <label class="switch"><input type="checkbox" id="tapToggle" ${tapOn() ? 'checked' : ''}><span>Som e vibração ao tocar (neste aparelho)</span></label>
          <label>Seu nome (aparece em "Bom dia, …")<input name="owner_name" maxlength="60" value="${esc(b.owner_name || '')}" placeholder="Ex.: Ana"></label>
          <p class="label">Logo do negócio (aparece no topo)</p>
          <div class="img-pick"><span class="thumb" id="logoThumb"></span><div class="grow"><input type="file" id="logoFile" aria-label="Escolher a logo" accept="image/png,image/jpeg,image/webp">
            ${b.logo_url ? '<button type="button" class="btn small ghost" id="logoDel">Tirar a logo</button>' : ''}</div></div>
          <p class="label">Foto de capa (aparece no Início)</p>
          <div class="img-pick"><span class="thumb wide" id="coverThumb"></span><div class="grow"><input type="file" id="coverFile" aria-label="Escolher a foto de capa" accept="image/png,image/jpeg,image/webp">
            ${b.cover_url ? '<button type="button" class="btn small ghost" id="coverDel">Tirar a capa</button>' : ''}</div></div>
          <button type="submit" class="btn primary block">Salvar aparência</button>
        </form>
      </details>
      <details class="card set-page" ${sec('link')}><summary>Link de agendamento</summary>
        <form id="linkForm">
          <p class="hint">Uma página onde a pessoa escolhe o serviço, o dia e o horário, sem precisar conversar. Coloque na bio do Instagram, no Google e no status do WhatsApp.</p>
          <label class="switch"><input type="checkbox" name="on" ${b.booking_link_enabled ? 'checked' : ''}><span>Deixar clientes marcarem pelo link</span></label>
          <label>Endereço do link<span class="slug-field"><span>agendar.html?n=</span><input name="slug" maxlength="40" autocapitalize="off" autocomplete="off" spellcheck="false" value="${esc(b.booking_slug || slugify(b.name))}"></span></label>
          <p class="hint">Só letras minúsculas, números e tracinho. Ex.: studio-da-ana</p>
          ${b.booking_slug ? `<div class="link-box">${esc(bookingUrl(b.booking_slug))}</div>
            <div class="link-actions"><button type="button" class="btn small" id="linkCopy">Copiar link</button>
            ${navigator.share ? '<button type="button" class="btn small" id="linkShare">Compartilhar</button>' : ''}
            <button type="button" class="btn small" id="linkQr">QR code</button>
            <a class="btn small ghost" target="_blank" rel="noopener" href="${esc(bookingUrl(b.booking_slug))}">Abrir</a></div>
            ${b.booking_link_enabled ? '' : '<p class="banner warn">O link está <b>desligado</b>: quem abrir vê um aviso. Marque a opção acima e salve para ligar.</p>'}` : ''}
          <p class="label">Fotos dos seus trabalhos <span class="muted small">(aparecem na sua página · até 12)</span></p>
          <div class="gal-edit">${(b.gallery || []).map((u, i) => `<span class="gal-th"><img alt="" loading="lazy" src="${esc(u)}"><button type="button" data-gal-del="${i}" aria-label="Tirar esta foto">✕</button></span>`).join('')}
            ${(b.gallery || []).length < 12 ? '<label class="gal-add" aria-label="Adicionar fotos"><span>+</span><small>Fotos</small><input type="file" id="galAdd" accept="image/png,image/jpeg,image/webp" multiple hidden></label>' : ''}</div>
          <p class="hint">${b.auto_confirm ? 'Os horários entram já confirmados na Agenda, porque "Confirmar automaticamente" está ligado.' : 'Os pedidos chegam no Início, no cartão "Pedido pelo link", e esperam você confirmar.'} Só aparecem serviços ativos com alguém que faz.</p>
          <button type="submit" class="btn primary block">Salvar link</button>
        </form>
      </details>
      <details class="card set-page" ${sec('servicos')}><summary>Serviços e preços</summary>
        <p class="hint">A secretária só oferece serviços <b>ativos</b> e só informa os preços que estão aqui.</p>
        <div class="list">${svcRows || '<p class="muted">Nenhum serviço.</p>'}</div>
        <div class="svc-actions"><button type="button" class="btn primary" id="readMenu">${CAM} Foto da tabela de preços</button>
          <button type="button" class="btn ghost" id="addSvc">+ Novo serviço</button>
          ${S.services.some((s) => s.active && s.price_cents > 0) ? '<button type="button" class="btn ghost" id="raiseSvc">Reajustar preços</button>' : ''}</div>
      </details>
      ${prods ? `<details class="card set-page" ${sec('produtos')}><summary>Produtos</summary>
        <p class="hint">O que você vende além dos serviços. Cada venda avulsa desconta do estoque. A secretária não oferece produtos.</p>
        <div class="list">${prods.map((p) => `<button type="button" class="row" data-produto="${p.id}"><span class="grow"><b>${esc(p.name)}</b><small>${p.price_cents == null ? 'sem preço' : esc(brl(p.price_cents))} · <span class="${isLow(p) ? 'warn-txt' : ''}">${esc(stockTxt(p))}</span></small></span><b class="go">›</b></button>`).join('') || '<p class="muted">Nenhum produto ainda.</p>'}</div>
        <div class="svc-actions"><button type="button" class="btn primary" id="addProd">+ Novo produto</button></div>
      </details>` : ''}
      <details class="card set-page" ${sec('horarios')}><summary>Horário de funcionamento</summary>
        <form id="hoursForm">${WEEK_ORDER.map(hoursRow).join('')}
          <button type="submit" class="btn primary block">Salvar horários</button></form>
      </details>
      <details class="card set-page" ${sec('equipe')}><summary>Quem atende</summary>
        <div class="list">${S.staff.map((p) => `<div class="row static ${p.active ? '' : 'inactive'}"><span class="avatar">${esc(initials(p.name))}</span>
          <span class="grow"><b>${esc(p.name)}</b><small>${S.links.filter((l) => l.staff_id === p.id).length} serviço(s)${p.commission_pct != null ? ` · comissão ${esc(String(Number(p.commission_pct)).replace('.', ','))}%` : ''}</small>${workSummary(p) ? `<small>${esc(workSummary(p))}</small>` : ''}</span>
          <button type="button" class="btn small ghost" data-staff-edit="${p.id}">Editar</button></div>`).join('') || '<p class="muted">Ninguém cadastrado.</p>'}</div>
        <form id="addStaff" class="inline"><input name="name" aria-label="Nome de quem atende" placeholder="Nome de quem atende" maxlength="60" required><button class="btn" type="submit">Adicionar</button></form>
        <h4 class="mt">Quem entra no app</h4>
        <p class="hint">Cada pessoa com o próprio login. Quem é da equipe não vê o caixa, o relatório, os gastos nem a comissão dos outros.</p>
        <div class="com-list" id="acessos"><p class="muted">Carregando…</p></div>
        <div class="stack"><button type="button" class="btn ghost block" id="darAcesso">+ Dar acesso a alguém</button>
        <button type="button" class="btn ghost block" id="verMudou">Ver o que a equipe mudou</button></div>
      </details>
      <details class="card set-page" ${sec('negocio')}><summary>Dados do negócio e da secretária</summary>
        <form id="bizForm" data-part="${page === 'secretaria' ? 'secretaria' : 'negocio'}">
          <div class="form-part" data-part="negocio">
          <label>Nome do negócio<input name="name" value="${esc(b.name)}" required maxlength="80"></label>
          <label>Tipo<select name="kind">${kindOpts}</select></label>
          <label>Endereço<input name="address" value="${esc(b.address)}" maxlength="200" placeholder="Rua, número, bairro, cidade"></label>
          <label>Link de avaliação do Google <span class="muted small">(opcional)</span><input name="review_url" inputmode="url" autocomplete="off" maxlength="300" value="${esc(b.review_url || '')}" placeholder="https://g.page/r/…"></label>
          <p class="hint">No Google, procure o seu negócio com a sua conta e toque em "Pedir avaliações". Copie o link e cole aqui.</p>
          <label>Seu WhatsApp (recebe avisos de pedido novo)<input name="owner_whatsapp" inputmode="tel" value="${esc(phoneText(b.owner_whatsapp))}"></label>
          <div class="pix-row"><label>Chave Pix <span class="muted small">(para pedir sinal)</span><input name="pix_key" maxlength="77" autocomplete="off" value="${esc(b.pix_key || '')}" placeholder="CPF, CNPJ, e-mail, celular ou aleatória"></label>
            <label>Cidade<input name="pix_city" maxlength="15" value="${esc(b.pix_city || '')}" placeholder="Ex.: São Paulo"></label></div>
          <p class="hint">Com a chave, o app gera o Pix "copia e cola" do sinal. O dinheiro cai direto na sua conta, sem taxa.</p>
          ${b.owner_id === S.session.user.id ? `<div class="two"><label>Pedir sinal<select name="deposit_type">${[['', 'Não pedir'], ['fixo', 'Valor fixo'], ['pct', 'Parte do preço']].map(([k, t]) => `<option value="${k}" ${(b.deposit_type || '') === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
            <label id="depVal" ${b.deposit_type ? '' : 'hidden'}><span>${b.deposit_type === 'pct' ? 'Quanto (%)' : 'Quanto (R$)'}</span><input name="deposit_value" inputmode="decimal" maxlength="8" value="${b.deposit_type === 'pct' ? b.deposit_value : esc(centsIn(b.deposit_type ? b.deposit_value : null))}"></label></div>
          <div id="depMore" ${b.deposit_type ? '' : 'hidden'}><label class="switch"><input type="checkbox" name="deposit_new_only" ${b.deposit_new_only ? 'checked' : ''}><span>Só de quem nunca foi atendido aqui</span></label>
          <label>Prazo para pagar<select name="deposit_hours">${[['', 'Sem prazo'], [1, '1 hora'], [3, '3 horas'], [12, '12 horas'], [24, '1 dia'], [48, '2 dias']].map(([k, t]) => `<option value="${k}" ${(b.deposit_type ? b.deposit_hours || '' : 24) === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
          <p class="hint">Acabou o prazo e a pessoa não avisou que pagou: o horário fica livre, e você recebe um aviso. Quem avisou não perde o horário, quem decide é você.</p>
          <p class="hint">Vale para quem marca pelo link ou com a secretária. O pedido fica aguardando, e você confirma quando o Pix cair. A sua chave aparece para quem marcar: se for o seu CPF, prefira uma chave aleatória.</p></div>` : ''}
          <label>Regras do negócio<textarea name="policy" rows="3" maxlength="1000" placeholder="Ex.: tolerância de 15 min de atraso; cancelamento até 2 h antes; sinal de 30% para alongamento">${esc(b.policy)}</textarea></label>
          <label>Outras informações para a secretária<textarea name="extra_info" rows="3" maxlength="1500" placeholder="Ex.: aceitamos Pix e cartão; tem estacionamento na rua; atendemos só mulheres">${esc(b.extra_info)}</textarea></label>
          </div>
          <div class="form-part" data-part="secretaria">
          <label>Jeito de falar<textarea name="tone" rows="4" maxlength="300" placeholder="Ex.: descontraído. Trate a pessoa por você. Pode usar um emoji de vez em quando.">${esc(b.tone)}</textarea></label>
          <p class="hint">A secretária lê isto como instrução. Escreva como você explicaria para uma recepcionista nova.</p>
          <label class="switch"><input type="checkbox" name="auto_confirm" ${b.auto_confirm ? 'checked' : ''}><span>Confirmar automaticamente os horários marcados pela secretária e pelo link</span></label>
          <p class="hint">Desligado: a secretária cria um <b>pedido</b> e você confirma aqui. Ligado: já fica confirmado.</p>
          <label>Quem falta muito espera a sua confirmação<select name="noshow_limit">${[['', 'Não usar'], [2, 'A partir de 2 faltas'], [3, 'A partir de 3 faltas'], [4, 'A partir de 4 faltas']].map(([k, t]) => `<option value="${k}" ${(b.noshow_limit || '') === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
          <p class="hint">Conta as faltas dos últimos 12 meses. Dá para mudar a regra de uma pessoa na ficha dela.</p>
          <label class="switch"><input type="checkbox" name="health_business" ${b.health_business ? 'checked' : ''}><span>É serviço de saúde ou cuida do corpo (a secretária nunca dá orientação de saúde)</span></label>
          <div class="two">
            <label>Intervalo da agenda<select name="slot_minutes">${[10, 15, 20, 30, 60].map((m) => `<option value="${m}" ${b.slot_minutes === m ? 'selected' : ''}>${m} min</option>`).join('')}</select></label>
            <label>Antecedência mínima<select name="min_notice_minutes">${[[0, 'nenhuma'], [30, '30 min'], [60, '1 h'], [120, '2 h'], [240, '4 h'], [720, '12 h'], [1440, '1 dia']].map(([m, t]) => `<option value="${m}" ${b.min_notice_minutes === m ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
          </div>
          <label>Marcar com até quantos dias de antecedência<input type="number" name="days_ahead" min="1" max="180" value="${b.days_ahead}"></label>
          </div>
          <button type="submit" class="btn primary block">Salvar</button>
        </form>
      </details>
      <details class="card set-page" ${sec('whatsapp')}><summary>Conexão com o WhatsApp</summary>
        <div id="waBox">${waBoxHtml(b)}</div>
      </details>
      <details class="card set-page" ${sec('avisos')}><summary>Avisos</summary>
        <form id="avisoForm">
          <p class="hint">O Entre avisa você quando um cliente pede horário, cancela ou quer falar com você.${b.plan === 'max' ? ' Às 20h chega um resumo do dia.' : b.plan === 'pro' ? ' No domingo, às 20h, chega o resumo da semana.' : ''}</p>
          ${b.plan !== 'start' ? `<label class="switch"><input type="checkbox" name="notify_push" ${b.notify_push !== false ? 'checked' : ''}><span>Notificação no celular</span></label>
          <div id="pushBox" class="push-box" style="margin:0 0 14px"></div>
          ${b.plan === 'max' ? '<p class="hint">Quem é da equipe também pode receber, só dos próprios horários. Cada pessoa liga nos Ajustes dela.</p>' : ''}` : ''}
          <label class="switch"><input type="checkbox" name="notify_whatsapp" ${b.notify_whatsapp !== false ? 'checked' : ''}><span>Mensagem no meu WhatsApp</span></label>
          <p class="hint">${b.owner_whatsapp ? `Vai para ${esc(phoneText(b.owner_whatsapp))}. Para trocar, veja em Dados do negócio. ${mesmoNumero(b.owner_whatsapp, b.wa_display_phone) ? '<span class="err">É o mesmo número da secretária, e o WhatsApp não manda mensagem para ele mesmo.</span> Para receber avisos, coloque outro número em Dados do negócio.' : waState(b) === 'connected' ? 'O WhatsApp só entrega se você escreveu para o número do negócio nas últimas 24 horas.' : 'Começa a chegar quando o WhatsApp do negócio for conectado.'}` : '<span class="err">Falta o seu número.</span> Coloque em Dados do negócio › Seu WhatsApp.'}</p>
          ${b.plan === 'max' ? `<label class="switch"><input type="checkbox" name="notify_daily" ${b.notify_daily !== false ? 'checked' : ''}><span>Resumo do dia às 20h</span></label>
          <p class="hint">Quantos atendimentos você fez e quanto eles somam, faltas e cancelamentos, e como está amanhã. O que entrou de dinheiro está no caixa, no Início. No domingo, vem também a semana. Os números vêm da sua agenda.</p>`
            : b.plan === 'pro' ? `<label class="switch"><input type="checkbox" name="notify_daily" ${b.notify_daily !== false ? 'checked' : ''}><span>Resumo da semana, domingo às 20h</span></label>
          <p class="hint">Quantos atendimentos você fez e quanto eles somam, quantos horários a secretária marcou e como está a próxima semana. Os números vêm da sua agenda. Todo dia às 20h, só no Max.</p>`
            : `<div class="banner"><b>No Pro, o celular avisa você:</b> notificação a cada pedido e, no domingo, o resumo da semana.
            <button type="button" class="btn small" id="avisoPro">Ver o plano Pro</button></div>`}
          <button type="submit" class="btn primary block">Salvar avisos</button>
        </form>
      </details>
      <details class="card set-page" ${sec('conta')}><summary>Minha conta</summary>
        <p class="muted">Entrou como ${esc(S.session.user.email)}</p>
        <button type="button" class="btn ghost block" id="changePass">Trocar minha senha</button>
        <button type="button" class="btn ghost block" id="logout">Sair</button>
        ${b.owner_id === S.session.user.id ? `<h4>Seus dados em planilha</h4>
        <p class="hint">Os dados são seus. Baixe quando quiser: abre no Excel e no Google Planilhas.</p>
        <button type="button" class="btn ghost block" id="dlCli">Baixar clientes</button>
        <button type="button" class="btn ghost block" id="dlBook">Baixar a agenda inteira</button>` : ''}
      </details>
      </div>
`;

    const v = $('#view');
    // Uma tela por item: tocar na lista mostra só aquela seção; "‹ Ajustes" volta para a lista (redesenhada, com o resumo novo).
    const showPage = (k) => {
      const target = k === 'secretaria' ? 'negocio' : k;
      $('#setMenu', v).hidden = true;
      $('#setHead', v).hidden = false;
      $('#setHead .hero-title', v).textContent = TITLES[k] || '';
      $$('details.set-page', v).forEach((d) => { const on = d.dataset.sec === target; d.hidden = !on; if (on) d.open = true; });
      if (target === 'negocio') $('#bizForm', v).dataset.part = k === 'secretaria' ? 'secretaria' : 'negocio';
      if (k === 'whatsapp') bindWaBox();
      if (k === 'equipe') drawAccess($('#acessos', v)).catch(fatal);
      window.scrollTo(0, 0);
    };
    $$('[data-set-open]', v).forEach((btn) => { btn.onclick = () => (btn.dataset.setOpen === 'ajuda' ? openHelp().catch(fatal) : btn.dataset.setOpen === 'caixinha' ? openBox().catch(fatal) : showPage(btn.dataset.setOpen)); });
    $('#setBack', v).onclick = () => go('ajustes');
    $('[data-bot]', v)?.addEventListener('click', () => $('#botPill').click());
    $('#tapToggle', v)?.addEventListener('change', (e) => { store.set('tap', e.target.checked ? 'on' : 'off'); if (e.target.checked) { tick(); buzz(8); } });
    // Nas telas próprias o título da seção já está em cima: o "abrir/fechar" da seção não faz sentido.
    $$('details.set-page > summary', v).forEach((s) => { s.addEventListener('click', (e) => e.preventDefault()); });
    bindBizSel();
    if (page === 'equipe') drawAccess($('#acessos', v)).catch(fatal);
    $('#verMudou', v).onclick = (e) => busy(e.currentTarget, openTeamLog);
    $('#darAcesso', v).onclick = () => (b.plan === 'start' && billState(b).stage !== 'free' // 31/12: a regra que vale é a do banco (planos-2027.sql)
      ? sheet('Equipe no app', '<p>No Start, só você entra no app. No Pro, você e mais 2 pessoas. No Max, a equipe toda.</p><p class="hint">Quem atende continua na agenda em qualquer plano.</p>', { submitText: 'Ver os planos', onSubmit: () => { planSheet('pro'); return false; } })
      : giveAccess($('#acessos', v)));
    // ---- Aparência: prévia ao vivo; só fica salvo ao tocar em "Salvar aparência"
    bindConnect($('#connectBox', v));
    // ---- Avisos (17/12): chaves salvas no negócio; a notificação também precisa ser ativada em cada celular.
    if (page === 'whatsapp') bindWaBox();
    const avForm = $('#avisoForm');
    drawPushBox($('#pushBox', v));
    $('#avisoPro', v)?.addEventListener('click', () => planSheet('pro'));
    avForm.onsubmit = async (e) => {
      e.preventDefault();
      await busy($('button[type=submit]', avForm), async () => {
        const f = new FormData(avForm);
        // No Start as chaves de celular e resumo não aparecem: guarda só o WhatsApp e deixa as outras como estão.
        const upd = { notify_whatsapp: f.has('notify_whatsapp') };
        if (b.plan !== 'start') { upd.notify_push = f.has('notify_push'); upd.notify_daily = f.has('notify_daily'); }
        must(await sb.from('businesses').update(upd).eq('id', b.id));
        await reloadBiz();
        S.bizList = S.bizList.map((x) => (x.id === S.biz.id ? S.biz : x));
        toast('Avisos salvos ✅', 'ok');
      });
    };
    const look = $('#lookForm');
    const thumb = (el, url) => { el.style.backgroundImage = url ? `url("${String(url).replace(/["\\]/g, '')}")` : ''; };
    thumb($('#logoThumb'), b.logo_url); thumb($('#coverThumb'), b.cover_url);
    bindStylePicker(look, (id) => { S.previewStyle = id; applyStyle(id, { persist: false }); });
    bindModePicker(look);
    look.onsubmit = async (e) => {
      e.preventDefault();
      await busy($('button[type=submit]', look), async () => {
        const theme = S.previewStyle || b.theme || 'entre';
        must(await sb.from('businesses').update({ theme, owner_name: String(new FormData(look).get('owner_name') || '').trim().slice(0, 60) }).eq('id', b.id));
        await reloadBiz();
        S.bizList = S.bizList.map((x) => (x.id === S.biz.id ? S.biz : x));
        S.previewStyle = null;
        applyStyle(S.biz.theme);
        toast('Aparência salva ✅', 'ok');
      });
    };
    const setImage = async (col, url) => {
      must(await sb.from('businesses').update({ [col]: url }).eq('id', b.id));
      dropImage(b[col]);
      await reloadBiz();
      S.bizList = S.bizList.map((x) => (x.id === S.biz.id ? S.biz : x));
      go('ajustes', { quiet: true, open: 'aparencia' });
    };
    for (const [kind, col] of [['logo', 'logo_url'], ['cover', 'cover_url']]) {
      const input = $(`#${kind}File`);
      input.onchange = async () => {
        const file = input.files?.[0];
        if (!file) return;
        if (file.size > 15 * 1024 * 1024) { toast('Essa imagem é grande demais (máx. 15 MB).', 'bad'); input.value = ''; return; }
        toast('Enviando a imagem…');
        try { await setImage(col, await uploadBrandImage(kind, file)); toast(kind === 'logo' ? 'Logo atualizada ✅' : 'Capa atualizada ✅', 'ok'); } catch (err) { toast(friendly(err), 'bad'); input.value = ''; }
      };
      $(`#${kind}Del`)?.addEventListener('click', (e) => busy(e.target, async () => { await setImage(col, null); toast('Pronto.', 'ok'); }));
    }

    // ---- Link de agendamento
    const linkForm = $('#linkForm'), telaLink = { ...b };
    linkForm.onsubmit = async (e) => {
      e.preventDefault();
      const f = new FormData(linkForm);
      const slug = slugify(f.get('slug'));
      const on = !!f.get('on');
      if (!SLUG_RE.test(slug)) return toast('O endereço precisa ter de 3 a 40 letras ou números (pode usar tracinho).', 'bad');
      await busy($('button[type=submit]', linkForm), async () => {
        const muda = soMudou(telaLink, { booking_slug: slug, booking_link_enabled: on }), { error } = muda ? await sb.from('businesses').update(muda).eq('id', b.id) : {};
        if (error) throw new Error(error.code === '23505' ? 'Esse endereço já está em uso por outro negócio. Escolha outro.' : friendly(error));
        await reloadBiz();
        S.bizList = S.bizList.map((x) => (x.id === S.biz.id ? S.biz : x));
        toast(on ? 'Link ligado ✅ Copie e compartilhe.' : 'Link salvo (desligado).', 'ok');
        go('ajustes', { quiet: true, open: 'link' });
      });
    };
    // Fotos dos trabalhos (vitrine da página de agendamento)
    const saveGallery = async (muda) => { // parte das fotos que estão guardadas agora: a lista desta tela pode ser de antes de alguém mexer em outro aparelho (24/12)
      const { gallery } = must(await sb.from('businesses').select('gallery').eq('id', b.id).single());
      must(await sb.from('businesses').update({ gallery: muda(gallery || []).slice(0, 12) }).eq('id', b.id));
      await reloadBiz();
      S.bizList = S.bizList.map((x) => (x.id === S.biz.id ? S.biz : x));
      go('ajustes', { quiet: true, open: 'link', keepScroll: true });
    };
    const galAdd = $('#galAdd');
    if (galAdd) galAdd.onchange = async () => {
      const files = [...(galAdd.files || [])].slice(0, 12 - (b.gallery || []).length);
      if (!files.length) return;
      toast(files.length > 1 ? `Enviando ${files.length} fotos…` : 'Enviando a foto…');
      const urls = [];
      for (const f of files) {
        if (f.size > 15 * 1024 * 1024) { toast('Uma foto é grande demais (máx. 15 MB) e ficou de fora.', 'warn'); continue; }
        try { urls.push(await uploadBrandImage('galeria', f)); } catch (err) { toast(friendly(err), 'bad'); }
      }
      if (urls.length) { await saveGallery((l) => [...l, ...urls]); toast(urls.length > 1 ? `${urls.length} fotos adicionadas ✅` : 'Foto adicionada ✅', 'ok'); }
      galAdd.value = '';
    };
    $$('[data-gal-del]', v).forEach((x) => {
      x.onclick = () => busy(x, async () => {
        const gone = b.gallery[Number(x.dataset.galDel)];
        await saveGallery((l) => l.filter((u) => u !== gone));
        dropImage(gone);
        toast('Foto tirada.', 'ok');
      });
    });
    $('#linkCopy')?.addEventListener('click', () => copyText(bookingUrl(S.biz.booking_slug)));
    $('#linkQr')?.addEventListener('click', (e) => busy(e.currentTarget, () => openPoster()));
    $('#linkShare')?.addEventListener('click', () => {
      navigator.share({ title: S.biz.name, text: `Agende seu horário em ${S.biz.name}:`, url: bookingUrl(S.biz.booking_slug) }).catch(() => { /* cancelou */ });
    });

    // Sair desliga a notificação deste aparelho: antes, quem saísse continuava recebendo os avisos do negócio nele.
    for (const [id, fn] of [['#dlCli', downloadClients], ['#dlBook', downloadBookings]]) $(id, v)?.addEventListener('click', (e) => busy(e.currentTarget, fn));
    bindAccount();
    $('#addProd')?.addEventListener('click', () => editProduct(null)); $$('[data-produto]').forEach((x) => { x.onclick = () => editProduct(prods.find((p) => p.id === x.dataset.produto)); });
    $('#addSvc').onclick = () => editService(null);
    $('#raiseSvc')?.addEventListener('click', openRaise);
    $('#readMenu').onclick = () => openMenuReader();
    $$('[data-svc]', v).forEach((x) => { x.onclick = () => editService(x.dataset.svc); });
    $$('[data-staff-edit]', v).forEach((x) => { x.onclick = () => editStaff(x.dataset.staffEdit); });

    let novaPessoa = newId(); // a mesma até dar certo: com sinal ruim, tocar de novo punha a pessoa duas vezes na lista, uma delas sem serviço (24/12)
    $('#addStaff').onsubmit = async (e) => {
      e.preventDefault();
      await busy($('button', e.target), async () => {
        const name = String(new FormData(e.target).get('name')).trim(), id = novaPessoa;
        const r = await sb.from('staff').insert({ id, business_id: b.id, name });
        if (jaGravou(r)) must(await sb.from('staff').update({ name }).eq('id', id)); else must(r);
        const act = S.services.filter((s) => s.active || s.price_cents == null); // 24/12: também os que esperam o preço. Sem isto, o dono punha o preço, e a pessoa nova ficava de fora do serviço sem ninguém dizer
        if (act.length && confirm(`${name} faz todos os serviços? (Você pode ajustar depois em cada serviço.)`)) {
          const l = await sb.from('staff_services').insert(act.map((s) => ({ staff_id: id, service_id: s.id })));
          if (!jaGravou(l)) must(l);
        }
        novaPessoa = newId();
        toast('Adicionado.', 'ok');
        go('ajustes', { quiet: true, open: 'equipe' });
      });
    };

    const hKey = (h) => h.weekday + '|' + String(h.opens).slice(0, 5), turnos = (l, w) => l.filter((h) => h.weekday === w).map((h) => `${hKey(h)}-${String(h.closes).slice(0, 5)}`).sort().join(), mostrou = S.hours, mexeu = new Set(); // dias que esta tela mudou ou tentou mudar: só neles ela grava
    $('#hoursForm').onsubmit = async (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      let rows;
      try { rows = readHours(f).map(([weekday, opens, closes]) => ({ business_id: b.id, weekday, opens, closes })); } catch (err) { return toast(err.message, 'bad'); }
      await busy($('button[type=submit]', e.target), async () => {
        // Salva só o que mudou, e apaga por último: se a internet cair no meio, o negócio nunca fica
        // sem horário nenhum (antes apagava tudo e depois gravava de novo).
        // 24/12: compara com o banco, e não com a tela. Se a resposta se perdia, salvar de novo dizia "Isso já existe." para sempre.
        // O dia que não mudou aqui fica como está no banco: com o app em dois aparelhos, a segunda das 9h voltava por cima da segunda das 10h, e o dia ficava com dois turnos.
        for (const w of WEEK_ORDER) if (turnos(mostrou, w) !== turnos(rows, w)) mexeu.add(w);
        const daqui = (h) => mexeu.has(h.weekday), novos = rows.filter(daqui);
        const old = new Map(must(await sb.from('opening_hours').select('*').eq('business_id', b.id)).filter(daqui).map((h) => [hKey(h), h]));
        const fresh = new Map(novos.map((h) => [hKey(h), h]));
        const add = novos.filter((h) => !old.has(hKey(h)));
        if (add.length) must(await sb.from('opening_hours').insert(add));
        for (const h of novos) {
          const o = old.get(hKey(h));
          if (o && String(o.closes).slice(0, 5) !== h.closes) must(await sb.from('opening_hours').update({ closes: h.closes }).eq('business_id', b.id).eq('weekday', o.weekday).eq('opens', o.opens));
        }
        for (const o of old.values()) {
          if (!fresh.has(hKey(o))) must(await sb.from('opening_hours').delete().eq('business_id', b.id).eq('weekday', o.weekday).eq('opens', o.opens));
        }
        toast('Horários salvos ✅', 'ok');
        go('ajustes', { quiet: true, open: 'horarios' });
      });
    };

    $('#bizForm').elements.deposit_type?.addEventListener('change', (e) => { const k = e.target.value; $('#depVal').hidden = $('#depMore').hidden = !k; $('#depVal span').textContent = k === 'pct' ? 'Quanto (%)' : 'Quanto (R$)'; $('#bizForm').elements.deposit_value.value = k === 'pct' ? '30' : k ? '20,00' : ''; });
    // 24/12: gravava os campos todos. Com o app aberto em dois aparelhos, mudar o jeito da secretária num deles trazia de volta o endereço e a chave Pix antigos.
    const tela = { ...b };
    $('#bizForm').onsubmit = async (e) => {
      e.preventDefault();
      if (!e.target.reportValidity()) return;
      const f = new FormData(e.target);
      const days = Math.max(1, Math.min(180, parseInt(f.get('days_ahead'), 10) || 30));
      let pixKey = normPixKey(f.get('pix_key'));
      if (pixKey && pixKey !== (b.pix_key || '')) { pixKey = askPixKey(f.get('pix_key'), pixKey); if (pixKey === null) { e.target.elements.pix_key.focus(); return toast('Confira os números da chave Pix.', 'warn'); } }
      if (pixKey === null) return toast('Não reconheci a chave Pix. Use CPF ou CNPJ (só números), e-mail, celular com DDD ou a chave aleatória.', 'bad');
      const pixCity = String(f.get('pix_city') || '').trim().slice(0, 15);
      const dep = {};
      if (f.has('deposit_type')) {
        const tipo = String(f.get('deposit_type')) || null, bruto = f.get('deposit_value'), v = tipo === 'pct' ? Number(String(bruto).replace('%', '').replace(',', '.').trim()) : tipo ? parseMoney(bruto) : null;
        if (tipo && !pixKey) return toast('Para pedir sinal, preencha a chave Pix.', 'bad');
        if (tipo === 'pct' && !(Number.isInteger(v) && v >= 1 && v <= 100)) return toast('A parte do preço precisa ser um número de 1 a 100.', 'bad');
        if (tipo === 'fixo' && !(v >= 100 && v <= 1000000)) return toast('Confira o valor do sinal, por exemplo 20 ou 20,00.', 'bad');
        const novo = { deposit_type: tipo, deposit_value: v, deposit_new_only: !!tipo && !!f.get('deposit_new_only'), deposit_hours: tipo ? Number(f.get('deposit_hours')) || null : null };
        if (Object.keys(novo).some((k) => (b[k] ?? null) !== novo[k] && !(k === 'deposit_new_only' && !b[k] && !novo[k]))) Object.assign(dep, novo);
      }
      const review = reviewLink(f.get('review_url'));
      if (review === null) return toast('Esse link não é do Google. No Google, toque em "Pedir avaliações" e copie o link de lá.', 'bad');
      if (pixKey && pixCity.length < 2) return toast('Escreva a cidade do Pix (o banco pede).', 'bad');
      const zap = phoneDigits(f.get('owner_whatsapp')); // errado, os avisos do dono iam para o número de outra pessoa ou para lugar nenhum
      if (String(f.get('owner_whatsapp') || '').trim() && !/^55\d{10,11}$/.test(zap)) return toast('Confira o seu WhatsApp: DDD e número, por exemplo (11) 91234-5678.', 'bad');
      await busy($('button[type=submit]', e.target), async () => {
        const novo = {
          pix_key: pixKey || null, pix_city: pixKey ? pixCity : null, ...(review !== (b.review_url || '') ? { review_url: review || null } : {}), ...dep,
          name: String(f.get('name')).trim(), kind: String(f.get('kind')), address: String(f.get('address')).trim(),
          owner_whatsapp: zap, policy: String(f.get('policy')).trim(),
          extra_info: String(f.get('extra_info')).trim(), tone: String(f.get('tone')).replace(/\s*[\r\n]+\s*/g, ' ').trim() || 'simpática, educada e objetiva',
          auto_confirm: !!f.get('auto_confirm'), noshow_limit: Number(f.get('noshow_limit')) || null, health_business: !!f.get('health_business'),
          slot_minutes: Number(f.get('slot_minutes')), min_notice_minutes: Number(f.get('min_notice_minutes')), days_ahead: days,
        };
        const muda = soMudou(tela, novo);
        if (muda) must(await sb.from('businesses').update(muda).eq('id', b.id));
        await reloadBiz();
        S.bizList = S.bizList.map((x) => (x.id === S.biz.id ? S.biz : x));
        toast('Salvo ✅', 'ok');
        go('ajustes', { quiet: true, open: e.target.dataset.part === 'secretaria' ? 'secretaria' : 'negocio' });
      });
    };
  };

  // ---------- Reajuste de preços (23/12): todos de uma vez, com a conta na tela antes de salvar.
  /** Preço novo: porcentagem e arredondamento (em centavos; 1 = sem arredondar). Nunca fica menor que R$ 1. */
  /** Aumento nunca baixa o preço, e desconto nunca sobe: R$ 11 com 10%, arredondado para R$ 5, dava R$ 10. */
  const newPrice = (c, pct, passo) => { const n = Math.max(100, Math.round((c * (100 + pct)) / 100 / passo) * passo); return pct > 0 ? Math.max(c, n) : pct < 0 ? Math.min(c, n) : n; };
  function openRaise() {
    // k = nome do campo; sid = preço próprio de uma pessoa nesse serviço
    const l = S.services.filter((s) => s.active).flatMap((s) => [...(s.price_cents > 0 ? [{ k: s.id, id: s.id, nome: s.name, de: s.price_cents }] : []),
      ...S.links.filter((x) => x.service_id === s.id && x.price_cents > 0 && S.staff.some((p) => p.id === x.staff_id && p.active)).map((x) => ({ k: `${s.id}_${x.staff_id}`, id: s.id, sid: x.staff_id, nome: `${s.name} com ${staffName(x.staff_id)}`, de: x.price_cents }))]);
    /** Só muda o preço que ainda é o que estava na tela. */
    const grava = async (x, de, para) => must(await (x.sid ? sb.from('staff_services').update({ price_cents: para }).eq('service_id', x.id).eq('staff_id', x.sid) : sb.from('services').update({ price_cents: para }).eq('id', x.id)).eq('price_cents', de).select(x.sid ? 'staff_id' : 'id')).length > 0;
    const agora = (x) => (x.sid ? S.links.find((y) => y.service_id === x.id && y.staff_id === x.sid) : S.services.find((s) => s.id === x.id))?.price_cents;
    if (!l.length) return toast('Nenhum serviço ativo tem preço para reajustar.', 'warn');
    let ult = null; try { ult = JSON.parse(store.get('reajuste.' + S.biz.id) || 'null'); } catch { /* guardado estragado: sem desfazer */ }
    const volta = ult && Date.now() - ult.em < 7 * 864e5 ? ult.itens.filter((x) => agora(x) === x.para) : [];
    // Tudo o que já mudou: se a internet cair no meio e a pessoa salvar de novo, o "Voltar" leva os dois pedaços. `parcial` = caiu da outra vez, mesmo que o app tenha sido fechado.
    const mudados = ult?.parcial ? volta.map((x) => ({ ...x })) : [];
    const soma = (feito) => { for (const x of feito) { const y = mudados.find((k) => k.id === x.id && (k.sid || '') === (x.sid || '')); if (y) y.para = x.para; else mudados.push(x); } };
    const form = sheet('Reajustar preços', `${volta.length ? `<p class="banner">Último reajuste: ${esc(whenLabel(new Date(ult.em).toISOString()))}. <button type="button" class="link-btn" id="rjUndo">Voltar ${volta.length === 1 ? '1 preço' : `${volta.length} preços`}</button></p>` : ''}
      <div class="two"><label>Aumento (%)<input name="pct" inputmode="decimal" maxlength="6" value="10" autocomplete="off"></label>
        <label>Arredondar<select name="passo"><option value="100">para R$ 1</option><option value="500">para R$ 5</option><option value="1">não arredondar</option></select></label></div>
      <div class="com-list" id="rjList"></div>
      <p class="hint">Vale na hora para a secretária, o link e o app. O que já está marcado continua com o preço antigo. Serviço "sob consulta" não muda.</p>`, { submitText: 'Salvar preços novos', onSubmit: async (f) => {
      const muda = l.map((s) => ({ ...s, para: f.get('on_' + s.k) ? parseMoney(f.get('v_' + s.k)) : s.de }));
      const ruim = muda.find((x) => !x.para); if (ruim) throw new Error(`Confira o preço de ${ruim.nome}.`);
      const vai = muda.filter((x) => x.para !== x.de); if (!vai.length) throw new Error('Nenhum preço mudou.');
      const feito = []; let ok = false;
      try { for (const x of vai) { if (await grava(x, x.de, x.para)) feito.push(x); } ok = true; } finally { soma(feito); if (feito.length) store.set('reajuste.' + S.biz.id, JSON.stringify({ em: Date.now(), ...(ok ? {} : { parcial: true }), itens: mudados.map(({ id, sid, de, para }) => ({ id, sid, de, para })) })); }
      await loadBizData(); go('ajustes', { quiet: true, open: 'servicos' });
      const falta = vai.length - feito.length; toast(`${feito.length === 1 ? '1 preço mudou' : `${feito.length} preços mudaram`} ✅${falta ? ` · ${falta} já ${falta === 1 ? 'tinha' : 'tinham'} sido alterado${falta === 1 ? '' : 's'}: confira.` : ''}`, falta ? 'warn' : 'ok');
    } });
    const conta = () => {
      const pct = Number(String(form.pct.value).replace('%', '').replace(',', '.').trim()), ok = Number.isFinite(pct) && pct >= -90 && pct <= 300, passo = Number(form.passo.value);
      $('#rjList', form).innerHTML = l.map((s) => { const n = ok ? newPrice(s.de, pct, passo) : s.de; return `<div class="com-row rj"><label class="switch"><input type="checkbox" name="on_${s.k}" checked><span>${esc(s.nome)}<small>hoje ${esc(brl(s.de))}</small></span></label><input name="v_${s.k}" inputmode="decimal" maxlength="10" value="${esc(centsIn(n))}" aria-label="Preço novo de ${esc(s.nome)}"></div>`; }).join('');
    };
    form.pct.oninput = conta; form.passo.onchange = conta; conta();
    $('#rjUndo', form)?.addEventListener('click', (e) => busy(e.currentTarget, async () => {
      if (!confirm(`Voltar ${volta.length === 1 ? 'esse preço' : `esses ${volta.length} preços`} para o que era antes?`)) return;
      for (const x of volta) await grava(x, x.para, x.de);
      store.set('reajuste.' + S.biz.id, ''); await loadBizData(); closeSheet(); toast('Preços de antes de volta ✅', 'ok'); go('ajustes', { quiet: true, open: 'servicos' });
    }));
  }

  /** Desligado por falta de preço: escrever o preço já marca "Ativo". 24/12: o cadastro promete "ponha o preço e ela passa a usar"; a pessoa punha, lia "Serviço salvo",
   *  e ele continuava desligado, com o botão no fim de uma janela comprida. Quem mexer no botão decide. */
  function ligaComPreco(s, preco, ativo) {
    if (!s.id || s.active || s.price_cents != null) return;
    let mexeu = false; ativo.addEventListener('change', () => { mexeu = true; });
    preco.addEventListener('input', () => { if (!mexeu) ativo.checked = semErro(() => lerPreco(preco.value)) != null; });
  }
  function editService(id) {
    const tela = { ...S.services.find((x) => x.id === id) }, novoId = newId(); // nasce com a janela: tocar de novo depois de a internet cair termina o mesmo serviço, não cria outro
    const s = S.services.find((x) => x.id === id) || { name: '', price_cents: null, duration_min: 60, return_days: null, notes: '', active: true };
    const linked = id ? S.links.filter((l) => l.service_id === id).map((l) => l.staff_id) : S.staff.filter((p) => p.active).map((p) => p.id);
    const price = s.price_cents == null ? '' : (s.price_cents / 100).toFixed(2).replace('.', ',');
    const meus = id ? S.links.filter((l) => l.service_id === id && (l.price_cents != null || l.duration_min != null)) : []; // quem tem preço ou tempo próprio
    const form = sheet(id ? 'Editar serviço' : 'Novo serviço', `
      <label>Nome<input name="name" value="${esc(s.name)}" required maxlength="80"></label>
      <div class="two">
        <label>Preço (R$)<input name="price" inputmode="decimal" value="${esc(price)}" placeholder="vazio = sob consulta"></label>
        <label>Duração (min)<input name="duration" type="number" min="5" max="600" step="5" value="${s.duration_min}" required></label>
      </div>
      <label class="switch"><input type="checkbox" name="varia" ${String(s.notes || '').includes(NOTA_VARIA) ? 'checked' : ''}><span>O preço varia (a secretária diz “a partir de”)</span></label>
      <label>Intervalo depois (min)<input name="buffer" type="number" inputmode="numeric" min="0" max="120" step="1" value="${s.buffer_min || 0}"></label>
      <p class="hint">Para limpar, arrumar ou descansar. O cliente não vê: a secretária e o link só não oferecem o horário logo em seguida.</p>
      ${S.services.length > 1 ? '<label class="switch"><input type="checkbox" name="bufAll"><span>Usar esse intervalo em todos os serviços</span></label>' : ''}
      <label>Retorno sugerido (dias)<input name="return_days" type="number" min="1" max="365" value="${s.return_days ?? ''}" placeholder="Ex.: 21 para unha"></label>
      <p class="hint">Usado em Clientes › "Chamar de volta".</p>
      <label>Observações para a secretária<textarea name="notes" rows="2" maxlength="440" placeholder="Ex.: inclui esmaltação; trazer cabelo lavado">${esc(semNota(s.notes))}</textarea></label>
      <fieldset><legend>Quem faz</legend>${S.staff.filter((p) => p.active || linked.includes(p.id)).map((p) => `<label class="switch"><input type="checkbox" name="staff" value="${p.id}" ${linked.includes(p.id) ? 'checked' : ''}><span>${esc(p.name)}</span></label>`).join('') || '<p class="muted">Cadastre quem atende em "Quem atende".</p>'}</fieldset>
      ${S.staff.filter((p) => p.active).length > 1 || S.staff.some((p) => p.active && meus.some((l) => l.staff_id === p.id)) ? `<details class="own" ${meus.length ? 'open' : ''}><summary>Preço ou tempo diferente por pessoa</summary>
        <p class="hint">Deixe vazio para usar o preço e o tempo do serviço.</p>
        ${S.staff.filter((p) => p.active).map((p) => { const k = meus.find((l) => l.staff_id === p.id); return `<div class="own-row" data-own="${p.id}"><b>${esc(p.name)}</b><label>R$<input name="op_${p.id}" inputmode="decimal" maxlength="10" value="${esc(centsIn(k?.price_cents))}" aria-label="Preço com ${esc(p.name)}"></label><label>min<input name="od_${p.id}" type="number" inputmode="numeric" min="5" max="600" step="1" value="${k?.duration_min ?? ''}" aria-label="Minutos com ${esc(p.name)}"></label></div>`; }).join('')}</details>` : ''}
      <label class="switch"><input type="checkbox" name="active" ${s.active ? 'checked' : ''}><span>Ativo (a secretária oferece)</span></label>`,
    { onSubmit: async (f) => {
      const cents = lerPreco(f.get('price')); // vazio = sob consulta
      const dur = parseInt(f.get('duration'), 10);
      if (!(dur >= 5 && dur <= 600)) throw new Error('Duração entre 5 e 600 minutos.');
      const buf = parseInt(f.get('buffer') || '0', 10);
      if (!(buf >= 0 && buf <= 120)) throw new Error('Intervalo de 0 a 120 minutos.');
      const ret = parseInt(f.get('return_days'), 10);
      const row = { name: String(f.get('name')).trim(), price_cents: cents, duration_min: dur, buffer_min: buf, return_days: ret > 0 ? ret : null, notes: cents != null && (f.get('varia') || menorDe(f.get('price')) != null) ? comNota(f.get('notes')) : semNota(f.get('notes')), active: !!f.get('active') };
      const staffIds = f.getAll('staff').map(String);
      const own = staffIds.map((sid) => {
        // Sem o campo na tela (de férias, ou era a única ativa), o preço e o tempo dela ficam como estão. Antes, salvar qualquer coisa no serviço apagava os dois.
        if (!f.has('op_' + sid)) { const k = (id && S.links.find((l) => l.service_id === id && l.staff_id === sid)) || {}; return { sid, price_cents: k.price_cents ?? null, duration_min: k.duration_min ?? null }; }
        const bruto = String(f.get('op_' + sid) ?? '').trim(), p = bruto ? parseMoney(bruto) : null, m = String(f.get('od_' + sid) ?? '').trim(), t = m ? Number(m) : null;
        if (bruto && p == null) throw new Error(`Confira o preço com ${staffName(sid)}, por exemplo 80 ou 80,50.`);
        if (m && !(Number.isInteger(t) && t >= 5 && t <= 600)) throw new Error(`O tempo com ${staffName(sid)} precisa ser de 5 a 600 minutos.`);
        return { sid, price_cents: p === cents ? null : p, duration_min: t === dur ? null : t }; // igual ao do serviço não é próprio: segue o serviço se ele mudar
      });
      if (row.active && !staffIds.length) throw new Error('Marque quem faz esse serviço (senão a secretária não consegue marcar).');
      const novo = id ? null : await sb.from('services').insert({ id: novoId, ...row, business_id: S.biz.id });
      if (novo && !jaGravou(novo)) must(novo);
      const muda = id ? soMudou(tela, row) : jaGravou(novo) && row, saved = { id: id || novoId };
      if (muda) must(await sb.from('services').update(muda).eq('id', saved.id));
      if (f.get('bufAll')) must(await sb.from('services').update({ buffer_min: buf }).eq('business_id', S.biz.id));
      // Grava só a diferença (primeiro inclui, depois tira): uma falha no meio não deixa o serviço sem ninguém.
      // Pergunta ao banco quem já faz: com a lista da tela, a segunda tentativa incluía a mesma pessoa e dizia "Isso já existe." para sempre (24/12).
      const had = must(await sb.from('staff_services').select('staff_id').eq('service_id', saved.id)).map((l) => l.staff_id);
      const addIds = staffIds.filter((sid) => !had.includes(sid)); linked.push(...addIds); // incluiu agora e desmarcou na segunda tentativa: também sai
      if (addIds.length) must(await sb.from('staff_services').insert(addIds.map((sid) => ({ staff_id: sid, service_id: saved.id }))));
      for (const sid of had.filter((x) => linked.includes(x) && !staffIds.includes(x))) must(await sb.from('staff_services').delete().eq('service_id', saved.id).eq('staff_id', sid));
      for (const o of own) {
        const k = (id && S.links.find((l) => l.service_id === id && l.staff_id === o.sid)) || {};
        if ((k.price_cents ?? null) !== o.price_cents || (k.duration_min ?? null) !== o.duration_min) must(await sb.from('staff_services').update({ price_cents: o.price_cents, duration_min: o.duration_min }).eq('service_id', saved.id).eq('staff_id', o.sid));
      }
      toast(id && !tela.active && row.active ? 'Serviço salvo ✅ A secretária já pode oferecer.' : 'Serviço salvo ✅', 'ok');
      go('ajustes', { quiet: true, open: 'servicos' });
    } });
    ligaComPreco(tela, $('[name=price]', form), $('[name=active]', form));
    const caixas = $$('[name=staff]', form);
    const soQuemFaz = () => $$('[data-own]', form).forEach((x) => { x.hidden = !caixas.some((c) => c.value === x.dataset.own && c.checked); });
    caixas.forEach((c) => c.addEventListener('change', soQuemFaz)); soQuemFaz();
  }

  function editStaff(id) {
    const p = S.staff.find((x) => x.id === id), proprio = !!workRanges(p, 0), tela = { ...p, commission_pct: p.commission_pct == null ? null : Number(p.commission_pct) };
    const doNegocio = (w) => S.hours.filter((h) => h.weekday === w).sort((a, c) => a.opens.localeCompare(c.opens));
    const form = sheet('Editar pessoa', `
      <label>Nome<input name="name" value="${esc(p.name)}" required maxlength="60"></label>
      <label class="switch"><input type="checkbox" name="active" ${p.active ? 'checked' : ''}><span>Atendendo (desligue se a pessoa saiu)</span></label>
      <p class="hint">Para folga ou férias, use Agenda › Bloquear horário. O que já está marcado com essa pessoa continua na agenda.</p>
      <label>Quando atende<select name="wh"><option value="">Todo o horário do negócio</option><option value="1" ${proprio ? 'selected' : ''}>Só alguns dias ou horas</option></select></label>
      <div id="whBox" ${proprio ? '' : 'hidden'}>${WEEK_ORDER.filter((w) => doNegocio(w).length).map((w) => hoursRowOf(w, proprio ? workRanges(p, w).map(([opens, closes]) => ({ opens, closes })) : doNegocio(w), doNegocio(w))).join('')}</div>
      <label>Comissão <span class="muted small">(opcional)</span><span class="pct-in"><input name="pct" inputmode="decimal" maxlength="5" value="${p.commission_pct == null ? '' : esc(String(Number(p.commission_pct)).replace('.', ','))}" placeholder="Ex.: 40"><span>%</span></span></label>
      <p class="hint">Quanto essa pessoa ganha de cada atendimento. O relatório do mês mostra quanto pagar. Deixe vazio se não tiver comissão. Mudar a porcentagem refaz também a conta dos meses que já passaram: acerte o que falta pagar antes.</p>
      ${linkOn() && p.active ? staffLinkHtml(p, 'Link só desta pessoa') : ''}`,
    { onSubmit: async (f) => {
      const raw = String(f.get('pct') || '').replace('%', '').replace(',', '.').trim();
      const pct = raw === '' ? null : Number(raw);
      if (pct != null && !(pct >= 0 && pct <= 100)) throw new Error('A comissão precisa ser um número de 0 a 100.');
      let work = null;
      if (f.get('wh')) {
        work = {};
        for (const [w, a, b] of readHours(f)) (work[w] ||= []).push([a, b]);
        if (!Object.keys(work).length) throw new Error('Escolha pelo menos um dia em que essa pessoa atende.');
      }
      const muda = soMudou(tela, { name: String(f.get('name')).trim(), work_hours: work, active: !!f.get('active'), commission_pct: pct == null ? null : Math.round(pct * 100) / 100 });
      if (muda) must(await sb.from('staff').update(muda).eq('id', id));
      // Desligar aqui não tira o acesso ao app: quem saiu continuava lendo clientes e conversas (24/12). Pergunta, porque a pessoa pode ter virado recepção.
      if (p.active && !f.get('active')) for (const x of must(await sb.rpc('equipe_lista', { p_negocio: S.biz.id })).filter((y) => y.staff_id === id)) {
        if (confirm(`Tirar também o acesso de ${x.nome || x.email} ao app? Com ele, a pessoa continua vendo a agenda, os clientes e as conversas.`)) must(await sb.rpc('equipe_tirar', { p_negocio: S.biz.id, p_id: x.id }));
      }
      toast('Salvo.', 'ok');
      S.ins = null;
      go('ajustes', { quiet: true, open: 'equipe' });
    } });
    form.wh.onchange = () => { $('#whBox', form).hidden = !form.wh.value; };
    bindStaffLink(form, p);
  }

  boot();
})();
