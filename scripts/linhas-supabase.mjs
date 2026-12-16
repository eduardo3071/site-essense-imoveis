// Converte data/imoveis.json e data/equipe.json para as colunas das tabelas do Supabase.
export function linhaImovel(i) {
  return {
    codigo: i.codigo,
    slug: i.slug,
    titulo: i.titulo ?? '',
    tipo: i.tipo ?? '',
    categoria: i.categoria ?? '',
    finalidade: i.finalidade,
    valor_venda: i.valorVenda || 0,
    valor_locacao: i.valorLocacao || 0,
    condominio: i.condominio || 0,
    iptu: i.iptu || 0,
    cidade: i.cidade ?? '',
    bairro: i.bairro ?? '',
    uf: i.uf || 'SP',
    empreendimento: i.empreendimento ?? '',
    area_util: i.areaUtil || 0,
    area_total: i.areaTotal || 0,
    quartos: i.quartos || 0,
    suites: i.suites || 0,
    banheiros: i.banheiros || 0,
    vagas: i.vagas || 0,
    descricao: i.descricao ?? '',
    caracteristicas: i.caracteristicas ?? [],
    aceita_financiamento: !!i.aceitaFinanciamento,
    aceita_permuta: !!i.aceitaPermuta,
    fgts: !!i.fgts,
    destaque: !!i.destaque,
    fotos: i.fotos ?? [],
    corretor_nome: i.corretor?.nome ?? null,
    corretor_creci: i.corretor?.creci ?? null,
    publicado: true,
    atualizado_em: i.atualizadoEm || null,
    criado_em: i.criadoEm || null
  };
}

export function linhaEquipe(p, ordem) {
  return { nome: p.nome, creci: p.creci ?? '', cargo: p.cargo || 'Corretor', foto: p.foto ?? '', ordem };
}
