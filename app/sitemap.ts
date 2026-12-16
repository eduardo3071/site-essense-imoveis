import type { MetadataRoute } from 'next';
import { catalogo } from '@/lib/dados';
import { urlImovel } from '@/lib/imoveis';
import { SITE } from '@/lib/site';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { CIDADES, IMOVEIS } = await catalogo();
  const fixas = ['', '/imoveis', '/imoveis/a-venda', '/imoveis/para-alugar', '/quem-somos', '/nossa-equipe', '/financiamento-e-bancos', '/cadastre-seu-imovel', '/fale-conosco'];
  return [
    ...fixas.map((p) => ({ url: `${SITE.url}${p}` })),
    ...CIDADES.map((c) => ({ url: `${SITE.url}/imoveis/${c.slug}` })),
    ...IMOVEIS.map((i) => ({ url: `${SITE.url}${urlImovel(i)}`, lastModified: i.atualizadoEm || undefined }))
  ];
}
