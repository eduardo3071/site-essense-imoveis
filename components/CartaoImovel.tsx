import Link from 'next/link';
import { type Imovel, type Pretensao, paraAlugar, paraVenda, reais, resumo, urlImovel } from '@/lib/imoveis';

export default function CartaoImovel({ i, pretensao, prioridade }: { i: Imovel; pretensao?: Pretensao; prioridade?: boolean }) {
  const foto = i.fotos[0];
  const venda = paraVenda(i) && pretensao !== 'alugar';
  const aluga = paraAlugar(i) && pretensao !== 'comprar';
  return (
    <Link href={urlImovel(i)} className="cartao">
      <div className="cartao-foto">
        {foto ? (
          <img src={/googleusercontent\.com/.test(foto.g) ? foto.g.replace(/=w\d+-h\d+$/, '=w640-h480') : foto.m || foto.g} alt={`${i.tipo} em ${i.bairro}, ${i.cidade}`} loading={prioridade ? 'eager' : 'lazy'} />
        ) : (
          <img src="/marca/chaves-dourado.png" alt="" style={{ objectFit: 'contain', padding: 40 }} />
        )}
        <span className="selo">{venda && aluga ? 'Venda e locação' : venda ? 'Venda' : 'Locação'}</span>
        {i.destaque && <span className="selo selo-cobre">Destaque</span>}
      </div>
      <div className="cartao-corpo">
        <span className="cartao-tipo">{i.tipo}{i.empreendimento ? ` · ${i.empreendimento}` : ''}</span>
        <span className="cartao-local">
          {i.bairro} · {i.cidade} - {i.uf}
        </span>
        <span className="cartao-info">
          {resumo(i).map((r) => (
            <span key={r}>{r}</span>
          ))}
        </span>
        <span className="cartao-preco">
          {venda && reais(i.valorVenda)}
          {venda && aluga && <small>ou {reais(i.valorLocacao)}/mês</small>}
          {!venda && aluga && (
            <>
              {reais(i.valorLocacao)}
              <small>por mês</small>
            </>
          )}
        </span>
        <span className="cartao-codigo">Cód. {i.codigo}</span>
      </div>
    </Link>
  );
}
