'use client';

import { useId, useMemo, useRef, useState } from 'react';
import type { Sugestao } from '@/lib/busca';
import { normalizar, parecida, raiz } from '@/lib/texto';

const ROTULO: Record<Sugestao['t'], string> = { b: 'Bairro', e: 'Condomínio', c: 'Cidade', t: 'Tipo', f: 'Com' };
const EXEMPLOS = ['casa com piscina até 800 mil', 'apartamento 2 quartos no centro', 'sobrado em condomínio fechado', 'aluguel até 2 mil'];

type Opcao = Sugestao & { palavras: string[] };

/** Quanto a sugestão combina com o que foi digitado por último (1 a 3 palavras). 0 = não combina. */
function combina(o: Opcao, digitado: string[]) {
  let soma = 0;
  for (let n = 0; n < digitado.length; n++) {
    const d = digitado[n];
    const ultima = n === digitado.length - 1;
    let melhor = 0;
    for (const p of o.palavras) {
      // A última palavra pode estar pela metade ("urup" → "urupês")
      const v = p === d ? 1 : ultima && d.length >= 2 && p.startsWith(d) ? 0.85 : parecida(d, p);
      if (v > melhor) melhor = v;
    }
    if (melhor < 0.7) return 0;
    soma += melhor;
  }
  return soma / digitado.length;
}

/**
 * Campo de busca livre com sugestões (bairros, condomínios, cidades, tipos e características).
 * Tolera erros de digitação e palavras pela metade. Funciona dentro de um <form> comum (name="q").
 */
export default function CampoBusca({
  sugestoes,
  name = 'q',
  valor,
  inicial,
  aoMudar,
  placeholder = 'Bairro, condomínio, cidade ou o que você procura',
  id,
  className
}: {
  sugestoes: Sugestao[];
  name?: string;
  valor?: string;
  inicial?: string;
  aoMudar?: (v: string) => void;
  placeholder?: string;
  id?: string;
  className?: string;
}) {
  const [interno, setInterno] = useState(valor ?? inicial ?? '');
  const texto = valor ?? interno;
  const mudar = (v: string) => {
    setInterno(v);
    aoMudar?.(v);
  };
  const [aberto, setAberto] = useState(false);
  const [ativo, setAtivo] = useState(-1);
  const lista = useId();
  const campo = useRef<HTMLInputElement>(null);

  const opcoes = useMemo<Opcao[]>(
    () => sugestoes.map((s) => ({ ...s, palavras: normalizar(`${s.nome} ${s.t === 't' ? s.sub : ''}`).split(' ').map(raiz) })),
    [sugestoes]
  );

  // Testa as últimas 3, 2 e 1 palavras e fica com o trecho que gerou as melhores sugestões.
  const { itens, tamanho } = useMemo(() => {
    const ps = normalizar(texto).split(' ').filter(Boolean).map(raiz);
    if (!ps.length) return { itens: [] as Opcao[], tamanho: 0 };
    for (let n = Math.min(3, ps.length); n >= 1; n--) {
      const digitado = ps.slice(-n);
      if (digitado.join('').length < 2) continue;
      const achados = opcoes
        .map((o) => ({ o, nota: combina(o, digitado) }))
        .filter((x) => x.nota > 0)
        .sort((a, b) => b.nota - a.nota || b.o.total - a.o.total)
        .slice(0, 7)
        .map((x) => x.o);
      if (achados.length) return { itens: achados, tamanho: n };
    }
    return { itens: [] as Opcao[], tamanho: 0 };
  }, [texto, opcoes]);

  const vazio = !texto.trim();
  const mostrar = aberto && (vazio || itens.length > 0);

  function escolher(o: Opcao | string) {
    let novo: string;
    if (typeof o === 'string') novo = o;
    else {
      // Troca as últimas palavras digitadas pela sugestão ("casa no urup" → "casa no Vila Urupês")
      const partes = texto.trimEnd().split(/\s+/);
      const resto = partes.slice(0, Math.max(0, partes.length - tamanho)).join(' ');
      novo = `${resto ? `${resto} ` : ''}${o.nome}`;
    }
    mudar(`${novo} `);
    setAberto(false);
    setAtivo(-1);
    campo.current?.focus();
  }

  const total = vazio ? EXEMPLOS.length : itens.length;

  return (
    <div className={`campo-busca ${className ?? ''}`}>
      <input
        ref={campo}
        id={id}
        name={name}
        value={texto}
        autoComplete="off"
        placeholder={placeholder}
        aria-label={placeholder}
        role="combobox"
        aria-expanded={mostrar}
        aria-controls={lista}
        aria-autocomplete="list"
        aria-activedescendant={mostrar && ativo >= 0 ? `${lista}-${ativo}` : undefined}
        onChange={(e) => {
          mudar(e.target.value);
          setAberto(true);
          setAtivo(-1);
        }}
        onFocus={() => setAberto(true)}
        onBlur={() => setTimeout(() => setAberto(false), 150)}
        onKeyDown={(e) => {
          if (!mostrar) return;
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setAtivo((a) => (a + 1) % total);
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setAtivo((a) => (a <= 0 ? total - 1 : a - 1));
          } else if (e.key === 'Escape') setAberto(false);
          else if (e.key === 'Enter' && ativo >= 0) {
            e.preventDefault();
            escolher(vazio ? EXEMPLOS[ativo] : itens[ativo]);
          }
        }}
      />
      {mostrar && (
        <ul className="sugestoes" id={lista} role="listbox">
          {vazio && <li className="sugestoes-titulo">Escreva do seu jeito. Por exemplo:</li>}
          {vazio
            ? EXEMPLOS.map((x, n) => (
                <li key={x} id={`${lista}-${n}`} role="option" aria-selected={n === ativo} onMouseDown={(e) => e.preventDefault()} onClick={() => escolher(x)}>
                  <span>{x}</span>
                </li>
              ))
            : itens.map((o, n) => (
                <li key={`${o.t}${o.nome}${o.sub}`} id={`${lista}-${n}`} role="option" aria-selected={n === ativo} onMouseDown={(e) => e.preventDefault()} onClick={() => escolher(o)}>
                  <span>
                    <small>{ROTULO[o.t]}</small> {o.t === 'f' ? o.sub : o.t === 't' ? o.sub : o.nome}
                    {(o.t === 'b' || o.t === 'e') && <em>{o.sub}</em>}
                  </span>
                  <b>{o.total}</b>
                </li>
              ))}
        </ul>
      )}
    </div>
  );
}
