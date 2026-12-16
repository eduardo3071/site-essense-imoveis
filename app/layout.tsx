import type { Metadata, Viewport } from 'next';
import '@fontsource/red-hat-display/400.css';
import '@fontsource/red-hat-display/600.css';
import '@fontsource/red-hat-display/700.css';
import '@fontsource/red-hat-display/800.css';
import './globals.css';
import Cabecalho from '@/components/Cabecalho';
import Rodape from '@/components/Rodape';
import Cookies from '@/components/Cookies';
import { SITE, linkWhats } from '@/lib/site';

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: SITE.titulo, template: `%s · ${SITE.nome}` },
  description: SITE.descricao,
  openGraph: { siteName: SITE.nome, locale: 'pt_BR', type: 'website', images: ['/hero.jpg'] },
  icons: { icon: '/marca/isotipo-verde.png', apple: '/marca/isotipo-verde.png' }
};

export const viewport: Viewport = { themeColor: '#2a5546', width: 'device-width', initialScale: 1 };

const dadosEmpresa = {
  '@context': 'https://schema.org',
  '@type': 'RealEstateAgent',
  name: SITE.nome,
  url: SITE.url,
  telephone: '+55 11 4748-8349',
  image: `${SITE.url}/marca/logo-horizontal.png`,
  address: { '@type': 'PostalAddress', streetAddress: SITE.endereco, addressLocality: 'Suzano', addressRegion: 'SP', addressCountry: 'BR' },
  openingHours: ['Mo-Th 08:00-18:00', 'Fr 09:00-18:00']
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>
        <a href="#conteudo" className="pular">
          Pular para o conteúdo
        </a>
        <Cabecalho />
        <main id="conteudo">{children}</main>
        <Rodape />
        <a className="whats-flutuante" href={linkWhats('Olá! Vim pelo site da Essense e gostaria de atendimento.')} target="_blank" rel="noopener" aria-label="Conversar no WhatsApp">
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden>
            <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.1 5.1 0 0 0 1.1 2.7 11.6 11.6 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z" />
          </svg>
        </a>
        <Cookies />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(dadosEmpresa) }} />
      </body>
    </html>
  );
}
