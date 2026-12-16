'use client';

import { useCallback, useEffect, useState } from 'react';

type Foto = { g: string; m: string; legenda: string };
const tamanho = (url: string, w: number, h: number) => url.replace(/=w\d+-h\d+$/, `=w${w}-h${h}`);

export default function Galeria({ fotos, titulo }: { fotos: Foto[]; titulo: string }) {
  const [aberta, setAberta] = useState<number | null>(null);
  const ir = useCallback((d: number) => setAberta((n) => (n === null ? n : (n + d + fotos.length) % fotos.length)), [fotos.length]);

  useEffect(() => {
    if (aberta === null) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAberta(null);
      if (e.key === 'ArrowRight') ir(1);
      if (e.key === 'ArrowLeft') ir(-1);
    };
    document.addEventListener('keydown', tecla);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', tecla);
      document.body.style.overflow = '';
    };
  }, [aberta, ir]);

  if (!fotos.length) return null;
  const capa = fotos.slice(0, 3);
  return (
    <>
      <div className={`galeria${capa.length === 1 ? ' galeria-1' : ''}`}>
        {capa.map((f, n) => (
          <button key={f.g} type="button" onClick={() => setAberta(n)} aria-label={`Ampliar foto ${n + 1} de ${fotos.length}`}>
            <img src={tamanho(f.g, n === 0 ? 1280 : 640, n === 0 ? 960 : 480)} alt={f.legenda || `${titulo} - foto ${n + 1}`} loading={n === 0 ? 'eager' : 'lazy'} />
          </button>
        ))}
        <button type="button" className="btn btn-claro galeria-todas" onClick={() => setAberta(0)}>
          ▦ {fotos.length} fotos
        </button>
      </div>
      {aberta !== null && (
        <div className="visor" role="dialog" aria-modal="true" aria-label="Fotos do imóvel">
          <div className="visor-topo">
            <span>
              {aberta + 1} / {fotos.length}
              {fotos[aberta].legenda ? ` · ${fotos[aberta].legenda}` : ''}
            </span>
            <button type="button" onClick={() => setAberta(null)} aria-label="Fechar" autoFocus>
              ✕
            </button>
          </div>
          <div className="visor-foto">
            <img src={tamanho(fotos[aberta].g, 1920, 1440)} alt={fotos[aberta].legenda || `${titulo} - foto ${aberta + 1}`} />
            <button type="button" className="visor-ant" onClick={() => ir(-1)} aria-label="Foto anterior">
              ‹
            </button>
            <button type="button" className="visor-prox" onClick={() => ir(1)} aria-label="Próxima foto">
              ›
            </button>
          </div>
          <div className="visor-mini">
            {fotos.map((f, n) => (
              <img key={f.g} src={f.m} alt="" aria-current={n === aberta} onClick={() => setAberta(n)} loading="lazy" />
            ))}
          </div>
        </div>
      )}
    </>
  );
}
