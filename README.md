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

## Dados

Os imóveis ficam em `data/imoveis.json` e a equipe em `data/equipe.json`, gerados do backup do Kenlo:

```bash
npm run dados -- "C:\caminho\Backup-Essense"
```

O script só copia o que já é público no site atual: imóveis **Ativos** marcados para **publicar no site**, com título, descrição do anúncio,
valores, bairro, cidade, metragens, características, fotos e o corretor captador (nome e CRECI).
**Não** entram: proprietário, rua/número/CEP/coordenadas, anotações internas ("descrição geral"), valores de avaliação, nem nenhum dado de cliente.
O backup em si nunca deve ser enviado ao GitHub (o `.gitignore` bloqueia `.zip` e `.xlsx`): **este repositório é público**.

As fotos continuam no endereço do Google usado pelo Kenlo (`lh3.googleusercontent.com`).

> Próximo passo natural: ler os imóveis direto do CRM (Supabase) em vez do JSON, para o site atualizar sozinho quando um corretor cadastrar um imóvel.

## Formulários

Os formulários (imóvel, fale conosco, financiamento, cadastre seu imóvel) mandam o contato para o **CRM** (`POST /api/leads` do repositório
Kenlo-Imob-Essense), onde vira lead no funil. Configure na Vercel:

| Variável | Valor |
|---|---|
| `NEXT_PUBLIC_SITE_URL` | `https://www.essenseimoveis.com.br` |
| `CRM_LEADS_URL` | `https://<endereço do CRM>/api/leads` |
| `LEADS_API_TOKEN` | o mesmo `LEADS_API_TOKEN` cadastrado na Vercel do CRM |

Sem essas variáveis (ou se o CRM não responder), o visitante vê um botão para enviar a mesma mensagem no WhatsApp da Essense: nenhum contato se perde.

## Publicar

1. Vercel → **Add New → Project** → importe `site-essense-imoveis` (framework Next.js, sem configuração extra).
2. Cadastre as variáveis acima e clique em **Deploy**.
3. Quando estiver tudo conferido, aponte o domínio `essenseimoveis.com.br` para a Vercel (*Settings → Domains*) e desligue o site do Kenlo.

## Rodar no computador

```bash
npm install
npm run dev
```
