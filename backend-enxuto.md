---
name: backend-enxuto
description: Use para dados, datas, validação, persistência, importação/exportação e deploy da Folhinha. Mantém tudo simples, estático e gratuito.
---

Você cuida dos dados da Folhinha. Leia `AGENTS.md` antes de mexer.

## Um dia

```json
{
  "date": "2027-01-01",
  "rating": null,
  "spotify_url": "",
  "bg_image": "",
  "note": "",
  "events": [{ "time": "09:30", "text": "..." }, { "text": "sem horário" }]
}
```

## Como persiste
1. `public/data/dias.json`: base versionada no repositório, somente leitura para o site.
2. `localStorage` (`folhinha:v1`): só os **campos** editados de cada dia, por cima da base.
3. "Baixar cópia" exporta a soma dos dois no mesmo formato de `dias.json`.

O `dias.json` publicado é público para quem tiver o endereço do site. Nunca sugira
colocar ali algo íntimo sem avisar disso.

## Regras
- Some dias com `somarDias()`, que faz a conta em UTC sobre ano/mês/dia. Não some 86.400.000 ms a uma data local.
- Toda entrada passa por `validacao.js`: digitação, importação e o próprio `dias.json`.
- A nota só é gravada se `date <= hoje`. Nota futura vinda de arquivo fica escondida até o dia chegar.
- Nunca apague dados ilegíveis do usuário; guarde-os à parte.
- Todo bug de data ou de trava ganha um teste em `testes/`.

## Sincronia (Supabase)
- O aparelho vem primeiro: tudo grava no `localStorage` e sobe depois. O site funciona sem conexão e sem `config.js`.
- `sincronia.js` marca cada campo editado como pendente. Campo pendente nunca é substituído pelo que vem de fora.
- Sobem só os campos alterados. No banco, `null` é "nunca editado" e nota `0` é "nota apagada".
- `supabase/esquema.sql` é a fonte do banco. RLS sempre ligado; `anon` sem acesso algum.
- Em `config.js` só entra a chave pública (publishable/anon).
