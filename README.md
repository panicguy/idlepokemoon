# Idle Poke Moon — automações por KimJongDudu

AutoCatch, AutoRefill, Rota do Bestiário Hunts rápidas e Voltar à Hunt para o navegador e para o aplicativo modificado. AutoCatch e AutoRefill também executam no modo **Card**; a Rota usa a tela completa.

## Baixar o aplicativo pronto

Abra [Releases](https://github.com/panicguy/idlepokemoon/releases/latest), baixe **IdleMoon-Automacoes-0.4.0-mod1-Windows-x64.zip**, extraia a pasta inteira e execute **Idle Poke Moon.exe**. É uma versão portátil para Windows x64; não precisa instalar Node.js.

Feche outras instâncias do Idlemoon antes de abrir. Este é um mod não oficial baseado no Idle Poke Moon 0.4.0. Os arquivos e licenças da base acompanham o pacote.

Em **Ajustes → Automações**, os dois scripts vêm disponíveis e desligados em uma instalação nova. Selecione as contas e ative. Depois ligue e configure cada automação no seu próprio painel. Nas versões atuais dos scripts, os três painéis ficam no dock lateral: Moon Ball para AutoCatch, item de reabastecimento para AutoRefill e Magmar para o Bestiário. Apenas um painel fica aberto por vez; fechar o painel não desliga a automação.

O pacote não inclui contas, senhas, sessões, preferências nem logs do criador. Cada pessoa entra com sua própria conta. O aplicativo usa a pasta de dados local `IdlePokeMoon` em `%APPDATA%`, compartilhada com o aplicativo oficial. Dados existentes são preservados; se já tinha scripts antigos instalados, reinstale-os pelos links abaixo para receber as adaptações.

## Scripts

- [Instalar Auto Natal 0.1.5](https://raw.githubusercontent.com/panicguy/idlepokemoon/main/PokeMoon-AutoNatal.user.js) — coleta recompensas de missões e compra um item escolhido com limite configurável. O Dock mostra o ícone natalino e o estado da automação. Não captura, lança bolas ou viaja. Bloqueia gastos de diamantes neste script. Começa desligado.

- [Instalar AutoPokelog 0.3.0](https://raw.githubusercontent.com/panicguy/idlepokemoon/main/PokeMoon-AutoPokelog.user.js) — completa as metas de abates da Pokédex por espécie.

- [Instalar Rota Evolutiva 1.0.0](https://raw.githubusercontent.com/panicguy/idlepokemoon/main/PokeMoon-Rota-Evolutiva-KimJongDudu.user.js)
- [Instalar AutoCatch 1.5.3](https://raw.githubusercontent.com/panicguy/idlepokemoon/main/PokeMoon-AutoCatch-KimJongDudu.user.js)
- [Instalar AutoRefill 1.3.0](https://raw.githubusercontent.com/panicguy/idlepokemoon/main/PokeMoon-AutoRefill-KimJongDudu.user.js)

- [Instalar Rota do Bestiário 1.1.0](https://raw.githubusercontent.com/panicguy/idlepokemoon/main/PokeMoon-Rota-Bestiario-KimJongDudu.user.js)

No navegador, use um gerenciador de userscripts. No aplicativo modificado, cole o link em **Ajustes → Automações**. O suporte ao Card depende do aplicativo modificado: os scripts sozinhos não adicionam a ponte necessária ao aplicativo oficial.

### Atualização e revisão de integração

Os scripts instalados no Hub são cópias locais. O código em `desktop-mod` agora inclui **Atualizar do GitHub** para cada script: preserva ID, ativação e seleção de contas; as automações mantêm suas chaves de configuração. Um script ligado e alterado recarrega as contas selecionadas. Falhas de download ou validação mantêm a versão anterior.

Esse botão exige uma nova montagem do Hub; a release desktop **mod1** já publicada continua sem ele. Nela, reinstale o script pela mesma URL para receber as novas versões. A próxima montagem do código usa **mod2**, com os seis scripts disponíveis inicialmente desligados. Nenhum executável já publicado foi substituído por esta revisão.

O dock é incorporado em cada script, sem arquivo remoto obrigatório. Os três ícones usam Canvas com pixels locais. Os testes no Electron 44.6.0 cobrem as seis ordens de carregamento, ícones, fechamento, duplicação, configuração e limites da janela. Veja [o relatório de validação](desktop-mod/VALIDACAO.md).

### Identidade visual

Os três painéis usam o padrão do AutoCatch: fundo azul escuro, borda dourada discreta, cabeçalho compacto com ícone local, indicadores de estado, campos azuis e botões verdes/vermelhos. O AutoRefill mantém a largura necessária à tabela e um botão de ativação sempre acessível no rodapé. A Rota inclui minimizar e fechar, sem alterar as ações da automação. O tema também é incorporado nos scripts, sem dependência externa.

### Comportamento

- **AutoCatch:** usa o intervalo configurado, a opção de incluir shinies e a bola selecionada no jogo. No Card, envia a ação de lançamento sem depender de botões visuais. O contador indica lançamentos aceitos, não capturas garantidas.
- **AutoRefill:** lê o estoque atual, compra abaixo do mínimo até o alvo e respeita o limite de gastos. Pode vender loot antes de comprar. Mantém ligado/desligado após recarregar; erros de operação o desligam.
- **Rota do Bestiário:** usa as hunts liberadas para espécies faltantes; inicia e pausa no próprio painel. Continua dependendo da tela completa do jogo, sem suporte novo ao Card.
- **Card:** os dois usam a sessão e as atualizações de inventário da própria conta. As ações são enviadas em sequência, e o cartão exibe o estado das automações.

Configure itens, shinies, intervalos e valores na tela completa antes de mudar para Card. Automações usam itens e moeda do jogo conforme essas escolhas.

## Compilação reproduzível

O código em [`desktop-mod`](desktop-mod) aplica somente as alterações necessárias à base oficial 0.4.0, verificando os hashes do pacote e do executável antes de modificar. Não lê `%APPDATA%` e não exporta perfis de usuário.

Com Node.js instalado, use uma cópia limpa da pasta do aplicativo oficial 0.4.0:

```powershell
node desktop-mod/build-portable.cjs "C:\caminho\Idle Poke Moon" "C:\saida\IdleMoon-Automacoes"
```

A saída deve ser uma pasta nova. Para distribuir, compacte **toda** a pasta gerada; o executável depende dos demais arquivos. O ZIP desta release foi gerado localmente a partir da base verificada, sem ler dados de usuário, e acompanha um arquivo SHA-256 para conferência.

O GitHub Actions executa os testes a cada alteração. Há também uma montagem manual (`workflow_dispatch`) que baixa e verifica o instalador oficial antes de gerar a release; ela depende de o site oficial permitir o download pelos servidores do GitHub. A proteção do site pode bloquear essa etapa. Nesse caso, use a montagem local descrita acima.

Atualizações oficiais podem substituir as alterações. Esta versão é específica da base 0.4.0; uma exigência de versão nova pelo servidor requer uma nova base compatível.


### Hunts rápidas 1.1.0 — Nintendo Switch

[Instalar Hunts rápidas](https://raw.githubusercontent.com/panicguy/idlepokemoon/main/PokeMoon-Hunts-Rapidas-KimJongDudu.user.js). Requer a nova ponte de consulta do Hub deste código; a release mod1 e o navegador sem a ponte não oferecem o recomendador. A consulta usa o próprio serviço Hunts do Hub, com nível e espécie ou pokémon atual, Furiosa e TM opcionais. Só considera áreas identificadas sem ambiguidade e liberadas para a conta.

No dock, abra o Switch e use **Consultar melhor XP** ou **Ir para melhor XP**. A viagem usa a ação `selectZone` da Rota do Bestiário, respeitando confirmações do jogo. O retorno fica no script separado **Voltar à Hunt**. Nenhuma viagem é automática. Funciona na tela completa, sem suporte ao Card.

Ícone Nintendo Switch da [wiki PokeXGames](https://wiki.pokexgames.com/images/4/42/Nintendo_Switch.png), incorporado como pixels locais. Os testes isolados no Electron cobrem as 24 ordens dos quatro scripts e o fluxo de consulta, ida, retorno e recusa, com viagens simuladas.

### Voltar à Hunt 1.0.1 — script independente

[Instalar Voltar à Hunt](https://raw.githubusercontent.com/panicguy/idlepokemoon/main/PokeMoon-Voltar-Hunt-KimJongDudu.user.js). Ícone: [bicicleta da wiki PokeXGames](https://wiki.pokexgames.com/images/9/95/Bicycle4.png), incorporado sem download durante o jogo. **Voltar à hunt anterior** acompanha a última troca confirmada; **Salvar hunt atual** fixa uma referência para testar várias hunts e **Voltar à salva** retorna a ela. Usa a viagem da Rota do Bestiário e funciona sozinho, sem o recomendador nem o script de XP. Histórico por conta, persistente e compatível com o Hunts rápidas 1.0.0. Instale também Hunts rápidas 1.1.0 para remover os controles antigos do Switch. Tela completa; nenhuma viagem automática.

### Rota Evolutiva 1.0.0 — Mega Stone

[Instalar Rota Evolutiva](https://raw.githubusercontent.com/panicguy/idlepokemoon/main/PokeMoon-Rota-Evolutiva-KimJongDudu.user.js). Consulte a missão de um Pokémon do time pelo painel; para iniciar, coloque esse mesmo Pokémon como ativo em **Time → Caçar com este**. A rota escolhe hunts normais liberadas dos tipos pendentes, priorizando o menor nível e respeitando um teto configurável (padrão 50). Ao completar um tipo, troca de área. Sem progresso por dois minutos, tenta outra área; pausa após três falhas, desmaio, troca do Pokémon ativo, vida abaixo de 20% ou erro do servidor. Nível baixo é uma heurística, não uma garantia de sobrevivência nem uma previsão de abates/h.

**Evoluir quando estiver pronto** envia a evolução escolhida somente quando o roteiro indica abates, itens, pedras e nível completos. A ação pode consumir os recursos exigidos pelo jogo. Caminhos alternativos devem ser escolhidos na interface original; a rota não troca nem zera um caminho. Sem essa opção, aguarda a evolução manual ou o Auto Evoluir do jogo.

**Melhor XP após evoluir** só consulta o recomendador do próprio Hub depois de confirmar a mesma identidade do Pokémon na forma escolhida, usando a opção Meu pokémon. Viaja uma vez e encerra a rota. Não continua automaticamente outras evoluções. A ponte de Hunts do Hub atualizado é necessária para essa etapa.

O script inicia pausado em uma instalação nova. Uma rota iniciada mantém o plano por conta após recarregar, validando novamente o Pokémon e a missão. Fechar o painel não pausa; use **Pausar rota**. Rode uma rota de viagem por vez. Funciona na tela completa; sem suporte ao Card. O símbolo Mega Stone é apenas o ícone do painel: esta versão trata evolução comum com roteiro de abates, não o sistema separado de Mega Evolução.

### Hunt Furiosa no treino (Rota Evolutiva 1.1.0)

Nova opção junto de Evoluir e Melhor XP. Desmarcada por padrão e salva por conta. Marque antes de iniciar para treinar em Hunt Furiosa. Para voltar ao modo normal, pause, desmarque e retome: o script troca o modo mesmo estando na mesma área. A escolha confirma a entrada Furiosa somente nas viagens de treino; a etapa de melhor XP após evoluir continua em hunt normal. As pausas por vida baixa e desmaio permanecem.

### Rota Shiny 1.0.0 — time Rebosteio

[Instalar Rota Shiny](https://raw.githubusercontent.com/panicguy/idlepokemoon/main/PokeMoon-Rota-Shiny-Rebosteio.user.js). Ícone [Red Gyarados Amulet](https://wiki.pokexgames.com/images/4/48/Red_Gyarados_Amulet.png) incorporado localmente. Carregue hunts e time, busque pelo nome da espécie/área e adicione até 30 etapas. A lista usa rolagem interna. Cada etapa tem minutos (1–1440) e Pokémon do time: fixo ou Automático. Você pode reordenar e remover etapas enquanto pausada.

Automático prioriza a maior vantagem ofensiva dos tipos do Pokémon contra os dois tipos da hunt, usando resistência como desempate. Usa a tabela retornada pelo jogo quando disponível, com tabela padrão como alternativa. É uma heurística por tipos, não uma simulação de DPS: não avalia moveset, IV, boosts ou habilidades. Para um resultado específico, fixe o Pokémon na etapa. Não pega Pokémon da box.

A rota troca o ativo com `setActive`, confirma a troca e só então viaja com `selectZone`. Caça em modo normal e repete a fila em ciclo. Próxima hunt agora antecipa a troca. Configurações e etapa ficam salvas por conta; rota nova começa pausada. Pausar preserva combate e captura, fechar só esconde o painel. Falhas temporárias tentam novamente até três vezes; desmaio, vida abaixo de 20%, alteração manual da área/ativo ou recusa do servidor pausam. Use uma única rota de viagem por vez.

Não muda configurações do AutoCatch/Auto-Helper e não garante aparecimento de shinies. Configure a captura separadamente. Executa somente na tela completa, sem Card.

### Recuperação automática no Centro (Rota Shiny 1.1.0)

Se o Pokémon utilizado desmaiar, a rota usa goCity, identifica a Nurse no mapa e usa npcTalk para curar a equipe. Confirma a cura, recoloca o Pokémon original como ativo e retorna à mesma hunt. A etapa e o tempo restante são preservados; o tempo no Centro não é descontado. Também detecta o desmaio do Pokémon registrado caso o jogo já tenha ativado outro. Uma recuperação interrompida por recarregamento mantém sua fase salva. Se não encontrar a Nurse ou a cura não for confirmada, pausa com explicação.

Atualização compatível com a lista da versão 1.0.0: mantém a mesma chave de armazenamento por conta e guarda uma cópia local anterior em kjd-rota-shiny-v1:before-healing-v110:<conta>. Atualize pelo botão Atualizar do GitHub do Hub; não remova o script.

### Rota de Quests 1.0.0 — time Rebosteio

[Instalar Rota de Quests](https://raw.githubusercontent.com/panicguy/idlepokemoon/main/PokeMoon-Rota-Quests-Rebosteio.user.js). Painel compacto com o ícone [Martial Arts Scroll](https://wiki.pokexgames.com/images/d/d8/Martial_Arts_Scroll.png), incorporado com fundo transparente (versão 1.1.1). **Carregar quests** consulta o Diário; selecione as diárias compatíveis e o Pokémon automático por tipos ou fixo do time. A primeira versão automatiza somente diárias de abates por tipagem (`d2-*`) confirmadas na lista diária revelada, com nível mínimo informado pelo jogo. Evolução, escolhas e objetivos desconhecidos aparecem como manuais; a preparação de materiais de chefes está disponível na versão 1.1.0. Não aceita nem troca caminhos/diárias.

A rota prioriza hunts normais liberadas de menor nível que cumpram o mínimo da diária, ativa o Pokémon, acompanha o progresso e usa `questclaim` somente quando a quest selecionada estiver pronta. Só avança após confirmar o resgate na lista atualizada. Ao terminar a fila, **Melhor XP ao terminar** consulta o Hub para o Pokémon usado na última quest, viaja com ele e encerra. Pode ser desmarcado.

Inicialmente pausada; seleções e plano são salvos por conta. Retoma após recarregar com validação do dia e dos objetivos. Uma mudança de dia pausa para atualizar a seleção. Desmaio do Pokémon usado leva à recuperação na Nurse; falhas de rede têm até três novas tentativas. Sem progresso por três minutos, alteração manual da hunt/ativo ou resgate não confirmado pausam. Não execute outra rota de viagem em paralelo; Shiny/Evolutiva ativas bloqueiam o início desta rota. Tela completa, sem Card. A ponte Hunts do Hub atualizado é necessária para a etapa final de XP.

### Preparação de chefes — Rota de Quests 1.1.0

Carregar quests também consulta as quests individuais de chefe já aceitas, na etapa atual. Selecione a preparação desejada e o Pokémon automático ou fixo. O script consulta a ficha do chefe e as origens do item fornecidas pelo jogo. Não aceita quests novas, não entrega passos, não consome itens e não chama ações de luta. Etapas somente de batalha ficam manuais.

Materiais com grau usam o estoque válido para o pedido, não o total da mochila. As origens são filtradas por tier, espécie e necessidade de abate shiny conforme a resposta do servidor. Prefere origem de abate normal; quando só existir uma origem elegível que exige shiny, o painel informa isso. O drop não é garantido. Relíquias e tickets respeitam as restrições reconhecidas de região/tipo. Origens desconhecidas pausam em vez de serem adivinhadas.

Ao reunir os materiais da etapa, registra Materiais preparados — entrega/luta manuais e passa à próxima selecionada. Quantidades preparadas ficam reservadas na contagem da fila, de forma conservadora inclusive entre graus, para não prometer o mesmo estoque a dois chefes. Entregue os passos manualmente depois de encerrar a coleta; após entregar, carregue a lista novamente e selecione a nova etapa. O script não avança sozinho por etapas que exigem consumir os materiais. Ao terminar a fila, mantém a opção de melhor XP para o último Pokémon usado.

Sem progresso por uma hora em materiais, pausa para conferir a origem; diárias mantêm o limite de três minutos. Seleções anteriores e plano por conta usam a mesma chave de armazenamento.

### Counters da Ranqueada 0.1.0 — planejamento

[Instalar Counters da Ranqueada](https://raw.githubusercontent.com/panicguy/idlepokemoon/main/PokeMoon-Counters-Ranqueada-Rebosteio.user.js). Ícone [Knife Valencia Quest](https://wiki.pokexgames.com/images/7/79/Knife_Valencia_Quest.png) incorporado com transparência. Primeiro teste solicitado: lê as páginas de Top Players até os 20 primeiros e consulta suas fichas públicas. Faz no máximo 20 consultas de perfil, em sequência, com intervalo. Não contorna perfis indisponíveis. Relatório e alvos marcados são salvos localmente por conta.

O time do perfil público pode ser diferente do time usado na ranqueada. Perfis sem time, espécies sem tipos e dados ausentes ficam sinalizados. Qualidade e poder só aparecem quando expostos nos dados consultados. Nos exemplares próprios, mostra a melhor qualidade numérica conhecida nos dados de time/box/candidatos carregados; um inventário parcial não prova que uma espécie está ausente. Qualidade desejada é filtro de planejamento, não condição de captura executada.

Sugere até seis espécies caçáveis nas hunts liberadas para seu nível, combinando frequência, vantagem ofensiva contra os dois tipos e resistência ao retorno. Usa a tabela de tipos do jogo quando disponível, com tabela padrão de alternativa. O tier desempata sugestões de cobertura semelhante; não é cálculo de poder nem simulação de PvP. Indica matchups vulneráveis e inimigos sem cobertura. Não avalia golpes, habilidades, velocidade, IVs ou dano real. Não garante vitórias.

A rota sugerida lista as hunts, o que cada counter cobre e quais alvos precisam de captura/qualidade, com seleção manual. Nesta versão de planejamento, não viaja, não captura, não altera o time e não entra em PvP. A execução da caça/captura e a calculadora de poder ficam para uma etapa posterior, após revisar o plano.

## Oficina Automática — profissões

Instale pelo link `https://raw.githubusercontent.com/panicguy/idlepokemoon/main/PokeMoon-Oficina-Automatica.user.js` em **Ajustes → Automações**. O martelo abre o painel. A execução começa desligada por personagem; ao ligar, a preferência é salva e retomada após recarregar.

A versão **1.1.1** mantém bancada/fila, coleta e pedidos, com busca opcional de insumos em hunts sem bosses. **O adubo de plantio não tem mais teto acumulado de gasto**: usa o saldo disponível enquanto houver insumos e a Estufa estiver habilitada. O contador de adubo é apenas informativo. Dinheiro continua permitido exclusivamente no plantio; não compra itens ou vagas, não usa diamantes e não distribui talentos. Para interromper o plantio, desmarque Estufa ou desligue a Oficina.
