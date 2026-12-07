// Testes de js/booking.js (preços simulados, horários de mesa, validação do pagamento) e da origem/mês na busca.
import { aplicarCupom, calendario, cpfValido, fatorData, horariosMesa, hoteis, luhn, validadeOk, validarPagamento, voos } from '../js/booking.js';
import { paramsViagem } from '../js/recommendations.js';

const resultados = [];
const igual = (a, b, msg) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${msg}: esperado ${JSON.stringify(b)}, obtido ${JSON.stringify(a)}`); };
const ok = (v, msg) => { if (!v) throw new Error(msg); };
async function caso(nome, fn) { try { await fn(); resultados.push({ nome, ok: true }); } catch (e) { resultados.push({ nome, ok: false, erro: e.message }); } }

const HOJE = new Date('2027-01-04T12:00');
const ROMA = { id: 'roma', coordenadas: { lat: 41.9, lng: 12.5 }, melhorEpoca: { meses: [4, 5, 9, 10] }, orcamento: { minimo: 6000 }, duracao: { minDias: 4, maxDias: 6 } };
const dia = (s) => new Date(`${s}T12:00`);

await caso('Voos: determinísticos, ordenados do mais barato, com selos', () => {
  const a = voos({ origem: 'sao-paulo', destino: ROMA, ida: dia('2027-03-10'), volta: dia('2027-03-15'), passageiros: 2, hoje: HOJE });
  const b = voos({ origem: 'sao-paulo', destino: ROMA, ida: dia('2027-03-10'), volta: dia('2027-03-15'), passageiros: 2, hoje: HOJE });
  igual(a, b, 'mesma busca, mesmos preços');
  ok(a.length >= 3, 'há ofertas');
  ok(a.every((v, i) => !i || a[i - 1].precoPorPessoa <= v.precoPorPessoa), 'ordem por preço');
  ok(a[0].maisBarato && a.filter((v) => v.maisBarato).length === 1, 'um selo de mais barato');
  ok(a.some((v) => v.maisRapido), 'selo de mais rápido');
  ok(a.every((v) => v.total === v.precoPorPessoa * 2), 'total por passageiros');
});
await caso('Voos: volta antes da ida ou origem desconhecida não geram ofertas', () => {
  igual(voos({ origem: 'sao-paulo', destino: ROMA, ida: dia('2027-03-10'), volta: dia('2027-03-09'), hoje: HOJE }), [], 'volta antes');
  igual(voos({ origem: 'x', destino: ROMA, ida: dia('2027-03-10'), volta: dia('2027-03-15'), hoje: HOJE }), [], 'origem inválida');
});
await caso('Preço: terça mais barata que sexta; véspera mais cara; alta temporada mais cara', () => {
  ok(fatorData(dia('2027-03-09'), HOJE) < fatorData(dia('2027-03-12'), HOJE), 'terça < sexta');
  ok(fatorData(dia('2027-01-06'), HOJE) > fatorData(dia('2027-03-10'), HOJE), 'última hora mais cara');
  ok(fatorData(dia('2027-05-12'), HOJE, [5]) > fatorData(dia('2027-05-12'), HOJE, []), 'alta temporada');
});
await caso('Calendário: marca o dia mais barato e ignora datas passadas', () => {
  const c = calendario({ origem: 'recife', destino: ROMA, ida: dia('2027-01-06'), noites: 5, hoje: HOJE });
  ok(c.every((x) => x.data > '2027-01-04'), 'sem datas passadas');
  const menor = Math.min(...c.map((x) => x.preco));
  ok(c.filter((x) => x.maisBarato).every((x) => x.preco === menor) && c.some((x) => x.maisBarato), 'mais barato marcado');
});
await caso('Hotéis: total = diária × noites, ordenados do mais barato', () => {
  const h = hoteis({ destino: ROMA, entrada: dia('2027-03-10'), noites: 4, hoje: HOJE });
  ok(h.length >= 3, 'há hotéis');
  ok(h.every((x, i) => x.total === x.porNoite * 4 && (!i || h[i - 1].total <= x.total)), 'totais e ordem');
  ok(h[0].maisBarato, 'selo');
});
await caso('Mesa: horários dentro do funcionamento, desconto fora do pico', () => {
  const r = { id: 'x', horarios: [{ dias: 'Todos', abre: '12:00', fecha: '23:00' }] };
  const s = horariosMesa(r, dia('2027-03-09'));
  igual(s[0].hora, '12:00', 'primeiro horário'); igual(s.at(-1).hora, '22:00', 'último horário, 1 h antes de fechar');
  igual(s.find((x) => x.hora === '20:00').desconto, 0, 'pico sem desconto');
  igual(s.find((x) => x.hora === '18:00').desconto, 30, 'fim de tarde com desconto');
  igual(horariosMesa(r, dia('2027-03-12')).find((x) => x.hora === '18:00').desconto, 10, 'sexta: desconto menor');
});
await caso('Pagamento: CPF, Luhn, validade e campos obrigatórios', () => {
  ok(cpfValido('529.982.247-25') && !cpfValido('111.111.111-11') && !cpfValido('529.982.247-24'), 'CPF');
  ok(luhn('4111 1111 1111 1111') && !luhn('4111 1111 1111 1112'), 'Luhn');
  ok(validadeOk('12/30', HOJE) && !validadeOk('12/26', HOJE) && !validadeOk('13/30', HOJE), 'validade');
  const base = { nome: 'Ana Souza', email: 'ana@exemplo.com', cpf: '52998224725' };
  igual(Object.keys(validarPagamento({ ...base, metodo: 'pix' }, HOJE)), [], 'Pix válido');
  igual(Object.keys(validarPagamento({ ...base, metodo: 'cartao', numero: '4111111111111111', validade: '12/26', cvv: '12', parcelas: '11' }, HOJE)).sort(), ['cvv', 'parcelas', 'validade'], 'cartão com erros');
  igual(Object.keys(validarPagamento({ metodo: 'boleto', nome: 'Ana', email: 'x', cpf: '1' }, HOJE)).sort(), ['cpf', 'email', 'nome'], 'titular inválido');
});
await caso('Cupom fictício INTENT10 dá 10%; outros são recusados', () => {
  igual(aplicarCupom(1000, 'intent10').total, 900, 'INTENT10');
  igual(aplicarCupom(1000, 'GRATIS').total, 1000, 'inválido');
});
await caso('Busca: origem e mês citados no pedido', () => {
  igual(paramsViagem('passagem barata saindo de Recife para Roma em março', { travel: { additional_preferences: ['mes-3'] } }), 'origem=recife&mes=3', 'origem e mês');
  igual(paramsViagem('viagem para o Rio de Janeiro', {}), '', 'destino não é origem');
  igual(paramsViagem('voo de BH para Paris', {}), 'origem=belo-horizonte', 'apelido');
});

const certos = resultados.filter((r) => r.ok).length;
document.getElementById('resumo').textContent = `${certos} de ${resultados.length} testes passaram.`;
document.getElementById('resumo').className = certos === resultados.length ? 'ok' : 'falha';
document.getElementById('lista').innerHTML = resultados.map((r) => `<li class="${r.ok ? 'ok' : 'falha'}">${r.ok ? '✓' : '✗'} ${r.nome}${r.ok ? '' : `<pre>${r.erro}</pre>`}</li>`).join('');
