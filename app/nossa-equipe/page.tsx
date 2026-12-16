import type { Metadata } from 'next';
import TopoPagina from '@/components/TopoPagina';
import { catalogo } from '@/lib/dados';
import { SITE, linkWhats } from '@/lib/site';

export const metadata: Metadata = { title: 'Nossa equipe e corretores', description: 'Corretores e equipe da Essense Imóveis em Suzano/SP.' };

const cargo = (c: string) => (c === 'Diretor' ? 'Diretoria' : c === 'Supervisor' ? 'Supervisão' : 'Corretor(a) de imóveis');

export default async function Equipe() {
  const { EQUIPE } = await catalogo();
  return (
    <>
      <TopoPagina titulo="Nossa equipe" texto="Corretores dedicados e experientes para entender o que você procura." />
      <section className="secao">
        <div className="container">
          <div className="equipe">
            {EQUIPE.map((p) => (
              <div key={p.nome} className="pessoa">
                {p.foto ? <img src={p.foto.replace(/=w\d+-h\d+$/, '=w300-h300')} alt={`Foto de ${p.nome}`} loading="lazy" /> : null}
                <b>{p.nome}</b>
                <span className="muted pequeno">{cargo(p.cargo)}</span>
                {p.creci && <span className="muted pequeno" style={{ display: 'block' }}>CRECI {p.creci}</span>}
              </div>
            ))}
          </div>
          <p className="centro" style={{ marginTop: 30 }}>
            <a className="btn btn-whats" href={linkWhats('Olá! Gostaria de falar com um corretor da Essense.')} target="_blank" rel="noopener">
              Falar com um corretor
            </a>{' '}
            <a className="btn btn-claro" href={SITE.telefoneLink}>
              {SITE.telefone}
            </a>
          </p>
        </div>
      </section>
    </>
  );
}
