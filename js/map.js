// Página Mapa: destinos (dados demonstrativos) e lugares reais ao redor de um ponto (OpenStreetMap).
// O Leaflet só é carregado quando esta página é aberta.
import { CONFIG } from './config.js';
import { carregarTudo } from './data.js';
import { rotulo } from './labels.js';
import { perfilAtual, personalizacaoAtiva } from './personalization.js';
import { abertoAgora, buscarLugaresReais, COZINHAS_INTENT, ErroLugares, GOSTOS, pontoValido, textoDistancia, TIPOS_LUGAR } from './places.js';
import { atualizarConsulta } from './router.js';
import { cabecalhoPagina, carregando, esc, estado, icone, pagina } from './ui.js';

let promessaLeaflet = null;
function carregarLeaflet() {
  if (window.L) return Promise.resolve(window.L);
  promessaLeaflet ??= new Promise((ok, falha) => {
    const script = document.createElement('script');
    script.src = CONFIG.mapa.leafletJs;
    script.onload = () => (window.L ? ok(window.L) : falha(new Error('Leaflet não foi carregado.')));
    script.onerror = () => { promessaLeaflet = null; script.remove(); falha(new Error('Não foi possível carregar o mapa. Verifique a conexão.')); };
    document.head.append(script);
  });
  return promessaLeaflet;
}

let mapa = null;
let busca = null;
function destruir() {
  busca?.abort();
  busca = null;
  mapa?.remove();
  mapa = null;
}
window.addEventListener('hashchange', () => { if (!/^#\/mapa(\?|$)/.test(location.hash)) destruir(); });

const marcador = (L, classe, tamanho) => L.divIcon({ className: `marcador ${classe}`, html: '<span></span>', iconSize: [tamanho, tamanho], iconAnchor: [tamanho / 2, tamanho / 2], popupAnchor: [0, -tamanho / 2] });

function elemento(tag, classe, conteudo) {
  const el = document.createElement(tag);
  if (classe) el.className = classe;
  if (conteudo != null) el.textContent = conteudo;
  return el;
}
function link(href, textoLink, externo = true) {
  const a = elemento('a', '', textoLink);
  a.href = href;
  if (externo) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
  return a;
}

function popupDestino(d) {
  const caixa = elemento('div', 'popup');
  caixa.append(elemento('strong', '', d.nome), elemento('span', 'popup__info', `${d.pais} · ${rotulo(d.categoria, 'destinos', 'categoria')}`), elemento('span', 'popup__selo', 'Destino real · dados demonstrativos'));
  const acoes = elemento('span', 'popup__acoes');
  const perto = elemento('button', 'popup__botao', 'Lugares reais por perto');
  perto.type = 'button';
  perto.dataset.buscarDestino = d.id;
  acoes.append(link(`#/viagens/${encodeURIComponent(d.id)}`, 'Ver destino', false), perto);
  caixa.append(acoes);
  return caixa;
}
function popupLugar(l) {
  const caixa = elemento('div', 'popup');
  caixa.append(elemento('strong', '', l.nome), elemento('span', 'popup__info', [l.rotulo, ...l.cozinha].join(' · ')), elemento('span', 'popup__selo popup__selo--real', 'Lugar real · OpenStreetMap'));
  if (l.motivos.length) caixa.append(elemento('span', 'popup__motivos', `Combina: ${l.motivos.map((m) => m.texto).join(' · ')}`));
  const acoes = elemento('span', 'popup__acoes');
  acoes.append(link(l.osm, 'Ver no OpenStreetMap'), link(l.rota, 'Como chegar'));
  caixa.append(acoes);
  return caixa;
}

const tagsLugar = (l) => {
  const motivos = l.motivos.map((m) => `<span class="tag-lugar tag-lugar--${m.tipo}">${m.tipo === 'pedido' ? icone('check') : ''}${esc(m.texto)}</span>`);
  const extras = l.oferece.filter((g) => !l.motivos.some((m) => m.gosto === g)).map((g) => `<span class="tag-lugar">${esc(GOSTOS[g].rotulo)}</span>`);
  const status = l.aberto === true && !l.motivos.some((m) => m.gosto === 'aberto') ? '<span class="tag-lugar tag-lugar--aberto">Aberto agora</span>' : l.aberto === false ? '<span class="tag-lugar tag-lugar--fechado">Fechado agora</span>' : '';
  const todas = [...motivos, status, ...extras].filter(Boolean);
  return todas.length ? `<p class="lugar__tags">${todas.join('')}</p>` : '';
};

const itemLugar = (l) => `<li class="lugar">
  <button class="lugar__nome" type="button" data-lugar="${esc(l.id)}">${esc(l.nome)}</button>
  <p class="lugar__tipo"><span class="lugar__ponto lugar__ponto--${esc(l.tipo)}" aria-hidden="true"></span>${esc([l.rotulo, ...l.cozinha].join(' · '))} · <strong>${esc(textoDistancia(l.distancia))}</strong></p>
  ${tagsLugar(l)}
  ${l.endereco ? `<p class="lugar__info">${icone('local')}${esc(l.endereco)}</p>` : ''}
  ${l.horario ? `<p class="lugar__info">${icone('relogio')}<span lang="en">${esc(l.horario)}</span></p>` : ''}
  <p class="lugar__links"><a href="${esc(l.osm)}" target="_blank" rel="noopener noreferrer">OpenStreetMap</a><a href="${esc(l.rota)}" target="_blank" rel="noopener noreferrer">Como chegar</a>${l.site ? `<a href="${esc(l.site)}" target="_blank" rel="noopener noreferrer">Site</a>` : ''}</p>
</li>`;

// Cozinhas que o usuário costuma escolher (personalização local), já no vocabulário do mapa.
function cozinhasPreferidas(catalogo) {
  if (!personalizacaoAtiva()) return [];
  const categorias = perfilAtual(catalogo).restaurantes.categorias;
  const max = Math.max(0, ...Object.values(categorias));
  if (max < CONFIG.personalizacao.minimoSinais) return [];
  return Object.entries(categorias).filter(([c, v]) => v >= max * 0.5 && COZINHAS_INTENT[c]).map(([c]) => c);
}

// Motivos de cada lugar combinar com o pedido, e ordem: preferidos primeiro, depois pela distância.
export function prepararLugares(lugares, { cozinha, gostos, aberto, preferidas = [], agora = new Date() }) {
  const comMotivos = lugares.map((l) => {
    const estado = abertoAgora(l.horario, agora);
    const motivos = [];
    if (cozinha && l.cozinhas.includes(cozinha)) motivos.push({ tipo: 'pedido', gosto: 'cozinha', texto: COZINHAS_INTENT[cozinha].rotulo });
    gostos.filter((g) => l.oferece.includes(g)).forEach((g) => motivos.push({ tipo: 'pedido', gosto: g, texto: GOSTOS[g].rotulo }));
    if (aberto && estado === true) motivos.push({ tipo: 'pedido', gosto: 'aberto', texto: 'Aberto agora' });
    const preferida = preferidas.find((c) => l.cozinhas.includes(c));
    if (preferida) motivos.push({ tipo: 'preferencia', gosto: 'preferencia', texto: `Você costuma escolher ${rotulo(preferida, 'restaurantes', 'categoria').toLowerCase()}` });
    return { ...l, aberto: estado, motivos, preferido: Boolean(preferida) };
  });
  const visiveis = aberto ? comMotivos.filter((l) => l.aberto === true) : comMotivos;
  const ordenados = [...visiveis].sort((a, b) => Number(b.preferido) - Number(a.preferido) || a.distancia - b.distancia);
  return { lugares: ordenados, ocultos: comMotivos.length - visiveis.length, semHorario: aberto ? comMotivos.filter((l) => l.aberto === null).length : 0 };
}

const opcoesRaio = (atual) => CONFIG.mapa.raios.map((r) => `<option value="${r}"${r === atual ? ' selected' : ''}>${r < 1000 ? `${r} m` : `${r / 1000} km`}</option>`).join('');

export const paginaMapa = {
  titulo: 'Mapa',
  async renderizar(raiz, { consulta }) {
    destruir();
    const cabecalho = cabecalhoPagina({ rotulo: 'Explorar', iconeRotulo: 'local', titulo: 'Mapa', descricao: 'Veja os destinos no mapa e encontre lugares reais ao redor de você ou de um destino.' });
    raiz.innerHTML = pagina('area--mapa', cabecalho + carregando('Carregando o mapa…'));
    let catalogo; let L;
    try {
      [catalogo, L] = await Promise.all([carregarTudo(), carregarLeaflet()]);
    } catch (erro) {
      raiz.innerHTML = pagina('area--mapa', cabecalho + estado({ iconeNome: 'alerta', erro: true, titulo: 'Não foi possível abrir o mapa', texto: erro.message, acoes: [{ href: '#/mapa', rotulo: 'Tentar novamente' }] }));
      return;
    }
    const comCoordenadas = catalogo.destinos.filter((d) => pontoValido(d.coordenadas));
    const lista_ = (chave, validos) => (consulta.get(chave) || '').split(',').filter((v) => validos[v]);
    const tiposIniciais = lista_('tipos', TIPOS_LUGAR).length ? lista_('tipos', TIPOS_LUGAR) : [...CONFIG.mapa.tiposPadrao];
    const gostosIniciais = lista_('gostos', GOSTOS);
    const cozinhaInicial = COZINHAS_INTENT[consulta.get('cozinha')] ? consulta.get('cozinha') : '';
    const raioInicial = CONFIG.mapa.raios.includes(Number(consulta.get('raio'))) ? Number(consulta.get('raio')) : CONFIG.mapa.raioPadrao;
    const abertoInicial = consulta.get('aberto') === '1';
    const preferidas = cozinhasPreferidas(catalogo);
    const destinoInicial = comCoordenadas.find((d) => d.id === consulta.get('destino'));
    const pontoInicial = destinoInicial ? destinoInicial.id : consulta.get('ponto') === 'minha' ? 'minha' : '';
    const ativo = CONFIG.mapa.ENABLE_REAL_PLACES;

    raiz.innerHTML = pagina('area--mapa', `${cabecalho}
      <p class="aviso-ficticio"><span><span class="selo selo--real">Lugares reais</span> vêm do OpenStreetMap, um mapa colaborativo, e podem estar desatualizados. Os destinos usam dados demonstrativos. O INTENT não faz reservas.</span></p>
      <form class="mapa-controles" data-mapa-form>
        <div class="campo"><label for="mapa-ponto">Ao redor de</label>
          <select id="mapa-ponto"><option value="">Centro do mapa</option><option value="minha"${pontoInicial === 'minha' ? ' selected' : ''}>Minha localização</option>
          <optgroup label="Destinos">${comCoordenadas.map((d) => `<option value="${esc(d.id)}"${d.id === pontoInicial ? ' selected' : ''}>${esc(d.nome)} · ${esc(d.pais)}</option>`).join('')}</optgroup></select></div>
        <div class="campo"><label for="mapa-raio">Distância</label><select id="mapa-raio">${opcoesRaio(raioInicial)}</select></div>
        <fieldset class="mapa-tipos"><legend>O que procurar</legend>
          ${Object.entries(TIPOS_LUGAR).map(([id, t]) => `<label class="chip"><input type="checkbox" name="tipo" value="${id}"${tiposIniciais.includes(id) ? ' checked' : ''} /><span class="lugar__ponto lugar__ponto--${id}" aria-hidden="true"></span>${esc(t.rotulo)}</label>`).join('')}
        </fieldset>
        <button class="btn" type="submit"${ativo ? '' : ' disabled'}>${icone('busca')}Buscar lugares reais</button>
        <div class="mapa-gosto">
          <div class="campo"><label for="mapa-cozinha">Cozinha <span class="texto-suave">(restaurantes)</span></label>
            <select id="mapa-cozinha"><option value="">Qualquer</option>${Object.entries(COZINHAS_INTENT).map(([id, c]) => `<option value="${id}"${id === cozinhaInicial ? ' selected' : ''}>${esc(c.rotulo)}</option>`).join('')}</select></div>
          <fieldset class="mapa-tipos"><legend>Do seu jeito <span class="texto-suave">(só lugares que informam isso)</span></legend>
            <label class="chip"><input type="checkbox" name="aberto"${abertoInicial ? ' checked' : ''} />Aberto agora</label>
            ${Object.entries(GOSTOS).map(([id, g]) => `<label class="chip"><input type="checkbox" name="gosto" value="${id}"${gostosIniciais.includes(id) ? ' checked' : ''} />${esc(g.rotulo)}</label>`).join('')}
          </fieldset>
          ${preferidas.length ? `<label class="mapa-prioridade"><input type="checkbox" name="prioridade" checked />Mostrar primeiro o que você costuma escolher (${esc(preferidas.map((c) => COZINHAS_INTENT[c].rotulo.toLowerCase()).join(', '))})</label>` : ''}
        </div>
      </form>
      <div class="mapa-layout">
        <div class="mapa-caixa">
          <div id="mapa" class="mapa" role="region" aria-label="Mapa interativo"></div>
          <ul class="mapa-legenda" aria-label="Legenda">
            <li><span class="marcador marcador--destino marcador--legenda"><span></span></span>Destino (dados demonstrativos)</li>
            <li><span class="marcador marcador--real marcador--legenda"><span></span></span>Lugar real</li>
            <li><span class="marcador marcador--voce marcador--legenda"><span></span></span>Ponto da busca</li>
          </ul>
        </div>
        <section class="mapa-lista" aria-labelledby="mapa-lista-titulo">
          <h2 id="mapa-lista-titulo">Lugares reais por perto</h2>
          <div data-mapa-lista aria-live="polite">${ativo
            ? '<p class="texto-suave">Escolha um destino ou a sua localização, marque o que procura e clique em "Buscar lugares reais". Também dá para mover o mapa e buscar no centro dele.</p>'
            : '<p class="texto-suave">A busca de lugares reais está desativada na configuração (ENABLE_REAL_PLACES).</p>'}</div>
        </section>
      </div>
      <p class="nota-rodape">Os filtros "Do seu jeito" mostram só os lugares que informam essas características no OpenStreetMap; muitos lugares ainda não informam. "Aberto agora" usa o relógio do seu aparelho. Sua localização só é usada se você escolher "Minha localização" e permitir no navegador. Ela não é salva: as coordenadas vão apenas na consulta ao serviço Overpass do OpenStreetMap. Dados dos lugares © colaboradores do OpenStreetMap (licença ODbL).</p>`);

    mapa = L.map('mapa', { worldCopyJump: true, scrollWheelZoom: false }).setView([CONFIG.mapa.centro.lat, CONFIG.mapa.centro.lng], CONFIG.mapa.zoomInicial);
    L.tileLayer(CONFIG.mapa.TILE_URL, { maxZoom: 19, attribution: CONFIG.mapa.TILE_ATRIBUICAO }).addTo(mapa);
    mapa.on('focus', () => mapa.scrollWheelZoom.enable());
    mapa.on('blur', () => mapa.scrollWheelZoom.disable());
    const iconeDestino = marcador(L, 'marcador--destino', 26);
    const iconeReal = marcador(L, 'marcador--real', 18);
    const iconeVoce = marcador(L, 'marcador--voce', 20);
    const camadaLugares = L.layerGroup().addTo(mapa);
    const marcadoresLugares = new Map();
    comCoordenadas.forEach((d) => L.marker([d.coordenadas.lat, d.coordenadas.lng], { icon: iconeDestino, title: d.nome, alt: `${d.nome}, destino` }).bindPopup(() => popupDestino(d)).addTo(mapa));

    const form = raiz.querySelector('[data-mapa-form]');
    const selPonto = form.querySelector('#mapa-ponto');
    const selRaio = form.querySelector('#mapa-raio');
    const lista = raiz.querySelector('[data-mapa-lista]');
    const botaoBuscar = form.querySelector('button[type="submit"]');
    const tipos = () => [...form.querySelectorAll('input[name="tipo"]:checked')].map((i) => i.value);
    const selCozinha = form.querySelector('#mapa-cozinha');
    const gostos = () => [...form.querySelectorAll('input[name="gosto"]:checked')].map((i) => i.value);
    const querAberto = () => form.querySelector('input[name="aberto"]').checked;
    const priorizar = () => Boolean(form.querySelector('input[name="prioridade"]')?.checked);
    const destino = (id) => comCoordenadas.find((d) => d.id === id);

    const minhaLocalizacao = () => new Promise((ok, falha) => {
      if (!navigator.geolocation) { falha(new Error('Este navegador não informa a localização.')); return; }
      navigator.geolocation.getCurrentPosition(
        (p) => ok({ lat: p.coords.latitude, lng: p.coords.longitude }),
        (e) => falha(new Error(e.code === 1 ? 'Você não permitiu o acesso à localização. Libere nas configurações do navegador ou escolha um destino.' : 'Não foi possível obter a sua localização agora.')),
        { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
      );
    });

    async function buscar() {
      if (!ativo) return;
      const escolhidos = tipos();
      if (!escolhidos.length) { lista.innerHTML = '<p class="mapa-erro" role="alert">Marque pelo menos um tipo de lugar.</p>'; return; }
      busca?.abort();
      const controle = new AbortController();
      busca = controle;
      const raio = Number(selRaio.value);
      botaoBuscar.disabled = true;
      lista.innerHTML = `${carregando('Buscando lugares reais no OpenStreetMap…')}<p class="mapa-cancelar"><button class="btn btn--texto" type="button" data-cancelar-busca>Cancelar</button></p>`;
      let ponto;
      try {
        if (selPonto.value === 'minha') ponto = await minhaLocalizacao();
        else if (destino(selPonto.value)) ponto = destino(selPonto.value).coordenadas;
        else { const c = mapa.getCenter().wrap(); ponto = { lat: c.lat, lng: c.lng }; }
        if (controle.signal.aborted) throw new ErroLugares('cancelado', 'A busca foi cancelada.');
        camadaLugares.clearLayers();
        marcadoresLugares.clear();
        const circulo = L.circle([ponto.lat, ponto.lng], { radius: raio, className: 'mapa-raio', interactive: false }).addTo(camadaLugares);
        L.marker([ponto.lat, ponto.lng], { icon: iconeVoce, title: 'Ponto da busca', keyboard: false, interactive: false }).addTo(camadaLugares);
        mapa.fitBounds(circulo.getBounds(), { padding: [16, 16] });
        const cozinha = selCozinha.value;
        const exigidos = gostos();
        const aberto = querAberto();
        const params = { raio: String(raio), tipos: escolhidos.join(','), cozinha, gostos: exigidos.join(','), aberto: aberto ? '1' : '' };
        atualizarConsulta(destino(selPonto.value) ? { destino: selPonto.value, ...params } : { ponto: selPonto.value, ...params });
        const resposta = await buscarLugaresReais(ponto, { raio, tipos: escolhidos, cozinha, gostos: exigidos, signal: controle.signal });
        if (busca !== controle) return;
        const { lugares, ocultos, semHorario } = prepararLugares(resposta.lugares, { cozinha, gostos: exigidos, aberto, preferidas: priorizar() ? preferidas : [] });
        const filtrado = Boolean(cozinha || exigidos.length || aberto);
        lugares.forEach((l) => marcadoresLugares.set(l.id, L.marker([l.lat, l.lng], { icon: iconeReal, title: l.nome, alt: l.nome }).bindPopup(() => popupLugar(l)).addTo(camadaLugares)));
        const onde = selPonto.value === 'minha' ? 'de você' : destino(selPonto.value) ? `de ${destino(selPonto.value).nome}` : 'do centro do mapa';
        const notaAberto = ocultos ? ` ${ocultos} fechados agora ou sem horário informado ficaram de fora${semHorario ? ` (${semHorario} sem horário)` : ''}.` : '';
        const ordem = lugares.some((l) => l.preferido) ? 'primeiro os que combinam com o que você costuma escolher, depois do mais perto ao mais longe' : 'do mais perto ao mais longe';
        lista.innerHTML = lugares.length
          ? `<p class="mapa-resumo">${lugares.length} ${lugares.length === 1 ? 'lugar' : 'lugares'} até ${esc(textoDistancia(raio))} ${esc(onde)}, ${ordem}.${esc(notaAberto)}</p><ul class="lugares">${lugares.map(itemLugar).join('')}</ul>`
          : estado({ iconeNome: 'busca', titulo: filtrado ? 'Nenhum lugar com esses filtros' : 'Nenhum lugar encontrado', texto: filtrado ? `Muitos lugares ainda não informam essas características no OpenStreetMap.${notaAberto} Aumente a distância ou desmarque alguns filtros.` : 'Aumente a distância ou marque outros tipos de lugar.' });
      } catch (erro) {
        if (busca !== controle) return;
        lista.innerHTML = erro.tipo === 'cancelado' ? '<p class="texto-suave">Busca cancelada.</p>' : `<p class="mapa-erro" role="alert">${esc(erro.message)}</p>${erro.tipo === 'indisponivel' ? '<p class="mapa-cancelar"><button class="btn btn--secundario" type="button" data-repetir-busca>Tentar novamente</button></p>' : ''}`;
      } finally {
        if (busca === controle) { busca = null; botaoBuscar.disabled = false; }
      }
    }

    form.addEventListener('submit', (e) => { e.preventDefault(); buscar(); });
    selPonto.addEventListener('change', () => {
      const d = destino(selPonto.value);
      if (d) mapa.setView([d.coordenadas.lat, d.coordenadas.lng], CONFIG.mapa.zoomDestino);
      const atual = Object.fromEntries(new URLSearchParams(location.hash.split('?')[1] || ''));
      delete atual.destino; delete atual.ponto; delete atual.buscar;
      atualizarConsulta(d ? { destino: d.id, ...atual } : { ponto: selPonto.value, ...atual });
    });
    raiz.addEventListener('click', (e) => {
      if (e.target.closest('[data-cancelar-busca]')) { busca?.abort(); return; }
      if (e.target.closest('[data-repetir-busca]')) { buscar(); return; }
      const alvo = e.target.closest('[data-lugar]');
      const m = alvo && marcadoresLugares.get(alvo.dataset.lugar);
      if (m) { mapa.setView(m.getLatLng(), Math.max(mapa.getZoom(), 16)); m.openPopup(); document.getElementById('mapa').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
    });
    document.getElementById('mapa').addEventListener('click', (e) => {
      const b = e.target.closest('[data-buscar-destino]');
      if (!b) return;
      selPonto.value = b.dataset.buscarDestino;
      selPonto.dispatchEvent(new Event('change'));
      buscar();
    });

    if (destinoInicial) mapa.setView([destinoInicial.coordenadas.lat, destinoInicial.coordenadas.lng], CONFIG.mapa.zoomDestino);
    if (destinoInicial || consulta.get('buscar') === '1') buscar();
  },
};
