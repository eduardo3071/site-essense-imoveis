// Gera os dados PÚBLICOS do site a partir do backup do Kenlo Imob.
//
//   npm run dados -- "C:\caminho\Backup-Essense"
//
// Lê só as planilhas de imóveis, fotos, empreendimentos e usuários e grava:
//   data/imoveis.json  imóveis com status "Ativo" e "Publicar no site = Sim"
//   data/equipe.json   corretores ativos (nome, cargo, CRECI e foto)
//
// O repositório é público: aqui só entra o que o site já mostra hoje.
// Ficam de fora proprietário, endereço exato (rua, número, CEP, coordenadas),
// anotações internas ("descrição geral"), valores de avaliação e qualquer dado de cliente.

import ExcelJS from 'exceljs';
import fs from 'node:fs';
import path from 'node:path';

const pasta = process.argv[2];
if (!pasta || !fs.existsSync(path.join(pasta, 'Imoveis.xlsx'))) {
  console.error('Informe a pasta do backup (a que tem Imoveis.xlsx). Ex.: npm run dados -- "C:\\Backup-Essense"');
  process.exit(1);
}

async function ler(arquivo) {
  // As planilhas do Kenlo não abrem no leitor em streaming do exceljs; lê o arquivo inteiro.
  const livro = new ExcelJS.Workbook();
  await livro.xlsx.readFile(path.join(pasta, arquivo));
  const linhas = [];
  let cab = null;
  livro.worksheets[0].eachRow({ includeEmpty: false }, (linha) => {
    const v = linha.values.slice(1).map((x) => (x && typeof x === 'object' ? (x.text ?? x.result ?? String(x)) : x));
    if (!cab) cab = v.map((c) => String(c ?? '').trim());
    else linhas.push(Object.fromEntries(cab.map((c, i) => [c, v[i] ?? ''])));
  });
  return linhas;
}

const sim = (v) => String(v).trim().toLowerCase() === 'sim';
const num = (v) => {
  const n = Number(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : 0;
};
const int = (v) => Math.round(num(v));
const texto = (v) => String(v ?? '').replace(/\r\n?/g, '\n').trim();
const slug = (s) =>
  String(s)
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
// "11/24/2026 4:35:53 PM" -> "2026-11-24"
const data = (v) => {
  const m = String(v).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  return m ? `${m[3]}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}` : '';
};

// Características que aparecem no anúncio (colunas "Sim/Não" da planilha).
const CARACTERISTICAS = {
  'condominio fechado': 'Condomínio fechado', cozinha: 'Cozinha', copa: 'Copa', lavanderia: 'Lavanderia',
  'dormitorio empregada': 'Dormitório de empregada', 'banheiro empregada': 'Banheiro de empregada', despensa: 'Despensa',
  'area serviço': 'Área de serviço', edicula: 'Edícula', caseiro: 'Casa de caseiro', zelador: 'Zelador',
  churrasqueira: 'Churrasqueira', adega: 'Adega', 'quadra poliesportiva': 'Quadra poliesportiva', sauna: 'Sauna',
  vestiario: 'Vestiário', 'campo futebol': 'Campo de futebol', lavabo: 'Lavabo', varanda: 'Varanda', sacada: 'Sacada',
  hidro: 'Hidromassagem', 'armario cozinha': 'Armário na cozinha', 'armario closet': 'Closet',
  'armario banheiro': 'Armário no banheiro', decorado: 'Decorado', 'tv cabo': 'TV a cabo', quintal: 'Quintal',
  escritorio: 'Escritório', alarme: 'Alarme', portao: 'Portão eletrônico', deposito: 'Depósito', terraco: 'Terraço',
  'jardim inverno': 'Jardim de inverno', 'pe direito duplo': 'Pé-direito duplo', lareira: 'Lareira', mobiliado: 'Mobiliado',
  ofuro: 'Ofurô', 'estacao gas': 'Gás encanado', doca: 'Doca', 'cabine primaria': 'Cabine primária',
  'ponte rolante': 'Ponte rolante', 'aquecimento solar': 'Aquecimento solar', recepcao: 'Recepção', guarita: 'Guarita',
  gerador: 'Gerador', mezanino: 'Mezanino', 'vista mar': 'Vista para o mar', 'pe na areia': 'Pé na areia',
  'armario corredor': 'Armário no corredor', 'armario dormitorio': 'Armário nos dormitórios', ar: 'Ar-condicionado',
  elevador: 'Elevador', trifasico: 'Energia trifásica', 'garagem caminhao': 'Garagem para caminhão', piscina: 'Piscina',
  'piso frio': 'Piso frio', 'piso elevado': 'Piso elevado', 'piso laminado': 'Piso laminado', 'piso porcelanato': 'Porcelanato',
  'piso granito': 'Piso de granito', 'piso marmore': 'Piso de mármore', pomar: 'Pomar', artesiano: 'Poço artesiano',
  lago: 'Lago', 'varanda gourmet': 'Varanda gourmet', solarium: 'Solarium', 'dormitorio reversivel': 'Dormitório reversível',
  'armario sala': 'Armário na sala', 'armario home theater': 'Home theater', 'armario area de servico': 'Armário na área de serviço',
  'piso aquecido': 'Piso aquecido', 'sem comdomínio': 'Sem condomínio'
};

const [imoveis, fotos, empreendimentos, usuarios, imoveisUsuarios] = await Promise.all([
  ler('Imoveis.xlsx'),
  ler('ImoveisFotos.xlsx'),
  ler('Empreendimentos.xlsx'),
  ler('Usuarios.xlsx'),
  ler('ImoveisUsuarios.xlsx')
]);

const nomeEmpreendimento = new Map(empreendimentos.map((e) => [String(e['id empreendimento']), texto(e.nome)]));
const corretores = new Map(
  usuarios
    .filter((u) => u.status === 'Ativo' && !/essense/i.test(u.nome))
    .map((u) => [String(u.id), { nome: texto(u.nome), creci: texto(u.creci).replace(/\s+/g, ' '), cargo: texto(u.perfil), foto: texto(u['url foto']) }])
);
const captador = new Map();
for (const iu of imoveisUsuarios) if (iu['tipo comissao'] === 'Captador' && corretores.has(String(iu['id usuario']))) captador.set(String(iu['id imovel']), String(iu['id usuario']));

const fotosPorImovel = new Map();
for (const f of fotos) {
  if (!sim(f.site) || f.tipo === 'Banner' || !f['url grande']) continue;
  const id = String(f['id imovel']);
  if (!fotosPorImovel.has(id)) fotosPorImovel.set(id, []);
  fotosPorImovel.get(id).push({
    g: String(f['url grande']).replace(/^http:/, 'https:'),
    m: String(f['url miniatura'] || f['url grande']).replace(/^http:/, 'https:'),
    legenda: texto(f.legenda),
    ordem: int(f.ordem) + (sim(f.destaque) ? -1000 : 0)
  });
}

const publicados = imoveis
  .filter((i) => i.status === 'Ativo' && sim(i.site))
  .map((i) => {
    const id = String(i['id imovel']);
    const venda = num(i['valor venda']);
    const locacao = num(i['valor locacao']);
    const areaUtil = num(i['area util construida']);
    const areaTotal = num(i['area total']);
    const quartos = int(i.dormitorios);
    const ft = (fotosPorImovel.get(id) ?? []).sort((a, b) => a.ordem - b.ordem).map(({ ordem, ...f }) => f);
    const area = areaUtil || areaTotal;
    const c = corretores.get(captador.get(id) ?? '');
    return {
      codigo: texto(i.referencia),
      slug: slug(`${i.tipo} ${i.cidade} ${quartos ? `${quartos} quartos` : ''} ${area ? `${Math.round(area)} m` : ''}`),
      tipo: texto(i.tipo),
      categoria: texto(i.finalidade),
      finalidade: venda && locacao ? 'ambos' : locacao ? 'locacao' : 'venda',
      valorVenda: venda,
      valorLocacao: locacao,
      condominio: num(i['valor condominio']),
      iptu: num(i['valor iptu']),
      cidade: texto(i.cidade),
      bairro: texto(i['bairro comercial'] || i.bairro),
      uf: texto(i.estado) || 'SP',
      empreendimento: int(i['id empreendimento']) ? nomeEmpreendimento.get(String(i['id empreendimento'])) || '' : '',
      areaUtil,
      areaTotal,
      quartos,
      suites: int(i.suites),
      banheiros: int(i.banheiros),
      vagas: int(i['garagens cobertas']) + int(i['garagens descobertas']),
      titulo: texto(i.titulo),
      // O Kenlo exporta a descrição sem quebras de linha ("garagem.Sua localização"): volta os parágrafos.
      descricao: texto(i['descricao site']).replace(/([.!?:])(?=[A-ZÁÉÍÓÚÂÊÔÃÕÇ])/g, '$1\n\n'),
      caracteristicas: Object.entries(CARACTERISTICAS).filter(([k]) => sim(i[k])).map(([, v]) => v),
      aceitaFinanciamento: sim(i['aceita financiamento']),
      aceitaPermuta: sim(i['aceita permuta']),
      fgts: sim(i.fgts),
      destaque: sim(i.destaque) || sim(i['super destaque']),
      fotos: ft,
      corretor: c ? { nome: c.nome, creci: c.creci } : null,
      atualizadoEm: data(i['data atualizacao']),
      criadoEm: data(i['data cadastro'])
    };
  })
  .filter((i) => i.codigo && (i.valorVenda || i.valorLocacao))
  .sort((a, b) => (b.atualizadoEm > a.atualizadoEm ? 1 : -1))
  .filter((i, n, todos) => todos.findIndex((x) => x.codigo === i.codigo) === n); // código repetido: fica o mais recente

const equipe = [...corretores.values()].sort((a, b) => (a.cargo === 'Diretor' ? -1 : 0) - (b.cargo === 'Diretor' ? -1 : 0) || a.nome.localeCompare(b.nome));

fs.mkdirSync('data', { recursive: true });
fs.writeFileSync('data/imoveis.json', JSON.stringify(publicados));
fs.writeFileSync('data/equipe.json', JSON.stringify(equipe, null, 2));
console.log(`${publicados.length} imóveis publicados (${publicados.filter((i) => i.fotos.length).length} com fotos) e ${equipe.length} pessoas na equipe.`);
