// Página Mapa: destinos (dados demonstrativos) e lugares reais ao redor de um ponto (OpenStreetMap).
// O Leaflet só é carregado quando esta página é aberta.
import { CONFIG } from './config.js';
import { carregarDestinos } from './data.js';
import { rotulo } from './labels.js';
import { buscarLugaresReais, ErroLugares, pontoValido, textoDistancia, TIPOS_LUGAR } from './places.js';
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
  const acoes = elemento('span', 'popup__acoes');
  acoes.append(link(l.osm, 'Ver no OpenStreetMap'), link(l.rota, 'Como chegar'));
  caixa.append(acoes);
  return caixa;
}

const itemLugar = (l) => `<li class="lugar">
  <button class="lugar__nome" type="button" data-lugar="${esc(l.id)}">${esc(l.nome)}</button>
  <p class="lugar__tipo"><span class="lugar__ponto lugar__ponto--${esc(l.tipo)}" aria-hidden="true"></span>${esc([l.rotulo, ...l.cozinha].join(' · '))} · <strong>${esc(textoDistancia(l.distancia))}</strong></p>
  ${l.endereco ? `<p class="lugar__info">${icone('local')}${esc(l.endereco)}</p>` : ''}
  ${l.horario ? `<p class="lugar__info">${icone('relogio')}<span lang="en">${esc(l.horario)}</span></p>` : ''}
  <p class="lugar__links"><a href="${esc(l.osm)}" target="_blank" rel="noopener noreferrer">OpenStreetMap</a><a href="${esc(l.rota)}" target="_blank" rel="noopener noreferrer">Como chegar</a>${l.site ? `<a href="${esc(l.site)}" target="_blank" rel="noopener noreferrer">Site</a>` : ''}</p>
</li>`;

const opcoesRaio = (atual) => CONFIG.mapa.raios.map((r) => `<option value="${r}"${r === atual ? ' selected' : ''}>${r < 1000 ? `${r} m` : `${r / 1000} km`}</option>`).join('');

export const paginaMapa = {
  titulo: 'Mapa',
  async renderizar(raiz, { consulta }) {
    destruir();
    const cabecalho = cabecalhoPagina({ rotulo: 'Explorar', iconeRotulo: 'local', titulo: 'Mapa', descricao: 'Veja os destinos no mapa e encontre lugares reais ao redor de você ou de um destino.' });
    raiz.innerHTML = pagina('area--mapa', cabecalho + carregando('Carregando o mapa…'));
    let destinos; let L;
    try {
      [destinos, L] = await Promise.all([carregarDestinos(), carregarLeaflet()]);
    } catch (erro) {
      raiz.innerHTML = pagina('area--mapa', cabecalho + estado({ iconeNome: 'alerta', erro: true, titulo: 'Não foi possível abrir o mapa', texto: erro.message, acoes: [{ href: '#/mapa', rotulo: 'Tentar novamente' }] }));
      return;
    }
    const comCoordenadas = destinos.filter((d) => pontoValido(d.coordenadas));
    const destinoInicial = comCoordenadas.find((d) => d.id === consulta.get('destino'));
    const pontoInicial = destinoInicial ? destinoInicial.id : consulta.get('ponto') === 'minha' ? 'minha' : '';
    const ativo = CONFIG.mapa.ENABLE_REAL_PLACES;

    raiz.innerHTML = pagina('area--mapa', `${cabecalho}
      <p class="aviso-ficticio"><span><span class="selo selo--real">Lugares reais</span> vêm do OpenStreetMap, um mapa colaborativo, e podem estar desatualizados. Os destinos usam dados demonstrativos. O INTENT não faz reservas.</span></p>
      <form class="mapa-controles" data-mapa-form>
        <div class="campo"><label for="mapa-ponto">Ao redor de</label>
          <select id="mapa-ponto"><option value="">Centro do mapa</option><option value="minha"${pontoInicial === 'minha' ? ' selected' : ''}>Minha localização</option>
          <optgroup label="Destinos">${comCoordenadas.map((d) => `<option value="${esc(d.id)}"${d.id === pontoInicial ? ' selected' : ''}>${esc(d.nome)} · ${esc(d.pais)}</option>`).join('')}</optgroup></select></div>
        <div class="campo"><label for="mapa-raio">Distância</label><select id="mapa-raio">${opcoesRaio(CONFIG.mapa.raioPadrao)}</select></div>
        <fieldset class="mapa-tipos"><legend>O que procurar</legend>
          ${Object.entries(TIPOS_LUGAR).map(([id, t]) => `<label class="chip"><input type="checkbox" name="tipo" value="${id}"${CONFIG.mapa.tiposPadrao.includes(id) ? ' checked' : ''} /><span class="lugar__ponto lugar__ponto--${id}" aria-hidden="true"></span>${esc(t.rotulo)}</label>`).join('')}
        </fieldset>
        <button class="btn" type="submit"${ativo ? '' : ' disabled'}>${icone('busca')}Buscar lugares reais</button>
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
      <p class="nota-rodape">Sua localização só é usada se você escolher "Minha localização" e permitir no navegador. Ela não é salva: as coordenadas vão apenas na consulta ao serviço Overpass do OpenStreetMap. Dados dos lugares © colaboradores do OpenStreetMap (licença ODbL).</p>`);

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
        const { lugares } = await buscarLugaresReais(ponto, { raio, tipos: escolhidos, signal: controle.signal });
        if (busca !== controle) return;
        lugares.forEach((l) => marcadoresLugares.set(l.id, L.marker([l.lat, l.lng], { icon: iconeReal, title: l.nome, alt: l.nome }).bindPopup(() => popupLugar(l)).addTo(camadaLugares)));
        const onde = selPonto.value === 'minha' ? 'de você' : destino(selPonto.value) ? `de ${destino(selPonto.value).nome}` : 'do centro do mapa';
        lista.innerHTML = lugares.length
          ? `<p class="mapa-resumo">${lugares.length} ${lugares.length === 1 ? 'lugar' : 'lugares'} até ${esc(textoDistancia(raio))} ${esc(onde)}, do mais perto ao mais longe.</p><ul class="lugares">${lugares.map(itemLugar).join('')}</ul>`
          : estado({ iconeNome: 'busca', titulo: 'Nenhum lugar encontrado', texto: 'Aumente a distância ou marque outros tipos de lugar.' });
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
      atualizarConsulta(d ? { destino: d.id } : { ponto: selPonto.value });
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

    if (destinoInicial) {
      mapa.setView([destinoInicial.coordenadas.lat, destinoInicial.coordenadas.lng], CONFIG.mapa.zoomDestino);
      buscar();
    }
  },
};
