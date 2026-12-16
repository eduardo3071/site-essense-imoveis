'use client';

import Link from 'next/link';
import { useState } from 'react';

type Atalho = { titulo: string; sub?: string; total: number; url: string };

/** "Explore imóveis por bairro, cidade e tipo" — abas com os atalhos de busca. */
export default function Explorar({ grupos }: { grupos: { nome: string; itens: Atalho[] }[] }) {
  const [aba, setAba] = useState(0);
  const [todos, setTodos] = useState(false);
  const itens = grupos[aba]?.itens ?? [];
  const visiveis = todos ? itens : itens.slice(0, 16);
  return (
    <div>
      <div className="explorar-abas" role="tablist" aria-label="Explorar por">
        {grupos.map((g, n) => (
          <button
            key={g.nome}
            role="tab"
            aria-selected={n === aba}
            onClick={() => {
              setAba(n);
              setTodos(false);
            }}
          >
            {g.nome}
          </button>
        ))}
      </div>
      <ul className="atalhos" role="tabpanel">
        {visiveis.map((a) => (
          <li key={a.url + a.titulo}>
            <Link href={a.url}>
              <span>
                <b>{a.titulo}</b>
                {a.sub && <small>{a.sub}</small>}
              </span>
              <em>{a.total}</em>
            </Link>
          </li>
        ))}
      </ul>
      {itens.length > 16 && (
        <p style={{ marginTop: 14 }}>
          <button className="btn btn-claro" onClick={() => setTodos(!todos)}>
            {todos ? 'Ver menos' : `Ver todos os ${itens.length}`}
          </button>
        </p>
      )}
    </div>
  );
}
