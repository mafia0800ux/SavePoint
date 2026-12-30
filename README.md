# SAVEPOINT

Uma "rede social dos games". A Entrega 4 (E4) permite montar a sua coleção de jogos, com capas e sugestões de títulos, dar notas e personalizar o perfil, tudo salvo no próprio navegador.

## Como abrir

Dê um duplo clique no `index.html`. Ele abre no navegador, sem instalar nada. A internet só é usada pela busca do RAWG, que é opcional. O JavaScript precisa estar ativado.

## Como usar

- **Adicionar:** escreva o título (até 80 caracteres), escolha o status e clique em "Adicionar" (ou aperte Enter no título). Títulos repetidos não entram, mesmo com outras maiúsculas, acentos ou espaços extras.
- **Capa:** envie uma imagem no botão "Capa" (opcional) ao adicionar, ou abra o jogo e escolha "Trocar capa". Ela é recortada para 320×180. Sem capa, o card mostra uma arte padrão. O limite é de 150 capas.
- **Abrir um jogo:** clique no card (ou use Tab e Enter). O card só mostra status e nota; a edição é na janela "Editar jogo", que também mostra o comentário, quando existe. "Pronto", ✕ ou Esc fecham.
- **Mudar o status:** use a lista "Status" da janela. A mudança é salva na hora.
- **Dar nota:** use a lista "Nota" da janela ("Sem nota" ou de 0 a 10). A cor da nota no card muda: 0 a 3 bronze, 4 a 6 prata, 7 a 9 ouro e 10 ouro claro, com brilho no card.
- **Perfil:** clique no lápis ao lado do nome para abrir "Editar perfil". Lá você troca o nome (até 40 caracteres) e a foto ("Alterar foto" ou clique na foto; JPG, PNG ou WebP até 20 MB, recortada no centro). "Remover foto" volta ao avatar padrão. Nada muda até "Salvar"; "Cancelar", ✕ ou Esc descartam.
- **Remover:** abra o jogo e escolha "Remover". A página pede confirmação e não há como desfazer.
- **Restaurar exemplos:** no rodapé; troca a sua lista pelos três jogos de exemplo, após confirmação.

Os quatro status são **Quero jogar**, **Em andamento**, **Finalizado** e **Abandonado**.

## Usar no celular

Depois de publicado (veja "Publicar no GitHub Pages"), o SavePoint pode ser instalado como um app e abre sem internet, depois da primeira visita.

- **Android (Chrome):** abra o endereço, toque no menu ⋮ e em "Instalar app" (ou "Adicionar à tela inicial").
- **iPhone (Safari):** abra o endereço, toque em Compartilhar e em "Adicionar à Tela de Início".

**No iPhone, exporte com frequência.** O Safari pode apagar os dados de sites que ficam muito tempo sem uso. Instale na Tela de Início antes de importar a coleção: o app instalado guarda os dados separados do Safari.

Cada aparelho tem a sua própria coleção; nada é sincronizado. A chave do RAWG precisa ser colada de novo em cada um.

## Backup: exportar e importar

O botão "Backup", no cabeçalho, abre a janela.

- **Exportar:** "Baixar cópia atual" gera `savepoint-AAAA-MM-DD.json` com os jogos, as capas e o perfil. "Compartilhar" aparece nos navegadores que aceitam compartilhar o arquivo. A chave do RAWG não vai junto.
- **Importar:** **substitui** a coleção atual. O botão só é liberado depois que você baixa ou compartilha a cópia atual. Antes de confirmar, a página mostra o resumo do arquivo. Uma cópia da coleção e do perfil anteriores fica no navegador (`savepoint:colecao:backup:<data>` e `savepoint:perfil:backup:<data>`); as capas antigas ficam só no arquivo que você baixou.
- São recusados arquivos acima de 8 MB, incompletos, de outro programa, de uma versão mais nova ou com mais de 150 capas. Se não couber no navegador, nada é alterado.

### Levar a coleção do computador para o site publicado

Os dados abertos do disco (`file://`) e os do site publicado são separados.

1. Abra o `index.html` do computador (`file://`), como sempre, e use "Backup" > "Baixar cópia atual".
2. Abra o site publicado (no celular, o app instalado) e envie para ele o arquivo, por exemplo por um serviço de nuvem.
3. Em "Backup", toque em "Baixar cópia atual" (libera o Importar), depois em "Importar arquivo", escolha o arquivo do passo 1 e confirme.

## Publicar no GitHub Pages

Quem publica é o dono do projeto, com a própria conta. O repositório fica **público**; não há segredo nos arquivos.

1. Crie a conta em https://github.com e um repositório público chamado `savepoint`.
2. No repositório, use "Add file" > "Upload files" (ou o link "uploading an existing file") e arraste: `index.html`, `manifest.webmanifest`, `sw.js`, `.nojekyll`, `README.md` e as pastas `css`, `js` e `img`. **Não envie** `testes`, `prototipo` nem `docs`.
3. Clique em "Commit changes".
4. Abra "Settings" > "Pages". Em "Source", escolha "Deploy from a branch"; em "Branch", `main` e `/ (root)`; clique em "Save".
5. Em alguns minutos o site fica em `https://SEU-USUARIO.github.io/savepoint/`.
6. No site publicado, salve a chave do RAWG e use "Testar chave".

Para atualizar, repita o "Upload files" com os arquivos alterados. A versão nova aparece ao recarregar a página.

**Atenção:** todas as páginas de `SEU-USUARIO.github.io` dividem os dados do navegador e podem ler ou apagar a coleção e a chave do RAWG. Não publique na mesma conta páginas com código de terceiros.

### Roteiro de teste no celular

Faça no Android e no iPhone, no site publicado:

1. Instale o app (veja "Usar no celular") e abra pelo ícone.
2. Adicione um jogo com capa, feche o app e abra de novo.
3. Ative o modo avião e abra o app: a coleção deve aparecer.
4. Em "Backup", teste "Baixar cópia atual" e confira se o arquivo foi salvo.
5. Teste o "Compartilhar", no Android e no iPhone, e confira se o arquivo chegou ao destino.
6. Importe o arquivo e confira jogos, capas e perfil.

## Sugestões e capas pelo RAWG

1. Crie uma conta em https://rawg.io e copie a sua chave em https://rawg.io/apidocs.
2. Na página, clique em "Busca RAWG" no cabeçalho, cole a chave e clique em "Salvar chave".
3. Use "Testar chave" (gasta 1 requisição).

Com a chave salva, digite pelo menos 3 caracteres no título. Use as setas e Enter (ou o clique) para escolher; Esc fecha a lista e mantém o texto. Editar o título depois descarta a capa da sugestão. Sem chave, ou se o RAWG falhar, o modo manual continua valendo. Se o RAWG recusar a chave, nenhuma busca sai até você salvar outra ou apagar a atual.

O plano gratuito tem 20 mil requisições por mês. A página conta as deste navegador (é uma estimativa) e pausa a busca em 18 mil. Até 50 buscas ficam guardadas por 30 dias.

**Privacidade:** o texto digitado na busca é enviado ao RAWG, e as imagens são carregadas de `media.rawg.io`. A chave fica no `localStorage` (`savepoint:rawg:chave`), sem criptografia: não a salve em computador compartilhado e não a publique junto com o código.

**Crédito:** dados e imagens do [RAWG](https://rawg.io).

## Onde os dados ficam e limites em `file://`

A coleção fica no `localStorage` do navegador, na chave `savepoint:colecao`, e o perfil (nome e foto) em `savepoint:perfil`. A foto não sai do navegador. Cada capa fica em `savepoint:capa:c-<id>`; capas sem jogo são apagadas ao abrir a página.

- Os dados ficam presos ao navegador e ao perfil usados: Edge e Chrome não compartilham.
- Eles somem ao limpar os dados de navegação.
- No InPrivate ou anônimo, somem ao fechar a janela.
- Todos os arquivos HTML locais dividem a mesma origem e podem ler ou apagar esses dados.

Se os dados salvos estiverem ilegíveis ou forem de uma versão mais nova, a página mostra os exemplos em modo somente leitura. "Restaurar exemplos" guarda antes uma cópia do original em `savepoint:colecao:backup` ou, se essa chave já tiver outro conteúdo, em `savepoint:colecao:backup:<data>`. Antes da primeira gravação no formato novo, a coleção antiga também é copiada para `savepoint:colecao:backup:<data>`. Backups nunca são sobrescritos.

## Por que não há build

A página usa apenas HTML, CSS e JavaScript clássico. Assim ela funciona direto do disco (`file://`), sem servidor, dependências ou etapa de compilação.

## Estrutura

- `index.html`: esqueleto da página e formulário.
- `js/dados.js`: perfil e jogos de exemplo (semente).
- `js/armazenamento.js`: leitura, validação, migração e gravação no `localStorage`.
- `js/foto.js`: recorta e reduz a foto do perfil e as capas.
- `js/rawg.js`: chave, cota, cache e busca no RAWG.
- `js/transferencia.js`: exporta, confere e importa o arquivo de backup.
- `js/pwa.js`, `sw.js` e `manifest.webmanifest`: instalação no celular e uso offline (só em https ou localhost).
- `img/icones/`: ícones do app.
- `js/app.js`: monta a tela e trata as ações do usuário.
- `css/estilos.css`: visual, incluindo a ligação das artes dos exemplos.
- `img/exemplos/`: ilustrações originais dos três jogos de exemplo.
- `img/avatar.svg`: avatar próprio.
- `docs/decisoes/`: decisões técnicas.

## Próximas entregas

- **Publicação:** pelo dono, no GitHub Pages.
- Testes e acessibilidade.
- **E7:** contas e feed, a avaliar.
- **Depois:** comentários.
