'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

type Opcao = { slug: string; nome: string };

/** Busca da página inicial: monta a mesma URL do site antigo (/imoveis/a-venda/apartamento?q=...). */
export default function BuscaHero({ tipos }: { tipos: Opcao[] }) {
  const router = useRouter();
  const [pretensao, setPretensao] = useState('a-venda');
  const [tipo, setTipo] = useState('');
  const [q, setQ] = useState('');
  return (
    <form
      className="busca"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        const caminho = ['/imoveis', pretensao, tipo].filter(Boolean).join('/');
        router.push(q.trim() ? `${caminho}?q=${encodeURIComponent(q.trim())}` : caminho);
      }}
    >
      <label>
        Pretensão
        <select value={pretensao} onChange={(e) => setPretensao(e.target.value)}>
          <option value="a-venda">Comprar</option>
          <option value="para-alugar">Alugar</option>
        </select>
      </label>
      <label>
        Tipo de imóvel
        <select value={tipo} onChange={(e) => setTipo(e.target.value)}>
          <option value="">Todos os tipos</option>
          {tipos.map((t) => (
            <option key={t.slug} value={t.slug}>
              {t.nome}
            </option>
          ))}
        </select>
      </label>
      <label className="busca-onde">
        Onde?
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Condomínio, bairro ou cidade" aria-label="Condomínio, bairro ou cidade" />
      </label>
      <button className="btn" type="submit">
        Encontrar imóvel
      </button>
    </form>
  );
}
