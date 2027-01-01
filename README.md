# katarina.gg

Coach de voz para League of Legends, no Mac e no Windows. Até a 0.1.9, o nome era LOL Coach. Lê os dois times, escolhe a build e muda os itens durante a partida conforme o outro time compra.

![Partida](docs/versoes/0.2.4-partida.jpg)

## Instalar

### Já tenho o LOL Coach (0.1.3 ou mais novo)

1. Baixe **Atualizacao-katarina.gg-0.3.3.zip**, na [página da versão 0.3.3](https://github.com/victormatheuspereira/Katarina.gg/releases/tag/v0.3.3), e abra o zip.
2. Dê dois cliques em **katarina.gg-0.3.3.lolcoach**. O app se atualiza e reabre sozinho.

É a última vez que você precisa fazer isso à mão: as próximas chegam pelo botão. Por este caminho, o nome no Dock e em Aplicativos continua LOL Coach. Para trocar também esse nome, apague o app antigo e instale pelo arquivo do seu Mac, abaixo. Seus ajustes continuam, mas as chaves da Groq e da ElevenLabs podem precisar ser guardadas de novo.

### Primeira vez, no Windows

1. Baixe **katarina.gg-0.3.3-Windows.exe** (Windows 10 ou 11, 64 bits), abra e siga o instalador.
2. Se aparecer "O Windows protegeu o computador", clique em **Mais informações > Executar assim mesmo**. O app não tem a assinatura paga.

### Primeira vez, no Mac

| Seu Mac | Arquivo |
| --- | --- |
| Chip M1 ou mais novo | **katarina.gg-0.3.3-Apple-Silicon.dmg** |
| Processador Intel | **katarina.gg-0.3.3-Intel.dmg** |

1. Baixe o arquivo do seu Mac. Na dúvida, veja em menu Apple > **Sobre Este Mac**.
2. Abra o arquivo e arraste o **katarina.gg** para **Aplicativos**.
3. Na primeira vez, o Mac avisa que não conhece o desenvolvedor, porque o app não tem a assinatura paga da Apple. Abra **Ajustes > Privacidade e Segurança** e clique em **Abrir Mesmo Assim**.

### No LoL

1. Em **Configurações > Vídeo**, escolha **Sem bordas**.
2. No Mac, clique em **Permitir** no app para liberar a **Gravação de Tela**, usada para achar o minimapa e os campos da selva. Depois, reabra o app.

## Versão do LoL

Cada versão do katarina.gg vale para um patch do LoL. A 0.3.3 é do patch **16.24**. Quando o jogo atualiza, o app abre, avisa e só volta a funcionar com a versão nova.

## O que ele faz

**Na seleção de campeões**
- Diz contra quem você provavelmente joga na rota e mostra três runas: a melhor contra esse campeão e mais duas boas, com AP e AD em quem joga dos dois jeitos
- Coloca runas, feitiços e itens da loja no cliente quando você confirma o campeão
- Mostra os itens em ordem de compra, a ordem das habilidades e o tipo de dano dos dois times
- Confirma o campeão pelo app, quando você clica
- Abre na frente dos outros programas quando a seleção começa
- Sugere boas escolhas e banimentos
- Por voz, sugere o banimento e diz quem deve ser o seu rival de rota

![Seleção](docs/versoes/0.2.7-selecao.jpg)
![Os dois times](docs/versoes/0.2.7-times.jpg)

**No carregamento**
- Espaço abre e fecha a fileira dos dois times: elo, PDL, maestria e últimas partidas

![Times](docs/versoes/0.2.4-carregamento.jpg)

**Durante a partida**
- Próximo item, em voz e na tela
- Comemora os seus abates e acalma na morte
- Qual habilidade subir, valor dos itens e farm contra o rival
- Relógio de dragão, barão, inibidores e de todos os campos da selva no minimapa; para caçadores, rota numerada na primeira volta e, depois, o próximo campo por voz
- Kayn: a voz diz no começo se é melhor o azul ou o vermelho
- Palpite de quando eles podem estar em um objetivo, com base no placar
- Aviso na hora quando o outro time faz um objetivo, uma dica a cada morte e um lembrete para olhar o mapa a cada 30 segundos

![Painel](docs/versoes/0.2.4-itens.jpg)

**Depois**
- Perfil da conta aberta no LoL, com elo, PDL, até 100 partidas, gráfico de ouro e mapa das lutas de cada uma
- Calendário do mês, com vitórias, derrotas e PDL de cada dia
- Pool Lab: seu estilo em cada rota, campeões que valem a pena treinar e um roteiro para a seleção
- Análises das últimas 5 partidas, por escrito ou por voz: o que foi bem, o que melhorar, o duelo da rota e o foco da próxima

**A qualquer hora**
- Números de cada campeão no patch, com filtro de Ferro a Mestre ou acima

![Pool Lab](docs/versoes/0.2.4-pool-lab.jpg)
![Filtro por elo](docs/versoes/0.2.1-elo.jpg)

![Histórico](docs/versoes/0.2.4-perfil.jpg)

As telas acima usam partidas e jogadores simulados.

## Como funciona

| Parte | Onde | O que faz |
| --- | --- | --- |
| Leitura | `src/leitura.js`, `src/selecao.js` | API local oficial da partida (porta 2999) e cliente do LoL, só em `127.0.0.1` |
| Build | `src/motor.js`, `src/builds.js` | Parte da build do patch (OP.GG) e ajusta contra tanques, cura e tipo de dano |
| Coach | `src/coach.js`, `src/selva.js`, `src/comparar.js` | Decide o que falar, a rota da selva e as comparações |
| Seleção | `src/runas.js`, `src/preparo.js`, `src/meta.js` | Rival provável, runas, feitiços, itens e sugestões |
| Palpite | `src/palpite.js` | Junta sinais do placar para avisar de um objetivo antes de ele cair |
| Pool Lab | `src/laboratorio.js`, `src/elos.js` | Compara o seu histórico com os campeões fortes de cada elo |
| Minimapa | `src/minimapa.js` | Encontra o minimapa na tela para encaixar os relógios |
| Campos | `src/campos.js` | Vê quais campos ainda têm o ícone no minimapa e conta a volta de cada um |
| Voz | `src/voz.js`, `src/onze.js` | Vozes de IA no próprio computador ou pela sua conta da ElevenLabs |
| Painéis | `src/camada.js` | Descobre a camada da janela do jogo para ficar na frente |
| Atualização | `src/versoes.js`, `src/atualizar.js` | Procura versão nova no GitHub e instala arquivos `.lolcoach` assinados com Ed25519 |

O app não lê a memória do jogo. No cliente, só altera páginas e conjuntos com o nome dele, os feitiços e, quando você clica em Confirmar, o seu campeão.

## Rodar

```bash
npm install
npm start
npm test
```

No LoL, use o modo de vídeo **Sem bordas**.

Gerar uma atualização exige a chave privada, que não está neste repositório.

## Versões

Veja o [CHANGELOG](CHANGELOG.md). Cada versão tem um commit próprio. As versões até a 0.1.7 foram recuperadas dos arquivos entregues; testes e ferramentas entram a partir da 0.1.7.

katarina.gg não é endossado pela Riot Games. League of Legends é marca da Riot Games, Inc.
