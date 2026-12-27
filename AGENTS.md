# Folhinha: diário de um dia por vez

Site estático (HTML, CSS e JS puros, sem build). O que vai ao ar é a pasta `public/`.

## Quem cuida do quê

| Agente | Arquivo | Território |
| --- | --- | --- |
| Front-end UNSLOP | `.claude/agents/frontend-unslop.md` | `public/index.html`, `public/css/`, `public/js/app.js`, `folha.js`, `caderno.js`, `conta.js` |
| Back-end enxuto | `.claude/agents/backend-enxuto.md` | `public/data/`, `public/js/datas.js`, `validacao.js`, `armazem.js`, `nuvem.js`, `sincronia.js`, `supabase/`, `testes/`, `netlify.toml` |

A fronteira entre os dois é o objeto devolvido por `criarArmazem()` em `armazem.js`.
A tela nunca toca em `localStorage`; o armazém nunca toca no DOM.

## Regras que valem para todos

1. A chave de tudo é a data `YYYY-MM-DD`. A primeira é `2027-01-01`.
2. "Hoje" é o dia no fuso local do usuário. Nunca use `toISOString()` para descobrir a data atual.
3. O site abre em hoje, ou em `2027-01-01` enquanto hoje for anterior.
4. Só a nota é travada em dias futuros. Observação, acontecimentos, música e imagem são livres.
5. A trava da nota existe na tela **e** no armazém.
6. Nenhuma dependência nova sem necessidade real. Custo zero.
7. Textos em português do Brasil, em frases normais, sem jargão.

Antes de concluir uma mudança: `npm test`. As decisões visuais estão em `docs/visual.md`.
