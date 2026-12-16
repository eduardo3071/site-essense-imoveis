'use client';

import { useState } from 'react';

/** No celular os filtros ficam recolhidos atrás de um botão. */
export default function AlternarFiltros({ children }: { children: React.ReactNode }) {
  const [aberto, setAberto] = useState(false);
  return (
    <div>
      <button type="button" className="btn btn-claro filtros-botao" aria-expanded={aberto} onClick={() => setAberto(!aberto)} style={{ marginBottom: 12 }}>
        {aberto ? 'Esconder filtros' : 'Filtrar imóveis'}
      </button>
      <div className={`filtros${aberto ? ' aberto' : ''}`}>{children}</div>
    </div>
  );
}
