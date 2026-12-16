// Dados institucionais da Essense (os mesmos do site atual no Kenlo).
export const SITE = {
  nome: 'Essense Imóveis',
  razao: 'Essense Negócios Imobiliários',
  url: process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.essenseimoveis.com.br',
  titulo: 'Essense Imóveis, Imobiliária em Suzano - SP, Venda de imóveis SP',
  descricao:
    'Imobiliária em Suzano/SP: casas, apartamentos, sobrados e terrenos à venda e para alugar em Suzano, Mogi das Cruzes, Poá e região. Financiamento e administração de imóveis.',
  telefone: '(11) 4748-8349',
  telefoneLink: 'tel:+551147488349',
  whatsapp: '551147488349',
  endereco: 'Rua Ipiranga, 202',
  bairro: 'Vila Paiva',
  cidade: 'Suzano/SP',
  creci: '031282-J',
  horario: 'Segunda a quinta-feira das 08:00 às 18:00 · sexta-feira das 09:00 às 18:00',
  redes: [
    { nome: 'Instagram', url: 'https://www.instagram.com/essenseimobiliaria/' },
    { nome: 'Facebook', url: 'https://www.facebook.com/profile.php?id=100073964785416' },
    { nome: 'Google', url: 'https://g.co/kgs/o2FzAy' },
    { nome: 'Pinterest', url: 'https://pin.it/2R0vDYw' }
  ]
};

export function linkWhats(texto: string) {
  return `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(texto)}`;
}
