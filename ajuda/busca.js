// Busca da ajuda: filtra os assuntos enquanto a pessoa escreve. Sem JavaScript, a lista inteira continua na tela.
(() => {
const form = document.querySelector('.busca'), campo = form.querySelector('input'), achou = form.querySelector('#achou');
const limpa = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const itens = [...document.querySelectorAll('.assuntos li')].map((li) => ({ li, texto: limpa(li.textContent + ' ' + li.dataset.busca) }));
const pequenas = new Set('o a os as de do da dos das um uma meu minha meus minhas seu sua como que para pra no na nos nas em e eu quero nao com por se ela ele esta foi tem'.split(' '));
function procura() {
  // "senhas" acha "senha", e "comissões" acha "comissão": compara sem o fim do plural
  const palavras = limpa(campo.value).split(/[^a-z0-9]+/).filter((p) => p && !pequenas.has(p)).map((p) => (p.length > 3 ? p.replace(/(oes|aes|ao|s)$/, '') : p));
  const pontos = itens.map(({ texto }) => palavras.filter((p) => texto.includes(p)).length), maior = Math.max(...pontos), vale = palavras.length && maior;
  // Mostra quem tem todas as palavras. Se ninguém tem, mostra quem tem mais delas: a pessoa escreve a pergunta inteira
  itens.forEach(({ li }, i) => { li.hidden = !!palavras.length && !(vale && pontos[i] === maior); });
  document.querySelectorAll('.assuntos section').forEach((s) => { s.hidden = !s.querySelector('li:not([hidden])'); });
  const n = pontos.filter((p) => p === maior).length;
  achou.textContent = !palavras.length ? '' : !vale ? 'Não achei. Tente uma palavra só, como “preço” ou “feriado”.' : maior < palavras.length ? (n === 1 ? 'O assunto mais parecido:' : 'Os assuntos mais parecidos:') : n === 1 ? '1 assunto' : `${n} assuntos`;
}
campo.addEventListener('input', procura);
form.addEventListener('submit', (e) => { e.preventDefault(); document.querySelector('.assuntos li:not([hidden]) a')?.focus(); });
form.hidden = false;
if (campo.value) procura(); // voltou da página de um assunto com o texto ainda no campo
})();
