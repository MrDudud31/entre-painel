/* Demonstração com a cara do ramo (25/12): demo/?ramo=barbearia, manicure, pet-shop, estetica, sobrancelha-e-cilios, clinica, massagem, podologia ou tatuagem (os quatro últimos em 01/01).
   Sem ?ramo, ou com um que não existe, não faz nada: abre o Studio Bela de sempre.
   Aqui ficam os dados; quem troca nome, equipe, serviços e horários é o personalizar.js, que roda logo depois.
   Tudo inventado: nomes, preços e conversas. Sem sinal por Pix e sem áudio, que ainda não podem ser anunciados. */
(() => {
  'use strict';
  const H = 3600e3, D = 24 * H;
  const MULHERES = ['Mariana Alves', 'Júlia Ramos', 'Paula Souza', 'Renata Dias', 'Larissa Melo', 'Fernanda Rocha', 'Camila Santos', 'Patrícia Nunes', 'Beatriz Lopes', 'Juliana Prado', 'Sofia Martins', 'Joana Lima', 'Luana Freitas', 'Rafaela Costa', 'Débora Lima', 'Vanessa Torres', 'Cristina Alves'];
  const HOMENS = ['Marcelo Alves', 'João Ramos', 'Paulo Souza', 'Renato Dias', 'Leandro Melo', 'Fernando Rocha', 'Caique Santos', 'Patrick Nunes', 'Bruno Lopes', 'Juliano Prado', 'Samuel Martins', 'Jonas Lima', 'Luan Freitas', 'Rafael Costa', 'Diego Lima', 'Vinícius Torres', 'Cristiano Alves'];
  // conversas: a 1ª é a do pedido que está no Início; a 2ª espera o dono. c = cliente (posição na lista). quem: 'c' cliente, 's' secretária.
  const RAMOS = {
    barbearia: {
      perfil: { slug: 'navalha-mansa', nome: 'Barbearia Navalha Mansa', dona: 'Caio', dona_art: 'o', tipo: 'barbearia', endereco: 'Rua das Palmeiras, 120 · São Paulo',
        equipe: [{ nome: 'Caio', art: 'o' }, { nome: 'Rafa', art: 'o' }, { nome: 'Dudu', art: 'o' }],
        servicos: [
          { nome: 'Corte', preco: 50, min: 30, retorno: 21 }, { nome: 'Barba', preco: 40, min: 30, retorno: 14 }, { nome: 'Corte + barba', preco: 80, min: 60, retorno: 21 },
          { nome: 'Pezinho', preco: 20, min: 15, retorno: 14 }, { nome: 'Sobrancelha', preco: 20, min: 15, retorno: 21, quem: ['Rafa', 'Dudu'] }, { nome: 'Platinado', preco: 160, min: 120, retorno: 45, quem: ['Dudu'] }],
        destaque: { servico: 'Corte + barba', com: 'Rafa', hora: 14 } },
      clientes: HOMENS, espera: 'Tiago Reis', gasto: 'Lâminas e toalhas', notas: { 0: 'Prefere o Rafa. Máquina 2 dos lados.', 5: 'Barba com toalha quente.' }, tom: 'direta, educada e de poucas palavras',
      conversas: [
        ['Opa, tem horário amanhã à tarde pra corte e barba?', 'Opa, Marcelo! Navalha Mansa aqui. Amanhã tenho 14h com o Rafa. Pode ser?', 'Pode', 'Anotei: Corte + barba amanhã às 14h com o Rafa, R$ 80. O Caio confirma em breve 👊'],
        [5, 'Fala! Vou casar em março. Dá pra fechar a barbearia de manhã pros padrinhos?', 'Essa eu deixo com o Caio, que já foi avisado. Ele te responde por aqui em breve!'],
        [9, 'Quanto tá o corte?', 'Corte sai R$ 50 e leva 30 minutos. Quer que eu veja um horário?', 'Mais tarde te chamo, valeu'],
        [12, 'Abre domingo?', 'Abre sim, das 9h às 19h. Quer marcar?', 'Show, vou ver com meu irmão e já falo']] },
    manicure: {
      perfil: { slug: 'unha-e-prosa', nome: 'Ateliê Unha e Prosa', dona: 'Solange', dona_art: 'a', tipo: 'manicure', endereco: 'Rua das Palmeiras, 120 · São Paulo',
        equipe: [{ nome: 'Solange', art: 'a' }, { nome: 'Nanda', art: 'a' }, { nome: 'Kátia', art: 'a' }],
        servicos: [
          { nome: 'Mão', preco: 35, min: 45, retorno: 14 }, { nome: 'Pé', preco: 40, min: 45, retorno: 21 }, { nome: 'Pé e mão', preco: 70, min: 90, retorno: 14 },
          { nome: 'Esmaltação em gel', preco: 80, min: 60, retorno: 21 }, { nome: 'Manutenção de alongamento', preco: 110, min: 90, retorno: 21, quem: ['Nanda', 'Solange'] }, { nome: 'Alongamento em gel', preco: 170, min: 120, retorno: 21, quem: ['Nanda', 'Solange'] }],
        destaque: { servico: 'Manutenção de alongamento', com: 'Nanda', hora: 14 } },
      clientes: MULHERES, espera: 'Tatiane Reis', gasto: 'Esmaltes e acetona', notas: { 0: 'Prefere a Nanda. Alergia a acetona.', 5: 'Gosta de formato amendoado.' }, tom: 'acolhedora, animada e objetiva',
      conversas: [
        ['Oi! Tem horário amanhã à tarde pra manutenção do alongamento?', 'Oi, Mariana! Unha e Prosa aqui. Amanhã tenho 14h com a Nanda. Pode ser?', 'Pode sim!', 'Anotei: Manutenção de alongamento amanhã às 14h com a Nanda, R$ 110. A Solange confirma em breve 💅'],
        [5, 'Quebrou uma unha do gel que fiz semana passada. Vocês consertam?', 'Essa eu deixo com a Solange, que já foi avisada. Ela te responde por aqui em breve!'],
        [9, 'Quanto é pé e mão?', 'Pé e mão sai R$ 70 e leva 1h30. Quer que eu veja um horário?', 'Quero sim, mas só na outra semana. Te chamo!'],
        [12, 'Vocês abrem domingo?', 'Abrimos sim, das 9h às 19h. Quer marcar?', 'Vou ver com a minha mãe e já falo']] },
    'pet-shop': {
      perfil: { slug: 'focinho-de-nuvem', nome: 'Focinho de Nuvem Pet', dona: 'Rose', dona_art: 'a', tipo: 'pet', endereco: 'Rua das Palmeiras, 120 · São Paulo',
        equipe: [{ nome: 'Rose', art: 'a' }, { nome: 'Téo', art: 'o' }, { nome: 'Lia', art: 'a' }],
        servicos: [
          { nome: 'Banho porte pequeno', preco: 60, min: 60, retorno: 15 }, { nome: 'Banho porte grande', preco: 95, min: 90, retorno: 15 }, { nome: 'Banho e tosa', preco: 110, min: 90, retorno: 30 },
          { nome: 'Tosa higiênica', preco: 45, min: 30, retorno: 30 }, { nome: 'Corte de unhas', preco: 20, min: 15, retorno: 30 }, { nome: 'Hidratação do pelo', preco: 50, min: 30, retorno: 30 }],
        destaque: { servico: 'Banho e tosa', com: 'Téo', hora: 14 } },
      clientes: MULHERES, espera: 'Tatiane Reis', gasto: 'Xampu e laços', tom: 'carinhosa e objetiva',
      notas: { 0: 'Thor, shih-tzu. Tem medo do secador.', 1: 'Mel, golden.', 2: 'Pipoca, vira-lata pequena.', 3: 'Bento, poodle.', 4: 'Nina, lhasa.', 5: 'Fred, spitz. Vai de caixinha.', 6: 'Amora, shih-tzu.', 7: 'Luke, border collie.', 8: 'Belinha, yorkshire.', 9: 'Chico, vira-lata grande.', 10: 'Frida, dachshund.', 11: 'Zeca, bulldog.' },
      conversas: [
        ['Oi! Tem horário amanhã à tarde pra banho e tosa do Thor?', 'Oi, Mariana! Focinho de Nuvem aqui. Amanhã tenho 14h com o Téo. Pode ser?', 'Pode sim!', 'Anotei: Banho e tosa amanhã às 14h com o Téo, R$ 110. A Rose confirma em breve 🐶'],
        [5, 'O Fred tá com uma feridinha na orelha. Dá pra dar banho assim mesmo?', 'Essa eu deixo com a Rose, que já foi avisada. Ela te responde por aqui em breve!'],
        [9, 'Quanto é o banho de cachorro grande?', 'Banho porte grande sai R$ 95 e leva 1h30. Quer que eu veja um horário?', 'Quero, mas só quando a chuva parar. Te chamo!'],
        [12, 'Vocês abrem domingo?', 'Abrimos sim, das 9h às 19h. Quer marcar?', 'Vou ver com meu marido e já falo']] },
    estetica: {
      perfil: { slug: 'pele-de-linho', nome: 'Espaço Pele de Linho', dona: 'Helena', dona_art: 'a', tipo: 'estetica', endereco: 'Rua das Palmeiras, 120 · São Paulo',
        equipe: [{ nome: 'Helena', art: 'a' }, { nome: 'Bruna', art: 'a' }, { nome: 'Kelly', art: 'a' }],
        servicos: [
          { nome: 'Limpeza de pele', preco: 140, min: 60, retorno: 30 }, { nome: 'Drenagem linfática', preco: 130, min: 60, retorno: 7 }, { nome: 'Massagem modeladora', preco: 130, min: 60, retorno: 7 },
          { nome: 'Depilação de meia perna', preco: 45, min: 30, retorno: 25 }, { nome: 'Depilação de axila', preco: 30, min: 15, retorno: 25 }, { nome: 'Hidratação facial', preco: 110, min: 45, retorno: 30, quem: ['Helena', 'Bruna'] }],
        destaque: { servico: 'Limpeza de pele', com: 'Bruna', hora: 14 } },
      clientes: MULHERES, espera: 'Tatiane Reis', gasto: 'Cera e descartáveis', notas: { 0: 'Prefere a Bruna. Pele sensível.', 5: 'Drenagem toda semana.' }, tom: 'gentil, tranquila e objetiva',
      conversas: [
        ['Oi! Tem horário amanhã à tarde pra limpeza de pele?', 'Oi, Mariana! Pele de Linho aqui. Amanhã tenho 14h com a Bruna. Pode ser?', 'Pode sim!', 'Anotei: Limpeza de pele amanhã às 14h com a Bruna, R$ 140. A Helena confirma em breve ✨'],
        [5, 'Estou grávida de 5 meses. Posso fazer a drenagem?', 'Essa eu deixo com a Helena, que já foi avisada. Ela te responde por aqui em breve!'],
        [9, 'Quanto é a massagem modeladora?', 'Massagem modeladora sai R$ 130 e leva 1h. Quer que eu veja um horário?', 'Quero sim, mas só no mês que vem. Te chamo!'],
        [12, 'Vocês abrem domingo?', 'Abrimos sim, das 9h às 19h. Quer marcar?', 'Vou ver minha escala e já falo']] },
    'sobrancelha-e-cilios': {
      perfil: { slug: 'fio-a-fio-da-lena', nome: 'Studio Fio a Fio da Lena', dona: 'Lena', dona_art: 'a', tipo: 'estetica', endereco: 'Rua das Palmeiras, 120 · São Paulo',
        equipe: [{ nome: 'Lena', art: 'a' }, { nome: 'Isa', art: 'a' }, { nome: 'Pri', art: 'a' }],
        servicos: [
          { nome: 'Design de sobrancelhas', preco: 45, min: 30, retorno: 20 }, { nome: 'Design com henna', preco: 60, min: 45, retorno: 20 }, { nome: 'Manutenção de cílios', preco: 100, min: 90, retorno: 21, quem: ['Isa', 'Lena'] },
          { nome: 'Lash lifting', preco: 130, min: 60, retorno: 45 }, { nome: 'Buço', preco: 20, min: 15, retorno: 20 }, { nome: 'Extensão fio a fio', preco: 170, min: 120, retorno: 21, quem: ['Isa', 'Lena'] }],
        destaque: { servico: 'Manutenção de cílios', com: 'Isa', hora: 14 } },
      clientes: MULHERES, espera: 'Tatiane Reis', gasto: 'Cola e fios', notas: { 0: 'Prefere a Isa. Curvatura D.', 5: 'Olho sensível à cola.' }, tom: 'simpática e objetiva',
      conversas: [
        ['Oi! Tem horário amanhã à tarde pra manutenção dos cílios?', 'Oi, Mariana! Fio a Fio da Lena aqui. Amanhã tenho 14h com a Isa. Pode ser?', 'Pode sim!', 'Anotei: Manutenção de cílios amanhã às 14h com a Isa, R$ 100. A Lena confirma em breve ✨'],
        [5, 'Fiz a extensão em outro lugar. Vocês fazem a manutenção mesmo assim?', 'Essa eu deixo com a Lena, que já foi avisada. Ela te responde por aqui em breve!'],
        [9, 'Quanto é o design com henna?', 'Design com henna sai R$ 60 e leva 45 minutos. Quer que eu veja um horário?', 'Quero sim, mas só depois do dia 5. Te chamo!'],
        [12, 'Vocês abrem domingo?', 'Abrimos sim, das 9h às 19h. Quer marcar?', 'Vou ver com a minha irmã e já falo']] },
    clinica: {
      perfil: { slug: 'clinica-vale-verde', nome: 'Clínica Vale Verde', dona: 'Marta', dona_art: 'a', tipo: 'clinica', endereco: 'Rua das Palmeiras, 120 · São Paulo',
        equipe: [{ nome: 'Marta', art: 'a' }, { nome: 'Caio', art: 'o' }, { nome: 'Sofia', art: 'a' }],
        servicos: [
          { nome: 'Consulta de dermatologia', preco: 320, min: 45, retorno: 180, quem: ['Marta'] }, { nome: 'Consulta de nutrição', preco: 220, min: 60, retorno: 30, quem: ['Sofia'] }, { nome: 'Sessão de fisioterapia', preco: 130, min: 60, retorno: 7, quem: ['Caio'] },
          { nome: 'Avaliação de fisioterapia', preco: 160, min: 60, retorno: 90, quem: ['Caio'] }, { nome: 'Retorno de nutrição', preco: 110, min: 30, retorno: 30, quem: ['Sofia'] }, { nome: 'Retorno de dermatologia', preco: 120, min: 30, retorno: 60, quem: ['Marta'] }],
        destaque: { servico: 'Sessão de fisioterapia', com: 'Caio', hora: 14 } },
      clientes: MULHERES, espera: 'Tatiane Reis', gasto: 'Lençóis e descartáveis', notas: { 0: 'Prefere o Caio, à tarde.', 5: 'Prefere ser chamada por mensagem.' }, tom: 'educada, calma e objetiva',
      conversas: [
        ['Oi! Tem horário amanhã à tarde pra fisioterapia?', 'Oi, Mariana! Clínica Vale Verde aqui. Amanhã tenho 14h com o Caio. Pode ser?', 'Pode sim!', 'Anotei: Sessão de fisioterapia amanhã às 14h com o Caio, R$ 130. A Marta confirma em breve.'],
        [5, 'Saiu o resultado do meu exame. Posso mandar pra vocês olharem?', 'Essa eu deixo com a Marta, que já foi avisada. Ela te responde por aqui em breve.'],
        [9, 'Quanto é a consulta com a nutricionista?', 'Consulta de nutrição sai R$ 220 e leva 1h. Quer que eu veja um horário?', 'Quero sim, mas só no mês que vem. Te chamo!'],
        [12, 'Vocês abrem domingo?', 'Abrimos sim, das 9h às 19h. Quer marcar?', 'Vou ver minha escala e já falo']] },
    massagem: {
      perfil: { slug: 'casa-mare-mansa', nome: 'Casa Maré Mansa', dona: 'Teresa', dona_art: 'a', tipo: 'spa', endereco: 'Rua das Palmeiras, 120 · São Paulo',
        equipe: [{ nome: 'Teresa', art: 'a' }, { nome: 'Davi', art: 'o' }, { nome: 'Lívia', art: 'a' }],
        servicos: [
          { nome: 'Massagem relaxante', preco: 140, min: 60, retorno: 30 }, { nome: 'Relaxante de 90 minutos', preco: 190, min: 90, retorno: 30 }, { nome: 'Quick massage', preco: 70, min: 30, retorno: 15 },
          { nome: 'Drenagem linfática', preco: 150, min: 60, retorno: 7, quem: ['Teresa', 'Lívia'] }, { nome: 'Pedras quentes', preco: 200, min: 90, retorno: 30, quem: ['Teresa', 'Davi'] }, { nome: 'Reflexologia nos pés', preco: 90, min: 45, retorno: 15 }],
        destaque: { servico: 'Massagem relaxante', com: 'Davi', hora: 14 } },
      clientes: MULHERES, espera: 'Tatiane Reis', gasto: 'Óleos e toalhas', notas: { 0: 'Prefere o Davi. Pressão média.', 5: 'Gosta da sala mais quente.' }, tom: 'tranquila, educada e objetiva',
      conversas: [
        ['Oi! Tem horário amanhã à tarde pra massagem?', 'Oi, Mariana! Casa Maré Mansa aqui. Amanhã tenho 14h com o Davi. Pode ser?', 'Pode sim!', 'Anotei: Massagem relaxante amanhã às 14h com o Davi, R$ 140. A Teresa confirma em breve.'],
        [5, 'Fiz uma cirurgia faz 20 dias. Já posso fazer drenagem?', 'Essa eu deixo com a Teresa, que já foi avisada. Ela te responde por aqui em breve.'],
        [9, 'Quanto é a de pedras quentes?', 'Pedras quentes sai R$ 200 e leva 1h30. Quer que eu veja um horário?', 'Quero sim, mas só depois do dia 5. Te chamo!'],
        [12, 'Vocês abrem domingo?', 'Abrimos sim, das 9h às 19h. Quer marcar?', 'Vou ver com a minha irmã e já falo']] },
    podologia: {
      perfil: { slug: 'passo-leve-podologia', nome: 'Passo Leve Podologia', dona: 'Hélio', dona_art: 'o', tipo: 'clinica', endereco: 'Rua das Palmeiras, 120 · São Paulo',
        equipe: [{ nome: 'Hélio', art: 'o' }, { nome: 'Célia', art: 'a' }, { nome: 'Rute', art: 'a' }],
        servicos: [
          { nome: 'Podoprofilaxia', preco: 110, min: 60, retorno: 28 }, { nome: 'Avaliação', preco: 120, min: 60, retorno: 90 }, { nome: 'Órtese de unha', preco: 130, min: 45, retorno: 45, quem: ['Hélio', 'Rute'] },
          { nome: 'Corte de unhas', preco: 60, min: 30, retorno: 28 }, { nome: 'Cuidado com calos', preco: 90, min: 45, retorno: 28 }, { nome: 'Hidratação dos pés', preco: 70, min: 30, retorno: 28 }],
        destaque: { servico: 'Podoprofilaxia', com: 'Rute', hora: 14 } },
      clientes: MULHERES, espera: 'Tatiane Reis', gasto: 'Lâminas e descartáveis', notas: { 0: 'Prefere a Rute. Volta a cada 4 semanas.', 5: 'Quem escreve é a neta.' }, tom: 'paciente, respeitosa e objetiva',
      conversas: [
        ['Boa tarde. Tem horário amanhã à tarde para a podoprofilaxia?', 'Boa tarde, Mariana! Passo Leve aqui. Amanhã tenho 14h com a Rute. Pode ser?', 'Pode sim', 'Anotei: Podoprofilaxia amanhã às 14h com a Rute, R$ 110. O Hélio confirma em breve.'],
        [5, 'Minha avó tem diabetes e está com uma ferida no pé. O que eu faço?', 'Essa eu deixo com o Hélio, que já foi avisado. Ele te responde por aqui em breve. Se ela estiver passando mal, ligue para o 192.'],
        [9, 'Quanto é a avaliação?', 'Avaliação sai R$ 120 e leva 1h. Quer que eu veja um horário?', 'Quero sim, mas só na outra semana. Te chamo!'],
        [12, 'Vocês abrem domingo?', 'Abrimos sim, das 9h às 19h. Quer marcar?', 'Vou ver com a minha mãe e já falo']] },
    tatuagem: {
      perfil: { slug: 'estudio-traco-norte', nome: 'Estúdio Traço Norte', dona: 'Nina', dona_art: 'a', tipo: 'tatuagem', endereco: 'Rua das Palmeiras, 120 · São Paulo',
        equipe: [{ nome: 'Nina', art: 'a' }, { nome: 'Téo', art: 'o' }, { nome: 'Gabi', art: 'a' }],
        servicos: [
          { nome: 'Tatuagem pequena', preco: 250, min: 90, retorno: 90, quem: ['Nina', 'Téo'] }, { nome: 'Orçamento com desenho', preco: 50, min: 30, retorno: 90, quem: ['Nina', 'Téo'] }, { nome: 'Sessão de 2 horas', preco: 500, min: 120, retorno: 30, quem: ['Nina', 'Téo'] },
          { nome: 'Retoque', preco: 80, min: 60, retorno: 90, quem: ['Nina', 'Téo'] }, { nome: 'Piercing', preco: 90, min: 30, retorno: 60, quem: ['Gabi'] }, { nome: 'Troca de joia', preco: 30, min: 15, retorno: 60, quem: ['Gabi'] }],
        destaque: { servico: 'Orçamento com desenho', com: 'Téo', hora: 14 } },
      clientes: MULHERES, espera: 'Tatiane Reis', gasto: 'Agulhas e tinta', notas: { 0: 'Ideia: ramo de oliveira no antebraço, 12 cm.', 5: 'Traço fino.' }, tom: 'descontraída e objetiva',
      conversas: [
        ['Oi! Tem horário amanhã à tarde pra fazer um orçamento? É um ramo de oliveira no antebraço, uns 12 cm', 'Oi, Mariana! Traço Norte aqui. Amanhã tenho 14h com o Téo. Pode ser?', 'Pode sim!', 'Anotei: Orçamento com desenho amanhã às 14h com o Téo, R$ 50. A Nina confirma em breve. Traz a referência no dia.'],
        [5, 'Minha tattoo tá coçando e meio vermelha. É normal?', 'Essa eu deixo com a Nina, que já foi avisada. Ela te responde por aqui em breve!'],
        [9, 'Quanto é o retoque?', 'Retoque sai R$ 80 e leva 1h. Quer que eu veja um horário?', 'Quero sim, mas só no mês que vem. Te chamo!'],
        [12, 'Vocês abrem domingo?', 'Abrimos sim, das 9h às 19h. Quer marcar?', 'Vou ver com meu irmão e já falo']] },
  };
  const pedido = (new URLSearchParams(location.search).get('ramo') || '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const R = Object.prototype.hasOwnProperty.call(RAMOS, pedido) ? RAMOS[pedido] : null;
  if (!R) return;

  /** Os serviços do ramo têm outra duração: sem isto, dois atendimentos da mesma pessoa caíam na mesma hora. */
  function encaixa(db, fixo) {
    const agora = Date.now(), dia = (ms) => Math.floor((ms - 3 * H) / D), ini = (b) => +new Date(b.starts_at), fim = (b) => +new Date(b.ends_at), postos = [], ficam = new Set();
    const livre = (staff, a, z) => !postos.some((p) => p.staff_id === staff && ini(p) < z && a < fim(p));
    const poe = (b) => { postos.push(b); ficam.add(b); };
    db.bookings.filter((b) => b === fixo || b.status === 'block').forEach(poe);
    for (const b of db.bookings.filter((x) => !ficam.has(x)).sort((x, y) => ini(x) - ini(y))) {
      const dura = fim(b) - ini(b), abre = dia(ini(b)) * D + 12 * H, fecha = abre + 10 * H, tenta = []; // das 9h às 19h, em São Paulo
      for (let t = ini(b); t + dura <= fecha; t += H / 2) tenta.push(t); for (let t = ini(b) - H / 2; t >= abre; t -= H / 2) tenta.push(t);
      const t = tenta.find((x) => x + dura <= fecha && livre(b.staff_id, x, x + dura)); if (t == null) continue;
      b.starts_at = new Date(t).toISOString(); b.ends_at = new Date(t + dura).toISOString();
      if (b.status === 'done' && t + dura > agora) Object.assign(b, { status: 'confirmed', paid_cents: null, paid_method: null, paid_at: null });
      else if (b.status === 'confirmed' && t + dura <= agora) Object.assign(b, { status: 'done', paid_cents: b.price_cents, paid_method: 'pix' });
      if (b.status === 'done') b.paid_at = new Date(t + dura + 5 * 60e3).toISOString();
      poe(b);
    }
    db.bookings = db.bookings.filter((b) => ficam.has(b));
  }

  window.PERFIL = { ...R.perfil, depois(db) {
    const b = db.businesses[0], pend = db.bookings.find((x) => x.client_id === db.clients[0].id && x.status === 'pending');
    Object.assign(b, { tone: R.tom, pix_key: 'pix@exemplo.com.br' });
    db.clients.forEach((c, i) => { c.name = R.clientes[i] || c.name; c.notes = R.notas[i] || ''; });
    const nome = (id, antes) => (db.clients.find((c) => c.id === id) || { name: antes }).name;
    db.bookings.forEach((x) => { if (x.client_id) x.client_name = nome(x.client_id, x.client_name); });
    db.waitlist.forEach((w) => { w.name = w.client_id ? nome(w.client_id, w.name) : R.espera; });
    db.expenses.forEach((g) => { if (!g.monthly) g.what = R.gasto; });
    db.packages.forEach((p) => { const s = db.services.find((x) => x.id === p.service_id); p.name = '10× ' + s.name; p.price_cents = s.price_cents * 8; });
    encaixa(db, pend);
    // Quem pede para amanhã não pode ter feito o mesmo hoje de manhã: nos dias perto, quem veio foi outra pessoa.
    const dia = (x) => Math.floor((new Date(x.starts_at) - 3 * H) / D), perto = db.bookings.filter((x) => x.client_id && Math.abs(dia(x) - dia(pend)) < 14);
    for (const x of perto) if (x !== pend && x.client_id === pend.client_id) {
      const quantas = (c) => perto.filter((y) => y.client_id === c.id).length + (perto.some((y) => y.client_id === c.id && dia(y) === dia(x)) ? 99 : 0);
      const outra = db.clients.filter((c) => c.id !== pend.client_id).sort((a, z) => quantas(a) - quantas(z))[0];
      Object.assign(x, { client_id: outra.id, client_name: outra.name, package_id: null });
    }
    if (db.booking_log) db.booking_log = db.booking_log.filter((l) => l.what === 'marcou' && db.bookings.some((x) => x.id === l.booking_id)).map((l) => ({ ...l, det: { para: pend.starts_at, com: pend.staff_id } }));
    // Conversas: a do pedido chegou ontem às 23h; a segunda espera o dono; as outras duas são de hoje.
    db.conversations = []; db.messages = [];
    // Ela é de ontem: "amanhã" seria hoje, e o pedido é para amanhã. Por isso a fala diz o dia da semana.
    const semana = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'][new Date(new Date(pend.starts_at) - 3 * H).getUTCDay()], noDia = (f) => f.replace(/amanhã/g, semana).replace(/Amanhã/g, semana.replace(/^./, (x) => x.toUpperCase()));
    const ontem23 = +new Date(pend.starts_at) - 39 * H + 9 * 60e3, quando = [ontem23, Date.now() - 8 * 60e3, Date.now() - 95 * 60e3, Date.now() - 3 * H];
    R.conversas.forEach((l, i) => {
      const falas = l.filter((x) => typeof x === 'string'), id = 'v-ramo-' + i, hora = (k) => new Date(quando[i] + k * 60e3).toISOString();
      db.conversations.push({ id, business_id: b.id, client_id: db.clients[typeof l[0] === 'number' ? l[0] : 0].id, paused_until: null, needs_human: i === 1, last_message_at: hora(falas.length - 1) });
      falas.forEach((body, k) => db.messages.push({ id: id + '-' + k, business_id: b.id, conversation_id: id, author: k % 2 ? 'assistant' : 'client', body: i ? body : noDia(body), created_at: hora(k), send_error: null }));
    });
  } };

  const mail = R.perfil.dona.toLowerCase() + '@exemplo.com.br', campo = document.querySelector('#loginForm [name=email]'); if (campo) campo.value = mail;
  document.addEventListener('DOMContentLoaded', () => window.supabase.createClient().auth.getSession().then(({ data }) => { if (data.session) data.session.user.email = mail; }));

  // Faixa: quem chega pela página do ramo sabe que é exemplo, e tem para onde ir. Fica no topo e não cobre nada.
  const view = document.querySelector('#view');
  if (view) {
    const f = document.createElement('p'); f.id = 'demoFaixa';
    f.style.cssText = 'margin:0;padding:calc(6px + env(safe-area-inset-top)) 16px 6px;background:#12241F;color:#fff;font-size:14px;line-height:1.35;text-align:center';
    f.innerHTML = 'Dados de demonstração. <a href="https://useentre.com.br/#criar-conta" style="color:#fff;font-weight:700;display:inline-block;padding:6px 0;white-space:nowrap">Testar 7 dias grátis</a>';
    view.before(f); view.style.marginTop = 'calc(-1 * env(safe-area-inset-top))';
  }
})();
