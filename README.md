# Site Essense Imóveis

Réplica do site [essenseimoveis.com.br](https://www.essenseimoveis.com.br/) (hoje no Kenlo), feita em Next.js para publicar na Vercel,
com os imóveis do backup do Kenlo Imob.

| Página | Endereço |
|---|---|
| Início: busca, destaques de venda e aluguel, serviços, mais buscados, atalhos por bairro/condomínio/cidade/tipo | `/` |
| Busca com filtros (mesmos endereços do site antigo) | `/imoveis/a-venda/apartamento/suzano/centro`, `/imoveis/para-alugar`, `/imoveis?codigo=AP0788` |
| Ficha do imóvel: fotos em tela cheia, valores, características, WhatsApp, formulário, imóveis parecidos | `/imovel/sobrado-mogi-das-cruzes-3-quartos-125-m/SO0541` |
| Institucional | `/quem-somos`, `/nossa-equipe` (e `/corretores`), `/financiamento-e-bancos`, `/cadastre-seu-imovel`, `/fale-conosco`, `/politica-de-privacidade` |

Links antigos do Kenlo continuam funcionando: `/imovel/.../SO0541-HAC0` leva para o imóvel `SO0541`, e `/centro-suzano` para a busca do bairro.
Também tem `sitemap.xml`, `robots.txt` e dados estruturados para o Google.

## Backend (API NestJS + Prisma)

A pasta [`backend/`](backend/README.md) é a API do site. Ela entrega o catálogo, a busca inteligente, os anúncios e a equipe, recebe os contatos dos formulários e tem rotas de administração.
Com `SITE_API_URL` configurada na Vercel, o site lê tudo por ela. Sem essa variável, o site lê o Supabase direto, como antes.
Diagnóstico: `/estado` mostra de onde o site está lendo os dados.

## Dados (Supabase)

Os imóveis, a equipe e os contatos do site ficam no Supabase, projeto **Site-Essense** (`gezhhpmqkntqmocjkfqg`).
As tabelas e as regras de segurança estão em [`supabase/schema.sql`](supabase/schema.sql).

| Tabela | O que guarda | Quem vê |
|---|---|---|
| `imoveis` | anúncios do site (só dados públicos) | visitantes veem só os com `publicado = true` |
| `equipe` | página "Nossa equipe" | visitantes veem só os com `ativo = true` |
| `leads` | contatos dos formulários | **ninguém pela API**: só no painel do Supabase (Table Editor) |

**Editar um imóvel:** Supabase → *Table Editor* → `imoveis`. Para tirar do site, desmarque `publicado`.
O site mostra a mudança em até **5 minutos**, ou na hora chamando `POST /api/revalidar` com `Authorization: Bearer <REVALIDATE_TOKEN>`.

**Recarregar tudo a partir de um backup novo do Kenlo** (no seu computador, com `SUPABASE_URL` e `SUPABASE_SECRET_KEY` no `.env.local`):

```bash
npm run dados -- "C:\caminho\Backup-Essense"
npm run enviar
```

O `npm run dados` só copia o que já é público no site atual: imóveis **Ativos** marcados para **publicar no site**, com título, descrição
do anúncio, valores, bairro, cidade, metragens, características, fotos e o corretor captador (nome e CRECI).
**Não** entram: proprietário, rua/número/CEP/coordenadas, anotações internas, valores de avaliação, nem nenhum dado de cliente.
O backup nunca deve ir para o GitHub (o `.gitignore` bloqueia `.zip` e `.xlsx`): **este repositório é público**.
O `npm run enviar` atualiza os imóveis e marca como não publicados os que saíram do arquivo (não apaga nada).

Sem as variáveis do Supabase, o site usa os arquivos `data/*.json` (útil para rodar no computador).
As fotos continuam no endereço do Google usado pelo Kenlo (`lh3.googleusercontent.com`).

## Busca inteligente

O campo **Onde?** (início) e **Escreva o que você procura** (lista) aceitam texto livre, do jeito que o cliente fala:
"casa com piscina no urupes até 600 mil", "apto 2 quartos centro", "aluguel até 2 mil", "sobrado em condomínio fechado".

- **Entende** tipo, bairro, cidade, condomínio, quartos, suítes, vagas, área, preço (até, a partir de, entre, por volta de),
  comprar/alugar, financiamento/FGTS/permuta e ~40 características (piscina, churrasqueira, quintal, edícula, elevador...).
- **Tolera erros**: "urupez", "santa roza", "itaquacetuba", "pisina", "apartamneto"; avisa o que corrigiu.
- **Grafo de relações** (`lib/busca.ts`): imóvel ↔ bairro ↔ cidade ↔ cidades vizinhas, condomínio ↔ bairro,
  casa ↔ sobrado, churrasqueira ↔ varanda gourmet etc. Quando não há imóvel com tudo o que foi pedido, mostra os
  **mais parecidos** e diz em que diferem ("Em Vila Costa, também em Suzano", "R$ 620.000, 3% acima do valor").
  O mesmo grafo escolhe os "Já viu estes imóveis?" da página do anúncio.
- **Sugestões enquanto digita** (bairros, condomínios, cidades, tipos e características), também com erros e palavras pela metade.
- Código digitado no campo ("AP0788", "ap 788") abre direto o anúncio.

Tudo roda no próprio site, sem serviço de IA pago. Para ajustar sinônimos, características ou cidades vizinhas,
edite as listas no começo de `lib/busca.ts`.

## Formulários

Os formulários (imóvel, fale conosco, financiamento, cadastre seu imóvel) gravam o contato na tabela `leads` do Supabase.
Se o CRM estiver configurado, o contato também vira lead no funil (`POST /api/leads` do repositório Kenlo-Imob-Essense)
e fica com `enviado_crm = true`. O visitante sempre vê também o botão para enviar a mesma mensagem no WhatsApp da Essense.

## Variáveis na Vercel

| Variável | Valor |
|---|---|
| `NEXT_PUBLIC_SITE_URL` | `https://www.essenseimoveis.com.br` |
| `SUPABASE_URL` | `https://gezhhpmqkntqmocjkfqg.supabase.co` |
| `SUPABASE_PUBLISHABLE_KEY` | Publishable key do projeto (`sb_publishable_…`) |
| `REVALIDATE_TOKEN` | texto aleatório longo (opcional) |
| `CRM_LEADS_URL` / `LEADS_API_TOKEN` | opcional, para mandar os contatos ao CRM |
| `SITE_API_URL` | endereço da API do site (`backend/`). Com ela, o site lê e envia tudo pela API |

A **Secret key** do Supabase **não** vai para a Vercel: o site só precisa da Publishable key.

## Publicar

1. Vercel → **Add New → Project** → importe `site-essense-imoveis` (framework Next.js, sem configuração extra).
2. Cadastre as variáveis acima e clique em **Deploy** (ou **Redeploy**, se o projeto já existir).
3. Quando estiver tudo conferido, aponte o domínio `essenseimoveis.com.br` para a Vercel (*Settings → Domains*) e desligue o site do Kenlo.

## Rodar no computador

```bash
npm install
npm run dev
```
