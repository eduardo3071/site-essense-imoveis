'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

// O site não usa cookies de rastreamento: o aviso só informa e some depois do "Entendi".
export default function Cookies() {
  const [mostrar, setMostrar] = useState(false);
  useEffect(() => {
    try {
      setMostrar(localStorage.getItem('essense_aviso') !== '1');
    } catch {
      setMostrar(false);
    }
  }, []);
  if (!mostrar) return null;
  return (
    <div className="cookies" role="region" aria-label="Aviso de privacidade">
      <p>
        Este site não usa cookies de propaganda. Os dados que você envia nos formulários servem só para a Essense entrar em contato com você.{' '}
        <Link className="link" href="/politica-de-privacidade">
          Saiba mais
        </Link>
      </p>
      <button
        className="btn"
        onClick={() => {
          try {
            localStorage.setItem('essense_aviso', '1');
          } catch {}
          setMostrar(false);
        }}
      >
        Entendi
      </button>
    </div>
  );
}
