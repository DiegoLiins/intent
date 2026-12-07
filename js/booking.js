// Reservas, passagens e pagamentos SIMULADOS. Companhias, voos, hotéis, preços e descontos são fictícios,
// calculados de forma determinística (mesma busca = mesmos preços). Nada é cobrado nem enviado a terceiros.
import { obter, salvar } from './storage.js';

export const ORIGENS = Object.freeze({
  'sao-paulo': { nome: 'São Paulo', codigo: 'GRU', lat: -23.43, lng: -46.47 },
  'rio-de-janeiro': { nome: 'Rio de Janeiro', codigo: 'GIG', lat: -22.81, lng: -43.25 },
  'belo-horizonte': { nome: 'Belo Horizonte', codigo: 'CNF', lat: -19.63, lng: -43.97 },
  recife: { nome: 'Recife', codigo: 'REC', lat: -8.13, lng: -34.92 },
  brasilia: { nome: 'Brasília', codigo: 'BSB', lat: -15.87, lng: -47.92 },
});
export const APELIDOS_ORIGEM = { 'sao-paulo': 'sao paulo|sampa|sp', 'rio-de-janeiro': 'rio de janeiro|rio|rj', 'belo-horizonte': 'belo horizonte|bh', recife: 'recife', brasilia: 'brasilia|df' };

// Aeroporto de chegada (real) de cada destino.
export const AEROPORTOS = Object.freeze({
  'fernando-de-noronha': ['FEN', 'Fernando de Noronha'], cancun: ['CUN', 'Cancún'], algarve: ['FAO', 'Faro'], patagonia: ['FTE', 'El Calafate'],
  islandia: ['KEF', 'Reykjavík'], 'chapada-diamantina': ['LEC', 'Lençóis'], 'nova-york': ['JFK', 'Nova York'], toquio: ['HND', 'Tóquio'],
  londres: ['LHR', 'Londres'], roma: ['FCO', 'Roma'], cusco: ['CUZ', 'Cusco'], kyoto: ['KIX', 'Osaka (para Kyoto)'], paris: ['CDG', 'Paris'],
  santorini: ['JTR', 'Santorini'], gramado: ['POA', 'Porto Alegre (para Gramado)'], queenstown: ['ZQN', 'Queenstown'],
  'cidade-do-cabo': ['CPT', 'Cidade do Cabo'], bonito: ['BYO', 'Bonito'],
});

export const COMPANHIAS = Object.freeze(['Aurora Linhas Aéreas', 'Voa Sul', 'Atlântica Air', 'Celeste Airways']);
export const TARIFAS = Object.freeze({
  basica: { nome: 'Básica', fator: 1, inclui: 'Só bagagem de mão' },
  classica: { nome: 'Clássica', fator: 1.22, inclui: 'Bagagem de 23 kg e escolha de assento' },
  flex: { nome: 'Flex', fator: 1.48, inclui: 'Bagagem, assento e cancelamento grátis' },
});
const HOTEIS = [
  ['Hostel Rota Livre', 'Hostel', 2, 0.32], ['Pousada Brisa', 'Pousada', 3, 0.62], ['Hotel Horizonte', 'Hotel', 3, 0.85],
  ['Casa Aurora Boutique', 'Hotel boutique', 4, 1.35], ['Grand Meridiano', 'Resort', 5, 2.4],
];
export const CUPONS = Object.freeze({ INTENT10: { desconto: 0.1, texto: '10% de desconto (cupom fictício)' } });
export const MAX_PASSAGEIROS = 9;

const DIA = 86400000;
export function hash(texto) {
  let h = 2166136261;
  for (const c of String(texto)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); }
  return (h >>> 0) / 4294967296;
}
const arred = (v, passo = 10) => Math.round(v / passo) * passo;
export function km(a, b) {
  const r = Math.PI / 180;
  const x = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(x));
}
export const dataISO = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
export const lerData = (s) => (/^\d{4}-\d{2}-\d{2}$/.test(s ?? '') && !Number.isNaN(new Date(`${s}T12:00`).getTime()) ? new Date(`${s}T12:00`) : null);
export const somarDias = (d, n) => new Date(d.getTime() + n * DIA);
const diasAte = (d, hoje) => Math.round((d - hoje) / DIA);

// Fator de preço por data: dias da semana, antecedência e alta temporada (meses da melhor época).
export function fatorData(data, hoje, mesesAlta = []) {
  const semana = [1.1, 1, 0.88, 0.88, 1, 1.14, 0.96][data.getDay()];
  const antecedencia = diasAte(data, hoje);
  const ant = antecedencia < 14 ? 1.35 : antecedencia < 45 ? 1.1 : antecedencia > 120 ? 1.02 : 0.95;
  return semana * ant * (mesesAlta.includes(data.getMonth() + 1) ? 1.12 : 1);
}

// Preço base de ida e volta, por pessoa, na tarifa Básica.
export function tarifaBase(origemId, destino) {
  const o = ORIGENS[origemId];
  if (!o || !destino?.coordenadas) return null;
  return 300 + km(o, destino.coordenadas) * 0.42;
}

export function voos({ origem, destino, ida, volta, passageiros = 1, hoje = new Date() }) {
  const base = tarifaBase(origem, destino);
  if (!base || !ida || !volta || volta <= ida) return [];
  const distancia = km(ORIGENS[origem], destino.coordenadas);
  const fator = (fatorData(ida, hoje, destino.melhorEpoca?.meses) + fatorData(volta, hoje, destino.melhorEpoca?.meses)) / 2;
  const longo = distancia > 4000;
  const ofertas = [];
  COMPANHIAS.forEach((cia, i) => {
    [0, 1, longo ? 2 : null].filter((p) => p !== null).forEach((paradas) => {
      const semente = `${origem}|${destino.id}|${dataISO(ida)}|${dataISO(volta)}|${i}|${paradas}`;
      if (hash(semente) < 0.3 && paradas > 0) return;
      if (paradas === 0 && (longo ? i % 2 : i === 3)) return;
      const ruido = 0.88 + hash(`${semente}|p`) * 0.26;
      const preco = arred(base * fator * ruido * [1, 0.84, 0.76][paradas]);
      const horas = distancia / 780 + 0.6 + paradas * (1.8 + hash(`${semente}|e`) * 2.5);
      const saidaMin = 5 * 60 + Math.floor(hash(`${semente}|h`) * 17) * 60 + (hash(`${semente}|m`) < 0.5 ? 0 : 30);
      ofertas.push({ id: `v${i}${paradas}`, companhia: cia, paradas, duracaoMin: Math.round(horas * 60), saida: saidaMin, precoPorPessoa: preco, total: preco * passageiros });
    });
  });
  ofertas.sort((a, b) => a.precoPorPessoa - b.precoPorPessoa || a.duracaoMin - b.duracaoMin);
  if (ofertas.length) {
    ofertas[0].maisBarato = true;
    ofertas.reduce((m, v) => (v.duracaoMin < m.duracaoMin ? v : m)).maisRapido = true;
  }
  return ofertas;
}

// Menor preço por pessoa (ida e volta, mesma duração) para cada data de ida próxima.
export function calendario({ origem, destino, ida, noites, dias = 14, hoje = new Date() }) {
  const inicio = somarDias(ida, -Math.floor(dias / 2));
  const lista = [];
  for (let i = 0; i < dias; i++) {
    const d = somarDias(inicio, i);
    if (diasAte(d, hoje) < 1) continue;
    const v = voos({ origem, destino, ida: d, volta: somarDias(d, noites), hoje });
    if (v.length) lista.push({ data: dataISO(d), preco: v[0].precoPorPessoa });
  }
  const menor = Math.min(...lista.map((x) => x.preco));
  return lista.map((x) => ({ ...x, maisBarato: x.preco === menor }));
}

export function hoteis({ destino, entrada, noites, hospedes = 1, hoje = new Date() }) {
  if (!destino?.orcamento || !entrada || noites < 1) return [];
  const diaria = (destino.orcamento.minimo / destino.duracao.maxDias) * 0.45;
  const fator = fatorData(entrada, hoje, destino.melhorEpoca?.meses);
  const quartos = Math.ceil(hospedes / 2);
  const lista = HOTEIS.filter(([nome]) => hash(`${destino.id}|${nome}`) > 0.15).map(([nome, tipo, estrelas, mult], i) => {
    const porNoite = arred(diaria * mult * fator * (0.9 + hash(`${destino.id}|${dataISO(entrada)}|${nome}`) * 0.2) * Math.max(1, quartos), 5);
    return { id: `h${i}`, nome, tipo, estrelas, porNoite, total: porNoite * noites, cafe: estrelas >= 3, cancelamento: hash(`${destino.id}|${nome}|c`) > 0.4 };
  });
  lista.sort((a, b) => a.total - b.total);
  if (lista.length) lista[0].maisBarato = true;
  return lista;
}

// Horários de mesa de um restaurante demonstrativo, com descontos fictícios fora do horário de pico.
const minutos = (h) => { const [a, b] = String(h).split(':').map(Number); return a * 60 + (b || 0); };
export const textoHora = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export function horariosMesa(restaurante, data) {
  if (!restaurante?.horarios?.length || !data) return [];
  const fimDeSemana = [0, 5, 6].includes(data.getDay());
  const slots = [];
  restaurante.horarios.forEach((h) => {
    let fecha = minutos(h.fecha);
    const abre = minutos(h.abre);
    if (fecha <= abre) fecha += 24 * 60;
    for (let m = Math.ceil(abre / 30) * 30; m <= fecha - 60; m += 30) {
      const pico = (m >= 12 * 60 && m < 13 * 60 + 30) || (m >= 19 * 60 + 30 && m < 21 * 60 + 30);
      const desconto = pico ? 0 : fimDeSemana ? 10 : (m < 12 * 60 || (m >= 17 * 60 && m < 19 * 60 + 30) || m >= 21 * 60 + 30 ? 30 : 20);
      const esgotado = hash(`${restaurante.id}|${dataISO(data)}|${m}`) < (pico ? 0.35 : 0.1);
      slots.push({ hora: textoHora(m), desconto, esgotado });
    }
  });
  return slots;
}

// Validações do pagamento simulado (nenhum dado de cartão é guardado além dos 4 últimos dígitos).
export const soDigitos = (v) => String(v ?? '').replace(/\D/g, '');
export function cpfValido(cpf) {
  const d = soDigitos(cpf);
  if (d.length !== 11 || /^(\d)\1+$/.test(d)) return false;
  const dv = (n) => { let s = 0; for (let i = 0; i < n; i++) s += Number(d[i]) * (n + 1 - i); const r = (s * 10) % 11; return r === 10 ? 0 : r; };
  return dv(9) === Number(d[9]) && dv(10) === Number(d[10]);
}
export function luhn(numero) {
  const d = soDigitos(numero);
  if (d.length < 13 || d.length > 19) return false;
  let s = 0;
  for (let i = 0; i < d.length; i++) { let n = Number(d[d.length - 1 - i]); if (i % 2) { n *= 2; if (n > 9) n -= 9; } s += n; }
  return s % 10 === 0;
}
export function bandeira(numero) {
  const d = soDigitos(numero);
  if (/^4/.test(d)) return 'Visa';
  if (/^(5[1-5]|2[2-7])/.test(d)) return 'Mastercard';
  if (/^3[47]/.test(d)) return 'American Express';
  if (/^(4011|4312|4389|4514|4576|5041|5066|5067|509|6277|6362|6363|650|6516|6550)/.test(d)) return 'Elo';
  return 'Cartão';
}
export function validadeOk(mmaa, hoje = new Date()) {
  const m = /^(\d{2})\/?(\d{2})$/.exec(String(mmaa ?? '').trim());
  if (!m || Number(m[1]) < 1 || Number(m[1]) > 12) return false;
  return new Date(2000 + Number(m[2]), Number(m[1]), 1) > hoje;
}
export function validarPagamento(d, hoje = new Date()) {
  const erros = {};
  if (!/\S+\s+\S+/.test(String(d.nome ?? '').trim())) erros.nome = 'Informe nome e sobrenome.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(d.email ?? '').trim())) erros.email = 'Informe um e-mail válido.';
  if (!cpfValido(d.cpf)) erros.cpf = 'CPF inválido.';
  if (d.metodo === 'cartao') {
    if (!luhn(d.numero)) erros.numero = 'Número de cartão inválido.';
    if (!validadeOk(d.validade, hoje)) erros.validade = 'Validade inválida ou vencida.';
    if (!/^\d{3,4}$/.test(String(d.cvv ?? ''))) erros.cvv = 'CVV deve ter 3 ou 4 dígitos.';
    const p = Number(d.parcelas);
    if (!Number.isInteger(p) || p < 1 || p > 10) erros.parcelas = 'Escolha de 1 a 10 parcelas.';
  } else if (!['pix', 'boleto'].includes(d.metodo)) erros.metodo = 'Escolha a forma de pagamento.';
  return erros;
}

export function aplicarCupom(total, codigo) {
  const c = CUPONS[String(codigo ?? '').trim().toUpperCase()];
  return c ? { total: Math.round(total * (1 - c.desconto)), desconto: Math.round(total * c.desconto), cupom: c } : { total, desconto: 0, cupom: null };
}

export function gerarCodigo() {
  const letras = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const n = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(n, (x) => letras[x % letras.length]).join('');
}

// Pedido em andamento (aba atual) e reservas confirmadas (navegador).
const CHAVE_PEDIDO = 'intent.pedido';
export function guardarPedido(p) { try { sessionStorage.setItem(CHAVE_PEDIDO, JSON.stringify(p)); return true; } catch { return false; } }
export function lerPedido() { try { const p = JSON.parse(sessionStorage.getItem(CHAVE_PEDIDO) || 'null'); return p && typeof p === 'object' && Array.isArray(p.itens) ? p : null; } catch { return null; } }
export function limparPedido() { try { sessionStorage.removeItem(CHAVE_PEDIDO); } catch { /* indisponível */ } }

export const reservas = () => { const r = obter('reservas', []); return Array.isArray(r) ? r.filter((x) => x && typeof x.codigo === 'string') : []; };
export const buscarReserva = (codigo) => reservas().find((r) => r.codigo === codigo) || null;
export function registrarReserva(reserva) {
  const nova = { ...reserva, codigo: reserva.codigo || gerarCodigo(), status: 'confirmada', criadaEm: new Date().toISOString(), ficticia: true };
  salvar('reservas', [nova, ...reservas()].slice(0, 50));
  return nova;
}
export function cancelarReserva(codigo) {
  let ok = false;
  salvar('reservas', reservas().map((r) => (r.codigo === codigo && r.status === 'confirmada' ? ((ok = true), { ...r, status: 'cancelada', canceladaEm: new Date().toISOString() }) : r)));
  return ok;
}
