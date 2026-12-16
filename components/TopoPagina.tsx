export default function TopoPagina({ titulo, texto }: { titulo: string; texto?: string }) {
  return (
    <section className="pagina-topo">
      <div className="container">
        <h1>{titulo}</h1>
        {texto && <p>{texto}</p>}
      </div>
    </section>
  );
}
