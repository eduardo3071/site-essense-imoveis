// CÓPIA de lib/busca.ts do site (mantenha as duas iguais). Não edite só aqui.
// Busca inteligente: entende o que o cliente escreveu ("casa com piscina no urupês até 600 mil"),
// tolera erros de digitação e, com um grafo de relações (bairro ↔ cidade ↔ cidades vizinhas, casa ↔ sobrado,
// churrasqueira ↔ varanda gourmet...), mostra também os imóveis mais parecidos quando não há um igual.
//
// Tudo roda no servidor do site, sobre os imóveis já carregados: não chama serviço externo nem tem custo por busca.

import { type Imovel, type Pretensao, TIPOS, paraAlugar, paraVenda, preco, reais, tipoDoImovel } from './imoveis';
import { VAZIAS, normalizar, parecida, raiz, raizes } from './texto';

// ---------------------------------------------------------------- vocabulário fixo

/** Características que o cliente pode pedir. `caracs` são os nomes usados no cadastro; `desc` procura na descrição. */
export const CARACS: { id: string; rotulo: string; frases: string[]; caracs: string[]; desc?: RegExp }[] = [
  { id: 'piscina', rotulo: 'Piscina', frases: ['piscina', 'piscinas'], caracs: ['Piscina'], desc: /\bpiscinas?\b/ },
  { id: 'varanda-gourmet', rotulo: 'Varanda gourmet', frases: ['varanda gourmet', 'sacada gourmet', 'area gourmet', 'espaco gourmet', 'gourmet'], caracs: ['Varanda gourmet'], desc: /\b(varanda|sacada|area|espaco) gourmet\b/ },
  { id: 'churrasqueira', rotulo: 'Churrasqueira', frases: ['churrasqueira', 'churrasco', 'churras'], caracs: ['Churrasqueira'], desc: /\bchurrasqueira\b/ },
  { id: 'varanda', rotulo: 'Varanda ou sacada', frases: ['varanda', 'sacada', 'terraco', 'balcao'], caracs: ['Varanda', 'Sacada', 'Terraço', 'Varanda gourmet'], desc: /\b(varanda|sacada|terraco)\b/ },
  { id: 'quintal', rotulo: 'Quintal', frases: ['quintal', 'area externa', 'quintal grande'], caracs: ['Quintal'], desc: /\bquintal\b/ },
  { id: 'edicula', rotulo: 'Edícula', frases: ['edicula'], caracs: ['Edícula'], desc: /\bedicula\b/ },
  { id: 'lazer', rotulo: 'Área de lazer', frases: ['lazer', 'area de lazer', 'lazer completo', 'condominio clube', 'clube'], caracs: ['Piscina', 'Quadra poliesportiva', 'Sauna', 'Campo de futebol'], desc: /\b(lazer completo|area de lazer|condominio clube)\b/ },
  { id: 'quadra', rotulo: 'Quadra ou campo', frases: ['quadra', 'quadra poliesportiva', 'campo de futebol', 'futebol'], caracs: ['Quadra poliesportiva', 'Campo de futebol'], desc: /\b(quadra|campo de futebol)\b/ },
  { id: 'condominio-fechado', rotulo: 'Condomínio fechado', frases: ['condominio fechado', 'cond fechado', 'fechado', 'portaria', 'portaria 24h', 'portaria 24 horas', 'guarita', 'seguranca'], caracs: ['Condomínio fechado', 'Guarita'], desc: /\b(condominio fechado|portaria 24|guarita)\b/ },
  { id: 'sem-condominio', rotulo: 'Sem condomínio', frases: ['sem condominio', 'sem taxa de condominio', 'sem taxa', 'livre de condominio'], caracs: ['Sem condomínio'] },
  { id: 'mobiliado', rotulo: 'Mobiliado', frases: ['mobiliado', 'mobiliada', 'com moveis', 'mobilia'], caracs: ['Mobiliado'], desc: /\bmobiliad[oa]\b/ },
  { id: 'planejados', rotulo: 'Armários planejados', frases: ['planejado', 'planejados', 'moveis planejados', 'armarios', 'armario'], caracs: ['Armário na cozinha', 'Armário nos dormitórios', 'Armário no banheiro', 'Armário na sala', 'Armário na área de serviço'], desc: /\bplanejad[oa]s?\b/ },
  { id: 'closet', rotulo: 'Closet', frases: ['closet'], caracs: ['Closet'], desc: /\bcloset\b/ },
  { id: 'elevador', rotulo: 'Elevador', frases: ['elevador', 'elevadores'], caracs: ['Elevador'], desc: /\belevador/ },
  { id: 'hidromassagem', rotulo: 'Hidromassagem ou ofurô', frases: ['hidromassagem', 'hidro', 'banheira', 'jacuzzi', 'ofuro', 'spa'], caracs: ['Hidromassagem', 'Ofurô'], desc: /\b(hidromassagem|banheira|ofuro|jacuzzi)\b/ },
  { id: 'sauna', rotulo: 'Sauna', frases: ['sauna'], caracs: ['Sauna'], desc: /\bsauna\b/ },
  { id: 'lareira', rotulo: 'Lareira', frases: ['lareira'], caracs: ['Lareira'], desc: /\blareira\b/ },
  { id: 'ar-condicionado', rotulo: 'Ar-condicionado', frases: ['ar condicionado', 'climatizado', 'split'], caracs: ['Ar-condicionado'], desc: /\bar condicionado\b/ },
  { id: 'escritorio', rotulo: 'Escritório', frases: ['escritorio', 'home office'], caracs: ['Escritório'], desc: /\b(escritorio|home office)\b/ },
  { id: 'lavabo', rotulo: 'Lavabo', frases: ['lavabo'], caracs: ['Lavabo'], desc: /\blavabo\b/ },
  { id: 'area-servico', rotulo: 'Área de serviço', frases: ['area de servico', 'lavanderia'], caracs: ['Área de serviço', 'Lavanderia'] },
  { id: 'despensa', rotulo: 'Despensa', frases: ['despensa', 'dispensa'], caracs: ['Despensa'], desc: /\b[dt]espensa\b/ },
  { id: 'porcelanato', rotulo: 'Porcelanato', frases: ['porcelanato'], caracs: ['Porcelanato'], desc: /\bporcelanato\b/ },
  { id: 'aquecimento-solar', rotulo: 'Aquecimento solar', frases: ['aquecimento solar', 'aquecedor solar', 'energia solar', 'placa solar', 'placas solares', 'solar'], caracs: ['Aquecimento solar'], desc: /\b(aquecimento|aquecedor|energia|placas?) solar(es)?\b/ },
  { id: 'poco', rotulo: 'Poço artesiano', frases: ['poco artesiano', 'poco'], caracs: ['Poço artesiano'], desc: /\bpoco artesiano\b/ },
  { id: 'trifasica', rotulo: 'Energia trifásica', frases: ['trifasica', 'energia trifasica', 'trifasico'], caracs: ['Energia trifásica'], desc: /\btrifasic/ },
  { id: 'caminhao', rotulo: 'Entrada para caminhão', frases: ['caminhao', 'carreta', 'doca'], caracs: ['Garagem para caminhão', 'Doca'], desc: /\b(caminh(ao|oes)|carreta|doca)\b/ },
  { id: 'pe-direito', rotulo: 'Pé-direito alto', frases: ['pe direito alto', 'pe direito duplo', 'pe direito'], caracs: ['Pé-direito duplo'], desc: /\bpe direito\b/ },
  { id: 'mezanino', rotulo: 'Mezanino', frases: ['mezanino'], caracs: ['Mezanino'], desc: /\bmezanino\b/ },
  { id: 'jardim-inverno', rotulo: 'Jardim de inverno', frases: ['jardim de inverno'], caracs: ['Jardim de inverno'], desc: /\bjardim de inverno\b/ },
  { id: 'alarme', rotulo: 'Alarme ou câmeras', frases: ['alarme', 'cameras', 'monitoramento', 'cerca eletrica'], caracs: ['Alarme'], desc: /\b(alarme|cameras?|cerca eletrica|monitorament)/ },
  { id: 'portao-eletronico', rotulo: 'Portão eletrônico', frases: ['portao eletronico', 'portao automatico'], caracs: ['Portão eletrônico'], desc: /\bportao (eletronico|automatico)\b/ },
  { id: 'deposito', rotulo: 'Depósito', frases: ['deposito'], caracs: ['Depósito'], desc: /\bdeposito\b/ },
  { id: 'pomar', rotulo: 'Pomar', frases: ['pomar', 'arvores frutiferas', 'frutiferas'], caracs: ['Pomar'], desc: /\b(pomar|frutifera)/ },
  { id: 'adega', rotulo: 'Adega', frases: ['adega'], caracs: ['Adega'], desc: /\badega\b/ },
  { id: 'vista', rotulo: 'Vista bonita', frases: ['vista', 'vista panoramica', 'vista livre', 'vista para'], caracs: [], desc: /\bvista (panoramica|livre|para|incrivel|linda|privilegiada|definitiva)\b/ },
  { id: 'reformado', rotulo: 'Novo ou reformado', frases: ['reformado', 'reformada', 'novo', 'nova', 'novinho', 'novinha', 'lancamento', 'na planta', 'recem construido', 'recem construida', 'pronto para morar'], caracs: [], desc: /\b(reformad[oa]|lancamento|recem construid|nunca habitad|na planta|pronto para morar|primeira locacao)\b/ },
  { id: 'pet', rotulo: 'Aceita pets', frases: ['pet', 'pets', 'cachorro', 'gato', 'animais', 'aceita animais', 'pet friendly'], caracs: [], desc: /\b(pet|pets|animais)\b/ }
];

/** Parentesco entre características (arestas do grafo). */
const CARACS_LIGADAS: [string, string, number][] = [
  ['churrasqueira', 'varanda-gourmet', 0.8],
  ['varanda', 'varanda-gourmet', 0.8],
  ['lazer', 'piscina', 0.7],
  ['lazer', 'quadra', 0.7],
  ['lazer', 'churrasqueira', 0.5],
  ['piscina', 'hidromassagem', 0.35],
  ['quintal', 'edicula', 0.5],
  ['condominio-fechado', 'lazer', 0.4],
  ['planejados', 'mobiliado', 0.5],
  ['sauna', 'hidromassagem', 0.5]
];

/** Tipos que o cliente pode escrever. "casa" inclui sobrado, como a maioria das pessoas espera. */
const CONCEITOS_TIPO: { frases: string[]; tipos: string[] }[] = [
  { frases: ['casa terrea', 'terrea', 'casa terria', 'terria', 'casa termea'], tipos: ['casa'] },
  { frases: ['casa', 'casinha', 'casas'], tipos: ['casa', 'sobrado'] },
  { frases: ['sobrado', 'assobradado', 'assobradada', 'dois andares', '2 andares', 'duplex casa'], tipos: ['sobrado'] },
  { frases: ['apartamento', 'apartamentos', 'apto', 'aptos', 'ap', 'ape', 'apartamentinho', 'flat', 'cobertura', 'duplex', 'studio', 'estudio', 'loft', 'kitnet', 'kitinete', 'quitinete', 'kit'], tipos: ['apartamento'] },
  { frases: ['terreno', 'lote', 'area para construir', 'terreninho'], tipos: ['terreno'] },
  { frases: ['chacara', 'sitio', 'fazenda', 'rural', 'roca', 'haras'], tipos: ['chacara'] },
  { frases: ['sala comercial', 'consultorio', 'escritorio comercial', 'conjunto comercial', 'sala'], tipos: ['sala'] },
  { frases: ['salao', 'salao comercial', 'loja', 'ponto comercial'], tipos: ['salao'] },
  { frases: ['galpao', 'barracao', 'armazem', 'industria', 'industrial', 'fabrica', 'deposito industrial'], tipos: ['galpao'] },
  { frases: ['predio', 'predio comercial', 'edificio comercial', 'predio inteiro'], tipos: ['predio'] },
  { frases: ['comercial', 'comercio', 'empresa', 'negocio'], tipos: ['salao', 'sala', 'galpao', 'predio'] }
];

/** Parentesco entre tipos (arestas do grafo). */
const TIPOS_LIGADOS: [string, string, number][] = [
  ['casa', 'sobrado', 0.85],
  ['casa', 'chacara', 0.35],
  ['sobrado', 'chacara', 0.25],
  ['terreno', 'chacara', 0.45],
  ['salao', 'sala', 0.6],
  ['salao', 'galpao', 0.5],
  ['salao', 'predio', 0.5],
  ['sala', 'predio', 0.45],
  ['galpao', 'terreno', 0.3],
  ['apartamento', 'sobrado', 0.15],
  ['apartamento', 'casa', 0.15]
];

/** Cidades vizinhas (arestas do grafo). Alto Tietê e arredores. */
const CIDADES_VIZINHAS: [string, string][] = [
  ['Suzano', 'Mogi das Cruzes'], ['Suzano', 'Poá'], ['Suzano', 'Ferraz de Vasconcelos'], ['Suzano', 'Itaquaquecetuba'],
  ['Suzano', 'Ribeirão Pires'], ['Suzano', 'Rio Grande da Serra'], ['Suzano', 'Santo André'], ['Suzano', 'Biritiba-Mirim'],
  ['Poá', 'Ferraz de Vasconcelos'], ['Poá', 'Itaquaquecetuba'], ['Ferraz de Vasconcelos', 'Itaquaquecetuba'],
  ['Ferraz de Vasconcelos', 'São Paulo'], ['Itaquaquecetuba', 'São Paulo'], ['Itaquaquecetuba', 'Arujá'],
  ['Itaquaquecetuba', 'Mogi das Cruzes'], ['Itaquaquecetuba', 'Guarulhos'], ['Arujá', 'Mogi das Cruzes'], ['Arujá', 'Guarulhos'],
  ['Mogi das Cruzes', 'Guararema'], ['Mogi das Cruzes', 'Biritiba-Mirim'], ['Mogi das Cruzes', 'Bertioga'],
  ['Bertioga', 'Riviera de São Lourenço'], ['Ribeirão Pires', 'Rio Grande da Serra'], ['Ribeirão Pires', 'Santo André']
];

/** Apelidos de cidades. */
const APELIDOS_CIDADE: Record<string, string[]> = {
  'Mogi das Cruzes': ['mogi', 'mogi cruzes', 'mogi das cruz'],
  Itaquaquecetuba: ['itaqua', 'itaquaquecetuba sp'],
  'Ferraz de Vasconcelos': ['ferraz'],
  'São Paulo': ['sampa', 'capital', 'sao paulo capital'],
  'Riviera de São Lourenço': ['riviera'],
  'Ribeirão Pires': ['ribeirao'],
  Bertioga: ['litoral', 'praia']
};

/** Outras palavras com significado especial. */
const CONCEITOS_OUTROS: { frases: string[]; acao: string }[] = [
  { frases: ['quero vender', 'vender meu', 'vender minha', 'vender o meu', 'vender a minha', 'anunciar', 'anunciar meu', 'anunciar minha', 'avaliar meu', 'avaliar minha', 'avaliacao', 'colocar a venda', 'colocar para alugar', 'administrar'], acao: 'anunciar' },
  { frases: ['para alugar', 'pra alugar', 'alugar', 'aluguel', 'alugo', 'locacao', 'locar', 'arrendar', 'por mes', 'mensal'], acao: 'alugar' },
  { frases: ['a venda', 'para comprar', 'pra comprar', 'comprar', 'compra', 'adquirir', 'quero comprar'], acao: 'comprar' },
  { frases: ['aceita financiamento', 'financiamento', 'financiavel', 'financiar', 'financiado', 'minha casa minha vida', 'mcmv', 'casa verde e amarela', 'casa verde amarela', 'pelo banco'], acao: 'financiamento' },
  { frases: ['fgts', 'fundo de garantia'], acao: 'fgts' },
  { frases: ['permuta', 'aceita permuta', 'troca', 'aceita troca', 'trocar'], acao: 'permuta' },
  { frases: ['barato', 'barata', 'baratinho', 'baratinha', 'em conta', 'economico', 'economica', 'preco bom', 'acessivel', 'popular', 'oportunidade', 'abaixo do mercado', 'menor preco', 'mais barato'], acao: 'barato' },
  { frases: ['luxo', 'luxuoso', 'luxuosa', 'alto padrao', 'altissimo padrao', 'sofisticado', 'sofisticada', 'mansao', 'requintado', 'premium', 'exclusivo', 'exclusiva', 'nobre', 'chique'], acao: 'luxo' },
  { frases: ['grande', 'amplo', 'ampla', 'espacoso', 'espacosa', 'enorme', 'gigante'], acao: 'grande' },
  { frases: ['pequeno', 'pequena', 'compacto', 'compacta'], acao: 'pequeno' },
  { frases: ['suite', 'com suite'], acao: 'suite' },
  { frases: ['garagem', 'vaga', 'estacionamento', 'com garagem', 'com vaga'], acao: 'vaga' },
  { frases: ['perto', 'proximo', 'proxima', 'perto de', 'perto do', 'perto da', 'proximo ao', 'proximo de', 'proximo do', 'regiao', 'regiao do', 'regiao da', 'arredores', 'redondeza', 'redondezas', 'vizinhanca'], acao: 'perto' }
];

/** Palavras dos nomes de bairro/condomínio que sozinhas não identificam o lugar. */
const GENERICAS = new Set(
  'vila jardim jd jardins parque pq park conjunto residencial res condominio cond edificio ed chacara chacaras estancia cidade loteamento bloco torre clube club residence home life tower towers de da do das dos e i ii iii iv 1 2 3'
    .split(' ')
    .map(raiz)
);

// ---------------------------------------------------------------- tipos

export type Local = { tipo: 'bairro' | 'cidade' | 'condominio'; nome: string; cidade: string; digitado: string; nota: number };
export type Intencao = {
  texto: string;
  pretensao?: Pretensao;
  tipos: string[];
  locais: Local[];
  perto: boolean;
  quartos?: number;
  suites?: number;
  vagas?: number;
  banheiros?: number;
  areaMin?: number;
  precoMin?: number;
  precoMax?: number;
  precoAlvo?: number;
  caracs: string[];
  financiamento: boolean;
  fgts: boolean;
  permuta: boolean;
  prefs: string[];
  termos: { raiz: string; digitado: string }[];
  codigos: string[];
  anunciar: boolean;
  correcoes: { digitado: string; entendido: string }[];
};
export type Parecido = { i: Imovel; nota: number; motivos: string[] };
export type ResultadoBusca = {
  intencao: Intencao;
  exatos: Imovel[];
  parecidos: Parecido[];
  /** Palavras que não casaram com nada (para avisar o cliente). */
  ignoradas: string[];
  /** Algo além de palavras soltas foi entendido. */
  entendeu: boolean;
};

// ---------------------------------------------------------------- grafo

class Grafo {
  private arestas = new Map<string, Map<string, number>>();
  ligar(a: string, b: string, peso: number) {
    for (const [x, y] of [[a, b], [b, a]]) {
      let m = this.arestas.get(x);
      if (!m) this.arestas.set(x, (m = new Map()));
      if ((m.get(y) ?? 0) < peso) m.set(y, peso);
    }
  }
  vizinhos(no: string) {
    return this.arestas.get(no) ?? new Map<string, number>();
  }
  /**
   * Espalha a "relevância" a partir das sementes (melhor caminho, multiplicando os pesos), até `passos` arestas.
   * Imóveis (i:) são pontos finais: o caminho não passa por eles, para não misturar dimensões.
   * `por` limita os tipos de nó intermediários (ex.: só bairros e cidades para a localização).
   */
  espalhar(sementes: Map<string, number>, por: string[], passos = 3) {
    const melhor = new Map(sementes);
    let fronteira = [...sementes.keys()];
    for (let p = 0; p < passos && fronteira.length; p++) {
      const prox: string[] = [];
      for (const no of fronteira) {
        const base = melhor.get(no)!;
        for (const [viz, peso] of this.vizinhos(no)) {
          const v = base * peso;
          if (v <= (melhor.get(viz) ?? 0) || v < 0.05) continue;
          melhor.set(viz, v);
          if (!viz.startsWith('i:') && por.some((pref) => viz.startsWith(pref))) prox.push(viz);
        }
      }
      fronteira = prox;
    }
    return melhor;
  }
}

// ---------------------------------------------------------------- índice

type Campo = { peso: number; tokens: Set<string> };
type Doc = { i: Imovel; campos: Campo[]; texto: string; caracs: Set<string>; codigo: string };
type Entidade = { tipo: Local['tipo']; nome: string; cidade: string; distintas: string[]; genericas: string[] };
type Frase = { tokens: string[]; acao: (it: Intencao) => void; rotulo: string };

const PESOS = { local: 3, tipo: 2.5, carac: 2, titulo: 1.5, descricao: 1 };
const lugarDoImovel = (i: Imovel) => `b:${normalizar(i.cidade)}|${normalizar(i.bairro)}`;
const codigoNormal = (c: string) => {
  const m = normalizar(c).replace(/\s/g, '').match(/^([a-z]+)0*(\d+)/);
  return m ? `${m[1]}${m[2]}` : normalizar(c).replace(/\s/g, '');
};
const condominioValido = (nome: string) =>
  nome.length >= 4 && /[a-zà-ú]{3}/i.test(nome) && !/^(bloco|torre|apto?|ap|casa|lote|quadra|unidade|predio)\b/i.test(normalizar(nome));

export function criarIndice(IMOVEIS: Imovel[]) {
  const N = Math.max(1, IMOVEIS.length);
  const docs: Doc[] = [];
  const df = new Map<string, number>();
  const superficie = new Map<string, string>(); // raiz → palavra como aparece
  const grafo = new Grafo();

  for (const i of IMOVEIS) {
    const tit = normalizar(i.titulo);
    const desc = normalizar(i.descricao);
    const caracs = new Set(CARACS.filter((c) => c.caracs.some((n) => i.caracteristicas.includes(n)) || (c.desc && (c.desc.test(desc) || c.desc.test(tit)))).map((c) => c.id));
    const campos: Campo[] = [
      { peso: PESOS.local, tokens: new Set(raizes(`${i.bairro} ${i.cidade} ${condominioValido(i.empreendimento) ? i.empreendimento : ''}`)) },
      { peso: PESOS.tipo, tokens: new Set(raizes(`${i.tipo} ${i.categoria}`)) },
      { peso: PESOS.carac, tokens: new Set(raizes(i.caracteristicas.join(' '))) },
      { peso: PESOS.titulo, tokens: new Set(raizes(i.titulo)) },
      { peso: PESOS.descricao, tokens: new Set(raizes(i.descricao)) }
    ];
    const todos = new Set<string>();
    for (const c of campos) for (const t of c.tokens) todos.add(t);
    for (const t of todos) df.set(t, (df.get(t) ?? 0) + 1);
    for (const p of normalizar(`${i.bairro} ${i.cidade} ${i.empreendimento} ${i.tipo} ${i.titulo} ${i.caracteristicas.join(' ')} ${i.descricao}`).split(' '))
      if (p.length > 2 && !superficie.has(raiz(p))) superficie.set(raiz(p), p);
    docs.push({ i, campos, texto: `${tit} ${desc}`, caracs, codigo: codigoNormal(i.codigo) });

    // Arestas do imóvel
    const no = `i:${i.codigo}`;
    grafo.ligar(no, lugarDoImovel(i), 1);
    grafo.ligar(no, `c:${normalizar(i.cidade)}`, 0.6);
    if (condominioValido(i.empreendimento)) grafo.ligar(no, `e:${normalizar(i.empreendimento)}`, 1);
    const t = tipoDoImovel(i);
    if (t) grafo.ligar(no, `t:${t.slug}`, 1);
    for (const c of caracs) grafo.ligar(no, `f:${c}`, 1);
    grafo.ligar(lugarDoImovel(i), `c:${normalizar(i.cidade)}`, 0.5);
    if (condominioValido(i.empreendimento)) grafo.ligar(`e:${normalizar(i.empreendimento)}`, lugarDoImovel(i), 0.8);
  }
  for (const [a, b] of CIDADES_VIZINHAS) grafo.ligar(`c:${normalizar(a)}`, `c:${normalizar(b)}`, 0.5);
  for (const [a, b, p] of TIPOS_LIGADOS) grafo.ligar(`t:${a}`, `t:${b}`, p);
  for (const [a, b, p] of CARACS_LIGADAS) grafo.ligar(`f:${a}`, `f:${b}`, p);

  // Entidades (lugares) e ligação entre bairros com o mesmo nome ("Jardim Quaresmeira" e "Jardim Quaresmeira II")
  const entidades: Entidade[] = [];
  const visto = new Set<string>();
  const addEnt = (tipo: Entidade['tipo'], nome: string, cidade: string, texto = nome) => {
    const k = `${tipo}|${nome}|${cidade}|${texto}`;
    if (visto.has(k) || !nome) return;
    visto.add(k);
    const toks = raizes(texto);
    const distintas = toks.filter((t) => !GENERICAS.has(t));
    entidades.push({ tipo, nome, cidade, distintas: distintas.length ? distintas : toks, genericas: toks.filter((t) => GENERICAS.has(t)) });
  };
  for (const i of IMOVEIS) {
    addEnt('cidade', i.cidade, i.cidade);
    for (const ap of APELIDOS_CIDADE[i.cidade] ?? []) addEnt('cidade', i.cidade, i.cidade, ap);
    if (i.bairro) addEnt('bairro', i.bairro, i.cidade);
    if (condominioValido(i.empreendimento)) addEnt('condominio', i.empreendimento, i.cidade);
  }
  const bairros = entidades.filter((e) => e.tipo === 'bairro');
  for (const a of bairros)
    for (const b of bairros) {
      if (a === b || a.distintas.length === 0) continue;
      const da = a.distintas.filter((t) => !/^\d+$/.test(t));
      if (da.length && da.every((t) => b.distintas.includes(t)))
        grafo.ligar(`b:${normalizar(a.cidade)}|${normalizar(a.nome)}`, `b:${normalizar(b.cidade)}|${normalizar(b.nome)}`, 0.7);
    }

  // Frases fixas (tipos, características e outras palavras), das mais longas para as mais curtas
  const frases: Frase[] = [];
  const add = (texto: string, rotulo: string, acao: (it: Intencao) => void) => frases.push({ tokens: raizes(texto), acao, rotulo });
  for (const c of CONCEITOS_OUTROS)
    for (const f of c.frases)
      add(f, c.acao, (it) => {
        if (c.acao === 'anunciar') it.anunciar = true;
        else if (c.acao === 'alugar' || c.acao === 'comprar') it.pretensao = c.acao;
        else if (c.acao === 'financiamento') {
          it.financiamento = true;
          if (/minha casa|mcmv|verde/.test(f) && !it.prefs.includes('barato')) it.prefs.push('barato');
        }
        else if (c.acao === 'fgts') it.fgts = true;
        else if (c.acao === 'permuta') it.permuta = true;
        else if (c.acao === 'suite') it.suites = Math.max(it.suites ?? 0, 1);
        else if (c.acao === 'vaga') it.vagas = Math.max(it.vagas ?? 0, 1);
        else if (c.acao === 'perto') it.perto = true;
        else if (!it.prefs.includes(c.acao)) it.prefs.push(c.acao);
      });
  for (const c of CONCEITOS_TIPO)
    for (const f of c.frases)
      add(f, 'tipo', (it) => {
        for (const t of c.tipos) if (!it.tipos.includes(t)) it.tipos.push(t);
        // "casa térrea" depois de "casa": fica só casa
        if (c.tipos.length === 1 && c.tipos[0] === 'casa') it.tipos = it.tipos.filter((t) => t !== 'sobrado');
      });
  for (const c of CARACS) for (const f of c.frases) add(f, c.rotulo, (it) => !it.caracs.includes(c.id) && it.caracs.push(c.id));
  frases.sort((a, b) => b.tokens.length - a.tokens.length);

  const codigos = new Map(docs.map((d) => [d.codigo, d.i.codigo]));
  const vocab = [...df.keys()];
  const idf = (t: string) => Math.log(1 + N / (df.get(t) ?? N));

  // Valores de referência (percentis) para "barato", "luxo", "grande"
  const percentil = (lista: number[]) => {
    const ord = lista.filter((x) => x > 0).sort((a, b) => a - b);
    return (v: number) => (ord.length && v > 0 ? ord.filter((x) => x <= v).length / ord.length : 0.5);
  };
  const pctVenda = percentil(IMOVEIS.map((i) => i.valorVenda));
  const pctAluguel = percentil(IMOVEIS.map((i) => i.valorLocacao));
  const pctArea = percentil(IMOVEIS.map((i) => i.areaUtil || i.areaTotal));

  // ------------------------------------------------------------ entender o texto

  function entender(texto: string, pretensaoAtual?: Pretensao): Intencao {
    const it: Intencao = {
      texto, tipos: [], locais: [], perto: false, caracs: [], financiamento: false, fgts: false, permuta: false,
      prefs: [], termos: [], codigos: [], anunciar: false, correcoes: []
    };
    // 1) Números (feitos no texto com pontuação, antes de normalizar)
    let base = ` ${texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/²/g, '2')} `;
    const tirar = (re: RegExp, fn: (m: RegExpExecArray) => boolean | void) => {
      base = base.replace(re, (...args) => {
        const m = args.slice(0, -2) as unknown as RegExpExecArray;
        return fn(m) === false ? (m[0] as string) : ' ';
      });
    };
    const QTD = String.raw`(\d{1,2}|um|uma|dois|duas|tres|quatro|cinco|seis)\s*(?:\+|ou mais)?\s*`;
    const qtd = (s: string) => ({ um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6 })[s] ?? Number(s);
    tirar(new RegExp(QTD + String.raw`(?:quartos?|dormitorios?|dorms?|qtos?|qts?|q)\b`, 'g'), (m) => void (it.quartos = qtd(m[1])));
    tirar(new RegExp(QTD + String.raw`suites?\b`, 'g'), (m) => void (it.suites = qtd(m[1])));
    tirar(new RegExp(QTD + String.raw`(?:vagas?|garagens?|carros?|vgs?)\b`, 'g'), (m) => void (it.vagas = qtd(m[1])));
    tirar(new RegExp(QTD + String.raw`(?:banheiros?|wcs?|banhos?)\b`, 'g'), (m) => void (it.banheiros = qtd(m[1])));
    tirar(/(\d+(?:[.,]\d+)?)\s*(?:m2|mts?2?|metros quadrados|metros|metro quadrado|m)\b(?:\s*(?:de area|quadrados))?/g, (m) => {
      const v = Number(m[1].replace(',', '.'));
      if (v < 15) return false;
      it.areaMin = Math.round(v);
    });
    tirar(/\b([a-z]{2,3})\s?-?\s?(\d{2,5})\b/g, (m) => {
      const c = codigos.get(`${m[1]}${Number(m[2])}`);
      if (!c) return false;
      it.codigos.push(c);
    });
    // Preços
    const NUM = String.raw`(\d+(?:[.,]\d+)*)`;
    const UNI = String.raw`(?:\s*(mil|k|milhao|milhoes|mi|kk|mm)\b)?(?:\s*(?:reais|real|conto|contos|pila)\b)?`;
    const VAL = String.raw`(?:r\$?\s*)?` + NUM + UNI;
    const numero = (s: string) => {
      if (s.includes('.') && s.includes(',')) return Number(s.replace(/\./g, '').replace(',', '.'));
      if (/^\d{1,3}(\.\d{3})+$/.test(s)) return Number(s.replace(/\./g, ''));
      if (/^\d{1,3}(,\d{3})+$/.test(s)) return Number(s.replace(/,/g, ''));
      return Number(s.replace(',', '.'));
    };
    const valor = (n: string, u?: string, forte = false) => {
      let v = numero(n);
      if (!Number.isFinite(v) || v <= 0) return undefined;
      if (u === 'mil' || u === 'k') v *= 1000;
      else if (u) v *= 1_000_000;
      else if (v < 50) return undefined;
      else if (v < 1000 && (it.pretensao !== 'alugar' || forte)) v *= 1000;
      return Math.round(v);
    };
    const aluguelNoTexto = /\b(alug|locac|por mes|mensal|\/mes)/.test(base);
    if (aluguelNoTexto) it.pretensao = 'alugar';
    tirar(new RegExp(String.raw`\bentre\s+` + VAL + String.raw`\s+(?:e|a|ate)\s+` + VAL, 'g'), (m) => {
      const u = m[2] ?? m[4];
      const a = valor(m[1], u);
      const b = valor(m[3], m[4]);
      if (!a || !b) return false;
      [it.precoMin, it.precoMax] = a < b ? [a, b] : [b, a];
    });
    tirar(new RegExp(String.raw`\b(?:ate|no maximo|maximo|max|abaixo de|menos de|inferior a|teto de|limite de|pagar ate|pago ate)\s+` + VAL, 'g'), (m) => {
      const v = valor(m[1], m[2]);
      if (!v) return false;
      it.precoMax = v;
    });
    tirar(new RegExp(String.raw`\b(?:a partir de|apartir de|acima de|mais de|minimo de|minimo|superior a|no minimo)\s+` + VAL, 'g'), (m) => {
      const v = valor(m[1], m[2]);
      if (!v) return false;
      it.precoMin = v;
    });
    tirar(new RegExp(String.raw`(?:\b(?:por|de|valor de|valor|orcamento de|orcamento|uns|umas|cerca de|em torno de|na faixa de|faixa de|aproximadamente|mais ou menos)\s+)?(r\$?\s*)?` + NUM + UNI, 'g'), (m) => {
      const temR = Boolean(m[1]);
      const u = m[3];
      const n = numero(m[2]);
      if (!temR && !u && !(n >= 1000)) return false;
      const v = valor(m[2], u, temR);
      if (!v) return false;
      it.precoAlvo = v;
    });
    if (it.precoAlvo && !it.precoMax && !it.precoMin) {
      it.precoMax = Math.round(it.precoAlvo * 1.15);
      it.precoMin = Math.round(it.precoAlvo * 0.7);
    }

    // 2) Palavras
    const originais = normalizar(base).split(' ').filter(Boolean);
    const toks = originais.map(raiz);
    const usado = toks.map(() => false);

    // 2a) Nomes de lugar com duas ou mais palavras escritos certinho e em sequência ("boa vista", "nova suzano")
    //     vêm antes das frases fixas, para "vista" ou "nova" não virarem características.
    const fortes: { e: Entidade; idx: number[] }[] = [];
    for (const e of entidades) {
      if (e.distintas.length < 2) continue;
      for (let s = 0; s < toks.length; s++) {
        const idx: number[] = [];
        let k = s;
        for (const d of e.distintas) {
          while (k < toks.length && GENERICAS.has(toks[k]) && toks[k] !== d) k++;
          if (k < toks.length && toks[k] === d && !usado[k]) idx.push(k++);
          else break;
        }
        if (idx.length === e.distintas.length) {
          fortes.push({ e, idx });
          break;
        }
      }
    }
    fortes.sort((a, b) => b.idx.length - a.idx.length);
    const reservados = new Set<number>();
    for (const f of fortes) if (!f.idx.some((k) => reservados.has(k))) for (const k of f.idx) reservados.add(k);
    for (const k of reservados) usado[k] = true;

    // 2b) Frases fixas (exatas; com um erro de digitação em palavras de 5+ letras)
    for (const comErro of [false, true]) for (const f of frases) {
      const L = f.tokens.length;
      for (let s = 0; s + L <= toks.length; s++) {
        let nota = 1;
        for (let k = 0; k < L && nota > 0; k++) {
          if (usado[s + k]) nota = 0;
          else {
            const a = toks[s + k];
            const b = f.tokens[k];
            const p = a === b ? 1 : comErro && a.length >= 5 && b.length >= 4 ? parecida(a, b) : 0;
            nota = Math.min(nota, p >= 0.8 ? p : 0);
          }
        }
        if (nota > 0) {
          for (let k = 0; k < L; k++) usado[s + k] = true;
          f.acao(it);
          if (nota < 1 && f.rotulo !== 'tipo') it.correcoes.push({ digitado: originais.slice(s, s + L).join(' '), entendido: f.tokens.join(' ') });
        }
      }
    }

    // "sala" junto de apartamento/casa é um cômodo, não sala comercial
    if (it.tipos.includes('sala') && it.tipos.some((t) => ['apartamento', 'casa', 'sobrado'].includes(t)) && !toks.includes('comercial'))
      it.tipos = it.tipos.filter((t) => t !== 'sala');

    // 2c) Lugares (bairros, cidades e condomínios), em qualquer ordem e com erros de digitação
    for (const k of reservados) usado[k] = false;
    type Achado = { e: Entidade; idx: number[]; nota: number; cont: number; fuzzy: boolean };
    const achados: Achado[] = [];
    for (const e of entidades) {
      const idx: number[] = [];
      let nota = 1;
      let fuzzy = false;
      for (const d of e.distintas) {
        let melhor = 0;
        let pos = -1;
        toks.forEach((t, k) => {
          if (usado[k] || idx.includes(k) || (t !== d && VAZIAS.has(originais[k]))) return;
          // Erro de digitação só em palavras de 4+ letras; "começo da palavra" só com 5+ ("real" não é "Realce").
          const p = t === d ? 1 : t.length >= 5 ? parecida(t, d) : t.length === 4 && t.length === d.length && parecida(t, d) >= 0.8 ? 0.8 : 0;
          if (p > melhor) [melhor, pos] = [p, k];
        });
        if (melhor < 0.7 || /^\d+$/.test(d) && melhor < 1) {
          if (/^\d+$/.test(d) || ['i', 'ii', 'iii', 'iv'].includes(d)) continue; // número no nome é opcional
          nota = 0;
          break;
        }
        idx.push(pos);
        nota = Math.min(nota, melhor);
        if (melhor < 1) fuzzy = true;
      }
      if (!nota || !idx.length) continue;
      // Palavras genéricas digitadas junto ("vila", "jardim") também ficam com o lugar
      for (const g of e.genericas) {
        const k = toks.findIndex((t, n) => !usado[n] && !idx.includes(n) && t === g);
        if (k >= 0) idx.push(k);
      }
      const total = e.distintas.length + e.genericas.length;
      achados.push({ e, idx, nota: nota * Math.pow(idx.length / total, 0.3), cont: idx.length, fuzzy });
    }
    achados.sort((a, b) => b.cont - a.cont || b.nota - a.nota || (a.e.tipo === 'cidade' ? -1 : 1));
    const escolhidos: Achado[] = [];
    for (const a of achados) {
      const conflito = a.idx.some((k) => usado[k]);
      const mesmoNome = escolhidos.some((x) => x.e.tipo === a.e.tipo && x.e.nome === a.e.nome && x.idx.join() === a.idx.join());
      if (conflito && !mesmoNome) continue;
      if (escolhidos.some((x) => x.e.tipo === a.e.tipo && x.e.nome === a.e.nome && x.e.cidade === a.e.cidade)) continue;
      escolhidos.push(a);
      for (const k of a.idx) usado[k] = true;
    }
    for (const a of escolhidos) {
      const digitado = a.idx.sort((x, y) => x - y).map((k) => originais[k]).join(' ');
      it.locais.push({ tipo: a.e.tipo, nome: a.e.nome, cidade: a.e.cidade, digitado, nota: a.nota });
      if (a.fuzzy && !it.correcoes.some((c) => c.entendido === a.e.nome)) it.correcoes.push({ digitado, entendido: a.e.nome });
    }
    // Cidade + bairro ("centro de suzano"): fica só o bairro daquela cidade
    const cidades = new Set(it.locais.filter((l) => l.tipo === 'cidade').map((l) => l.cidade));
    if (cidades.size) {
      const dentro = it.locais.filter((l) => l.tipo !== 'cidade' && cidades.has(l.cidade));
      if (dentro.length) {
        const comDentro = new Set(dentro.map((l) => l.cidade));
        it.locais = it.locais.filter((l) => (l.tipo === 'cidade' ? !comDentro.has(l.cidade) : cidades.has(l.cidade) || !it.locais.some((x) => x.tipo !== 'cidade' && x.nome === l.nome && cidades.has(x.cidade))));
      }
    }

    // 2d) Sobra: palavras livres (procuradas no título, características e descrição)
    toks.forEach((t, k) => {
      if (usado[k] || t.length < 3 || /^\d+$/.test(t) || VAZIAS.has(originais[k]) || VAZIAS.has(t)) return;
      it.termos.push({ raiz: t, digitado: originais[k] });
    });
    if (pretensaoAtual && !it.pretensao) it.pretensao = pretensaoAtual;
    return it;
  }

  // ------------------------------------------------------------ comparar imóveis com a intenção

  const parecidasCache = new Map<string, Map<string, number>>();
  function palavrasParecidas(t: string) {
    let m = parecidasCache.get(t);
    if (m) return m;
    m = new Map();
    if (df.has(t)) {
      // A palavra existe nos anúncios: usa ela e as que começam com ela ("planejad" → "planejados"), sem chutar erros.
      m.set(t, 1);
      if (t.length >= 5) for (const v of vocab) if (v !== t && v.startsWith(t)) m.set(v, 0.9);
    } else {
      // Não existe: provável erro de digitação. Fica com as palavras mais parecidas.
      let melhor = 0;
      const notas = new Map<string, number>();
      for (const v of vocab) {
        const p = t.length >= 4 ? parecida(t, v) : 0;
        if (p >= 0.7) notas.set(v, p);
        if (p > melhor) melhor = p;
      }
      for (const [v, p] of notas) if (p >= melhor) m.set(v, p);
    }
    parecidasCache.set(t, m);
    return m;
  }

  function nosDoLugar(l: Local) {
    if (l.tipo === 'bairro') return [`b:${normalizar(l.cidade)}|${normalizar(l.nome)}`];
    if (l.tipo === 'condominio') return [`e:${normalizar(l.nome)}`];
    return [`c:${normalizar(l.cidade)}`];
  }
  function noLugar(i: Imovel, l: Local) {
    if (l.tipo === 'bairro') return i.bairro === l.nome && i.cidade === l.cidade;
    if (l.tipo === 'condominio') return normalizar(i.empreendimento) === normalizar(l.nome);
    return i.cidade === l.cidade;
  }

  function comparar(docsBase: Doc[], it: Intencao, opcoes: { pretensao?: Pretensao; ignorar?: string } = {}) {
    const pret = it.pretensao ?? opcoes.pretensao;
    // Grafo: relevância de cada imóvel em cada dimensão pedida
    const sementes = (lista: string[]) => new Map(lista.map((n) => [n, 1]));
    const atLocal = it.locais.length ? grafo.espalhar(sementes(it.locais.flatMap(nosDoLugar)), ['b:', 'c:', 'e:']) : null;
    const atTipo = it.tipos.length ? grafo.espalhar(sementes(it.tipos.map((t) => `t:${t}`)), ['t:'], 2) : null;
    const atCarac = new Map(it.caracs.map((c) => [c, grafo.espalhar(sementes([`f:${c}`]), ['f:'], 2)]));
    const termos = it.termos.map((t) => ({ ...t, parecidas: palavrasParecidas(t.raiz) }));
    const ignoradas = termos.filter((t) => t.parecidas.size === 0).map((t) => t.digitado);

    const resultado: { d: Doc; ok: boolean; rel: number; nota: number; motivos: string[]; bons: string[] }[] = [];
    for (const d of docsBase) {
      const i = d.i;
      if (opcoes.ignorar === i.codigo) continue;
      if (pret === 'comprar' && !paraVenda(i)) continue;
      if (pret === 'alugar' && !paraAlugar(i)) continue;
      let ok = true;
      let rel = 0;
      let soma = 0;
      let pesos = 0;
      const motivos: string[] = [];
      const bons: string[] = [];
      const dim = (peso: number, nota: number) => {
        soma += peso * nota;
        pesos += peso;
      };
      const no = `i:${i.codigo}`;

      if (it.codigos.length) {
        const achou = it.codigos.includes(i.codigo);
        if (achou) rel += 100;
        else if (!it.locais.length && !it.tipos.length && !it.termos.length) ok = false;
        dim(4, achou ? 1 : 0);
      }
      if (atLocal) {
        const dentro = it.locais.some((l) => noLugar(i, l));
        const a = dentro ? 1 : (atLocal.get(no) ?? 0);
        if (!dentro) {
          ok = false;
          const mesmaCidade = it.locais.some((l) => l.cidade === i.cidade);
          motivos.push(mesmaCidade ? `Em ${i.bairro}, também em ${i.cidade}` : a >= 0.1 ? `Em ${i.cidade}, cidade vizinha` : `Em ${i.cidade}`);
        } else {
          rel += 10 * Math.max(...it.locais.filter((l) => noLugar(i, l)).map((l) => l.nota));
          bons.push(`Em ${i.bairro}`);
        }
        dim(3, a);
      }
      if (atTipo) {
        const t = tipoDoImovel(i)?.slug ?? '';
        const dentro = it.tipos.includes(t);
        const a = dentro ? 1 : (atTipo.get(`t:${t}`) ?? 0);
        if (!dentro) {
          ok = false;
          motivos.push(`É ${i.tipo.toLowerCase()}`);
        } else rel += it.tipos[0] === t ? 3 : 2;
        dim(2.5, a);
      }
      const contagem = (pedido: number | undefined, tem: number, nome: [string, string], peso: number) => {
        if (!pedido) return;
        if (tem >= pedido) {
          dim(peso, 1);
          rel += 0.5;
          return;
        }
        ok = false;
        const falta = pedido - tem;
        dim(peso, tem === 0 ? 0 : falta === 1 ? 0.6 : falta === 2 ? 0.25 : 0);
        motivos.push(`${tem || 'Sem'} ${tem === 1 ? nome[0] : nome[1]} (você pediu ${pedido})`);
      };
      contagem(it.quartos, i.quartos, ['quarto', 'quartos'], 1.5);
      contagem(it.suites, i.suites, ['suíte', 'suítes'], 0.8);
      contagem(it.vagas, i.vagas, ['vaga', 'vagas'], 0.8);
      contagem(it.banheiros, i.banheiros, ['banheiro', 'banheiros'], 0.6);
      if (it.areaMin) {
        const a = i.areaUtil || i.areaTotal;
        if (a >= it.areaMin * 0.9) dim(1, 1);
        else {
          ok = false;
          dim(1, a ? Math.max(0, 1 - (it.areaMin - a) / it.areaMin / 0.4) : 0);
          motivos.push(a ? `${Math.round(a)} m² (você pediu ${it.areaMin} m²)` : 'Área não informada');
        }
      }
      if (it.precoMin || it.precoMax) {
        const p = preco(i, pret);
        let nota = 1;
        if (!p) {
          nota = 0.4;
          ok = false;
          motivos.push('Valor sob consulta');
        } else if (it.precoMax && p > it.precoMax * 1.03) {
          const acima = p / it.precoMax - 1;
          nota = Math.max(0, 1 - acima / 0.4);
          ok = false;
          motivos.push(`${reais(p)}${pret === 'alugar' ? '/mês' : ''}, ${Math.round(acima * 100)}% acima do valor`);
        } else if (it.precoMin && p < it.precoMin * 0.97) {
          const abaixo = 1 - p / it.precoMin;
          nota = Math.max(0, 1 - abaixo / 0.5);
          ok = false;
          motivos.push(`${reais(p)}${pret === 'alugar' ? '/mês' : ''}, abaixo da faixa`);
        } else if (it.precoAlvo) rel += 2 * (1 - Math.min(1, Math.abs(p - it.precoAlvo) / it.precoAlvo));
        dim(2, nota);
      }
      for (const c of it.caracs) {
        const tem = d.caracs.has(c);
        const rot = CARACS.find((x) => x.id === c)!.rotulo;
        const a = tem ? 1 : (atCarac.get(c)!.get(no) ?? 0);
        if (!tem) {
          ok = false;
          // Diz o que o imóvel tem de parecido ("Sem piscina, mas tem hidromassagem")
          const perto = CARACS_LIGADAS.filter(([x, y]) => x === c || y === c)
            .map(([x, y, p]) => ({ id: x === c ? y : x, p }))
            .filter((v) => d.caracs.has(v.id))
            .sort((u, v) => v.p - u.p)[0];
          const nomePerto = perto && CARACS.find((x) => x.id === perto.id)?.rotulo.toLowerCase();
          motivos.push(a >= 0.3 && nomePerto ? `Sem ${rot.toLowerCase()}, mas tem ${nomePerto}` : `Sem ${rot.toLowerCase()}`);
        } else {
          rel += 1.5;
          bons.push(rot);
        }
        dim(1, a);
      }
      const flag = (pedido: boolean, tem: boolean, texto: string) => {
        if (!pedido) return;
        dim(0.8, tem ? 1 : 0);
        if (!tem) {
          ok = false;
          motivos.push(`Não informa ${texto}`);
        }
      };
      flag(it.financiamento, i.aceitaFinanciamento || i.fgts, 'financiamento');
      flag(it.fgts, i.fgts, 'FGTS');
      flag(it.permuta, i.aceitaPermuta, 'permuta');
      if (termos.length) {
        let cobertos = 0;
        for (const t of termos) {
          let melhor = 0;
          for (const c of d.campos) for (const [v, p] of t.parecidas) if (c.tokens.has(v)) melhor = Math.max(melhor, c.peso * p * idf(v));
          if (melhor > 0) cobertos++;
          rel += melhor;
        }
        const cob = cobertos / termos.length;
        // Palavras que não existem em nenhum imóvel não reprovam ninguém (já avisamos o cliente).
        const procuraveis = termos.filter((t) => t.parecidas.size > 0).length;
        if (procuraveis && cobertos / procuraveis < 0.5) ok = false;
        if (procuraveis) dim(1.5, cob);
      }
      // Preferências (só ordenam)
      const pct = pret === 'alugar' || (!pret && !i.valorVenda) ? pctAluguel(preco(i, pret)) : pctVenda(preco(i, pret));
      if (it.prefs.includes('barato')) rel += 4 * (1 - pct);
      if (it.prefs.includes('luxo')) rel += 4 * pct + (i.destaque ? 1 : 0);
      if (it.prefs.includes('grande')) rel += 3 * pctArea(i.areaUtil || i.areaTotal);
      if (it.prefs.includes('pequeno')) rel += 3 * (1 - pctArea(i.areaUtil || i.areaTotal));
      rel += (i.destaque ? 0.3 : 0) + (i.fotos.length ? 0.2 : -2);
      resultado.push({ d, ok, rel, nota: pesos ? soma / pesos : 0, motivos, bons });
    }
    return { resultado, ignoradas };
  }

  /** Busca a partir do texto livre, respeitando os filtros que o cliente escolheu nos campos. */
  function buscar(texto: string, base: Imovel[], pretensao?: Pretensao): ResultadoBusca {
    const it = entender(texto, pretensao);
    const codigosBase = new Set(base.map((i) => i.codigo));
    const docsBase = docs.filter((d) => codigosBase.has(d.i.codigo));
    const { resultado, ignoradas } = comparar(docsBase, it);
    for (const t of it.termos) {
      if (df.has(t.raiz)) continue;
      const melhor = [...palavrasParecidas(t.raiz).keys()].sort((a, b) => (df.get(b) ?? 0) - (df.get(a) ?? 0))[0];
      if (melhor) it.correcoes.push({ digitado: t.digitado, entendido: superficie.get(melhor) ?? melhor });
    }
    const exatos = resultado.filter((r) => r.ok).sort((a, b) => b.rel - a.rel);
    const temCriterio =
      it.locais.length + it.tipos.length + it.caracs.length + it.codigos.length > 0 ||
      Boolean(it.quartos || it.suites || it.vagas || it.banheiros || it.areaMin || it.precoMin || it.precoMax || it.financiamento || it.fgts || it.permuta);
    const parecidos = resultado
      .filter((r) => !r.ok && r.nota >= 0.45 && r.d.i.fotos.length)
      .sort((a, b) => b.nota - a.nota || b.rel - a.rel)
      .slice(0, exatos.length >= 12 ? 4 : 12)
      .map((r) => ({ i: r.d.i, nota: r.nota, motivos: r.motivos.slice(0, 3) }));
    return {
      intencao: it,
      exatos: exatos.map((r) => r.d.i),
      parecidos,
      ignoradas,
      entendeu: temCriterio || it.prefs.length > 0 || it.pretensao !== pretensao
    };
  }

  /** Imóveis parecidos com um imóvel (mesmo grafo): página do anúncio. */
  function similares(i: Imovel, qtd = 4) {
    const t = tipoDoImovel(i);
    const p = paraVenda(i) ? i.valorVenda : i.valorLocacao;
    const destaqueCaracs = ['piscina', 'condominio-fechado', 'varanda-gourmet', 'churrasqueira', 'quintal', 'edicula', 'lazer'];
    const doc = docs.find((d) => d.i.codigo === i.codigo);
    const it: Intencao = {
      texto: '', pretensao: paraVenda(i) ? 'comprar' : 'alugar', tipos: t ? [t.slug] : [],
      locais: [{ tipo: 'bairro', nome: i.bairro, cidade: i.cidade, digitado: '', nota: 1 }],
      perto: true, quartos: i.quartos || undefined, precoMin: p ? Math.round(p * 0.75) : undefined, precoMax: p ? Math.round(p * 1.25) : undefined,
      precoAlvo: p || undefined, caracs: doc ? destaqueCaracs.filter((c) => doc.caracs.has(c)).slice(0, 2) : [],
      financiamento: false, fgts: false, permuta: false, prefs: [], termos: [], codigos: [], anunciar: false, correcoes: []
    };
    const { resultado } = comparar(docs, it, { ignorar: i.codigo });
    return resultado
      .filter((r) => r.d.i.fotos.length)
      .sort((a, b) => b.nota - a.nota || b.rel - a.rel)
      .slice(0, qtd)
      .map((r) => r.d.i);
  }

  /** Lista enxuta para as sugestões do campo de busca (vai para o navegador). */
  function sugestoes(): Sugestao[] {
    const cont = (f: (i: Imovel) => string) => {
      const m = new Map<string, number>();
      for (const i of IMOVEIS) {
        const k = f(i);
        if (k) m.set(k, (m.get(k) ?? 0) + 1);
      }
      return [...m.entries()];
    };
    const lista: Sugestao[] = [];
    for (const [k, total] of cont((i) => `${i.bairro}|${i.cidade}`)) {
      const [nome, cidade] = k.split('|');
      lista.push({ t: 'b', nome, sub: cidade, total });
    }
    for (const [k, total] of cont((i) => (condominioValido(i.empreendimento) ? `${i.empreendimento}|${i.cidade}` : ''))) {
      const [nome, cidade] = k.split('|');
      lista.push({ t: 'e', nome, sub: cidade, total });
    }
    for (const [nome, total] of cont((i) => i.cidade)) lista.push({ t: 'c', nome, sub: '', total });
    for (const t of TIPOS) {
      const total = IMOVEIS.filter((i) => tipoDoImovel(i)?.slug === t.slug).length;
      if (total) lista.push({ t: 't', nome: t.nome.toLowerCase(), sub: t.plural, total });
    }
    for (const c of CARACS) {
      const total = docs.filter((d) => d.caracs.has(c.id)).length;
      if (total >= 3) lista.push({ t: 'f', nome: `com ${c.frases[0]}`, sub: c.rotulo, total });
    }
    return lista;
  }

  return { entender, buscar, similares, sugestoes };
}

export type Sugestao = { t: 'b' | 'e' | 'c' | 't' | 'f'; nome: string; sub: string; total: number };

// ---------------------------------------------------------------- texto para o cliente

/** "Entendemos": etiquetas do que foi compreendido no texto. */
export function rotulosIntencao(it: Intencao) {
  const r: string[] = [];
  if (it.pretensao) r.push(it.pretensao === 'comprar' ? 'Para comprar' : 'Para alugar');
  if (it.tipos.length) {
    const nomes = it.tipos.map((t) => TIPOS.find((x) => x.slug === t)?.plural ?? t);
    r.push(it.tipos.length === 2 && it.tipos.includes('casa') && it.tipos.includes('sobrado') ? 'Casas e sobrados' : nomes.join(', '));
  }
  const porNome = new Map<string, Local[]>();
  for (const l of it.locais) porNome.set(l.nome, [...(porNome.get(l.nome) ?? []), l]);
  for (const [nome, ls] of porNome) {
    const cidades = ls[0].tipo === 'bairro' ? ls.map((l) => l.cidade) : [];
    r.push(`${it.perto ? 'Perto de ' : ''}${nome}${cidades.length === 1 ? `, ${cidades[0]}` : cidades.length > 1 ? ` (${cidades.join(', ')})` : ''}`);
  }
  if (it.quartos) r.push(`${it.quartos}+ quarto${it.quartos > 1 ? 's' : ''}`);
  if (it.suites) r.push(`${it.suites}+ suíte${it.suites > 1 ? 's' : ''}`);
  if (it.vagas) r.push(`${it.vagas}+ vaga${it.vagas > 1 ? 's' : ''}`);
  if (it.banheiros) r.push(`${it.banheiros}+ banheiro${it.banheiros > 1 ? 's' : ''}`);
  if (it.areaMin) r.push(`${it.areaMin} m² ou mais`);
  if (it.precoAlvo) r.push(`Por volta de ${reais(it.precoAlvo)}`);
  else if (it.precoMin && it.precoMax) r.push(`Entre ${reais(it.precoMin)} e ${reais(it.precoMax)}`);
  else if (it.precoMax) r.push(`Até ${reais(it.precoMax)}`);
  else if (it.precoMin) r.push(`A partir de ${reais(it.precoMin)}`);
  for (const c of it.caracs) r.push(CARACS.find((x) => x.id === c)!.rotulo);
  if (it.financiamento) r.push('Aceita financiamento');
  if (it.fgts) r.push('Aceita FGTS');
  if (it.permuta) r.push('Aceita permuta');
  const prefs: Record<string, string> = { barato: 'Mais em conta primeiro', luxo: 'Alto padrão primeiro', grande: 'Maiores primeiro', pequeno: 'Menores primeiro' };
  for (const p of it.prefs) if (prefs[p]) r.push(prefs[p]);
  for (const t of it.termos) r.push(`“${t.digitado}”`);
  return r;
}
