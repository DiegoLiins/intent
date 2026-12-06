// Preferências: mostra o que o INTENT aprendeu localmente (estimativas demonstrativas) e permite apagar os dados.
import { carregarTudo } from './data.js';
import { rotulo } from './labels.js';
import { limpar } from './storage.js';
import { favoritos, notificarMudanca } from './selections.js';
import { apagarHistorico, apagarPreferencias, definirAtiva, lerDados, perfilAtual, removerAvaliacao, resumo } from './personalization.js';
import { ROTULOS_INTENCAO } from './search.js';
import { cabecalhoPagina, carregando, esc, estado, icone, notificar, pagina } from './ui.js';

let confirmando = false;
const DATA = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
const ROTA = { restaurantes: 'restaurantes', destinos: 'viagens' };
const NOME_PRECO = { restaurantes: (n) => '$'.repeat(n), destinos: (n) => rotulo(n, 'destinos', 'orcamento') };

function barras(mapa, rotular, vazio) {
  const { preferidos, evitados } = resumo(mapa);
  if (!preferidos.length && !evitados.length) return `<p class="texto-suave">${vazio}</p>`;
  return `${preferidos.length ? `<ul class="barras">${preferidos.slice(0, 5).map((p) => `<li>
      <span class="barras__nome">${esc(rotular(p.valor))}</span>
      <span class="barras__trilho" aria-hidden="true"><span style="width:${p.percentual}%"></span></span>
      <span class="barras__valor">${p.percentual}%</span>
    </li>`).join('')}</ul>` : ''}
    ${evitados.length ? `<p class="texto-suave barras__evitados">Menos interesse: ${evitados.map((e) => esc(rotular(e.valor))).join(', ')}</p>` : ''}`;
}

function cartaoPainel(titulo, conteudo, extra = '') {
  return `<section class="painel pref-bloco"><div class="pref-bloco__topo"><h2>${titulo}</h2>${extra}</div>${conteudo}</section>`;
}

function desenhar(raiz, cat) {
  const dados = lerDados();
  const perfil = perfilAtual(cat);
  const nome = (tipo, id) => cat[tipo].find((x) => x.id === id)?.nome;
  const topo = cabecalhoPagina({ rotulo: 'Sua experiência', iconeRotulo: 'ajustes', titulo: 'Preferências', descricao: 'O que o INTENT aprendeu com as suas ações neste navegador. Nada é enviado para servidores.' });

  const aviso = `<div class="pref-aviso">
      <label class="interruptor">
        <input type="checkbox" role="switch" data-pref-ativa ${dados.ativa ? 'checked' : ''} />
        <span class="interruptor__trilho" aria-hidden="true"></span>
        <span><strong>Usar minhas preferências nas recomendações</strong><br /><span class="texto-suave">${dados.ativa ? 'Ativada: suas ações ajustam a ordem dos resultados.' : 'Desativada: nada novo é registrado e os resultados não são ajustados.'}</span></span>
      </label>
      <details class="pref-como">
        <summary>Como funciona</summary>
        <p>Os indicadores são <strong>estimativas demonstrativas</strong> calculadas por regras simples, não por um modelo de Machine Learning. Contam: favoritos (+3), “Mais assim” (+3), “Não me interessa” (−3), destinos salvos nas ideias (+2), itens adicionados à comparação (+1) e categorias ou preços citados nas pesquisas (+1). Ações recentes pesam mais: o peso cai pela metade a cada 14 dias. Apenas visualizar um item não conta como aprovação.</p>
      </details>
    </div>`;

  const categorias = cartaoPainel('Categorias mais selecionadas', `<div class="pref-colunas">
      <div><h3>Restaurantes</h3>${barras(perfil.restaurantes.categorias, (v) => rotulo(v, 'restaurantes', 'categoria'), 'Ainda não há sinais suficientes.')}</div>
      <div><h3>Destinos</h3>${barras(perfil.destinos.categorias, (v) => rotulo(v, 'destinos', 'categoria'), 'Ainda não há sinais suficientes.')}</div>
    </div><p class="nota-rodape">Estimativa demonstrativa.</p>`);

  const precos = cartaoPainel('Faixas de preço preferidas', `<div class="pref-colunas">
      <div><h3>Restaurantes</h3>${barras(perfil.restaurantes.precos, (v) => NOME_PRECO.restaurantes(Number(v)), 'Ainda não há sinais suficientes.')}</div>
      <div><h3>Orçamento de viagem</h3>${barras(perfil.destinos.precos, (v) => NOME_PRECO.destinos(Number(v)), 'Ainda não há sinais suficientes.')}</div>
    </div><p class="nota-rodape">Estimativa demonstrativa.</p>`);

  const avaliacoes = Object.entries(dados.avaliacoes).map(([k, a]) => { const [tipo, id] = k.split(':'); return { tipo, id, valor: a.valor, nome: nome(tipo, id) }; }).filter((a) => a.nome);
  const contagem = (acao) => dados.interacoes.filter((i) => i.acao === acao).length;
  const interacoes = cartaoPainel('Interações positivas e negativas', `${avaliacoes.length ? `<ul class="pref-lista">${avaliacoes.map((a) => `<li>
      <span class="pref-marca pref-marca--${a.valor === 1 ? 'positiva' : 'negativa'}">${icone(a.valor === 1 ? 'gostei' : 'naogostei')}${a.valor === 1 ? 'Mais assim' : 'Não me interessa'}</span>
      <a href="#/${ROTA[a.tipo]}/${encodeURIComponent(a.id)}">${esc(a.nome)}</a>
      <button type="button" class="btn btn--texto btn--pequeno" data-desfazer="${a.tipo}:${esc(a.id)}" aria-label="Desfazer avaliação de ${esc(a.nome)}">Desfazer</button>
    </li>`).join('')}</ul>` : '<p class="texto-suave">Use “Mais assim” ou “Não me interessa” nos resultados e detalhes para ajustar as recomendações.</p>'}
    <p class="texto-suave pref-contagem">${contagem('comparar')} ${contagem('comparar') === 1 ? 'item adicionado' : 'itens adicionados'} à comparação · ${contagem('ideia')} ${contagem('ideia') === 1 ? 'destino salvo' : 'destinos salvos'} nas ideias</p>`);

  const historico = cartaoPainel('Histórico recente', dados.historico.length
    ? `<ol class="pref-lista pref-historico">${dados.historico.slice(0, 10).map((h) => `<li>
        <a href="#/resultados?q=${encodeURIComponent(h.texto)}">${esc(h.texto)}</a>
        <span class="texto-suave">${esc(ROTULOS_INTENCAO[h.intent] || '')} · ${DATA.format(new Date(h.data))}</span>
      </li>`).join('')}</ol>`
    : '<p class="texto-suave">Nenhuma pesquisa registrada.</p>',
  dados.historico.length ? '<button type="button" class="btn btn--texto btn--pequeno" data-apagar-historico>Apagar histórico</button>' : '');

  const favs = ['restaurantes', 'destinos'].map((t) => ({ t, itens: favoritos(t).map((id) => ({ id, nome: nome(t, id) })).filter((x) => x.nome) }));
  const listaFavs = favs.some((f) => f.itens.length)
    ? `<div class="pref-colunas">${favs.map((f) => `<div><h3>${f.t === 'restaurantes' ? 'Restaurantes' : 'Destinos'} (${f.itens.length})</h3>${f.itens.length ? `<ul class="pref-lista">${f.itens.map((x) => `<li><a href="#/${ROTA[f.t]}/${encodeURIComponent(x.id)}">${esc(x.nome)}</a></li>`).join('')}</ul>` : '<p class="texto-suave">Nenhum.</p>'}</div>`).join('')}</div>`
    : '<p class="texto-suave">Nenhum favorito ainda.</p>';
  const favoritosBloco = cartaoPainel('Favoritos', listaFavs, '<a class="btn btn--texto btn--pequeno" href="#/favoritos">Ver favoritos</a>');

  const dadosLocais = cartaoPainel('Dados locais', `<p class="texto-suave">Tudo fica salvo apenas neste navegador (localStorage).</p>
    <div class="pref-acoes">
      <button type="button" class="btn btn--secundario" data-apagar-preferencias>Apagar preferências e histórico</button>
      ${confirmando
        ? `<span class="pref-confirmar" role="alert">Apagar favoritos, comparação, ideias, preferências e histórico?
            <button type="button" class="btn btn--perigo" data-confirmar-limpeza>Sim, apagar tudo</button>
            <button type="button" class="btn btn--texto" data-cancelar-limpeza>Cancelar</button></span>`
        : '<button type="button" class="btn btn--texto btn--perigo-texto" data-limpar-tudo>Apagar todos os dados locais</button>'}
    </div>`);

  raiz.innerHTML = pagina('area--preferencias', topo + aviso + `<div class="pref-grade">${categorias}${precos}${interacoes}${historico}${favoritosBloco}${dadosLocais}</div>`);
  const container = raiz.querySelector('.area--preferencias');
  container.addEventListener('change', (e) => {
    if (!e.target.matches('[data-pref-ativa]')) return;
    definirAtiva(e.target.checked);
    notificar(e.target.checked ? 'Personalização ativada.' : 'Personalização desativada.');
  });
  container.addEventListener('click', (e) => {
    const alvo = e.target.closest('button');
    if (!alvo) return;
    if (alvo.dataset.desfazer) { const [t, id] = alvo.dataset.desfazer.split(':'); removerAvaliacao(t, id); notificar('Avaliação desfeita.'); }
    else if ('apagarHistorico' in alvo.dataset) { apagarHistorico(); notificar('Histórico apagado.'); }
    else if ('apagarPreferencias' in alvo.dataset) { apagarPreferencias(); notificar('Preferências e histórico apagados. Favoritos foram mantidos.'); }
    else if ('limparTudo' in alvo.dataset) { confirmando = true; desenhar(raiz, cat); raiz.querySelector('[data-confirmar-limpeza]')?.focus(); }
    else if ('cancelarLimpeza' in alvo.dataset) { confirmando = false; desenhar(raiz, cat); raiz.querySelector('[data-limpar-tudo]')?.focus(); }
    else if ('confirmarLimpeza' in alvo.dataset) { confirmando = false; limpar(); notificarMudanca('tudo'); notificar('Todos os dados locais foram apagados.'); }
  });
}

export const paginaPreferencias = {
  titulo: 'Preferências',
  async renderizar(raiz) {
    if (!raiz.querySelector('.area--preferencias')) { confirmando = false; raiz.innerHTML = pagina('area--preferencias', carregando()); }
    let cat;
    try {
      cat = await carregarTudo();
    } catch (erro) {
      raiz.innerHTML = pagina('area--preferencias', estado({ iconeNome: 'alerta', erro: true, titulo: 'Não foi possível carregar as preferências', texto: erro.message }));
      return;
    }
    desenhar(raiz, cat);
  },
};
