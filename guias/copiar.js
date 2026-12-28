// Botão "Copiar" em cada mensagem pronta. Sem JavaScript, dá para selecionar o texto normalmente.
document.querySelectorAll('.modelo').forEach((m) => {
  const b = document.createElement('button'), texto = m.querySelector('p');
  b.type = 'button'; b.textContent = 'Copiar'; b.setAttribute('aria-live', 'polite');
  let volta;
  b.onclick = async () => {
    clearTimeout(volta);
    try { await navigator.clipboard.writeText(texto.innerText.trim()); b.textContent = 'Copiado'; } catch {
      // Navegador que não deixa copiar: seleciona o texto para a pessoa copiar segurando
      const s = getSelection(); s.removeAllRanges(); const r = document.createRange(); r.selectNodeContents(texto); s.addRange(r); b.textContent = 'Selecionado';
    }
    volta = setTimeout(() => { b.textContent = 'Copiar'; }, 2500);
  };
  m.append(b);
});
