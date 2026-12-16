import Link from 'next/link';
import { SITE, linkWhats } from '@/lib/site';

export default function Rodape() {
  return (
    <>
      <section className="horario secao-cinza" aria-label="Horário de funcionamento">
        <b>Horário de funcionamento</b>
        <span className="muted">{SITE.horario}</span>
        <br />
        <span className="muted pequeno">CRECI: {SITE.creci}</span>
      </section>
      <footer className="rodape">
        <div className="container">
          <div className="rodape-grade">
            <div>
              <img className="rodape-logo" src="/marca/logo-horizontal-claro.png" alt="Essense Negócios Imobiliários" width={180} height={46} />
              <p className="pequeno">
                {SITE.endereco} · {SITE.bairro}
                <br />
                {SITE.cidade}
              </p>
              <div className="redes">
                {SITE.redes.map((r) => (
                  <a key={r.nome} href={r.url} target="_blank" rel="noopener">
                    {r.nome}
                  </a>
                ))}
              </div>
            </div>
            <nav aria-label="Institucional">
              <h2>Institucional</h2>
              <ul>
                <li><Link href="/quem-somos">Quem somos</Link></li>
                <li><Link href="/nossa-equipe">Nossa equipe</Link></li>
                <li><Link href="/nossa-equipe">Corretores</Link></li>
                <li><Link href="/politica-de-privacidade">Privacidade</Link></li>
              </ul>
            </nav>
            <nav aria-label="Imóveis">
              <h2>Imóveis</h2>
              <ul>
                <li><Link href="/imoveis/a-venda">À venda</Link></li>
                <li><Link href="/imoveis/para-alugar">Para alugar</Link></li>
                <li><Link href="/imoveis/suzano">Em Suzano</Link></li>
                <li><Link href="/cadastre-seu-imovel">Cadastre seu imóvel</Link></li>
              </ul>
            </nav>
            <nav aria-label="Serviços">
              <h2>Serviços</h2>
              <ul>
                <li><Link href="/financiamento-e-bancos">Financiamento e bancos</Link></li>
                <li><Link href="/cadastre-seu-imovel">Venda ou alugue seu imóvel</Link></li>
              </ul>
            </nav>
            <div>
              <h2>Contato</h2>
              <ul>
                <li><a href={SITE.telefoneLink}>☎ {SITE.telefone}</a></li>
                <li><a href={linkWhats('Olá! Vim pelo site da Essense.')} target="_blank" rel="noopener">WhatsApp {SITE.telefone}</a></li>
                <li><Link href="/fale-conosco">Fale conosco</Link></li>
              </ul>
            </div>
          </div>
          <div className="rodape-fim">
            <span>© {new Date().getFullYear()} {SITE.razao} · CRECI {SITE.creci}</span>
            <span>Valores e disponibilidade sujeitos a alteração sem aviso prévio.</span>
          </div>
        </div>
      </footer>
    </>
  );
}
