'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { enviarContato } from '@/app/actions';

type Props = {
  assunto?: 'imovel' | 'contato' | 'anunciar';
  codigo?: string;
  interesse?: string;
  mensagemInicial?: string;
  botao?: string;
  children?: React.ReactNode; // campos extras (ex.: dados do imóvel para anunciar)
};

export default function FormContato({ assunto = 'contato', codigo, interesse, mensagemInicial = '', botao = 'Enviar mensagem', children }: Props) {
  const [estado, enviar, enviando] = useActionState(enviarContato, null);

  if (estado?.ok)
    return (
      <div className="form" role="status">
        <p className="form-ok">{estado.mensagem}</p>
        {estado.whats && (
          <a className="btn btn-whats" href={estado.whats} target="_blank" rel="noopener">
            Abrir conversa no WhatsApp
          </a>
        )}
      </div>
    );

  return (
    <form action={enviar} className="form">
      <input type="hidden" name="assunto" value={assunto} />
      {codigo && <input type="hidden" name="codigo" value={codigo} />}
      {interesse && <input type="hidden" name="interesse" value={interesse} />}
      <input type="text" name="site" tabIndex={-1} autoComplete="off" aria-hidden style={{ position: 'absolute', left: -9999 }} />
      <div className="form-grade">
        <label className="campo col-2">
          Nome
          <input name="nome" required maxLength={120} autoComplete="name" />
        </label>
        <label className="campo">
          Telefone / WhatsApp
          <input name="telefone" type="tel" inputMode="tel" placeholder="(11) 90000-0000" maxLength={40} autoComplete="tel" />
        </label>
        <label className="campo">
          E-mail
          <input name="email" type="email" maxLength={160} autoComplete="email" />
        </label>
        {children}
        <label className="campo col-2">
          Mensagem
          <textarea name="mensagem" rows={4} maxLength={1500} defaultValue={mensagemInicial} />
        </label>
      </div>
      <label className="marcar consentimento">
        <input type="checkbox" name="aceite" required />
        <span>
          Concordo em ser contatado(a) pela Essense sobre este pedido.{' '}
          <Link className="link" href="/politica-de-privacidade">
            Privacidade
          </Link>
        </span>
      </label>
      {estado && !estado.ok && (
        <p className="form-erro" role="alert">
          {estado.mensagem}
        </p>
      )}
      <button className="btn btn-bloco" type="submit" disabled={enviando}>
        {enviando ? 'Enviando…' : botao}
      </button>
    </form>
  );
}
