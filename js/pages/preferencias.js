import { esc, on } from '../core/dom.js';
import * as store from '../core/store.js';
import { armazenamentoDisponivel } from '../core/storage.js';
import * as dados from '../services/data-service.js';
import { conectadoDisponivel, modoAtual } from '../services/intent-service.js';
import * as ui from '../components/ui.js';

export default {
  titulo: 'Preferências',
  async montar(raiz) {
    const desenhar = async () => {
      const s = store.get();
      const tema = document.documentElement.dataset.tema;
      const disponivel = conectadoDisponivel();
      let favR = [];
      let favD = [];
      try {
        const cat = await dados.catalogo();
        favR = cat.restaurantes.filter((r) => s.favoritos.restaurantes.includes(r.id));
        favD = cat.destinos.filter((d) => s.favoritos.destinos.includes(d.id));
      } catch { /* a lista de favoritos fica vazia se os dados não carregarem */ }
      const lista = (itens, base) => (itens.length
        ? `<ul class="lista-links">${itens.map((i) => `<li><a href="#/${base}/${encodeURIComponent(i.id)}">${esc(i.nome)}</a></li>`).join('')}</ul>`
        : '<p class="dica">Nenhum favorito ainda.</p>');

      raiz.innerHTML = `<section class="container estreito">
        <header class="cabecalho-pagina"><h1>Preferências</h1><p>Salvas apenas neste navegador.</p></header>
        ${armazenamentoDisponivel ? '' : '<p class="alerta">O armazenamento local está bloqueado neste navegador: as preferências valem só até fechar a página.</p>'}

        <fieldset class="bloco">
          <legend>Tema</legend>
          <label class="opcao"><input type="radio" name="tema" value="claro"${tema === 'claro' ? ' checked' : ''} /> Claro</label>
          <label class="opcao"><input type="radio" name="tema" value="escuro"${tema === 'escuro' ? ' checked' : ''} /> Escuro</label>
        </fieldset>

        <fieldset class="bloco">
          <legend>Modo de interpretação</legend>
          <label class="opcao"><input type="radio" name="modo" value="demo"${modoAtual() === 'demo' ? ' checked' : ''} />
            <span><b>Demonstrativo</b><br /><small>Interpretação local por palavras-chave, sem internet.</small></span></label>
          <label class="opcao${disponivel ? '' : ' opcao--desativada'}"><input type="radio" name="modo" value="conectado"${modoAtual() === 'conectado' ? ' checked' : ''}${disponivel ? '' : ' disabled'} />
            <span><b>Conectado à IA</b><br /><small>${disponivel ? 'Envia o texto para a IA externa. Se ela falhar, o modo demonstrativo assume.' : 'Indisponível: a URL da API ainda não foi configurada em js/config.js.'}</small></span></label>
        </fieldset>

        <section class="bloco">
          <h2>Favoritos</h2>
          <h3>Restaurantes</h3>${lista(favR, 'restaurantes')}
          <h3>Destinos</h3>${lista(favD, 'viagens')}
        </section>

        <section class="bloco">
          <h2>Dados locais</h2>
          <p>Apaga favoritos, comparações e preferências salvos neste navegador.</p>
          <button class="btn btn--perigo" type="button" data-limpar-tudo>Limpar dados locais</button>
        </section>
      </section>`;
    };

    const offs = [
      on(raiz, 'change', 'input[name=tema]', (e, el) => store.setPref('tema', el.value)),
      on(raiz, 'change', 'input[name=modo]', (e, el) => {
        store.setPref('modo', el.value);
        ui.toast(el.value === 'conectado' ? 'Modo conectado à IA ativado.' : 'Modo demonstrativo ativado.');
      }),
      on(raiz, 'click', '[data-limpar-tudo]', () => {
        if (!confirm('Apagar favoritos, comparações e preferências deste navegador?')) return;
        store.resetar();
        ui.toast('Dados locais apagados.');
      }),
      store.assinar(desenhar),
    ];
    await desenhar();
    return () => offs.forEach((f) => f());
  },
};
