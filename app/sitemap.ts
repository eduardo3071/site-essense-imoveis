import type { MetadataRoute } from 'next';
import { CIDADES, IMOVEIS, urlImovel } from '@/lib/imoveis';
import { SITE } from '@/lib/site';

export default function sitemap(): MetadataRoute.Sitemap {
  const fixas = ['', '/imoveis', '/imoveis/a-venda', '/imoveis/para-alugar', '/quem-somos', '/nossa-equipe', '/financiamento-e-bancos', '/cadastre-seu-imovel', '/fale-conosco'];
  return [
    ...fixas.map((p) => ({ url: `${SITE.url}${p}` })),
    ...CIDADES.map((c) => ({ url: `${SITE.url}/imoveis/${c.slug}` })),
    ...IMOVEIS.map((i) => ({ url: `${SITE.url}${urlImovel(i)}`, lastModified: i.atualizadoEm || undefined }))
  ];
}
