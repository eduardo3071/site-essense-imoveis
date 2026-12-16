'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { SITE } from '@/lib/site';

const LINKS = [
  { href: '/imoveis/a-venda', nome: 'Comprar' },
  { href: '/imoveis/para-alugar', nome: 'Alugar' },
  { href: '/financiamento-e-bancos', nome: 'Financiamento' },
  { href: '/cadastre-seu-imovel', nome: 'Anuncie seu imóvel' },
  { href: '/quem-somos', nome: 'Quem somos' },
  { href: '/nossa-equipe', nome: 'Equipe' },
  { href: '/fale-conosco', nome: 'Contato' }
];

export default function Cabecalho() {
  const caminho = usePathname();
  const [aberto, setAberto] = useState(false);
  useEffect(() => setAberto(false), [caminho]);
  return (
    <header className="topo">
      <div className="container topo-in">
        <Link href="/" className="topo-logo" aria-label="Essense Imóveis, página inicial">
          <img src="/marca/logo-horizontal.png" alt="Essense Negócios Imobiliários" width={180} height={46} />
        </Link>
        <button className="topo-menu" aria-expanded={aberto} aria-controls="menu-principal" onClick={() => setAberto(!aberto)}>
          {aberto ? '✕ Fechar' : '☰ Menu'}
        </button>
        <nav id="menu-principal" className={`topo-nav${aberto ? ' aberto' : ''}`} aria-label="Menu principal">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} aria-current={caminho.startsWith(l.href) ? 'page' : undefined}>
              {l.nome}
            </Link>
          ))}
        </nav>
        <a className="topo-fone" href={SITE.telefoneLink}>
          ☎ {SITE.telefone}
        </a>
      </div>
    </header>
  );
}
