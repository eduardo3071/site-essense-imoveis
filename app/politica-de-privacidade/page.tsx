import type { Metadata } from 'next';
import TopoPagina from '@/components/TopoPagina';
import { SITE } from '@/lib/site';

export const metadata: Metadata = { title: 'Política de privacidade' };

export default function Privacidade() {
  return (
    <>
      <TopoPagina titulo="Política de privacidade" />
      <section className="secao">
        <div className="container texto">
          <p>
            A {SITE.razao} (CRECI {SITE.creci}) trata os seus dados pessoais de acordo com a Lei Geral de Proteção de Dados (Lei 13.709/2018).
          </p>
          <h2>Quais dados coletamos</h2>
          <p>Nome, telefone, e-mail e a mensagem que você escreve nos formulários deste site, além do imóvel que despertou seu interesse.</p>
          <h2>Para que usamos</h2>
          <p>
            Só para responder ao seu pedido: falar sobre imóveis, agendar visitas, avaliar ou anunciar o seu imóvel e acompanhar financiamentos. Não vendemos nem
            compartilhamos seus dados para propaganda de terceiros.
          </p>
          <h2>Cookies</h2>
          <p>Este site não usa cookies de propaganda ou rastreamento. O navegador guarda apenas que você já viu o aviso de privacidade.</p>
          <h2>Seus direitos</h2>
          <p>
            Você pode pedir a qualquer momento para ver, corrigir ou apagar seus dados, pelo telefone/WhatsApp {SITE.telefone} ou pessoalmente em {SITE.endereco},{' '}
            {SITE.bairro}, {SITE.cidade}.
          </p>
        </div>
      </section>
    </>
  );
}
