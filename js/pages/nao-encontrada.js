export default {
  titulo: 'Página não encontrada',
  montar(raiz) {
    raiz.innerHTML = `<section class="container estado estado--vazio">
      <h1>Página não encontrada</h1>
      <p>O endereço não existe no INTENT.</p>
      <a class="btn" href="#/">Voltar ao início</a>
    </section>`;
  },
};
