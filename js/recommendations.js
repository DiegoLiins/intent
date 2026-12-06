// Resultados: exibe a intenção recebida. O cálculo de recomendações será implementado na etapa de interpretação.
import { cabecalhoPagina, esc, estado, pagina } from './ui.js';

export const paginaResultados = {
  titulo: 'Resultados',
  renderizar(raiz, { consulta }) {
    const texto = (consulta.get('q') || '').trim();
    const topo = cabecalhoPagina({ rotulo: 'Resultados', iconeRotulo: 'faisca', titulo: 'Resultados' });
    if (!texto) {
      raiz.innerHTML = pagina('area--resultados', topo + estado({
        iconeNome: 'escrever',
        titulo: 'Nenhuma intenção informada',
        texto: 'Escreva o que você procura na página inicial para ver os resultados.',
        acoes: [{ href: '#/', rotulo: 'Escrever intenção' }],
      }));
      return;
    }
    raiz.innerHTML = pagina('area--resultados', `${topo}
      <div class="painel intencao-recebida">
        <span class="rotulo">Sua intenção</span>
        <p class="intencao-recebida__texto">“${esc(texto)}”</p>
      </div>
      ${estado({
        titulo: 'Interpretação em construção',
        texto: 'Na próxima etapa, o INTENT vai transformar este texto em critérios e mostrar as opções compatíveis.',
        acoes: [
          { href: `#/?q=${encodeURIComponent(texto)}`, rotulo: 'Editar intenção', variante: 'secundario' },
          { href: '#/', rotulo: 'Nova busca' },
        ],
      })}`);
  },
};
