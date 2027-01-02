# SAVEPOINT

Uma "rede social dos games": a sua coleção de jogos, com capas, notas, tier list e perfil, salva no próprio navegador. HTML, CSS e JavaScript clássico, sem build.

## Como abrir

Dê um duplo clique no `index.html`. Nada a instalar; o JavaScript precisa estar ativado. A internet só é usada pela busca do RAWG, que é opcional.

## Como usar

- **Cabeçalho:** a lupa leva à busca na coleção; o avatar abre "Editar perfil", "Backup" e "Busca RAWG". As abas ficam embaixo no celular.
- **Capa de fundo:** "Trocar capa de fundo", no Início, usa uma imagem sua (fica só no navegador e vai no backup) ou volta à paisagem padrão.
- **Logo:** volta ao Início.
- **Ao adicionar:** com status Finalizado ou Abandonado, o app já pergunta a nota ("Agora não" pula; o jogo fica salvo).
- **Borda dos jogos:** coral (nota abaixo de 3), ciano (3 a 4,9) ou dourada (5).
- **Início:** perfil, número de jogos e de finalizados, média, "Jogando agora" e "Atividade recente".
- **Jogos:** "+ Adicionar" abre a tela de novo jogo: título (até 80 caracteres, sem repetir), sugestões do RAWG, status (Quero jogar, Em andamento, Finalizado, Abandonado) e capa opcional (até 150). Busque por nome e filtre por status no botão de filtros.
- **Editar jogo:** toque num jogo para mudar capa, status e nota, escrever "O que você achou?" (até 1.000 caracteres) ou removê-lo (não há como desfazer). Nada é gravado antes de "Salvar alterações".
- **Tier List:** a nota define a fileira: S (4,5 ou mais), A (4,0), B (3,0), C (2,0), D (abaixo de 2,0) e "Sem nota". Em "Editar", arraste pela alça ou toque em "Mover"; "Voltar tudo ao automático" desfaz as escolhas.
- **Nota:** de 0 a 5, com uma casa decimal: toque numa estrela para um valor inteiro ou arraste para os décimos; em "Dar nota", "−" e "+" ajustam de 0,1 em 0,1. Sem nota é diferente de 0.

Notas antigas, de 0 a 10, são divididas por 2.

## Backup

"Backup", no menu do avatar, exporta os jogos, as capas, o que você escreveu sobre eles, o perfil e a capa de fundo para `savepoint-AAAA-MM-DD.json` (a chave do RAWG não vai junto). Importar **substitui** a coleção e só é liberado depois que você baixa ou compartilha a cópia atual. A coleção e o perfil anteriores também ficam copiados no navegador. O arquivo pode ter até 8 MB.

## Onde os dados ficam

No `localStorage`, só neste navegador e aparelho; nada é sincronizado. Eles somem ao limpar os dados de navegação ou ao fechar uma janela anônima. Os dados abertos do disco (`file://`) e os do site publicado são separados: para levar de um ao outro, exporte e importe.

Se os dados salvos estiverem ilegíveis, a página fica só leitura e oferece "Começar coleção vazia", que copia o texto salvo antes e apaga as capas. Se forem de uma versão mais nova, nada é alterado: recarregue a página.

## Usar no celular

No site publicado, o SavePoint pode ser instalado e abre sem internet depois da primeira visita. No Android (Chrome), use o menu > "Instalar app"; no iPhone (Safari), Compartilhar > "Adicionar à Tela de Início". No iPhone, instale antes de importar e exporte com frequência: o Safari pode apagar dados de sites parados.

## Busca e capas pelo RAWG

No site publicado, a busca funciona sem chave, por um Worker da Cloudflare (`worker/`), com limite de 50 buscas por IP por dia, 600 por dia e 18.000 por mês no total. Por `file://`, é preciso a sua chave (crie em https://rawg.io/apidocs e salve em "Busca RAWG").

**Privacidade:** o texto digitado na busca é enviado ao RAWG, e as imagens são carregadas de `media.rawg.io`. Sem chave, o servidor do site guarda um código derivado do seu IP para contar o limite diário. A sua chave fica sem criptografia no `localStorage`: não a salve em computador compartilhado.

**Crédito:** dados e imagens do [RAWG](https://rawg.io).

## Publicar (GitHub Pages)

Quem publica é o dono. Envie ao repositório público `savepoint`: `index.html`, `manifest.webmanifest`, `sw.js`, `.nojekyll`, `README.md`, `v6`, `v5`, `v4`, `v3`, `img`, `css` e `js`. O código atual está em `v6`; `v5`, `v4`, `v3`, `css` e `js` são de versões anteriores e continuam publicados para quem ainda tem uma página antiga guardada no aparelho. Ao mudar qualquer arquivo do site, troque `VERSAO` no `sw.js`. **Não envie** `testes`, `prototipo` nem `docs`. Em "Settings" > "Pages", publique o branch `main`, pasta `/ (root)`.

Todas as páginas da mesma conta `github.io` dividem os dados do navegador: não publique nela páginas com código de terceiros.

Para atualizar o Worker, na pasta `worker`: `npx wrangler login` e `npx wrangler deploy` (a chave é o segredo `RAWG_KEY`).
