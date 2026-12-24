/* Entre — QR code do link de agendamento (23/12/2026). Só carrega quando o dono pede. Sem biblioteca de fora e sem mandar o link para site nenhum.
   entreQR(texto) devolve a grade de quadradinhos (true = escuro). Correção de erro M: aguenta uns 15% do papel sujo ou riscado. */
(() => {
  'use strict';
  const ECC = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26], BLOCOS = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5]; // tabelas da norma para o nível M, versões 1 a 10
  const brutos = (v) => { let r = (16 * v + 128) * v + 64; if (v >= 2) { const n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v >= 7) r -= 36; } return r; };
  const dados = (v) => Math.floor(brutos(v) / 8) - ECC[v] * BLOCOS[v];
  const mul = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((y >>> i) & 1) * x; } return z; };
  function divisor(grau) {
    const r = new Array(grau - 1).fill(0).concat(1); let raiz = 1;
    for (let i = 0; i < grau; i++) { for (let j = 0; j < grau; j++) { r[j] = mul(r[j], raiz); if (j + 1 < grau) r[j] ^= r[j + 1]; } raiz = mul(raiz, 2); }
    return r;
  }
  function resto(d, div) { const r = div.map(() => 0); for (const b of d) { const f = b ^ r.shift(); r.push(0); div.forEach((c, i) => { r[i] ^= mul(c, f); }); } return r; }
  const alinhar = (v) => { if (v === 1) return []; const n = Math.floor(v / 7) + 2, passo = Math.ceil((v * 4 + 4) / (n * 2 - 2)) * 2, r = [6]; for (let p = v * 4 + 10; r.length < n; p -= passo) r.splice(1, 0, p); return r; };

  window.entreQR = (texto) => {
    const bytes = [...new TextEncoder().encode(texto)]; let v = 1;
    while (v <= 10 && 4 + (v < 10 ? 8 : 16) + bytes.length * 8 > dados(v) * 8) v++;
    if (v > 10) throw new Error('Link comprido demais para o QR code.');
    const bits = [], poe = (x, n) => { for (let i = n - 1; i >= 0; i--) bits.push((x >>> i) & 1); }, cabe = dados(v) * 8;
    poe(4, 4); poe(bytes.length, v < 10 ? 8 : 16); bytes.forEach((b) => poe(b, 8)); poe(0, Math.min(4, cabe - bits.length)); poe(0, (8 - (bits.length % 8)) % 8);
    for (let p = 0xec; bits.length < cabe; p ^= 0xec ^ 0x11) poe(p, 8);
    const cw = Array.from({ length: bits.length / 8 }, (_, i) => bits.slice(i * 8, i * 8 + 8).reduce((a, b) => (a << 1) | b, 0));
    // divide em blocos, calcula a correção de cada um e intercala
    const nb = BLOCOS[v], ec = ECC[v], total = Math.floor(brutos(v) / 8), curtos = nb - (total % nb), tam = Math.floor(total / nb), div = divisor(ec), bl = [];
    for (let i = 0, k = 0; i < nb; i++) { const d = cw.slice(k, k + tam - ec + (i < curtos ? 0 : 1)); k += d.length; const e = resto(d, div); if (i < curtos) d.push(null); bl.push(d.concat(e)); }
    const seq = []; for (let i = 0; i < bl[0].length; i++) for (const b of bl) if (b[i] !== null) seq.push(b[i]);

    const n = v * 4 + 17, m = Array.from({ length: n }, () => new Array(n).fill(false)), fixo = Array.from({ length: n }, () => new Array(n).fill(false));
    const f = (x, y, on) => { m[y][x] = on; fixo[y][x] = true; };
    for (let i = 0; i < n; i++) { f(6, i, i % 2 === 0); f(i, 6, i % 2 === 0); }
    for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)), x = cx + dx, y = cy + dy; if (x >= 0 && x < n && y >= 0 && y < n) f(x, y, d !== 2 && d !== 4); }
    const al = alinhar(v), u = al.length - 1;
    al.forEach((x, i) => al.forEach((y, j) => { if ((i === 0 && j === 0) || (i === 0 && j === u) || (i === u && j === 0)) return; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) f(x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1); }));
    const formato = (mask) => { // nível M = 0
      let r = mask; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537); const b = ((mask << 10) | r) ^ 0x5412, bit = (i) => ((b >>> i) & 1) !== 0;
      for (let i = 0; i <= 5; i++) f(8, i, bit(i)); f(8, 7, bit(6)); f(8, 8, bit(7)); f(7, 8, bit(8)); for (let i = 9; i < 15; i++) f(14 - i, 8, bit(i));
      for (let i = 0; i < 8; i++) f(n - 1 - i, 8, bit(i)); for (let i = 8; i < 15; i++) f(8, n - 15 + i, bit(i)); f(8, n - 8, true);
    };
    formato(0);
    if (v >= 7) { let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25); const b = (v << 12) | r; for (let i = 0; i < 18; i++) { const on = ((b >>> i) & 1) !== 0, a = n - 11 + (i % 3), c = Math.floor(i / 3); f(a, c, on); f(c, a, on); } }
    let k = 0;
    for (let dir = n - 1; dir >= 1; dir -= 2) { if (dir === 6) dir = 5; for (let w = 0; w < n; w++) for (let j = 0; j < 2; j++) { const x = dir - j, y = ((dir + 1) & 2) === 0 ? n - 1 - w : w; if (!fixo[y][x] && k < seq.length * 8) { m[y][x] = ((seq[k >>> 3] >>> (7 - (k & 7))) & 1) !== 0; k++; } } }
    // das 8 máscaras da norma, fica a que tem menos manchas
    const M = [(x, y) => (x + y) % 2, (x, y) => y % 2, (x) => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2, (x, y) => ((x * y) % 2) + ((x * y) % 3), (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2];
    const troca = (i) => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!fixo[y][x] && M[i](x, y) === 0) m[y][x] = !m[y][x]; };
    const nota = () => {
      let p = 0, escuros = 0; const linhas = [...m, ...m.map((_, x) => m.map((l) => l[x]))];
      for (const l of linhas) { let s = 0; l.forEach((c, i) => { s = i && c === l[i - 1] ? s + 1 : 1; if (s === 5) p += 3; else if (s > 5) p++; }); const t = l.map((c) => (c ? 1 : 0)).join(''); for (const a of ['10111010000', '00001011101']) for (let i = t.indexOf(a); i >= 0; i = t.indexOf(a, i + 1)) p += 40; }
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { if (m[y][x]) escuros++; if (x && y && m[y][x] === m[y][x - 1] && m[y][x] === m[y - 1][x] && m[y][x] === m[y - 1][x - 1]) p += 3; }
      return p + Math.floor(Math.abs((escuros * 20) / (n * n) - 10)) * 10;
    };
    let melhor = 0, menor = Infinity; for (let i = 0; i < 8; i++) { troca(i); formato(i); const p = nota(); if (p < menor) { menor = p; melhor = i; } troca(i); }
    troca(melhor); formato(melhor);
    return m;
  };

  /** Desenha o cartaz: nome do negócio, código e endereço. Cabe numa folha A4 ou A5. Fundo branco para não gastar tinta. */
  window.entrePoster = (canvas, { nome, url, com = '' }) => {
    const W = 1240, H = 1754, c = canvas.getContext('2d'), F = '"Inter", system-ui, -apple-system, "Segoe UI", sans-serif'; canvas.width = W; canvas.height = H;
    const cabe = (t, peso, px, larg) => { do { c.font = `${peso} ${px}px ${F}`; px -= 2; } while (px > 20 && c.measureText(t).width > larg); };
    const caixa = (x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); c.fill(); };
    c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); c.fillStyle = '#1F7A57'; c.fillRect(0, 0, W, 370); c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    c.fillStyle = '#fff'; cabe(nome, 800, 96, W - 160); c.fillText(nome, W / 2, 195);
    const frase = com ? `Marque seu horário com ${com}` : 'Marque seu horário pelo celular'; cabe(frase, 600, 58, W - 160); c.fillText(frase, W / 2, 295);
    c.fillStyle = '#1F7A57'; caixa(144, 434, 952, 952, 54); c.fillStyle = '#fff'; caixa(154, 444, 932, 932, 46);
    const q = window.entreQR(url), lado = Math.floor(932 / (q.length + 8)), x0 = Math.round((W - lado * q.length) / 2), y0 = 440 + Math.round((940 - lado * q.length) / 2);
    c.fillStyle = '#000'; q.forEach((l, y) => l.forEach((on, x) => { if (on) c.fillRect(x0 + x * lado, y0 + y * lado, lado, lado); }));
    c.fillStyle = '#12241F'; c.font = `700 52px ${F}`; c.fillText('Aponte a câmera para o código', W / 2, 1490);
    c.font = `500 40px ${F}`; c.fillText('ou digite no navegador:', W / 2, 1570); const curto = url.replace(/^https?:\/\//, ''); cabe(curto, 700, 44, W - 140); c.fillText(curto, W / 2, 1635);
  };

  /** Cartão do vale-presente: valor grande, de, para e o código. */
  window.entreVale = (canvas, { nome, valor, de = '', para = '', codigo, ate = '' }) => {
    const W = 1200, H = 750, c = canvas.getContext('2d'), F = '"Inter", system-ui, -apple-system, "Segoe UI", sans-serif'; canvas.width = W; canvas.height = H;
    const cabe = (t, peso, px, larg) => { do { c.font = `${peso} ${px}px ${F}`; px -= 2; } while (px > 20 && c.measureText(t).width > larg); }, escreve = (t, x, y, peso, px, cor, larg = W - 160) => { c.fillStyle = cor; cabe(t, peso, px, larg); c.fillText(t, x, y); };
    c.fillStyle = '#1F7A57'; c.fillRect(0, 0, W, H); for (const [x, y, r, cor] of [[1090, 90, 210, '#26915F'], [70, 700, 170, '#26915F'], [1100, 560, 60, '#F2994A'], [160, 90, 22, '#FFD66B']]) { c.fillStyle = cor; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
    c.textAlign = 'center'; escreve(nome, W / 2, 130, 700, 54, '#fff'); escreve('Vale-presente', W / 2, 210, 600, 46, '#D9EEE2'); escreve(valor, W / 2, 380, 800, 170, '#fff');
    const quem = [para && `Para ${para}`, de && `de ${de}`].filter(Boolean).join(', '); if (quem) escreve(quem[0].toUpperCase() + quem.slice(1), W / 2, 460, 600, 42, '#fff');
    c.fillStyle = '#fff'; c.fillRect(W / 2 - 260, 510, 520, 120); c.fillStyle = '#12241F'; c.font = `800 72px ui-monospace, Menlo, Consolas, monospace`; c.fillText(codigo.split('').join(' '), W / 2, 594, 480);
    escreve(ate ? `Diga este código no atendimento. Vale até ${ate}.` : 'Diga este código no atendimento.', W / 2, 690, 500, 34, '#D9EEE2');
  };
})();
