/* Entre — Caixinha (02/01/2027): ferramentas e brincadeiras. Só carrega quando a pessoa pede.
   Nada aqui grava no banco nem manda mensagem: lê a agenda e guarda o resto neste aparelho.
   O app entrega o que precisa em `A` (caixaApi, em app.js). Para tirar tudo do ar, basta apagar os pontos que chamam loadExtra('caixinha.js'). */
window.entreCaixinha = (() => {
  'use strict';
  let A = null;
  const calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches, um = (n) => { const x = new Uint32Array(1); crypto.getRandomValues(x); return x[0] % n; }, dois = (n) => String(n).padStart(2, '0');
  const le = (k, x) => { try { return JSON.parse(A.store.get(k)) ?? x; } catch { return x; } }, guarda = (k, v) => A.store.set(k, JSON.stringify(v));
  const VOLTA = '<p class="center"><button type="button" class="link-btn" data-volta>Voltar para a Caixinha</button></p>';
  /** Abre uma janela da Caixinha. Devolve { form, $, viva }: viva() diz se ela ainda está na tela. */
  function janela(titulo, html) {
    const form = A.sheet(titulo, html + VOLTA), $ = (s) => A.$(s, form);
    $('[data-volta]').onclick = () => abre(A);
    return { form, $, viva: () => form.isConnected && A.$('#sheet').open };
  }

  // ------------------------------------------------------------------ Lista
  const IC = { crono: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9.5 2.5h5"/>', story: '<rect x="6" y="2.5" width="12" height="19" rx="3"/><path d="M9.5 8h5M9.5 12h5M9.5 16h3"/>', mes: '<path d="M4 20V11M10 20V5M16 20v-7M21 20H3"/>', hora: '<circle cx="12" cy="12" r="9"/><path d="M12 7v10M14.5 9.3c-.4-.8-1.4-1.3-2.5-1.3-1.5 0-2.5.8-2.5 1.9 0 2.6 5 1.3 5 4 0 1.1-1.1 1.9-2.5 1.9-1.2 0-2.1-.5-2.5-1.3"/>',
    roleta: '<circle cx="12" cy="13" r="8"/><path d="M12 13V5M12 13l7 4M12 13l-7 4M12 1.5v2"/>', biscoito: '<path d="M3 13c0-5 4-8 9-8s9 3 9 8c0 3-3 4-5 2-2 3-6 3-8 0-2 2-5 1-5-2z"/>', jogo: '<rect x="3" y="7" width="18" height="11" rx="5"/><path d="M8 10.5v4M6 12.5h4M15.5 11.5h.01M17.5 13.5h.01"/>' };
  function abre(api) {
    A = api; const dono = A.isOwner(), rec = Number(A.store.get('encaixe.recorde')) || 0;
    const linha = ([k, t, s, cor]) => `<button type="button" class="more-row" data-cx="${k}"><span class="more-ic cx-ic" style="--ic:${cor}"><svg viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg></span><span class="grow"><b>${t}</b><small>${s}</small></span><svg class="go-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button>`;
    const form = A.sheet('Caixinha', `<h4 class="cx-h">Ajuda no trabalho</h4>
      ${[['crono', 'Cronômetro', 'Para a tinta, a máscara ou a cera', '#1F7A57'], ['story', 'Arte com as vagas', 'Imagem pronta para o Story', '#C2417A'], ['mes', 'Meu mês em números', 'Dia mais cheio, serviço mais pedido', '#2B5C8F'], ...(dono ? [['hora', 'Quanto rende a hora', 'Qual serviço paga melhor o seu tempo', '#E8872F']] : [])].map(linha).join('')}
      <h4 class="cx-h">Só para rir</h4>
      ${[['roleta', 'Roleta da equipe', 'Quem faz o café hoje?', '#6A3F94'], ['biscoito', 'Biscoito da sorte', 'Um por dia', '#B8901A'], ['jogo', 'Encaixe!', rec ? `Seu recorde: ${rec}` : 'Um joguinho de 30 segundos', '#1E9C8F']].map(linha).join('')}
      <label class="switch cx-sw"><input type="checkbox" id="cxFesta" ${A.store.get('festa') === '0' ? '' : 'checked'}><span>Confete quando o último cliente do dia for atendido</span></label>`);
    A.$$('[data-cx]', form).forEach((b) => { b.onclick = () => Promise.resolve({ crono, story, mes, hora, roleta, biscoito, jogo }[b.dataset.cx]()).catch(A.fatal); });
    A.$('#cxFesta', form).onchange = (e) => { A.store.set('festa', e.target.checked ? '1' : '0'); if (e.target.checked) confete(); };
  }

  // ------------------------------------------------------------------ Cronômetro
  // Guarda a hora em que acaba, e não quanto falta: fechar e abrir o app não atrasa a conta.
  let bate = 0, trava = null;
  const cronos = () => le('cronos', []).filter((c) => c && c.fim > Date.now() - 12 * 36e5), relogio = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600); return `${h ? h + ':' : ''}${h ? dois(Math.floor(s / 60) % 60) : Math.floor(s / 60)}:${dois(s % 60)}`; };
  function pilula() {
    const l = cronos().sort((a, b) => a.fim - b.fim), c = l[0]; let p = document.getElementById('cronoPill');
    if (!c) { p?.remove(); clearInterval(bate); bate = 0; return; }
    if (!p) { p = document.createElement('button'); p.type = 'button'; p.id = 'cronoPill'; p.onclick = () => crono(); document.getElementById('main').append(p); }
    const acabou = c.fim <= Date.now(); p.className = acabou ? 'fim' : ''; p.textContent = acabou ? `${c.nome}: acabou` : `${relogio(c.fim - Date.now())} ${c.nome}${l.length > 1 ? ` +${l.length - 1}` : ''}`;
  }
  function anda() {
    const l = cronos(); let mudou = false;
    for (const c of l) if (c.fim <= Date.now() && (c.toques || 0) < 10 && Date.now() - (c.tocou || 0) > 3000) { if (!c.toques) A.toast(`${c.nome}: acabou o tempo`, 'ok'); c.toques = (c.toques || 0) + 1; c.tocou = Date.now(); mudou = true; A.chime(); }
    if (mudou) guarda('cronos', l); pilula(); document.dispatchEvent(new Event('crono'));
  }
  function relogios(api) { A = api; if (!cronos().length) { pilula(); return; } if (!bate) bate = setInterval(anda, 1000); anda(); }
  function crono() {
    const { form, $, viva } = janela('Cronômetro', `<div id="crLista"></div>
      <label>O que está no tempo<input name="nome" maxlength="30" placeholder="Ex.: coloração da Ana" autocomplete="off"></label>
      <div class="cx-min">${[5, 10, 20, 30, 40, 60].map((m) => `<button type="button" class="btn" data-min="${m}">${m} min</button>`).join('')}</div>
      <p class="hint" id="crDica">Toca só com o Entre aberto e a tela do celular acesa.</p>`);
    const desenha = () => {
      if (!viva()) { document.removeEventListener('crono', desenha); trava?.release?.().catch(() => {}); trava = null; return; }
      const l = cronos().sort((a, b) => a.fim - b.fim), box = $('#crLista'), ids = l.map((c) => c.id).join();
      if (box.dataset.ids !== ids) { box.dataset.ids = ids; box.innerHTML = l.map((c) => `<div class="cx-cr" data-cr="${c.id}"><span class="grow"><b></b><small>${A.esc(c.nome)}</small></span><button type="button" class="btn small" data-mais="${c.id}">+5 min</button><button type="button" class="btn small" data-para="${c.id}">Parar</button></div>`).join('');
        A.$$('[data-para]', box).forEach((b) => { b.onclick = () => { guarda('cronos', cronos().filter((c) => c.id !== b.dataset.para)); pilula(); desenha(); }; });
        A.$$('[data-mais]', box).forEach((b) => { b.onclick = () => { guarda('cronos', cronos().map((c) => (c.id === b.dataset.mais ? { ...c, fim: Math.max(c.fim, Date.now()) + 3e5, toques: 0, tocou: 0 } : c))); relogios(A); desenha(); }; }); }
      for (const c of l) { const e = A.$(`[data-cr="${c.id}"]`, box); e.classList.toggle('fim', c.fim <= Date.now()); A.$('b', e).textContent = c.fim <= Date.now() ? 'Acabou' : relogio(c.fim - Date.now()); }
    };
    A.$$('[data-min]', form).forEach((b) => { b.onclick = () => { const l = cronos(); if (l.length >= 8) return A.toast('Cabem 8 de uma vez. Pare um antes.', 'warn');
      const nome = form.elements.nome.value.trim() || `${b.dataset.min} minutos`; guarda('cronos', [...l, { id: String(Date.now()) + um(1000), nome, fim: Date.now() + Number(b.dataset.min) * 6e4 }]); form.elements.nome.value = ''; relogios(A); desenha(); }; });
    form.addEventListener('submit', (e) => e.preventDefault());
    document.addEventListener('crono', desenha); desenha(); relogios(A);
    navigator.wakeLock?.request('screen').then((t) => { if (!viva()) return t.release(); trava = t; $('#crDica').textContent = 'Com esta janela aberta, a tela do celular fica acesa. O aviso toca só com o Entre aberto.'; }).catch(() => { /* sem isso, vale a dica de cima */ });
  }

  // ------------------------------------------------------------------ Imagem: letras e envio
  const LETRA = '-apple-system, "SF Pro Display", Inter, system-ui, "Segoe UI", sans-serif';
  /** Escreve cabendo na largura: diminui a letra até `min`, e depois corta com reticências. */
  function escreve(c, t, x, y, { peso = 800, tam = 60, min = 30, larg = 920, cor = '#fff', alinha = 'left' } = {}) {
    c.fillStyle = cor; c.textAlign = alinha; let s = tam; do { c.font = `${peso} ${s}px ${LETRA}`; s -= 2; } while (c.measureText(t).width > larg && s >= min);
    let u = t; while (c.measureText(u).width > larg && u.length > 2) u = u.slice(0, -2).trimEnd() + '…'; c.fillText(u, x, y);
  }
  const caixa = (c, x, y, w, h, r, cor) => { c.fillStyle = cor; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
  function fundo(c) { c.fillStyle = '#1F7A57'; c.fillRect(0, 0, 1080, 1920); for (const [x, y, r, cor] of [[980, 150, 330, '#26915F'], [60, 1780, 300, '#26915F'], [150, 120, 54, '#F2994A'], [960, 1700, 70, '#FFD66B']]) { c.fillStyle = cor; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); } }
  /** O arquivo fica pronto antes do toque: o iPhone só deixa compartilhar logo depois dele. */
  function envio(tela, botao, nome) {
    let arq = null; tela.toBlob((b) => { arq = b && new File([b], nome, { type: 'image/png' }); }, 'image/png');
    botao.onclick = async () => {
      if (!arq) return A.toast('A imagem ainda está ficando pronta. Toque de novo.', 'warn');
      if (navigator.canShare?.({ files: [arq] })) { try { await navigator.share({ files: [arq] }); } catch (e) { if (e.name !== 'AbortError') A.toast('Não consegui compartilhar. Segure o dedo na imagem para salvar.', 'warn'); } return; }
      const u = URL.createObjectURL(arq), a = document.createElement('a'); a.href = u; a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); A.toast('Imagem salva.', 'ok');
    };
  }

  // ------------------------------------------------------------------ Arte com as vagas
  async function story() {
    const act = A.S.services.filter((s) => s.active && A.staffForAll([s.id]).length);
    if (!act.length) { janela('Arte com as vagas', '<p>Cadastre um serviço e quem faz, em Ajustes, para o app achar as vagas.</p>'); return; }
    const { form, $, viva } = janela('Arte com as vagas', `<label>Serviço<select name="svc">${act.map((s) => `<option value="${s.id}">${A.esc(s.name)}</option>`).join('')}</select></label>
      <label>Frase embaixo<input name="frase" maxlength="44" value="${A.linkOn() ? 'Marque pelo link na bio' : 'Me chame no WhatsApp para marcar'}"></label>
      <canvas id="arte" width="1080" height="1920" role="img" aria-label="Prévia da imagem"></canvas><p class="hint" id="arDica">Procurando vagas…</p>
      <button type="button" class="btn primary block" id="arMandar" disabled>Mandar ou salvar</button>`);
    let dias = [], seq = 0; const tela = $('#arte'), c = tela.getContext('2d');
    const desenha = () => {
      fundo(c); escreve(c, A.S.biz.name, 90, 330, { tam: 58, peso: 700, cor: '#D9EEE2', larg: 760 }); escreve(c, 'Horários livres', 90, 450, { tam: 112 }); escreve(c, act.find((s) => s.id === form.elements.svc.value).name, 90, 530, { tam: 52, peso: 600, cor: '#FFD66B' });
      dias.forEach((d, i) => { const y = 620 + i * 215, rel = A.relDay(d.date), nome = /\d/.test(rel) ? A.WD[new Date(d.date + 'T12:00:00Z').getUTCDay()] : rel; caixa(c, 90, y, 900, 185, 44, '#fff');
        escreve(c, nome[0].toUpperCase() + nome.slice(1), 135, y + 86, { tam: 50, cor: '#12241F', larg: 270 }); escreve(c, `${d.date.slice(8, 10)}/${d.date.slice(5, 7)}`, 135, y + 142, { tam: 40, peso: 600, cor: '#5A6862' });
        d.times.forEach((h, k) => { caixa(c, 420 + k * 184, y + 44, 168, 97, 30, '#D9EEE2'); escreve(c, h, 504 + k * 184, y + 109, { tam: 46, cor: '#0F4A33', alinha: 'center', larg: 150 }); }); });
      escreve(c, form.elements.frase.value.trim(), 540, 1610, { tam: 54, alinha: 'center' }); envio(tela, $('#arMandar'), 'horarios-livres.png');
    };
    const busca = async () => {
      const n = ++seq, s = act.find((x) => x.id === form.elements.svc.value), ids = A.staffForAll([s.id]); $('#arMandar').disabled = true; $('#arDica').textContent = 'Procurando vagas…';
      const l = await A.nextFree({ ids, dur: s.duration_min, durs: A.durMap(s, ids), buf: s.buffer_min || 0, from: A.today(), max: 4 }); if (n !== seq || !viva()) return;
      dias = l; tela.hidden = !l.length; $('#arMandar').disabled = !l.length; $('#arDica').textContent = l.length ? 'As vagas são de agora. Se alguém marcar, faça a arte de novo.' : 'Sem vaga nos próximos 30 dias para este serviço.'; if (l.length) desenha();
    };
    form.elements.svc.onchange = () => busca().catch(A.fatal); form.elements.frase.oninput = () => { if (dias.length) desenha(); }; await document.fonts?.ready; await busca();
  }

  // ------------------------------------------------------------------ Meu mês em números
  const conta = (l, f) => { const m = new Map(); for (const x of l) { const k = f(x); if (k != null && k !== '') m.set(k, (m.get(k) || 0) + 1); } return [...m].sort((a, b) => b[1] - a[1]); };
  const horas = (min) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)}h${min % 60 ? dois(min % 60) : ''}`), plural = (n, s, p) => `${n} ${n === 1 ? s : p}`;
  /** Tudo que as telas mostram sai daqui. l = atendidos do mês. */
  function resumo(l) {
    const min = l.reduce((n, b) => n + Math.round((new Date(b.ends_at) - new Date(b.starts_at)) / 6e4), 0), p = l.map((b) => A.partsOf(b.starts_at));
    return { n: l.length, pessoas: new Set(l.map((b) => b.client_id || b.client_name)).size, min, dia: conta(p, (x) => x.date)[0], semana: conta(p, (x) => new Date(x.date + 'T12:00:00Z').getUTCDay())[0], hora: conta(p, (x) => x.time.slice(0, 2))[0], svc: conta(l, (b) => A.bkSvc(b))[0] };
  }
  async function mes(ym = A.ymOf(A.today())) {
    const { form, $, viva } = janela('Meu mês em números', `<div class="cx-mes"><button type="button" class="btn small" data-ym="${A.ymAdd(ym, -1)}" aria-label="Mês anterior">‹</button><b>${A.esc(A.monthName(ym))}</b><button type="button" class="btn small" data-ym="${A.ymAdd(ym, 1)}" aria-label="Próximo mês" ${ym >= A.ymOf(A.today()) ? 'disabled' : ''}>›</button></div><div id="mesBox"><p class="hint">Contando…</p></div>`);
    A.$$('[data-ym]', form).forEach((b) => { b.onclick = () => mes(b.dataset.ym).catch(A.fatal); });
    const l = await A.atendidos(ym); if (!viva()) return; const r = resumo(l);
    if (!r.n) { $('#mesBox').innerHTML = '<p>Nenhum atendimento neste mês.</p>'; return; }
    const linhas = [['Atendimentos', String(r.n), plural(r.pessoas, 'cliente diferente', 'clientes diferentes')], ['Tempo atendendo', horas(r.min), `média de ${horas(Math.round(r.min / r.n))} cada`], ['Dia mais cheio', `${r.dia[0].slice(8, 10)}/${r.dia[0].slice(5, 7)}`, plural(r.dia[1], 'atendimento', 'atendimentos')], ['Dia da semana', A.WD[r.semana[0]], plural(r.semana[1], 'atendimento', 'atendimentos')], ['Hora mais pedida', `${Number(r.hora[0])}h`, plural(r.hora[1], 'atendimento', 'atendimentos')], ...(r.svc ? [['Mais pedido', r.svc[0], plural(r.svc[1], 'vez', 'vezes')]] : [])];
    $('#mesBox').innerHTML = `<dl class="cx-num">${linhas.map(([a, b, d]) => `<div><dt>${a}</dt><dd>${A.esc(b)}</dd><small>${A.esc(d)}</small></div>`).join('')}</dl><canvas id="arte" width="1080" height="1920" hidden></canvas><button type="button" class="btn block" id="mesMandar">Mandar como imagem</button><p class="hint">A imagem não mostra dinheiro nem nome de cliente.</p>`;
    await document.fonts?.ready; if (!viva()) return; const t = $('#arte'), c = t.getContext('2d'), m = A.monthName(ym); fundo(c);
    escreve(c, A.S.biz.name, 90, 330, { tam: 58, peso: 700, cor: '#D9EEE2', larg: 760 }); escreve(c, m[0].toUpperCase() + m.slice(1), 90, 450, { tam: 104, larg: 880 });
    linhas.forEach(([a, b, d], i) => { const x = 90 + (i % 2) * 460, y = 560 + Math.floor(i / 2) * 330; caixa(c, x, y, 440, 300, 44, '#fff'); escreve(c, a, x + 38, y + 70, { tam: 36, peso: 600, cor: '#5A6862', larg: 364 }); escreve(c, b, x + 38, y + 170, { tam: 82, min: 40, cor: '#12241F', larg: 364 }); escreve(c, d, x + 38, y + 240, { tam: 34, min: 24, peso: 600, cor: '#1A6B4B', larg: 364 }); });
    envio(t, $('#mesMandar'), `meu-mes-${ym}.png`);
  }

  // ------------------------------------------------------------------ Quanto rende a hora
  /** [{ nome, n, min, c, hora }], do que rende mais para o que rende menos. Sem preço não entra: não dá para dividir. */
  function rende(l) {
    const m = new Map(); for (const b of l) { const c = A.charged(b), min = Math.round((new Date(b.ends_at) - new Date(b.starts_at)) / 6e4), k = A.bkSvc(b) || 'Sem serviço'; if (!(c > 0) || !(min > 0)) continue; const x = m.get(k) || { nome: k, n: 0, min: 0, c: 0 }; x.n++; x.min += min; x.c += c; m.set(k, x); }
    return [...m.values()].map((x) => ({ ...x, hora: Math.round((x.c / x.min) * 60) })).sort((a, b) => b.hora - a.hora);
  }
  async function hora() {
    const { $, viva } = janela('Quanto rende a hora', '<div id="hrBox"><p class="hint">Contando os últimos 3 meses…</p></div>'), ym = A.ymOf(A.today());
    const l = rende((await Promise.all([0, -1, -2].map((n) => A.atendidos(A.ymAdd(ym, n))))).flat()); if (!viva()) return;
    if (!l.length) { $('#hrBox').innerHTML = '<p>Ainda não tem atendimento com preço nos últimos 3 meses.</p>'; return; }
    const c = l.reduce((n, x) => n + x.c, 0), min = l.reduce((n, x) => n + x.min, 0), R = (x) => A.esc(A.money(Math.round(x / 100) * 100));
    $('#hrBox').innerHTML = `<p class="cx-gr"><b>${R((c / min) * 60)}</b> por hora de atendimento</p>${l.slice(0, 12).map((x) => `<div class="cx-hr"><span><b>${A.esc(x.nome)}</b><small>${plural(x.n, 'vez', 'vezes')}, ${horas(Math.round(x.min / x.n))} em média</small></span><strong>${R(x.hora)}</strong><i style="width:${Math.max(4, Math.round((x.hora / l[0].hora) * 100))}%"></i></div>`).join('')}
      <p class="hint">Conta os últimos 3 meses, pelo tempo marcado na agenda. Não desconta produto, aluguel nem comissão.</p>`;
  }

  // ------------------------------------------------------------------ Roleta da equipe
  const COR = ['#1F7A57', '#F2994A', '#2B5C8F', '#C2417A', '#FFD66B', '#6A3F94', '#1E9C8F', '#E5484D'];
  function roleta() {
    const salvo = le('roleta', null), nomes = salvo?.nomes?.length ? salvo.nomes : A.S.staff.filter((p) => p.active).map((p) => A.firstName(p.name) || p.name);
    const { form, $, viva } = janela('Roleta da equipe', `<label>A pergunta<input name="perg" maxlength="50" value="${A.esc(salvo?.perg || 'Quem faz o café?')}"></label>
      <label>Quem entra (separe com vírgula)<input name="nomes" maxlength="160" value="${A.esc(nomes.join(', '))}"></label>
      <div class="cx-rol"><i></i><canvas id="roda" width="560" height="560" role="img" aria-label="Roleta"></canvas></div><p class="cx-res" id="rolRes" aria-live="polite"></p><button type="button" class="btn primary block" id="girar">Girar</button>`);
    const roda = $('#roda'), c = roda.getContext('2d'); let giro = 0, girando = false;
    const lista = () => [...new Set(form.elements.nomes.value.split(',').map((x) => x.trim()).filter(Boolean))].slice(0, 8);
    const desenha = () => { const l = lista(), a = (2 * Math.PI) / (l.length || 1); c.clearRect(0, 0, 560, 560); (l.length ? l : ['']).forEach((n, i) => { c.fillStyle = COR[i % 8]; c.beginPath(); c.moveTo(280, 280); c.arc(280, 280, 276, i * a - Math.PI / 2, (i + 1) * a - Math.PI / 2); c.fill();
      c.save(); c.translate(280, 280); c.rotate((i + 0.5) * a - Math.PI / 2); escreve(c, n, 250, 12, { tam: 38, min: 20, larg: 180, alinha: 'right', cor: [1, 4].includes(i % 8) ? '#12241F' : '#fff' }); c.restore(); }); $('#girar').disabled = girando || l.length < 2; if (!girando) $('#rolRes').textContent = l.length < 2 ? 'Ponha pelo menos dois nomes.' : ''; };
    form.elements.nomes.oninput = desenha; form.addEventListener('submit', (e) => e.preventDefault());
    $('#girar').onclick = () => {
      const l = lista(), k = um(l.length), a = 360 / l.length, tempo = calmo() ? 0 : 3600; girando = true; form.elements.nomes.disabled = true; desenha(); $('#rolRes').textContent = ''; guarda('roleta', { perg: form.elements.perg.value.trim(), nomes: l });
      const alvo = 360 - (k + 0.15 + um(70) / 100) * a; giro += (calmo() ? 0 : 1800) + ((alvo - (giro % 360)) + 360) % 360; roda.style.transition = `transform ${tempo}ms cubic-bezier(.12,.7,.1,1)`; roda.style.transform = `rotate(${giro}deg)`;
      setTimeout(() => { girando = false; if (!viva()) return; form.elements.nomes.disabled = false; $('#girar').disabled = false; $('#rolRes').textContent = l[k]; A.chime(); confete(50); }, tempo + 80);
    };
    desenha();
  }

  // ------------------------------------------------------------------ Biscoito da sorte
  const SORTE = ['Hoje alguém vai pedir “só uma aparadinha” e sair com outro corte.', 'O cliente que diz “tanto faz” sabe muito bem o que quer.', 'Um café quente do começo ao fim. Hoje pode ser o dia.', 'A tesoura que você procura está na sua outra mão.', 'Vem aí uma pessoa pontual. Receba com carinho.', 'Você vai ouvir uma fofoca boa antes das 16h.', 'Quem marcou para amanhã vai perguntar se é hoje.', 'Seu próximo cliente traz uma foto de referência. Com filtro.', 'Alguém vai elogiar o seu trabalho e esquecer o guarda-chuva.', 'A maquininha vai funcionar de primeira. Aproveite.', 'Sente cinco minutos. A agenda não foge.', 'O “já estou chegando” de hoje está saindo do banho.', 'Um sumido vai lembrar de você esta semana.', 'Hoje o Wi-Fi vai ser assunto. De novo.', 'Beba água. Isso não é sorte, é lembrete.', 'A música da rádio vai grudar em você até domingo.', 'Alguém vai dizer “nossa, que rapidez”. Aceite.', 'Seu almoço vai durar mais do que 11 minutos.', 'Vai sobrar um tempinho. Use para não fazer nada.', 'O troco vai dar certo de primeira.', 'Uma criança vai fazer a pergunta mais sincera do dia.', 'Você vai achar uma presilha em um lugar inexplicável.', 'O cliente das 18h59 existe. Seja forte.', 'Hoje ninguém vai perguntar se você faz fiado.', 'Seu pé merece cadeira. Dê uma a ele.', 'Alguém vai voltar só porque gostou da conversa.', 'A cadeira que range não vai ranger hoje.', 'Um áudio de 3 minutos está a caminho. Coragem.', 'Você já resolveu coisa pior numa sexta às 17h.', 'Amanhã o dia começa com uma boa notícia. Hoje, com boleto.', 'O espelho concorda: você está mandando bem.'];
  const daSorte = (d) => SORTE[Math.floor(Date.parse(d + 'T12:00:00Z') / 864e5) % SORTE.length];
  function biscoito() {
    const hoje = A.today(), aberto = A.store.get('biscoito') === hoje;
    const { $ } = janela('Biscoito da sorte', `<div class="cx-bis ${aberto ? 'aberto' : ''}" id="bis"><svg viewBox="0 0 220 130" aria-hidden="true"><g class="e"><path d="M110 22C60 18 18 46 16 84c-1 22 24 28 40 12 12 16 34 18 54 8z" fill="#E9B665"/><path d="M110 22C74 24 44 44 36 70" stroke="#F7D79B" stroke-width="7" fill="none" stroke-linecap="round"/></g><g class="d"><path d="M110 22c50-4 92 24 94 62 1 22-24 28-40 12-12 16-34 18-54 8z" fill="#DDA24E"/></g></svg><p id="bisTxt" aria-live="polite">${aberto ? A.esc(daSorte(hoje)) : ''}</p></div>
      <button type="button" class="btn primary block" id="bisGo" ${aberto ? 'hidden' : ''}>Quebrar o biscoito</button><p class="hint center" id="bisDica" ${aberto ? '' : 'hidden'}>Amanhã tem outro.</p>`);
    $('#bisGo').onclick = () => { A.store.set('biscoito', hoje); $('#bis').classList.add('aberto'); $('#bisTxt').textContent = daSorte(hoje); $('#bisGo').hidden = true; $('#bisDica').hidden = false; A.chime(); };
  }

  // ------------------------------------------------------------------ Encaixe!
  function jogo() {
    const rec = () => Number(A.store.get('encaixe.recorde')) || 0, H = Array.from({ length: 12 }, (_, i) => `${dois(8 + i)}:00`);
    const { form, $, viva } = janela('Encaixe!', `<p>Toque na vaga verde antes que ela suma. Na vermelha, não: é o seu almoço.</p><div class="cx-pl"><span>Pontos <b id="jgP">0</b></span><span>Tempo <b id="jgT">30</b></span><span>Recorde <b id="jgR">${rec()}</b></span></div>
      <div class="cx-jg">${H.map((h) => `<button type="button" data-h disabled>${h}</button>`).join('')}</div><p class="cx-res" id="jgRes" aria-live="polite"></p><button type="button" class="btn primary block" id="jgGo">Começar</button>`);
    const q = A.$$('[data-h]', form); let p = 0, fim = 0, aceso = null, ult = -1;
    const apaga = () => { if (aceso) { aceso.className = ''; aceso = null; } };
    const toca = (b) => { if (!fim) return; if (b === aceso) { p = Math.max(0, p + (b.className === 'jg-no' ? -2 : 1)); apaga(); $('#jgP').textContent = p; } };
    q.forEach((b) => { b.onpointerdown = () => toca(b); b.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toca(b); } }; });
    const acaba = () => { fim = 0; apaga(); q.forEach((b) => { b.disabled = true; }); const novo = p > rec(); if (novo) A.store.set('encaixe.recorde', String(p)); $('#jgR').textContent = rec(); $('#jgT').textContent = '0'; $('#jgRes').textContent = novo ? `${p} encaixes. Recorde novo!` : p > 20 ? `${p} encaixes. Agenda cheia!` : plural(p, 'encaixe', 'encaixes') + '.'; $('#jgGo').hidden = false; $('#jgGo').textContent = 'Jogar de novo'; if (novo) confete(70); };
    const passo = () => { if (!viva()) { fim = 0; return; } const falta = fim - Date.now(); if (falta <= 0) return acaba(); apaga(); let k; do k = um(12); while (k === ult); ult = k; aceso = q[k]; aceso.className = um(5) === 0 ? 'jg-no' : 'jg-ok'; setTimeout(passo, 480 + Math.round((falta / 30000) * 520)); };
    const conta = () => { if (!fim || !viva()) return; $('#jgT').textContent = Math.max(0, Math.ceil((fim - Date.now()) / 1000)); setTimeout(conta, 250); };
    $('#jgGo').onclick = () => { p = 0; fim = Date.now() + 30000; $('#jgP').textContent = '0'; $('#jgRes').textContent = ''; $('#jgGo').hidden = true; q.forEach((b) => { b.disabled = false; }); passo(); conta(); };
  }

  // ------------------------------------------------------------------ Confete
  /** Chuva por cima de tudo, inclusive da janela aberta. Quem pediu menos movimento no celular não vê. figuras = emojis no lugar dos papeizinhos. */
  function confete(n = 110, figuras = null) {
    if (calmo() || document.getElementById('confete')) return; const t = document.createElement('canvas'), L = innerWidth, H = innerHeight, k = Math.min(2, devicePixelRatio || 1); t.id = 'confete'; t.setAttribute('aria-hidden', 'true'); t.width = L * k; t.height = H * k; document.body.append(t); if (t.showPopover) { t.popover = 'manual'; t.showPopover(); }
    const c = t.getContext('2d'), P = Array.from({ length: n }, (_, i) => ({ x: Math.random() * L, y: -20 - Math.random() * H * 0.6, v: 2.4 + Math.random() * 3, o: Math.random() * 7, g: Math.random() * 7, r: 0.04 + Math.random() * 0.12, s: 6 + Math.random() * 6, cor: COR[i % 8], f: figuras?.[i % figuras.length] })), ini = performance.now(); let antes = ini;
    const q = (agora) => { const d = Math.min(3, (agora - antes) / 16.7); antes = agora; c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, L, H); let vivo = false; for (const p of P) { p.y += p.v * d; p.g += p.r * d; if (p.y > H + 30) continue; vivo = true; c.save(); c.translate(p.x + Math.sin(p.g + p.o) * 14, p.y); c.rotate(p.g); if (p.f) { c.font = '26px sans-serif'; c.fillText(p.f, -13, 9); } else { c.fillStyle = p.cor; c.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * 0.66); } c.restore(); } if (vivo && agora - ini < 6000) requestAnimationFrame(q); else t.remove(); };
    requestAnimationFrame(q); setTimeout(() => t.remove(), 7000);
  }
  return { abre, relogios, festa: () => confete(140), tesouras: () => confete(60, ['✂️', '💅', '💈', '✨', '💇']), resumo: (api, l) => { A = api; return resumo(l); }, rende: (api, l) => { A = api; return rende(l); }, daSorte, SORTE };
})();
