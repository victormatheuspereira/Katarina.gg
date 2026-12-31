# LOL Coach

Coach de voz para League of Legends no Mac. Lê os dois times, escolhe a build e muda os itens durante a partida conforme o outro time compra.

![Partida](docs/versoes/0.1.9-partida.jpg)

## Instalar

### Primeira vez, no Mac

| Seu Mac | Arquivo |
| --- | --- |
| Chip M1 ou mais novo | **LOL-Coach-0.1.9-Apple-Silicon.dmg** |
| Processador Intel | **LOL-Coach-0.1.9-Intel.dmg** |

1. Baixe o arquivo do seu Mac, na [página da versão 0.1.9](https://github.com/victormatheuspereira/lol-coach/releases/tag/v0.1.9). Na dúvida, veja em menu Apple > **Sobre Este Mac**.
2. Abra o arquivo e arraste o **LOL Coach** para **Aplicativos**.
3. Na primeira vez, o Mac avisa que não conhece o desenvolvedor, porque o app não tem a assinatura paga da Apple. Abra **Ajustes > Privacidade e Segurança** e clique em **Abrir Mesmo Assim**.

### Já tenho o LOL Coach (0.1.3 ou mais novo)

1. Baixe **Atualizacao-LOL-Coach-0.1.9.zip** e abra o zip.
2. Dê dois cliques em **LOL-Coach-0.1.9.lolcoach**. O app se atualiza e reabre sozinho.

### No LoL

1. Em **Configurações > Vídeo**, escolha **Sem bordas**. Em tela cheia, o Mac esconde os painéis.
2. No app, clique em **Permitir** para liberar a **Gravação de Tela**, usada só para achar o minimapa. Depois, reabra o app.
3. Para testar antes de jogar, use a **partida simulada** na tela inicial.

## Versão do LoL

Cada versão do LOL Coach vale para um patch do LoL. A 0.1.9 é do patch **16.24**. Quando o jogo atualiza, o app abre, avisa e só volta a funcionar com a versão nova.

## O que ele faz

**Na seleção de campeões**
- Diz contra quem você provavelmente joga na rota e mostra três runas: a melhor contra esse campeão e mais duas boas, com AP e AD em quem joga dos dois jeitos
- Coloca runas, feitiços e itens da loja no cliente quando você confirma o campeão
- Sugere boas escolhas e banimentos

![Seleção](docs/versoes/0.1.9-selecao.jpg)
![Runas](docs/versoes/0.1.9-runas.jpg)

**No carregamento**
- Espaço abre e fecha a fileira dos dois times: elo, PDL, maestria e últimas partidas

![Times](docs/times.jpg)

**Durante a partida**
- Próximo item e o motivo, em voz e na tela
- Qual habilidade subir, valor dos itens e farm contra o rival
- Relógio de dragão, barão e inibidores no minimapa; rota e campos para caçadores

![Painel](docs/painel.png)

**Depois**
- Perfil da conta aberta no LoL, com elo, últimas 20 partidas e os dois times de cada uma
- Análise do coach, com a comparação contra o rival

![Histórico](docs/versoes/0.1.9-perfil.jpg)

As telas acima usam partidas e jogadores simulados.

## Como funciona

| Parte | Onde | O que faz |
| --- | --- | --- |
| Leitura | `src/leitura.js`, `src/selecao.js` | API local oficial da partida (porta 2999) e cliente do LoL, só em `127.0.0.1` |
| Build | `src/motor.js`, `src/builds.js` | Parte da build do patch (OP.GG) e ajusta contra tanques, cura e tipo de dano |
| Coach | `src/coach.js`, `src/selva.js`, `src/comparar.js` | Decide o que falar, a rota da selva e as comparações |
| Seleção | `src/runas.js`, `src/preparo.js`, `src/meta.js` | Rival provável, runas, feitiços, itens e sugestões |
| Minimapa | `src/minimapa.js` | Encontra o minimapa na tela para encaixar os relógios |
| Voz | `src/voz.js` | Vozes de IA no próprio computador |
| Atualização | `src/atualizar.js` | Abre arquivos `.lolcoach` assinados com Ed25519 |

O app não lê a memória do jogo. No cliente, só altera páginas e conjuntos com o nome dele.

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

LOL Coach não é endossado pela Riot Games. League of Legends é marca da Riot Games, Inc.
