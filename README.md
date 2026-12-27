# Folhinha

Diário pessoal de um dia por vez: nota, música, observação, acontecimentos e imagem.
HTML, CSS e JS puros. Não há build nem dependências.

## Ver no computador

```sh
npm run dev     # abre em http://localhost:8080 (usa Python 3)
npm test        # testes de data, trava e dados (Node 20+)
```

Abrir o `index.html` com dois cliques não funciona; é preciso um servidor.

## Testar a trava da nota

Acrescente `?hoje=` ao endereço para fingir outra data:

- `/?hoje=2026-12-27`: abre em 1º de janeiro, com a nota travada
- `/?hoje=2027-01-03`: dias 1 a 3 com nota liberada; do dia 4 em diante, travada

As notas de exemplo só aparecem quando o dia chega.

## Publicar

1. Crie um repositório no GitHub e envie esta pasta:
   ```sh
   git init -b main && git add . && git commit -m "Primeira folha"
   git remote add origin https://github.com/SEU-USUARIO/folhinha.git
   git push -u origin main
   ```
2. No Netlify: **Add new project → Import an existing project → GitHub** e escolha o repositório.
3. O `netlify.toml` já define a pasta `public`. Deixe o comando de build vazio e publique.

Cada `git push` atualiza o site.

## Sincronizar computador e celular

Usa o plano gratuito do Supabase. Sem isto, o diário funciona só no navegador em que você escreve.

1. Crie um projeto em [supabase.com](https://supabase.com), de preferência na região São Paulo.
2. Em **SQL Editor**, cole todo o `supabase/esquema.sql` e clique em **Run**.
3. Em **Authentication → Users → Add user**, crie o seu usuário com e-mail e uma senha forte,
   marcando a opção de confirmar o e-mail automaticamente.
4. Nas configurações de **Authentication**, desligue a criação de contas novas (*Allow new users to sign up*).
5. Copie o endereço do projeto e a chave **publishable** (ou **anon**) para `public/js/config.js`.
   Essa chave pode ser pública. Nunca use a **secret** nem a **service_role**.
6. Dê push. No site, clique em **Entrar para sincronizar** em cada aparelho.

O que já estava escrito nos dois aparelhos é juntado no primeiro login. Depois disso, se o mesmo campo
do mesmo dia for editado nos dois sem conexão, fica a última versão que chegar.

O Supabase pausa projetos gratuitos depois de cerca de uma semana sem uso. Nada se perde: basta
reativar no painel. Enquanto isso, o que você escreve fica guardado no aparelho.

## Onde ficam os dados

O que você escreve é gravado primeiro no `localStorage` **deste navegador** e, com login, sobe para o
Supabase, onde só a sua conta lê. Sem login, some se você limpar os dados do site. Nos dois casos,
use **Baixar cópia** de vez em quando: é o seu backup.

Você também pode pôr a cópia baixada no lugar de `public/data/dias.json` e dar push.

> **Atenção:** `dias.json` e as imagens publicadas podem ser lidos por qualquer pessoa que tenha o endereço
> do site, mesmo com o repositório privado. Não publique ali o que for íntimo.

Para começar limpo, troque o conteúdo de `public/data/dias.json` por `{ "dias": [] }`.

## Imagens

Ponha o arquivo em `public/images/`, dê push e digite só o nome (`praia.jpg`) em
"Pôr imagem na folha". Endereços `https://` também servem.

A fonte Besley é distribuída sob a licença em `public/fonts/OFL.txt`.
