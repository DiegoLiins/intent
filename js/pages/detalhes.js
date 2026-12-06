import { esc, on } from '../core/dom.js';
import * as dados from '../services/data-service.js';
import { rotulo } from '../services/vocabulario.js';
import * as ui from '../components/ui.js';
import { capa, botoesAcao } from '../components/cards.js';

function voltar(href, texto) {
  return `<a class="voltar" href="${href}">← ${esc(texto)}</a>`;
}

function mapa(r) {
  return `<figure class="mapa">
    <svg viewBox="0 0 100 70" role="img" aria-label="Mapa ilustrativo fictício com a localização de ${esc(r.nome)}">
      <rect width="100" height="70" class="mapa__fundo"/>
      <path d="M0 20h100M0 45h100M25 0v70M60 0v70M80 0v70" class="mapa__rua"/>
      <path d="M0 62c20-6 35 4 55-2s30-8 45-4v14H0z" class="mapa__agua"/>
      <g transform="translate(${r.mapa.x} ${16 + r.mapa.y * 0.55})">
        <path d="M0 0c-4-5-6-8-6-11a6 6 0 0 1 12 0c0 3-2 6-6 11z" class="mapa__pin"/>
        <circle cy="-11" r="2.2" fill="#fff"/>
      </g>
    </svg>
    <figcaption>Mapa ilustrativo — localização fictícia em ${esc(r.bairro)}, ${esc(r.cidade)}.</figcaption>
  </figure>`;
}

async function montarDetalhe(raiz, tipo, id, render) {
  const desenhar = async () => {
    raiz.innerHTML = `<section class="container">${ui.carregando()}</section>`;
    try {
      const item = await dados.porId(tipo, id);
      raiz.innerHTML = `<section class="container">${item ? render(item) : ui.vazio('Item não encontrado', 'Ele pode ter sido removido dos dados de demonstração.', `<a class="btn" href="#/${tipo === 'restaurantes' ? 'restaurantes' : 'viagens'}">Ver todos</a>`)}</section>`;
      if (item) document.title = `${item.nome} · INTENT`;
    } catch (e) {
      raiz.innerHTML = `<section class="container">${ui.erro(e.message)}</section>`;
    }
  };
  const off = on(raiz, 'click', '[data-tentar]', desenhar);
  await desenhar();
  return off;
}

export const restauranteDetalhe = {
  titulo: 'Restaurante',
  montar: (raiz, { params }) => montarDetalhe(raiz, 'restaurantes', params.id, (r) => `
    ${voltar('#/restaurantes', 'Restaurantes')}
    <article class="detalhe">
      ${capa(r.cor, 'restaurante', 'capa--grande')}
      <div class="detalhe__cabecalho">
        <div>
          <p class="card__categoria">${esc(rotulo('restaurantes', 'categoria', r.categoria))} ${ui.seloFicticio('Restaurante fictício')}</p>
          <h1>${esc(r.nome)}</h1>
          <p class="card__meta">${ui.estrelas(r.nota)} <span>${r.nota.toFixed(1)} · ${r.avaliacoes} avaliações demonstrativas</span> ${ui.preco(r.preco)}</p>
        </div>
        ${botoesAcao('restaurantes', r.id, r.nome)}
      </div>
      <p class="detalhe__desc">${esc(r.descricao)}</p>
      <div class="detalhe__grade">
        <dl class="ficha">
          <div><dt>Endereço (fictício)</dt><dd>${esc(r.endereco)}, ${esc(r.cidade)}</dd></div>
          <div><dt>Horário</dt><dd>${esc(r.horario)}</dd></div>
          <div><dt>Refeições</dt><dd>${r.refeicoes.map((v) => esc(rotulo('restaurantes', 'refeicao', v))).join(', ')}</dd></div>
          <div><dt>Destaques</dt><dd>${r.tags.map((v) => `<span class="chip chip--mini">${esc(rotulo('restaurantes', 'tags', v))}</span>`).join(' ') || '—'}</dd></div>
        </dl>
        ${mapa(r)}
      </div>
      <h2>Avaliações demonstrativas</h2>
      <ul class="comentarios">
        ${r.comentarios.map((c) => `<li><p class="card__meta">${ui.estrelas(c.nota)} <b>${esc(c.autor)}</b></p><p>${esc(c.texto)}</p></li>`).join('')}
      </ul>
      <p class="nota-demo">Sem reservas ou pagamentos: este é um projeto demonstrativo.</p>
    </article>`),
};

export const destinoDetalhe = {
  titulo: 'Destino',
  montar: (raiz, { params }) => montarDetalhe(raiz, 'destinos', params.id, (d) => `
    ${voltar('#/viagens', 'Viagens')}
    <article class="detalhe">
      ${capa(d.cor, d.tipos[0], 'capa--grande')}
      <div class="detalhe__cabecalho">
        <div>
          <p class="card__categoria">${esc(d.pais)} · ${esc(rotulo('viagens', 'regiao', d.regiao))} ${ui.seloFicticio('Dados indicativos')}</p>
          <h1>${esc(d.nome)}</h1>
          <p class="card__meta">${d.tipos.map((t) => `<span class="chip chip--mini">${esc(rotulo('viagens', 'tipo', t))}</span>`).join('')}</p>
        </div>
        ${botoesAcao('destinos', d.id, d.nome)}
      </div>
      <p class="detalhe__desc">${esc(d.descricao)}</p>
      <dl class="ficha ficha--linha">
        <div><dt>Custo estimado</dt><dd>${ui.preco(d.custo, 'Custo')}</dd></div>
        <div><dt>Duração sugerida</dt><dd>${d.duracaoDias} dias</dd></div>
        <div><dt>Melhor época</dt><dd>${esc(d.melhorEpoca)}</dd></div>
        <div><dt>Clima</dt><dd>${esc(rotulo('viagens', 'clima', d.clima))}</dd></div>
      </dl>
      <h2>Atrações</h2>
      <ul class="lista-atracoes">${d.atracoes.map((a) => `<li>${esc(a)}</li>`).join('')}</ul>
      <p class="nota-demo">Custo, duração e época são estimativas de demonstração. Confira fontes oficiais antes de planejar.</p>
    </article>`),
};
