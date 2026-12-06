// Aplica o tema salvo (ou o do sistema) antes da primeira pintura, para evitar o "piscar" do tema claro.
// Script clássico e síncrono, carregado no <head>.
(function () {
  var tema = null;
  try {
    var dados = JSON.parse(localStorage.getItem('intent.v1') || '{}');
    if (dados && (dados.tema === 'claro' || dados.tema === 'escuro')) tema = dados.tema;
  } catch (e) { /* armazenamento indisponível ou corrompido */ }
  if (!tema) tema = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'escuro' : 'claro';
  document.documentElement.setAttribute('data-tema', tema);
})();
