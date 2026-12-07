// Telas de reservas, passagens e pagamento SIMULADOS: passagens e hotéis por destino, mesa em restaurante,
// pagamento fictício (Pix, cartão, boleto), comprovantes e "Minhas reservas". Nada é cobrado nem enviado.
import { carregarDestinos, carregarRestaurantes } from './data.js';
import { atualizarConsulta, navegar } from './router.js';
import { cabecalhoPagina, carregando, esc, estado, icone, notificar, pagina, seloFicticio } from './ui.js';
import { formatarBRL } from './cards.js';
import {
  AEROPORTOS, aplicarCupom, bandeira, buscarReserva, calendario, cancelarReserva, dataISO, guardarPedido, hash, hoteis,
  horariosMesa, lerData, lerPedido, limparPedido, MAX_PASSAGEIROS, ORIGENS, registrarReserva, reservas, somarDias, soDigitos,
  TARIFAS, textoHora, validarPagamento, voos,
} from './booking.js';

const AVISO = `<p class="aviso-ficticio">${seloFicticio('Simulação')} Companhias, voos, hotéis, preços, descontos e pagamentos são fictícios, criados para demonstração. Nenhum valor é cobrado e nada é reservado de verdade.</p>`;
const duracao = (min) => `${Math.floor(min / 60)} h${min % 60 ? ` ${String(min % 60).padStart(2, '0')}` : ''}`;
const dataCurta = (iso) => new Date(`${iso}T12:00`).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short' });
const dataLonga = (iso) => new Date(`${iso}T12:00`).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });
const amanha = () => somarDias(new Date(new Date().setHours(12, 0, 0, 0)), 1);
const inteiro = (v, min, max, padrao) => { const n = Number(v); return Number.isInteger(n) && n >= min && n <= max ? n : padrao; };
const opcoesNum = (min, max, atual, sufixo) => Array.from({ length: max - min + 1 }, (_, i) => min + i).map((n) => `<option value="${n}"${n === atual ? ' selected' : ''}>${n} ${sufixo(n)}</option>`).join('');
const pessoas = (n) => (n === 1 ? 'pessoa' : 'pessoas');

async function carregarItem(raiz, { tipo, id, voltar, classe }) {
  raiz.innerHTML = pagina(classe, voltar + carregando());
  try {
    const itens = await (tipo === 'destinos' ? carregarDestinos() : carregarRestaurantes());
    const item = itens.find((i) => i.id === id);
    if (!item) raiz.innerHTML = pagina(classe, voltar + estado({ iconeNome: 'busca', titulo: 'Não encontrado', texto: 'Este endereço não corresponde a nenhum item dos dados de demonstração.' }));
    return item || null;
  } catch (erro) {
    raiz.innerHTML = pagina(classe, voltar + estado({ iconeNome: 'alerta', erro: true, titulo: 'Não foi possível carregar', texto: erro.message }));
    return null;
  }
}

// ---------- Passagens e hotéis de um destino ----------
export const paginaViagemReserva = {
  titulo: 'Passagens e hotéis',
  async renderizar(raiz, { params, consulta }) {
    const voltar = `<a class="voltar" href="#/viagens/${encodeURIComponent(params.id)}">${icone('voltar')}Destino</a>`;
    const d = await carregarItem(raiz, { tipo: 'destinos', id: params.id, voltar, classe: 'area--viagens' });
    if (!d) return;
    document.title = `Passagens e hotéis para ${d.nome} · INTENT`;
    const minimo = amanha();
    const mes = inteiro(consulta.get('mes'), 1, 12, 0);
    let ida = lerData(consulta.get('ida'));
    if (!ida || ida < minimo) {
      ida = somarDias(minimo, 29);
      if (mes) { ida = new Date(ida.getFullYear(), mes - 1, 10, 12); if (ida < minimo) ida.setFullYear(ida.getFullYear() + 1); }
    }
    let volta = lerData(consulta.get('volta'));
    if (!volta || volta <= ida) volta = somarDias(ida, d.duracao.minDias);
    const s = {
      origem: ORIGENS[consulta.get('origem')] ? consulta.get('origem') : 'sao-paulo',
      ida, volta, passageiros: inteiro(consulta.get('pessoas'), 1, MAX_PASSAGEIROS, 1),
      ordem: ['preco', 'duracao', 'saida'].includes(consulta.get('ordem')) ? consulta.get('ordem') : 'preco',
      voo: null, tarifa: 'basica', hotel: '',
    };
    const [codigo, aeroporto] = AEROPORTOS[d.id] || ['---', d.nome];
    raiz.innerHTML = pagina('area--viagens', `${voltar}
      ${cabecalhoPagina({ rotulo: 'Passagens e hotéis', iconeRotulo: 'viagem', titulo: `Viagem para ${d.nome}`, descricao: `Voos até ${aeroporto} (${codigo}) e hospedagem, do mais barato ao mais caro.` })}
      ${AVISO}
      <form class="filtros reserva-busca" data-busca>
        <div class="campo"><label for="r-origem">Saindo de</label><select id="r-origem" name="origem">${Object.entries(ORIGENS).map(([id, o]) => `<option value="${id}"${id === s.origem ? ' selected' : ''}>${esc(o.nome)} (${o.codigo})</option>`).join('')}</select></div>
        <div class="campo"><label for="r-ida">Ida</label><input id="r-ida" name="ida" type="date" required min="${dataISO(minimo)}" value="${dataISO(s.ida)}" /></div>
        <div class="campo"><label for="r-volta">Volta</label><input id="r-volta" name="volta" type="date" required min="${dataISO(somarDias(s.ida, 1))}" value="${dataISO(s.volta)}" /></div>
        <div class="campo"><label for="r-pessoas">Passageiros</label><select id="r-pessoas" name="pessoas">${opcoesNum(1, MAX_PASSAGEIROS, s.passageiros, (n) => (n === 1 ? 'adulto' : 'adultos'))}</select></div>
      </form>
      <div data-ofertas></div>
      <p class="nota-rodape">Os preços simulados mudam com a data (terças e quartas são mais baratas; sextas e domingos, mais caros), com a antecedência e com a alta temporada do destino, para demonstrar a busca pelo menor preço.</p>`);

    const area = raiz.querySelector('[data-ofertas]');
    const form = raiz.querySelector('[data-busca]');
    const desenhar = () => {
      const noites = Math.round((s.volta - s.ida) / 86400000);
      atualizarConsulta({ origem: s.origem, ida: dataISO(s.ida), volta: dataISO(s.volta), pessoas: s.passageiros > 1 ? s.passageiros : '', ordem: s.ordem !== 'preco' ? s.ordem : '' });
      const lista = voos({ ...s, destino: d });
      const ordenada = [...lista].sort({ preco: (a, b) => a.precoPorPessoa - b.precoPorPessoa, duracao: (a, b) => a.duracaoMin - b.duracaoMin, saida: (a, b) => a.saida - b.saida }[s.ordem]);
      if (!lista.find((v) => v.id === s.voo)) s.voo = lista[0]?.id || null;
      const cal = calendario({ ...s, destino: d, noites });
      const hot = hoteis({ destino: d, entrada: s.ida, noites, hospedes: s.passageiros });
      if (s.hotel && !hot.find((h) => h.id === s.hotel)) s.hotel = '';
      const voo = lista.find((v) => v.id === s.voo);
      const tarifa = TARIFAS[s.tarifa];
      const totalVoo = voo ? Math.round(voo.total * tarifa.fator) : 0;
      const hotel = hot.find((h) => h.id === s.hotel);
      const total = totalVoo + (hotel?.total || 0);
      const melhorDia = cal.find((c) => c.maisBarato);
      const economia = melhorDia && voo && melhorDia.data !== dataISO(s.ida) ? lista[0].precoPorPessoa - melhorDia.preco : 0;
      area.innerHTML = `
        <section class="reserva-secao" aria-labelledby="t-cal">
          <h2 class="subtitulo" id="t-cal">Dias mais baratos para ir <span class="texto-suave">(${noites} ${noites === 1 ? 'noite' : 'noites'}, por pessoa)</span></h2>
          ${economia > 0 ? `<p class="dica-preco">${icone('faisca')}Indo em ${esc(dataCurta(melhorDia.data))}, você economiza ${formatarBRL(economia)} por pessoa.</p>` : ''}
          <div class="calendario" role="list">${cal.map((c) => `<button type="button" role="listitem" class="calendario__dia${c.data === dataISO(s.ida) ? ' ativo' : ''}${c.maisBarato ? ' barato' : ''}" data-dia="${c.data}" aria-label="Ida em ${esc(dataLonga(c.data))}: ${formatarBRL(c.preco)}${c.maisBarato ? ', mais barato' : ''}"><span>${esc(dataCurta(c.data))}</span><strong>${formatarBRL(c.preco)}</strong>${c.maisBarato ? '<em>Mais barato</em>' : ''}</button>`).join('')}</div>
        </section>
        <section class="reserva-secao" aria-labelledby="t-voos">
          <div class="reserva-secao__topo"><h2 class="subtitulo" id="t-voos">Voos ${esc(ORIGENS[s.origem].codigo)} → ${esc(codigo)} <span class="texto-suave">(${lista.length}, ida e volta)</span></h2>
            <div class="campo campo--inline"><label for="r-ordem">Ordenar</label><select id="r-ordem" data-ordem><option value="preco"${s.ordem === 'preco' ? ' selected' : ''}>Menor preço</option><option value="duracao"${s.ordem === 'duracao' ? ' selected' : ''}>Mais rápido</option><option value="saida"${s.ordem === 'saida' ? ' selected' : ''}>Horário de saída</option></select></div></div>
          ${lista.length ? `<div class="ofertas" role="radiogroup" aria-label="Escolha o voo">${ordenada.map((v) => `<label class="oferta${v.id === s.voo ? ' ativa' : ''}">
              <input type="radio" name="voo" value="${v.id}"${v.id === s.voo ? ' checked' : ''} />
              <span class="oferta__principal"><strong>${esc(v.companhia)}</strong><span class="texto-suave">Saída ${textoHora(v.saida)} · ${duracao(v.duracaoMin)} · ${v.paradas ? `${v.paradas} ${v.paradas === 1 ? 'parada' : 'paradas'}` : 'Direto'}</span></span>
              <span class="oferta__selos">${v.maisBarato ? '<span class="selo selo--barato">Mais barato</span>' : ''}${v.maisRapido ? '<span class="selo">Mais rápido</span>' : ''}</span>
              <span class="oferta__preco"><strong>${formatarBRL(v.precoPorPessoa)}</strong><span class="texto-suave">por pessoa</span></span>
            </label>`).join('')}</div>` : '<p class="texto-suave">Não há voos simulados para essas datas. Escolha outra volta.</p>'}
          ${voo ? `<fieldset class="tarifas"><legend>Tarifa</legend>${Object.entries(TARIFAS).map(([id, t]) => `<label class="tarifa${id === s.tarifa ? ' ativa' : ''}"><input type="radio" name="tarifa" value="${id}"${id === s.tarifa ? ' checked' : ''} /><strong>${esc(t.nome)}</strong><span>${esc(t.inclui)}</span><span class="tarifa__preco">${formatarBRL(Math.round(voo.precoPorPessoa * t.fator))}</span></label>`).join('')}</fieldset>` : ''}
        </section>
        <section class="reserva-secao" aria-labelledby="t-hoteis">
          <h2 class="subtitulo" id="t-hoteis">Hospedagem <span class="texto-suave">(${noites} ${noites === 1 ? 'noite' : 'noites'}, ${Math.ceil(s.passageiros / 2)} ${s.passageiros > 2 ? 'quartos' : 'quarto'})</span></h2>
          <div class="ofertas" role="radiogroup" aria-label="Escolha a hospedagem">
            <label class="oferta${!s.hotel ? ' ativa' : ''}"><input type="radio" name="hotel" value=""${!s.hotel ? ' checked' : ''} /><span class="oferta__principal"><strong>Só a passagem</strong><span class="texto-suave">Sem hospedagem</span></span></label>
            ${hot.map((h) => `<label class="oferta${h.id === s.hotel ? ' ativa' : ''}"><input type="radio" name="hotel" value="${h.id}"${h.id === s.hotel ? ' checked' : ''} />
              <span class="oferta__principal"><strong>${esc(h.nome)}</strong><span class="texto-suave">${esc(h.tipo)} · ${'★'.repeat(h.estrelas)} · ${h.cafe ? 'Café da manhã incluído' : 'Sem café da manhã'}${h.cancelamento ? ' · Cancelamento grátis' : ''}</span></span>
              <span class="oferta__selos">${h.maisBarato ? '<span class="selo selo--barato">Mais barato</span>' : ''}</span>
              <span class="oferta__preco"><strong>${formatarBRL(h.total)}</strong><span class="texto-suave">${formatarBRL(h.porNoite)} por noite</span></span></label>`).join('')}
          </div>
        </section>
        <aside class="resumo-pedido" aria-label="Resumo">
          <div><span class="texto-suave">${voo ? `${esc(voo.companhia)} · ${esc(tarifa.nome)} · ${s.passageiros} ${s.passageiros === 1 ? 'passageiro' : 'passageiros'}` : 'Escolha um voo'}${hotel ? ` + ${esc(hotel.nome)}` : ''}</span><strong>${formatarBRL(total)}</strong></div>
          <button type="button" class="btn btn--grande" data-continuar${voo ? '' : ' disabled'}>Continuar para o pagamento${icone('seta')}</button>
        </aside>`;
      area._pedido = voo && {
        tipo: 'viagem', destinoId: d.id, titulo: `Viagem para ${d.nome}`,
        itens: [
          { descricao: `Voo ${ORIGENS[s.origem].codigo} ⇄ ${codigo} · ${voo.companhia} · ${tarifa.nome}`, detalhe: `Ida ${dataCurta(dataISO(s.ida))}, saída ${textoHora(voo.saida)} · Volta ${dataCurta(dataISO(s.volta))} · ${s.passageiros} × ${formatarBRL(Math.round(voo.precoPorPessoa * tarifa.fator))}`, valor: totalVoo },
          ...(hotel ? [{ descricao: `${hotel.nome} (${hotel.tipo}, ${hotel.estrelas}★)`, detalhe: `${noites} noites a partir de ${dataCurta(dataISO(s.ida))}`, valor: hotel.total }] : []),
        ],
        total, voltar: location.hash,
      };
    };
    form.addEventListener('change', (e) => {
      const f = form.elements;
      s.origem = f.origem.value;
      s.passageiros = inteiro(f.pessoas.value, 1, MAX_PASSAGEIROS, 1);
      const novaIda = lerData(f.ida.value);
      if (novaIda && novaIda >= minimo) {
        if (e.target.name === 'ida') s.volta = somarDias(novaIda, Math.max(1, Math.round((s.volta - s.ida) / 86400000)));
        s.ida = novaIda;
      }
      const novaVolta = lerData(f.volta.value);
      if (e.target.name === 'volta' && novaVolta && novaVolta > s.ida) s.volta = novaVolta;
      f.ida.value = dataISO(s.ida); f.volta.value = dataISO(s.volta); f.volta.min = dataISO(somarDias(s.ida, 1));
      desenhar();
    });
    area.addEventListener('change', (e) => {
      if (e.target.name === 'voo') s.voo = e.target.value;
      else if (e.target.name === 'tarifa') s.tarifa = e.target.value;
      else if (e.target.name === 'hotel') s.hotel = e.target.value;
      else if (e.target.matches('[data-ordem]')) s.ordem = e.target.value;
      else return;
      const y = window.scrollY; desenhar(); window.scrollTo(0, y);
      area.querySelector(`[name="${e.target.name}"][value="${CSS.escape(e.target.value)}"], [data-ordem]`)?.focus({ preventScroll: true });
    });
    area.addEventListener('click', (e) => {
      const dia = e.target.closest('[data-dia]');
      if (dia) {
        const noites = Math.round((s.volta - s.ida) / 86400000);
        s.ida = lerData(dia.dataset.dia); s.volta = somarDias(s.ida, noites);
        form.elements.ida.value = dataISO(s.ida); form.elements.volta.value = dataISO(s.volta);
        desenhar();
        area.querySelector(`[data-dia="${dia.dataset.dia}"]`)?.focus();
      } else if (e.target.closest('[data-continuar]') && area._pedido) {
        guardarPedido(area._pedido);
        navegar('pagamento');
      }
    });
    desenhar();
  },
};

// ---------- Mesa em restaurante demonstrativo ----------
export const paginaMesa = {
  titulo: 'Reservar mesa',
  async renderizar(raiz, { params, consulta }) {
    const voltar = `<a class="voltar" href="#/restaurantes/${encodeURIComponent(params.id)}">${icone('voltar')}Restaurante</a>`;
    const r = await carregarItem(raiz, { tipo: 'restaurantes', id: params.id, voltar, classe: 'area--restaurantes' });
    if (!r) return;
    document.title = `Reservar mesa em ${r.nome} · INTENT`;
    const minimo = new Date(new Date().setHours(12, 0, 0, 0));
    const s = { data: lerData(consulta.get('data')) || minimo, pessoas: inteiro(consulta.get('pessoas'), 1, 12, 2), hora: '' };
    if (s.data < minimo) s.data = minimo;
    raiz.innerHTML = pagina('area--restaurantes', `${voltar}
      ${cabecalhoPagina({ rotulo: 'Reserva de mesa', iconeRotulo: 'restaurante', titulo: r.nome, descricao: `${r.bairro}, ${r.cidade}. Horários fora do pico têm desconto.` })}
      <p class="aviso-ficticio">${seloFicticio('Simulação')} Restaurante, horários e descontos são fictícios. A reserva fica só neste navegador e ninguém é avisado.</p>
      <form class="reserva-mesa" data-mesa novalidate>
        <div class="filtros">
          <div class="campo"><label for="m-data">Data</label><input id="m-data" name="data" type="date" required min="${dataISO(minimo)}" max="${dataISO(somarDias(minimo, 90))}" value="${dataISO(s.data)}" /></div>
          <div class="campo"><label for="m-pessoas">Pessoas</label><select id="m-pessoas" name="pessoas">${opcoesNum(1, 12, s.pessoas, pessoas)}</select></div>
        </div>
        <fieldset class="reserva-secao"><legend class="subtitulo">Horário</legend><div data-horarios></div></fieldset>
        <div class="filtros">
          <div class="campo"><label for="m-nome">Nome</label><input id="m-nome" name="nome" autocomplete="name" maxlength="80" required /></div>
          <div class="campo"><label for="m-tel">Celular</label><input id="m-tel" name="telefone" type="tel" autocomplete="tel" inputmode="tel" maxlength="16" placeholder="(11) 91234-5678" required /></div>
        </div>
        <p class="erro-form" role="alert" data-erro></p>
        <button class="btn btn--grande" type="submit">Confirmar reserva (sem custo)</button>
      </form>`);
    const form = raiz.querySelector('[data-mesa]');
    const caixa = form.querySelector('[data-horarios]');
    const desenhar = () => {
      const agora = new Date();
      const hoje = dataISO(s.data) === dataISO(agora);
      const slots = horariosMesa(r, s.data).map((h) => ({ ...h, passou: hoje && h.hora <= textoHora(agora.getHours() * 60 + agora.getMinutes() + 30) }));
      if (!slots.find((h) => h.hora === s.hora && !h.esgotado && !h.passou)) s.hora = '';
      const maior = Math.max(0, ...slots.filter((h) => !h.esgotado && !h.passou).map((h) => h.desconto));
      caixa.innerHTML = slots.length
        ? `${maior ? `<p class="dica-preco">${icone('faisca')}Até ${maior}% de desconto na conta escolhendo um horário fora do pico.</p>` : ''}<div class="horarios-mesa">${slots.map((h) => `<label class="horario${h.esgotado || h.passou ? ' indisponivel' : ''}${h.hora === s.hora ? ' ativa' : ''}"><input type="radio" name="hora" value="${h.hora}"${h.esgotado || h.passou ? ' disabled' : ''}${h.hora === s.hora ? ' checked' : ''} /><strong>${h.hora}</strong><span>${h.passou ? 'Encerrado' : h.esgotado ? 'Esgotado' : h.desconto ? `−${h.desconto}%` : 'Sem desconto'}</span></label>`).join('')}</div>`
        : '<p class="texto-suave">O restaurante não informa horários.</p>';
    };
    form.addEventListener('change', (e) => {
      if (e.target.name === 'data') { const d = lerData(e.target.value); if (d && d >= minimo) s.data = d; desenhar(); }
      else if (e.target.name === 'pessoas') s.pessoas = inteiro(e.target.value, 1, 12, 2);
      else if (e.target.name === 'hora') { s.hora = e.target.value; caixa.querySelectorAll('.horario').forEach((l) => l.classList.toggle('ativa', l.querySelector('input').checked)); }
      atualizarConsulta({ data: dataISO(s.data), pessoas: s.pessoas });
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const nome = form.elements.nome.value.trim();
      const tel = soDigitos(form.elements.telefone.value);
      const erro = !s.hora ? 'Escolha um horário.' : !/\S+\s+\S+/.test(nome) ? 'Informe nome e sobrenome.' : !/^\d{10,11}$/.test(tel) ? 'Informe um celular com DDD.' : '';
      form.querySelector('[data-erro]').textContent = erro;
      if (erro) return;
      const slot = horariosMesa(r, s.data).find((h) => h.hora === s.hora);
      const nova = registrarReserva({
        tipo: 'mesa', restauranteId: r.id, titulo: `Mesa em ${r.nome}`, total: 0, metodo: 'sem-pagamento', titular: nome,
        itens: [{ descricao: `${s.pessoas} ${pessoas(s.pessoas)} · ${dataLonga(dataISO(s.data))} às ${s.hora}`, detalhe: `${r.endereco}, ${r.bairro} · ${slot?.desconto ? `${slot.desconto}% de desconto na conta (fictício)` : 'Sem desconto'}`, valor: 0 }],
      });
      notificar('Reserva de mesa simulada confirmada.');
      navegar(`reservas/${nova.codigo}`);
    });
    desenhar();
  },
};

// ---------- Pagamento simulado ----------
const parcelas = (total) => Array.from({ length: 10 }, (_, i) => i + 1).filter((n) => n === 1 || total / n >= 50);
function qrFicticio(semente) {
  const n = 25; let rects = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const canto = (a, b) => a < 7 && b < 7;
    const borda = (a, b) => canto(a, b) && (a === 0 || a === 6 || b === 0 || b === 6 || (a > 1 && a < 5 && b > 1 && b < 5));
    const em = [[x, y], [n - 1 - x, y], [x, n - 1 - y]].some(([a, b]) => canto(a, b));
    const on = em ? [[x, y], [n - 1 - x, y], [x, n - 1 - y]].some(([a, b]) => borda(a, b)) : hash(`${semente}|${x}|${y}`) < 0.48;
    if (on) rects += `<rect x="${x}" y="${y}" width="1" height="1"/>`;
  }
  return `<svg class="qr" viewBox="-2 -2 ${n + 4} ${n + 4}" role="img" aria-label="QR Code fictício, não pode ser pago"><rect x="-2" y="-2" width="${n + 4}" height="${n + 4}" fill="#fff"/><g fill="#003048">${rects}</g></svg>`;
}

export const paginaPagamento = {
  titulo: 'Pagamento',
  renderizar(raiz) {
    const topo = cabecalhoPagina({ rotulo: 'Pagamento simulado', iconeRotulo: 'check', titulo: 'Pagamento' });
    const pedido = lerPedido();
    if (!pedido) {
      raiz.innerHTML = pagina('area--pagamento', topo + estado({ iconeNome: 'busca', titulo: 'Nenhum pedido em andamento', texto: 'Escolha um voo ou hotel em um destino para chegar aqui.', acoes: [{ href: '#/viagens', rotulo: 'Ver destinos' }, { href: '#/reservas', rotulo: 'Minhas reservas', variante: 'secundario' }] }));
      return;
    }
    const s = { metodo: 'pix', cupom: '', etapa: 'dados' };
    raiz.innerHTML = pagina('area--pagamento', `<a class="voltar" href="${esc(pedido.voltar || '#/viagens')}">${icone('voltar')}Voltar às opções</a>${topo}
      <p class="aviso-ficticio">${seloFicticio('Simulação')} Nenhum valor é cobrado. Use dados de teste: o cartão 4111 1111 1111 1111 é aceito. Só os 4 últimos dígitos ficam guardados, neste navegador.</p>
      <div class="pagamento">
        <form class="pagamento__form" data-pagamento novalidate>
          <fieldset class="reserva-secao"><legend class="subtitulo">Titular</legend><div class="filtros">
            <div class="campo"><label for="p-nome">Nome completo</label><input id="p-nome" name="nome" autocomplete="name" maxlength="80" /><small data-erro-campo="nome"></small></div>
            <div class="campo"><label for="p-email">E-mail</label><input id="p-email" name="email" type="email" autocomplete="email" maxlength="80" /><small data-erro-campo="email"></small></div>
            <div class="campo"><label for="p-cpf">CPF</label><input id="p-cpf" name="cpf" inputmode="numeric" maxlength="14" placeholder="000.000.000-00" /><small data-erro-campo="cpf"></small></div>
          </div></fieldset>
          <fieldset class="reserva-secao"><legend class="subtitulo">Forma de pagamento</legend>
            <div class="metodos" role="radiogroup">${[['pix', 'Pix', '5% de desconto'], ['cartao', 'Cartão de crédito', 'Até 10× sem juros'], ['boleto', 'Boleto', 'Confirma em até 3 dias úteis']].map(([v, t, d]) => `<label class="metodo${v === s.metodo ? ' ativa' : ''}"><input type="radio" name="metodo" value="${v}"${v === s.metodo ? ' checked' : ''} /><strong>${t}</strong><span>${d}</span></label>`).join('')}</div>
            <div class="filtros" data-cartao hidden>
              <div class="campo"><label for="p-numero">Número do cartão</label><input id="p-numero" name="numero" inputmode="numeric" autocomplete="off" maxlength="23" placeholder="4111 1111 1111 1111" /><small data-erro-campo="numero"></small></div>
              <div class="campo"><label for="p-validade">Validade</label><input id="p-validade" name="validade" inputmode="numeric" autocomplete="off" maxlength="5" placeholder="MM/AA" /><small data-erro-campo="validade"></small></div>
              <div class="campo"><label for="p-cvv">CVV</label><input id="p-cvv" name="cvv" inputmode="numeric" autocomplete="off" maxlength="4" placeholder="123" /><small data-erro-campo="cvv"></small></div>
              <div class="campo"><label for="p-parcelas">Parcelas</label><select id="p-parcelas" name="parcelas" data-parcelas></select></div>
            </div>
          </fieldset>
          <p class="erro-form" role="alert" data-erro></p>
          <button class="btn btn--grande" type="submit" data-pagar></button>
        </form>
        <aside class="resumo-pedido resumo-pedido--lateral" aria-label="Resumo do pedido" data-resumo></aside>
      </div>`);
    const form = raiz.querySelector('[data-pagamento]');
    const resumo = raiz.querySelector('[data-resumo]');
    const valores = () => {
      const c = aplicarCupom(pedido.total, s.cupom);
      const pix = s.metodo === 'pix' ? Math.round(c.total * 0.05) : 0;
      return { ...c, pix, final: c.total - pix };
    };
    const desenhar = () => {
      const v = valores();
      resumo.innerHTML = `<h2 class="subtitulo">${esc(pedido.titulo)}</h2>
        <ul class="resumo-pedido__itens">${pedido.itens.map((i) => `<li><div><strong>${esc(i.descricao)}</strong><span class="texto-suave">${esc(i.detalhe)}</span></div><span>${formatarBRL(i.valor)}</span></li>`).join('')}</ul>
        <form class="cupom" data-cupom><div class="campo"><label for="p-cupom">Cupom</label><input id="p-cupom" name="cupom" maxlength="20" value="${esc(s.cupom)}" placeholder="Ex.: INTENT10" /></div><button class="btn btn--secundario" type="submit">Aplicar</button></form>
        ${s.cupom && !v.cupom ? '<p class="erro-form">Cupom inválido.</p>' : ''}
        <dl class="resumo-pedido__totais"><div><dt>Subtotal</dt><dd>${formatarBRL(pedido.total)}</dd></div>
          ${v.desconto ? `<div><dt>Cupom ${esc(s.cupom.toUpperCase())}</dt><dd>−${formatarBRL(v.desconto)}</dd></div>` : ''}
          ${v.pix ? `<div><dt>Desconto Pix (5%)</dt><dd>−${formatarBRL(v.pix)}</dd></div>` : ''}
          <div class="total"><dt>Total</dt><dd>${formatarBRL(v.final)}</dd></div></dl>`;
      form.querySelector('[data-cartao]').hidden = s.metodo !== 'cartao';
      form.querySelectorAll('.metodo').forEach((l) => l.classList.toggle('ativa', l.querySelector('input').checked));
      const sel = form.querySelector('[data-parcelas]');
      const atual = Number(sel.value) || 1;
      sel.innerHTML = parcelas(v.final).map((n) => `<option value="${n}"${n === atual ? ' selected' : ''}>${n}× de ${formatarBRL(v.final / n)}${n > 1 ? ' sem juros' : ''}</option>`).join('');
      form.querySelector('[data-pagar]').textContent = s.metodo === 'pix' ? `Gerar Pix de ${formatarBRL(v.final)}` : s.metodo === 'boleto' ? `Gerar boleto de ${formatarBRL(v.final)}` : `Pagar ${formatarBRL(v.final)}`;
    };
    resumo.addEventListener('submit', (e) => { e.preventDefault(); s.cupom = e.target.elements.cupom.value.trim(); desenhar(); });
    form.addEventListener('change', (e) => { if (e.target.name === 'metodo') { s.metodo = e.target.value; desenhar(); } });
    form.addEventListener('input', (e) => {
      const el = e.target;
      if (el.name === 'cpf') { const d = soDigitos(el.value).slice(0, 11); el.value = d.replace(/^(\d{3})(\d)/, '$1.$2').replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d)/, '.$1-$2'); }
      if (el.name === 'numero') el.value = soDigitos(el.value).slice(0, 19).replace(/(\d{4})(?=\d)/g, '$1 ');
      if (el.name === 'validade') el.value = soDigitos(el.value).slice(0, 4).replace(/^(\d{2})(\d)/, '$1/$2');
      if (el.name === 'cvv') el.value = soDigitos(el.value).slice(0, 4);
    });
    const concluir = (dados, extra) => {
      const v = valores();
      const nova = registrarReserva({ tipo: pedido.tipo, destinoId: pedido.destinoId, titulo: pedido.titulo, itens: pedido.itens, titular: dados.nome.trim(), total: v.final, desconto: v.desconto + v.pix, metodo: s.metodo, ...extra });
      limparPedido();
      notificar('Pagamento simulado aprovado. Reserva confirmada.');
      navegar(`reservas/${nova.codigo}`);
    };
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const dados = Object.fromEntries(new FormData(form));
      dados.metodo = s.metodo;
      const erros = validarPagamento(dados);
      form.querySelectorAll('[data-erro-campo]').forEach((el) => { el.textContent = erros[el.dataset.erroCampo] || ''; el.previousElementSibling.setAttribute('aria-invalid', String(!!erros[el.dataset.erroCampo])); });
      form.querySelector('[data-erro]').textContent = Object.keys(erros).length ? 'Confira os campos destacados.' : '';
      if (Object.keys(erros).length) { form.querySelector('[aria-invalid="true"]')?.focus(); return; }
      const botao = form.querySelector('[data-pagar]');
      if (s.metodo === 'cartao') {
        botao.disabled = true; botao.textContent = 'Processando pagamento simulado…';
        setTimeout(() => concluir(dados, { cartao: { bandeira: bandeira(dados.numero), final: soDigitos(dados.numero).slice(-4), parcelas: Number(dados.parcelas) } }), 1200);
        return;
      }
      const v = valores();
      const semente = `${dados.email}|${v.final}|${Date.now()}`;
      const codigo = s.metodo === 'pix'
        ? `00020126FICTICIO0014BR.GOV.BCB.PIX-INTENT-SIMULACAO520400005303986540${v.final}5802BR`
        : `00190.00009 0${String(Math.floor(hash(semente) * 1e9)).padStart(9, '0')} 00000.000000 1 ${String(v.final * 100).padStart(14, '0')}`;
      form.hidden = true;
      form.insertAdjacentHTML('afterend', `<section class="reserva-secao cobranca" aria-live="polite">
        <h2 class="subtitulo">${s.metodo === 'pix' ? 'Pix fictício gerado' : 'Boleto fictício gerado'}</h2>
        ${s.metodo === 'pix' ? qrFicticio(semente) : ''}
        <p class="texto-suave">${s.metodo === 'pix' ? 'Este QR Code e o código abaixo são de demonstração e não podem ser pagos em nenhum banco.' : 'Esta linha digitável é de demonstração e não pode ser paga.'}</p>
        <code class="cobranca__codigo">${esc(codigo)}</code>
        <div class="detalhe__acoes"><button class="btn" type="button" data-simular>Simular pagamento aprovado</button><button class="btn btn--secundario" type="button" data-trocar>Trocar forma de pagamento</button></div>
      </section>`);
      const caixa = form.nextElementSibling;
      caixa.querySelector('[data-simular]').addEventListener('click', () => concluir(dados, {}));
      caixa.querySelector('[data-trocar]').addEventListener('click', () => { caixa.remove(); form.hidden = false; });
      caixa.querySelector('[data-simular]').focus();
    });
    desenhar();
  },
};

// ---------- Minhas reservas e comprovante ----------
const ROTULO_METODO = { pix: 'Pix', cartao: 'Cartão de crédito', boleto: 'Boleto', 'sem-pagamento': 'Sem pagamento' };
const linhaReserva = (r) => `<li class="reserva-item${r.status === 'cancelada' ? ' cancelada' : ''}"><a href="#/reservas/${encodeURIComponent(r.codigo)}"><span class="reserva-item__icone">${icone(r.tipo === 'mesa' ? 'restaurante' : 'viagem')}</span><span><strong>${esc(r.titulo)}</strong><span class="texto-suave">Código ${esc(r.codigo)} · ${esc(r.itens?.[0]?.descricao || '')}</span></span><span class="reserva-item__fim">${r.total ? formatarBRL(r.total) : 'Sem custo'}<span class="selo${r.status === 'cancelada' ? '' : ' selo--barato'}">${r.status === 'cancelada' ? 'Cancelada' : 'Confirmada'}</span></span></a></li>`;

export const paginaReservas = {
  titulo: 'Minhas reservas',
  renderizar(raiz) {
    const lista = reservas();
    const topo = cabecalhoPagina({ rotulo: 'Simulação', iconeRotulo: 'check', titulo: 'Minhas reservas', descricao: 'Viagens e mesas reservadas na demonstração. Ficam salvas apenas neste navegador.' });
    raiz.innerHTML = pagina('area--reservas', topo + AVISO + (lista.length
      ? `<ul class="reservas">${lista.map(linhaReserva).join('')}</ul>`
      : estado({ iconeNome: 'viagem', titulo: 'Nenhuma reserva ainda', texto: 'Abra um destino e clique em "Passagens e hotéis", ou um restaurante demonstrativo e clique em "Reservar mesa".', acoes: [{ href: '#/viagens', rotulo: 'Ver destinos' }, { href: '#/restaurantes', rotulo: 'Ver restaurantes', variante: 'secundario' }] })));
  },
};

export const paginaComprovante = {
  titulo: 'Comprovante',
  renderizar(raiz, { params }) {
    const voltar = `<a class="voltar" href="#/reservas">${icone('voltar')}Minhas reservas</a>`;
    const r = buscarReserva(params.codigo);
    if (!r) {
      raiz.innerHTML = pagina('area--reservas', voltar + estado({ iconeNome: 'busca', titulo: 'Reserva não encontrada', texto: 'As reservas ficam salvas só no navegador em que foram feitas.' }));
      return;
    }
    const cartao = r.cartao ? ` · ${esc(r.cartao.bandeira)} final ${esc(r.cartao.final)} · ${r.cartao.parcelas}×` : '';
    raiz.innerHTML = pagina('area--reservas', `${voltar}
      <article class="comprovante${r.status === 'cancelada' ? ' cancelada' : ''}">
        <header><span class="selo selo--ficticio">Comprovante fictício</span><span class="selo${r.status === 'cancelada' ? '' : ' selo--barato'}">${r.status === 'cancelada' ? 'Cancelada' : 'Confirmada'}</span>
          <h1>${esc(r.titulo)}</h1><p class="comprovante__codigo">Código da reserva <strong>${esc(r.codigo)}</strong></p></header>
        <ul class="resumo-pedido__itens">${(r.itens || []).map((i) => `<li><div><strong>${esc(i.descricao)}</strong><span class="texto-suave">${esc(i.detalhe)}</span></div><span>${i.valor ? formatarBRL(i.valor) : ''}</span></li>`).join('')}</ul>
        <dl class="ficha">
          <div><dt>Titular</dt><dd>${esc(r.titular || '—')}</dd></div>
          <div><dt>Pagamento</dt><dd>${esc(ROTULO_METODO[r.metodo] || '—')}${cartao}${r.desconto ? ` · economia de ${formatarBRL(r.desconto)}` : ''}</dd></div>
          <div><dt>Total</dt><dd><strong>${r.total ? formatarBRL(r.total) : 'Sem custo'}</strong></dd></div>
          <div><dt>Feita em</dt><dd>${esc(new Date(r.criadaEm).toLocaleString('pt-BR'))}${r.canceladaEm ? `<br /><span class="texto-suave">Cancelada em ${esc(new Date(r.canceladaEm).toLocaleString('pt-BR'))}</span>` : ''}</dd></div>
        </dl>
        <div class="detalhe__acoes">
          <button class="btn btn--secundario" type="button" data-imprimir>Imprimir</button>
          ${r.status === 'confirmada' ? '<button class="btn btn--perigo-texto btn--texto" type="button" data-cancelar>Cancelar reserva</button>' : ''}
        </div>
      </article>
      <p class="nota-rodape">Simulação: nenhuma companhia, hotel ou restaurante recebeu esta reserva e nenhum valor foi cobrado${r.total ? '; o cancelamento devolveria o valor (simulado)' : ''}.</p>`);
    raiz.querySelector('[data-imprimir]').addEventListener('click', () => window.print());
    raiz.querySelector('[data-cancelar]')?.addEventListener('click', () => {
      if (!window.confirm('Cancelar esta reserva simulada?')) return;
      cancelarReserva(r.codigo);
      notificar('Reserva simulada cancelada.');
      paginaComprovante.renderizar(raiz, { params });
    });
  },
};
