'use client';

import { useRouter, useSearchParams, usePathname } from 'next/navigation';

export default function Ordenar({ valor, comBusca }: { valor: string; comBusca?: boolean }) {
  const router = useRouter();
  const caminho = usePathname();
  const params = useSearchParams();
  return (
    <label className="pequeno">
      <span className="sr-only">Ordenar por</span>
      <select
        value={valor}
        onChange={(e) => {
          const p = new URLSearchParams(params.toString());
          if (e.target.value === 'recentes') p.delete('ordem');
          else p.set('ordem', e.target.value);
          p.delete('pagina');
          router.push(`${caminho}${p.size ? `?${p}` : ''}`);
        }}
      >
        <option value="recentes">{comBusca ? 'Mais parecidos com a busca' : 'Mais recentes'}</option>
        <option value="menor-preco">Menor preço</option>
        <option value="maior-preco">Maior preço</option>
        <option value="maior-area">Maior área</option>
      </select>
    </label>
  );
}
