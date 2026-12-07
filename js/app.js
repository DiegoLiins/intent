// Ponto de entrada: registra as rotas, controla o menu, favoritos e comparação, e inicia a aplicação.
import { CONFIG } from './config.js';
import { iniciar, recarregar, registrar, rotaAtual } from './router.js';
import { cabecalhoPagina, estado, notificar, pagina } from './ui.js';
import { estadoBotao } from './cards.js';
import { alternarComparacao, alternarFavorito, alternarIdeia, aoMudar, limparComparacao, totalComparacao } from './selections.js';
import { paginaInicio } from './intent.js';
import { paginaRestaurantes, paginaRestauranteDetalhe } from './restaurants.js';
import { paginaRestaurantesReais } from './real-restaurants.js';
import { paginaViagens, paginaDestinoDetalhe } from './travel.js';
import { paginaResultados } from './recommendations.js';
import { paginaFavoritos } from './favorites.js';
import { paginaComparar } from './comparison.js';
import { paginaIdeias } from './ideas.js';
import { paginaPreferencias } from './preferences.js';
import { paginaMapa } from './map.js';
import { paginaComprovante, paginaMesa, paginaPagamento, paginaReservas, paginaViagemReserva } from './checkout.js';
import { iniciarTema } from './theme.js';
import { avaliar, registrarInteracao } from './personalization.js';

const paginaNaoEncontrada = {
  titulo: 'Página não encontrada',
  renderizar(raiz) {
    raiz.innerHTML = pagina('', cabecalhoPagina({ rotulo: 'Erro 404', iconeRotulo: 'alerta', titulo: 'Página não encontrada' }) + estado({ iconeNome: 'busca', titulo: 'Este endereço não existe', texto: 'Confira o link ou volte para o início.', acoes: [{ href: '#/', rotulo: 'Voltar ao início' }] }));
  },
};

const botaoMenu = document.querySelector('.topo__menu');
const nav = document.getElementById('nav-principal');
const contador = document.querySelector('[data-contador-comparacao]');

function abrirMenu(aberto) {
  nav.classList.toggle('aberto', aberto);
  botaoMenu.setAttribute('aria-expanded', String(aberto));
  botaoMenu.setAttribute('aria-label', aberto ? 'Fechar menu' : 'Abrir menu');
}
botaoMenu.addEventListener('click', () => abrirMenu(!nav.classList.contains('aberto')));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && nav.classList.contains('aberto')) { abrirMenu(false); botaoMenu.focus(); }
});
matchMedia('(min-width: 1041px)').addEventListener('change', () => abrirMenu(false));

function marcarNavegacao({ secao }) {
  abrirMenu(false);
  nav.querySelectorAll('[data-rota]').forEach((link) => {
    if (link.dataset.rota === ({ 'restaurantes-reais': 'restaurantes', pagamento: 'reservas' }[secao] ?? secao)) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
}

function atualizarContador() {
  const n = totalComparacao();
  contador.hidden = n === 0;
  contador.innerHTML = `${n}<span class="visualmente-oculto"> na comparação</span>`;
}

document.addEventListener('click', (e) => {
  if (nav.classList.contains('aberto') && !e.target.closest('.topo')) abrirMenu(false);

  const botao = e.target.closest('[data-acao]');
  if (botao) {
    const [tipo, id] = botao.dataset.item.split(':');
    const nome = botao.dataset.nome;
    const plural = tipo === 'destinos' ? 'destinos' : 'restaurantes';
    if (botao.dataset.acao === 'favorito') {
      const ativo = alternarFavorito(tipo, id);
      if (ativo) { botao.classList.remove('pulso'); void botao.offsetWidth; botao.classList.add('pulso'); }
      notificar(ativo ? `${nome} foi adicionado aos favoritos.` : `${nome} foi removido dos favoritos.`, ativo ? { href: '#/favoritos', rotuloAcao: 'Ver favoritos' } : {});
    } else if (botao.dataset.acao === 'comparar' || botao.dataset.acao === 'remover-comparacao') {
      const r = alternarComparacao(tipo, id);
      const max = CONFIG.comparacaoMax;
      if (r.cheio) notificar(`Você já escolheu ${max} ${plural}. Remova um para adicionar outro.`, { href: '#/comparar', rotuloAcao: 'Ver comparação' });
      else if (r.ativo) { registrarInteracao(tipo, id, 'comparar'); notificar(`${nome} entrou na comparação (${r.total} de ${max}).`, { href: '#/comparar', rotuloAcao: 'Comparar' }); }
      else notificar(`${nome} saiu da comparação.`);
    } else if (botao.dataset.acao === 'ideia') {
      const ativo = alternarIdeia(id);
      if (ativo) registrarInteracao('destinos', id, 'ideia');
      notificar(ativo ? `${nome} foi salvo nas ideias de viagem.` : `${nome} foi removido das ideias de viagem.`, ativo ? { href: '#/ideias', rotuloAcao: 'Ver ideias' } : {});
    } else if (botao.dataset.acao === 'gostei' || botao.dataset.acao === 'nao-gostei') {
      const valor = avaliar(tipo, id, botao.dataset.acao === 'gostei' ? 1 : -1);
      notificar(valor === 1 ? `Anotado: vamos priorizar opções como ${nome}.` : valor === -1 ? `Anotado: ${nome} vai aparecer menos nas recomendações.` : `Marcação removida de ${nome}.`, valor ? { href: '#/preferencias', rotuloAcao: 'Preferências' } : {});
    }
    return;
  }
  const limpar = e.target.closest('[data-limpar-comparacao]');
  if (limpar) { limparComparacao(limpar.dataset.limparComparacao); notificar('A comparação foi limpa.'); }
});

aoMudar(() => {
  document.querySelectorAll('.btn-acao[data-acao]').forEach(estadoBotao);
  atualizarContador();
  if (['favoritos', 'comparar', 'preferencias'].includes(rotaAtual()?.secao)) recarregar();
});
window.addEventListener('storage', (e) => {
  if (e.key === CONFIG.storage.chave) { atualizarContador(); recarregar(); }
});

registrar('', paginaInicio);
registrar('restaurantes', paginaRestaurantes);
registrar('restaurantes/:id', paginaRestauranteDetalhe);
registrar('restaurantes-reais', paginaRestaurantesReais);
registrar('viagens/:id/reservar', paginaViagemReserva);
registrar('restaurantes/:id/reservar', paginaMesa);
registrar('pagamento', paginaPagamento);
registrar('reservas', paginaReservas);
registrar('reservas/:codigo', paginaComprovante);
registrar('viagens', paginaViagens);
registrar('viagens/:id', paginaDestinoDetalhe);
registrar('ideias', paginaIdeias);
registrar('mapa', paginaMapa);
registrar('preferencias', paginaPreferencias);
registrar('resultados', paginaResultados);
registrar('favoritos', paginaFavoritos);
registrar('comparar', paginaComparar);
iniciarTema();
atualizarContador();
iniciar(document.getElementById('app'), { naoEncontrada: paginaNaoEncontrada, onMudar: marcarNavegacao });
