import { esc, on, qs, debounce, normalizar } from '../core/dom.js';
import * as store from '../core/store.js';
import * as ui from '../components/ui.js';

// Página de listagem genérica (Restaurantes e Viagens).
// def: { titulo, subtitulo, tipo, carregar, filtros: [{nome, rotulo, opcoes}], aplicar(item, valores), ordenacoes, card, textoBusca(item) }
export function criarLista(def) {
  const valores = { q: '', ordenar: def.ordenacoes[0][0], favoritos: false };
  def.filtros.forEach((f) => { valores[f.nome] = ''; });

  return {
    titulo: def.titulo,
    async montar(raiz) {
      raiz.innerHTML = `<section class="container">
        <header class="cabecalho-pagina">
          <h1>${esc(def.titulo)}</h1>
          <p>${esc(def.subtitulo)}</p>
        </header>
        <form class="filtros" role="search" aria-label="Filtrar ${esc(def.titulo.toLowerCase())}">
          <label class="campo campo--busca">
            <span class="campo__rotulo">Buscar</span>
            <input type="search" name="q" value="${esc(valores.q)}" placeholder="${esc(def.placeholder)}" autocomplete="off" />
          </label>
          ${def.filtros.map((f) => ui.select(f.nome, f.rotulo, [['', 'Todos'], ...f.opcoes], valores[f.nome])).join('')}
          ${ui.select('ordenar', 'Ordenar por', def.ordenacoes, valores.ordenar)}
          <label class="campo campo--check"><input type="checkbox" name="favoritos"${valores.favoritos ? ' checked' : ''} /> Só favoritos</label>
          <button class="btn btn--texto" type="reset">Limpar filtros</button>
        </form>
        <p class="contagem" aria-live="polite"></p>
        <div class="grade" data-grade>${ui.carregando('Carregando dados…')}</div>
      </section>`;

      const form = qs('.filtros', raiz);
      const grade = qs('[data-grade]', raiz);
      const contagem = qs('.contagem', raiz);
      let itens = [];

      const desenhar = () => {
        const termo = normalizar(valores.q);
        let lista = itens.filter((i) => (!termo || normalizar(def.textoBusca(i)).includes(termo))
          && def.aplicar(i, valores)
          && (!valores.favoritos || store.ehFavorito(def.tipo, i.id)));
        lista = [...lista].sort(def.ordenacoes.find(([v]) => v === valores.ordenar)[2]);
        contagem.textContent = `${lista.length} ${lista.length === 1 ? 'resultado' : 'resultados'}`;
        grade.innerHTML = lista.length
          ? lista.map((i) => def.card(i)).join('')
          : ui.vazio('Nada encontrado', 'Tente remover algum filtro ou mudar a busca.', '<button class="btn btn--secundario" type="button" data-limpar>Limpar filtros</button>');
      };

      const ler = () => {
        const fd = new FormData(form);
        Object.keys(valores).forEach((k) => { valores[k] = k === 'favoritos' ? fd.has('favoritos') : String(fd.get(k) ?? ''); });
        desenhar();
      };

      const carregar = async () => {
        grade.innerHTML = ui.carregando('Carregando dados…');
        try {
          itens = await def.carregar();
          desenhar();
        } catch (e) {
          contagem.textContent = '';
          grade.innerHTML = ui.erro(e.message);
        }
      };

      const limpar = () => {
        form.reset();
        form.querySelectorAll('select').forEach((s) => { s.selectedIndex = 0; });
        form.querySelector('[name=q]').value = '';
        form.querySelector('[name=favoritos]').checked = false;
        ler();
      };

      form.addEventListener('submit', (e) => { e.preventDefault(); ler(); });
      form.addEventListener('change', ler);
      form.addEventListener('input', debounce(ler, 180));
      form.addEventListener('reset', (e) => { e.preventDefault(); limpar(); });
      const offs = [
        on(raiz, 'click', '[data-tentar]', carregar),
        on(raiz, 'click', '[data-limpar]', limpar),
        store.assinar(() => { if (valores.favoritos && itens.length) desenhar(); }),
      ];
      await carregar();
      return () => offs.forEach((f) => f());
    },
  };
}
