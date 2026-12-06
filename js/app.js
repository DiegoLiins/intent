// Ponto de entrada: registra as rotas, controla o menu, favoritos e comparação, e inicia a aplicação.
import { CONFIG } from './config.js';
import { iniciar, recarregar, registrar, rotaAtual } from './router.js';
import { estado, notificar, pagina } from './ui.js';
import { estadoBotao } from './cards.js';
import { alternarComparacao, alternarFavorito, aoMudar, limparComparacao, totalComparacao } from './selections.js';
import { paginaInicio } from './intent.js';
import { paginaRestaurantes, paginaRestauranteDetalhe } from './restaurants.js';
import { paginaViagens, paginaDestinoDetalhe } from './travel.js';
import { paginaResultados } from './recommendations.js';
import { paginaFavoritos } from './favorites.js';
import { paginaComparar } from './comparison.js';

const paginaNaoEncontrada = {
  titulo: 'Página não encontrada',
  renderizar(raiz) {
    raiz.innerHTML = pagina('', estado({ iconeNome: 'busca', titulo: 'Página não encontrada', texto: 'O endereço acessado não existe.', acoes: [{ href: '#/', rotulo: 'Voltar ao início' }] }));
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
matchMedia('(min-width: 761px)').addEventListener('change', () => abrirMenu(false));

function marcarNavegacao({ secao }) {
  abrirMenu(false);
  nav.querySelectorAll('[data-rota]').forEach((link) => {
    if (link.dataset.rota === secao) link.setAttribute('aria-current', 'page');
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

  const fav = e.target.closest('[data-favorito]');
  if (fav) {
    const [tipo, id] = fav.dataset.favorito.split(':');
    const ativo = alternarFavorito(tipo, id);
    if (ativo) { fav.classList.remove('pulso'); void fav.offsetWidth; fav.classList.add('pulso'); }
    notificar(ativo ? `${fav.dataset.nome} foi adicionado aos favoritos.` : `${fav.dataset.nome} foi removido dos favoritos.`,
      ativo ? { href: '#/favoritos', rotuloAcao: 'Ver favoritos' } : {});
    return;
  }
  const cmp = e.target.closest('[data-comparar]');
  if (cmp) {
    const [tipo, id] = cmp.dataset.comparar.split(':');
    const r = alternarComparacao(tipo, id);
    const max = CONFIG.comparacaoMax;
    if (r.cheio) notificar(`Você já escolheu ${max} restaurantes. Remova um para adicionar outro.`, { href: '#/comparar', rotuloAcao: 'Ver comparação' });
    else if (r.ativo) notificar(`${cmp.dataset.nome} entrou na comparação (${r.total} de ${max}).`, { href: '#/comparar', rotuloAcao: 'Comparar' });
    else notificar(`${cmp.dataset.nome} saiu da comparação.`);
    return;
  }
  const limpar = e.target.closest('[data-limpar-comparacao]');
  if (limpar) { limparComparacao(limpar.dataset.limparComparacao); notificar('A comparação foi limpa.'); }
});

aoMudar(() => {
  document.querySelectorAll('.btn-favorito, .btn-comparar').forEach(estadoBotao);
  atualizarContador();
  if (['favoritos', 'comparar'].includes(rotaAtual()?.secao)) recarregar();
});
window.addEventListener('storage', (e) => {
  if (e.key === CONFIG.storage.chave) { atualizarContador(); recarregar(); }
});

registrar('', paginaInicio);
registrar('restaurantes', paginaRestaurantes);
registrar('restaurantes/:id', paginaRestauranteDetalhe);
registrar('viagens', paginaViagens);
registrar('viagens/:id', paginaDestinoDetalhe);
registrar('resultados', paginaResultados);
registrar('favoritos', paginaFavoritos);
registrar('comparar', paginaComparar);
atualizarContador();
iniciar(document.getElementById('app'), { naoEncontrada: paginaNaoEncontrada, onMudar: marcarNavegacao });
