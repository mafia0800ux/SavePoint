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



- **Publicação:** pelo dono, no GitHub Pages.
- Testes e acessibilidade.
- **E7:** contas e feed, a avaliar.
- **Depois:** comentários.
