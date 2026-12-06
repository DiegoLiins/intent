// Ideias de viagem: destinos guardados em etapas (quero conhecer, planejando, já visitei), com anotações.
import { carregarDestinos } from './data.js';
import { rotulo } from './labels.js';
import { atualizarIdeia, alternarIdeia, ETAPAS, ideias, LIMITE_NOTA } from './selections.js';
import { registrarInteracao } from './personalization.js';
import { cabecalhoPagina, carregando, debounce, esc, estado, icone, notificar, pagina } from './ui.js';
import { formatarBRL, textoDuracao, textoOrcamento } from './cards.js';

function cartaoIdeia(ideia, d) {
  const idCampo = `nota-${d.id}`;
  return `<li class="ideia" data-ideia-id="${esc(d.id)}">
    <div class="ideia__topo">
      <img src="${esc(d.imagem)}" alt="" width="800" height="500" />
      <div>
        <a class="ideia__nome" href="#/viagens/${encodeURIComponent(d.id)}">${esc(d.nome)}</a>
        <p class="texto-suave">${esc(d.pais)} · ${esc(rotulo(d.categoria, 'destinos', 'categoria'))}</p>
        <p class="texto-suave">${textoOrcamento(d.orcamento)} · ${textoDuracao(d.duracao)}</p>
      </div>
    </div>
    <div class="campo"><label for="etapa-${esc(d.id)}">Etapa</label>
      <select id="etapa-${esc(d.id)}" data-etapa>${Object.entries(ETAPAS).map(([v, t]) => `<option value="${v}"${v === ideia.etapa ? ' selected' : ''}>${t}</option>`).join('')}</select>
    </div>
    <div class="campo"><label for="${esc(idCampo)}">Anotações</label>
      <textarea id="${esc(idCampo)}" data-nota rows="3" maxlength="${LIMITE_NOTA}" placeholder="Ex.: ir com a família nas férias de julho">${esc(ideia.nota)}</textarea>
      <span class="ideia__salvo texto-suave" aria-live="polite"></span>
    </div>
    <button type="button" class="btn btn--texto btn--pequeno" data-remover-ideia data-nome="${esc(d.nome)}">${icone('fechar')}Remover</button>
  </li>`;
}

function desenhar(raiz, destinos) {
  const topo = cabecalhoPagina({ rotulo: 'Planejar sonhos', iconeRotulo: 'escrever', titulo: 'Ideias de viagem', descricao: 'Organize destinos por etapa e anote o que quiser. Fica salvo apenas neste navegador.' });
  const lista = ideias().map((i) => [i, destinos.find((d) => d.id === i.id)]).filter(([, d]) => d);
  const livres = destinos.filter((d) => !lista.some(([, x]) => x.id === d.id));
  const adicionar = livres.length ? `<form class="ideias__adicionar" data-adicionar-ideia>
      <div class="campo"><label for="nova-ideia">Adicionar destino</label>
        <select id="nova-ideia" name="destino" required><option value="">Escolha um destino</option>${livres.map((d) => `<option value="${esc(d.id)}">${esc(d.nome)} (${esc(d.pais)})</option>`).join('')}</select>
      </div>
      <button type="submit" class="btn">Adicionar</button>
    </form>` : '';

  if (!lista.length) {
    raiz.innerHTML = pagina('area--viagens area--ideias', topo + adicionar + estado({ iconeNome: 'escrever', titulo: 'Nenhuma ideia de viagem ainda', texto: 'Escolha um destino acima ou use "Salvar nas ideias" na página de um destino.', acoes: [{ href: '#/viagens', rotulo: 'Explorar destinos' }] }));
    return;
  }
  const planejando = lista.filter(([i]) => i.etapa === 'planejando').map(([, d]) => d.orcamento);
  const resumo = planejando.length
    ? `<p class="ideias__resumo">Em planejamento: ${planejando.length} ${planejando.length === 1 ? 'destino' : 'destinos'} · orçamento demonstrativo somado de ${formatarBRL(planejando.reduce((n, o) => n + o.minimo, 0))} a ${formatarBRL(planejando.reduce((n, o) => n + o.maximo, 0))} por pessoa.</p>`
    : '';
  raiz.innerHTML = pagina('area--viagens area--ideias', `${topo}${adicionar}${resumo}
    <div class="ideias">${Object.entries(ETAPAS).map(([etapa, titulo]) => {
      const itens = lista.filter(([i]) => i.etapa === etapa);
      return `<section class="ideias__coluna" aria-labelledby="etapa-titulo-${etapa}">
        <h2 id="etapa-titulo-${etapa}">${titulo} <span class="texto-suave">(${itens.length})</span></h2>
        ${itens.length ? `<ul class="ideias__lista">${itens.map(([i, d]) => cartaoIdeia(i, d)).join('')}</ul>` : '<p class="ideias__vazio texto-suave">Nenhum destino nesta etapa.</p>'}
      </section>`;
    }).join('')}</div>
    <p class="nota-rodape">Orçamentos e durações são estimativas demonstrativas. O INTENT não vende passagens nem faz reservas.</p>`);
}

export const paginaIdeias = {
  titulo: 'Ideias de viagem',
  async renderizar(raiz) {
    raiz.innerHTML = pagina('area--viagens', carregando('Carregando ideias…'));
    let destinos;
    try {
      destinos = await carregarDestinos();
    } catch (erro) {
      raiz.innerHTML = pagina('area--viagens', estado({ iconeNome: 'alerta', erro: true, titulo: 'Não foi possível carregar as ideias', texto: erro.message }));
      return;
    }
    desenhar(raiz, destinos);
    const salvarNota = debounce((id, valor, aviso) => { atualizarIdeia(id, { nota: valor }); aviso.textContent = 'Salvo'; }, 400);
    raiz.oninput = (e) => {
      if (!e.target.matches('[data-nota]')) return;
      const item = e.target.closest('[data-ideia-id]');
      const aviso = item.querySelector('.ideia__salvo');
      aviso.textContent = 'Salvando…';
      salvarNota(item.dataset.ideiaId, e.target.value, aviso);
    };
    raiz.onchange = (e) => {
      if (!e.target.matches('[data-etapa]')) return;
      const id = e.target.closest('[data-ideia-id]').dataset.ideiaId;
      atualizarIdeia(id, { etapa: e.target.value });
      notificar(`Destino movido para "${ETAPAS[e.target.value]}".`);
      desenhar(raiz, destinos);
      document.getElementById(`etapa-${id}`)?.focus();
    };
    raiz.onsubmit = (e) => {
      if (!e.target.matches('[data-adicionar-ideia]')) return;
      e.preventDefault();
      const id = e.target.elements.destino.value;
      const d = destinos.find((x) => x.id === id);
      if (!d) return;
      alternarIdeia(id);
      registrarInteracao('destinos', id, 'ideia');
      notificar(`${d.nome} foi adicionado às ideias de viagem.`);
      desenhar(raiz, destinos);
      document.getElementById(`etapa-${id}`)?.focus();
    };
    raiz.onclick = (e) => {
      const botao = e.target.closest('[data-remover-ideia]');
      if (!botao) return;
      alternarIdeia(botao.closest('[data-ideia-id]').dataset.ideiaId);
      notificar(`${botao.dataset.nome} foi removido das ideias de viagem.`);
      desenhar(raiz, destinos);
      document.getElementById('nova-ideia')?.focus();
    };
  },
};
