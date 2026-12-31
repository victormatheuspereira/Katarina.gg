# LOL Coach

Coach de voz para League of Legends no Mac. Lê os dois times, escolhe a build e muda os itens durante a partida conforme o outro time compra.

![Partida](docs/partida.jpg)

## O que ele faz

**Na seleção de campeões**
- Diz contra quem você provavelmente joga na rota e monta as runas contra esse campeão
- Coloca runas, feitiços e itens da loja no cliente quando você confirma o campeão
- Sugere boas escolhas e banimentos

![Seleção](docs/selecao.jpg)
![Runas](docs/runas.jpg)

**No carregamento**
- Espaço abre e fecha a fileira dos dois times: elo, PDL, maestria e últimas partidas

![Times](docs/times.jpg)

**Durante a partida**
- Próximo item e o motivo, em voz e na tela
- Qual habilidade subir, valor dos itens e farm contra o rival
- Relógio de dragão, barão e inibidores no minimapa; rota e campos para caçadores

![Painel](docs/painel.png)

**Depois**
- Histórico com elo, últimas partidas e comparação com o rival

![Histórico](docs/historico.jpg)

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

Veja o [CHANGELOG](CHANGELOG.md). Cada versão tem um commit e uma etiqueta. As versões até a 0.1.7 foram recuperadas dos arquivos entregues; testes e ferramentas entram a partir da 0.1.7.

LOL Coach não é endossado pela Riot Games. League of Legends é marca da Riot Games, Inc.
