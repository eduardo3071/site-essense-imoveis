import type { Metadata } from 'next';
import FormContato from '@/components/FormContato';
import TopoPagina from '@/components/TopoPagina';
import { SITE, linkWhats } from '@/lib/site';

export const metadata: Metadata = { title: 'Fale conosco', description: 'Telefone, WhatsApp e endereço da Essense Imóveis em Suzano/SP.' };

export default function Contato() {
  const endereco = `${SITE.endereco} - ${SITE.bairro} - ${SITE.cidade}`;
  return (
    <>
      <TopoPagina titulo="Fale conosco" texto="Mande sua mensagem ou venha tomar um café com a gente." />
      <section className="secao">
        <div className="container duas">
          <div className="caixa">
            <FormContato />
          </div>
          <div>
            <ul className="lista-contato">
              <li>
                <b>WhatsApp e telefone</b>
                <a className="link" href={linkWhats('Olá! Vim pelo site da Essense.')} target="_blank" rel="noopener">
                  {SITE.telefone}
                </a>
              </li>
              <li>
                <b>Endereço</b>
                {endereco}
              </li>
              <li>
                <b>Horário</b>
                {SITE.horario}
              </li>
            </ul>
            <iframe
              className="mapa"
              title="Mapa: Essense Imóveis"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              src={`https://maps.google.com/maps?q=${encodeURIComponent(`Essense Imóveis, ${endereco}`)}&output=embed`}
            />
          </div>
        </div>
      </section>
    </>
  );
}
