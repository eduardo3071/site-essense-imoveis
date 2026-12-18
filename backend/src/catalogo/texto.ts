// CÓPIA de lib/texto.ts do site (mantenha as duas iguais). Não edite só aqui.
// Funções de texto da busca. Sem dependências de servidor: rodam também no navegador (sugestões do campo "Onde?").

/** Minúsculas, sem acentos e só letras/números separados por um espaço. */
export function normalizar(s: string) {
  return s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Forma "raiz" de uma palavra em português, para "casas" = "casa", "salões" = "salao", "quintais" = "quintal". */
export function raiz(p: string) {
  if (p.length <= 3 || /\d/.test(p)) return p;
  if (p.endsWith('oes') || p.endsWith('aes')) return p.slice(0, -3) + 'ao';
  if (p.endsWith('ais')) return p.slice(0, -3) + 'al';
  if (p.endsWith('eis') && p.length > 5) return p.slice(0, -3) + 'el';
  if (p.endsWith('res') || p.endsWith('zes')) return p.slice(0, -2);
  if (p.endsWith('ns')) return p.slice(0, -2) + 'm';
  if (p.endsWith('s') && !p.endsWith('ss') && !p.endsWith('us') && !p.endsWith('is')) return p.slice(0, -1);
  return p;
}

export const palavras = (s: string) => normalizar(s).split(' ').filter(Boolean);
export const raizes = (s: string) => palavras(s).map(raiz);

/** Distância de edição (com troca de letras vizinhas), parando cedo quando passa do limite. */
export function distancia(a: string, b: string, limite = 2) {
  if (Math.abs(a.length - b.length) > limite) return limite + 1;
  const m = a.length;
  const n = b.length;
  let ante = new Array(n + 1).fill(0);
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    let menor = i;
    for (let j = 1; j <= n; j++) {
      const custo = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + custo);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, ante[j - 2] + 1);
      cur[j] = v;
      if (v < menor) menor = v;
    }
    if (menor > limite) return limite + 1;
    ante = prev;
    prev = cur;
  }
  return prev[n];
}

/**
 * Quanto a palavra digitada (q) parece com uma palavra conhecida (v), de 0 a 1.
 * Igual = 1; começo da palavra ("itaqua" → "itaquaquecetuba") = 0,9; um erro de digitação = 0,8; dois (palavras longas) = 0,7.
 */
export function parecida(q: string, v: string) {
  if (q === v) return 1;
  if (!q || !v) return 0;
  if (/\d/.test(q) || /\d/.test(v)) return 0;
  if (q.length >= 4 && v.startsWith(q)) return 0.9;
  const menor = Math.min(q.length, v.length);
  if (menor >= 4) {
    const d = distancia(q, v, 3);
    if (d === 1) return 0.8;
    if (d === 2 && menor >= 7) return 0.7;
    if (d === 3 && menor >= 10) return 0.7;
  }
  return 0;
}

/** Palavras que não ajudam a achar o imóvel. */
export const VAZIAS = new Set(
  (
    'a o as os um uma uns umas de da do das dos e em no na nos nas num numa com para pra pro por que quero queria procuro procurando ' +
    'busco buscando preciso gostaria tem ter ser seja algo alguma algum imovel tipo bem muito mais menos meu minha minhas meus ' +
    'eu me voce ou se mas tambem ja la aqui ai isso esse essa este esta onde qual quais como bom boa bonito bonita lindo linda ' +
    'otimo otima legal top excelente ideal familia filho filhos crianca casal sozinho morar moradia residencial residencia ' +
    'disponivel venda vende vendo valor preco reais real r ola oi favor gostaria interessado interessada quarto quartos dormitorio ' +
    'dormitorios comodo comodos sendo bairro cada rua avenida local lugar endereco imobiliaria anuncio site'
  ).split(' ')
);
