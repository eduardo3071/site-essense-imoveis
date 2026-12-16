import Link from 'next/link';

export default function NaoEncontrado() {
  return (
    <section className="secao">
      <div className="container centro">
        <h1>Página não encontrada</h1>
        <p className="muted">Talvez o imóvel já tenha sido vendido ou alugado. Veja os disponíveis:</p>
        <p style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
          <Link className="btn" href="/imoveis/a-venda">Imóveis à venda</Link>
          <Link className="btn btn-claro" href="/imoveis/para-alugar">Para alugar</Link>
        </p>
      </div>
    </section>
  );
}
