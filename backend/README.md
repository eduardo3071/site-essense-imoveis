# API do site Essense Imóveis (NestJS + Prisma)

Backend do site público ([essenseimoveis.vercel.app](https://essenseimoveis.vercel.app/)). Usa o mesmo banco do site:
o Supabase **Site-Essense**, com as tabelas `imoveis`, `equipe` e `leads` de [`../supabase/schema.sql`](../supabase/schema.sql).
O Prisma só lê e grava nessas tabelas e não cria nem apaga nenhuma.

```
Visitante ──► Site (Next.js) ──► API (NestJS) ──► Prisma ──► Supabase (Site-Essense)
                                     │
                                     └─► CRM (POST /leads) quando chega um contato
```

A documentação interativa (Swagger) fica na raiz da API (`/`), e o JSON em `/openapi.json`.

## Rotas

**Públicas** (o site usa estas, e qualquer outro sistema também pode usar):

| Rota | Para quê |
|---|---|
| `GET /saude` | API no ar, banco ok, quantos imóveis estão publicados e o que está configurado |
| `GET /catalogo` | tudo que o site precisa: imóveis publicados (só a capa) e equipe ativa |
| `GET /imoveis` | lista com filtros (`pretensao`, `tipo`, `cidade`, `bairro`, `quartos`, `precoMax`…), ordem e páginas. Com `q`, usa a busca inteligente |
| `GET /imoveis/:codigo` | anúncio completo, com todas as fotos e a descrição. Aceita os links antigos do Kenlo (`SO0541-HAC0`) |
| `GET /imoveis/:codigo/parecidos` | imóveis parecidos |
| `GET /busca?q=` | busca inteligente: o que entendeu, correções de digitação, imóveis iguais e os mais parecidos |
| `GET /sugestoes`, `/destaques`, `/cidades`, `/equipe` | campo de busca, página inicial, bairros/condomínios, "Nossa equipe" |
| `POST /contatos` | formulários do site. Valida, grava em `leads`, envia ao CRM e devolve o link do WhatsApp pronto. Limite de 8 envios por IP a cada 10 minutos |

**Administração** (cabeçalho `Authorization: Bearer <ADMIN_API_TOKEN>`):

| Rota | Para quê |
|---|---|
| `GET /admin/leads` | contatos recebidos (`desde=AAAA-MM-DD`, `semCrm=true` para os que não chegaram ao CRM) |
| `GET /admin/imoveis` | todos os imóveis, inclusive os fora do site (`q`, `situacao=publicados/fora/destaques`, `pagina`) |
| `GET /admin/imoveis/:codigo` | imóvel completo para editar, com `versao` |
| `GET /admin/opcoes` | listas do editor: tipos, cidades, bairros, condomínios, características, corretores |
| `POST /admin/imoveis` | cadastra um imóvel; sem `codigo`, cria o próximo do tipo (ex.: CA0531) |
| `PATCH /admin/imoveis/:codigo` | muda qualquer campo (situação, valores, dados, características, fotos). Com `versao`, recusa (409) se outra pessoa salvou antes |
| `DELETE /admin/imoveis/:codigo` | apaga de vez (só para cadastro errado; vendido = `publicado: false`) |
| `GET/POST /admin/fotos/copiar-kenlo?depois=` | copia as fotos que ainda estão no Google do Kenlo para o Storage (lotes de ~40 s; repita com `depois` = `proximo` até vir `null`). Fotos da equipe vão no primeiro lote |
| `POST /admin/fotos/copiar-urls` | copia fotos avulsas do Kenlo (ex.: do CRM), até 80 por vez |
| `POST /admin/fotos?codigo=` | envia uma foto (corpo = imagem JPG/PNG/WEBP) para o Supabase Storage e devolve o endereço |
| `PUT /admin/imoveis` | importa a lista completa (formato `data/imoveis.json`). Quem não vier na lista sai do site, sem ser apagado |
| `PUT /admin/equipe` | substitui a equipe; a ordem da lista é a ordem na página |
| `POST /admin/revalidar` | recarrega o catálogo e pede para o site atualizar na hora |

Depois de qualquer mudança no `/admin`, a API chama `SITE_URL/api/revalidar`, e o site mostra a novidade na hora,
sem esperar os 5 minutos.

Quem usa estas rotas no dia a dia é a aba **Imóveis do site** do Portal da Equipe (repositório n8n-automation-Whatsapp).

A busca inteligente (`src/catalogo/busca.ts`, `imoveis.ts` e `texto.ts`) é **cópia** de `lib/` do site.
Se mudar lá, copie para cá também, e vice-versa.

## Variáveis (Vercel ou `.env`)

| Variável | Valor |
|---|---|
| `DATABASE_URL` | Supabase **Site-Essense** → **Connect** → *ORMs / Prisma*: a URL do **Transaction pooler** (porta 6543, com `?pgbouncer=true`) |
| `ADMIN_API_TOKEN` | texto aleatório longo (rotas `/admin`) |
| `CRM_LEADS_URL` / `LEADS_API_TOKEN` | os mesmos que hoje estão no projeto do site (opcional) |
| `SITE_URL` / `REVALIDATE_TOKEN` | `https://essenseimoveis.vercel.app` e o mesmo `REVALIDATE_TOKEN` do site (opcional) |
| `SUPABASE_URL` / `SUPABASE_SECRET_KEY` | `https://gezhhpmqkntqmocjkfqg.supabase.co` e a **Secret key** do projeto Site-Essense (*Project Settings → API Keys*). Só para enviar fotos. O balde público `imoveis` é criado sozinho no primeiro envio |
| `WHATSAPP_ESSENSE` | opcional; o padrão é `551147488349` |

## Publicar na Vercel

1. Vercel → **Add New → Project** → importe `site-essense-imoveis` de novo (será um 2º projeto).
2. **Root Directory**: `backend`. Framework: *Other*. O `vercel.json` já define o build.
3. Cadastre as variáveis acima e clique em **Deploy**. Confira `https://SEU-PROJETO.vercel.app/saude`:
   ele deve mostrar `"banco": "ok"` e `imoveis_publicados` maior que zero.
4. No projeto **do site**, crie `SITE_API_URL` com o endereço da API (sem `/` no final) e faça **Redeploy**.
   Para conferir, abra `https://essenseimoveis.vercel.app/estado`: deve aparecer `"fonte": "API do site (NestJS)"`.

Sem `SITE_API_URL`, o site continua lendo o Supabase direto, como antes. Se a API cair na hora de um contato,
o formulário usa o caminho antigo, e nenhum contato se perde.

## Rodar no computador

```bash
cd backend
cp .env.example .env
npm install
npm run dev
```

Para importar os imóveis de `data/*.json` (substitui o antigo `npm run enviar`):

```bash
API_URL=https://SUA-API.vercel.app npm run importar
```

O `ADMIN_API_TOKEN` vem do `.env`.
