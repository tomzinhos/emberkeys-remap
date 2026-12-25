# Trocas de teclas: no Mac e na memória do teclado

Como esta versão troca as teclas do **HyperX Alloy Origins 60** (`03F0:0C8E`), por que o caminho mais óbvio falha em silêncio no macOS e qual é o formato da tabela de teclas gravada no teclado.

Medido em 25/12/2026, no macOS 27.2 (Apple Silicon), com um teclado de layout ANSI.

## Resumo

| | Troca feita pelo Mac (`hidutil`) | Troca gravada no teclado |
|---|---|---|
| Onde fica | na sessão do macOS | no perfil 1, 2 ou 3 do teclado |
| Some ao reiniciar | sim, o app precisa reaplicar | não deveria: fica na memória do teclado |
| Precisa do Emberkeys aberto | sim, para reaplicar | não |
| Precisa de permissão | sim, para letras, números e símbolos | não |
| Vale em outro computador | não | deveria (ainda não testado) |

## 1. O caminho de uma tecla

```
tecla física → firmware do teclado → USB (código HID) → filtro do macOS → layout do idioma → aplicativo
                      ▲                                        ▲
              tabela gravada                               hidutil
```

O teclado não envia letras. Ele envia um **código HID** que identifica a posição da tecla: `0x31` é a tecla `\` do layout americano, `0x38` é a `/`, `0x52` é a seta para cima. O layout de idioma do sistema decide depois qual caractere aparece. Por isso a troca é de tecla por tecla: `/` e `?` são a mesma tecla, sem e com Shift.

## 2. O problema: o `hidutil` ignora a troca sem avisar

O Emberkeys original aplica trocas com a ferramenta da Apple:

```sh
hidutil property --matching '{"VendorID":1008,"ProductID":3214}' --set '{"UserKeyMapping":[...]}'
```

Quando quem pede é um app **sem a permissão Monitoramento de Entrada** (*Input Monitoring*), o macOS só aceita trocar parte das teclas. As 60 teclas foram testadas uma por uma, a partir de um app mínimo sem permissões:

- **Aceitas (14):** Esc, Tab, Caps Lock, Enter, Backspace, Espaço, Menu, os dois Shift, os dois Ctrl, os dois Alt e Windows. As teclas F também são aceitas.
- **Recusadas (46):** todas as letras, números e símbolos.

Três detalhes tornam isso difícil de perceber:

1. **A lista é tudo ou nada.** Uma única tecla recusada derruba todas as outras da mesma lista.
2. **Não há erro.** O comando termina com código 0.
3. **`hidutil property --get` engana.** Ele devolve a lista pedida, mesmo quando o filtro não a usa.

O que conta é a origem da troca, não o destino: `Caps → /` é aceita, `/ → ↑` é recusada. Pedir ao `launchd` que execute o `hidutil`, a partir do mesmo app, também não funcionou.

### Como ver o estado de verdade

`hidutil dump services` mostra o estado interno do filtro `IOHIDKeyboardFilter`. O campo `UserKeyMapping` **dentro do filtro** é o que vale. Nos testes ele bateu com o comportamento das teclas; o `--get`, não.

### O que o app faz agora

- Aplica primeiro só as trocas que o macOS aceita, para uma tecla recusada não derrubar o resto.
- Aplica a lista completa só se a permissão já existir. Ele consulta a permissão e nunca a pede.
- Mostra na tela quais trocas estão sem efeito.

## 3. A solução: gravar no teclado

O teclado tem três perfis internos, e cada um guarda uma tabela de teclas. O Emberkeys original já gravava essa tabela, sempre vazia, ao salvar as luzes. Esta versão a preenche.

### Transporte

É o mesmo canal descrito em [`hyperx-onboard-protocol.md`](hyperx-onboard-protocol.md): *feature reports* de 64 bytes, ID 0, na interface 3. Cada bloco segue esta ordem:

1. Cabeçalho `04 CMD … [8] = número de pacotes`.
2. Espera pela resposta com o byte 3 igual a `01`.
3. Pacotes de dados.
4. Confirmação `04 02`. O teclado devolve a soma dos bytes recebidos, e o app compara com a que calculou.

### Tabela de teclas

| Perfil | Comando |
|---|---|
| 1 | `0x21` |
| 2 | `0x31` |
| 3 | `0x41` |

São **144 posições de 8 bytes** (1152 bytes, 18 pacotes) e mais um pacote só com a assinatura `AA 55` nos bytes 62 e 63. Total: 19 pacotes, o mesmo número visto na captura do NGENUITY.

- **Posição:** no layout ANSI é o mesmo número do LED da tecla. Na barra de espaço é o LED do meio (62).
- **Camada FN:** a mesma tecla com FN fica **72 posições adiante**.

Os 4 primeiros bytes de cada posição definem a ação. Os outros 4 ficam em zero.

| Bytes | Ação |
|---|---|
| `00 00 00 00` | função normal da tecla |
| `02 mods uso 00` | outra tecla, com modificadoras opcionais |
| `03 baixo alto 00` | código de mídia (página HID *Consumer*, 16 bits) |

`mods` é a máscara HID: 1 Ctrl, 2 Shift, 4 Alt, 8 Command/Windows. Os mesmos valores multiplicados por 16 são as teclas da direita. Para uma modificadora sozinha, `uso` é 0.

As fontes citadas abaixo descrevem outras ações, como mouse, macro e tecla desligada. Este app não as usa.

### Exemplo: as trocas testadas

| Tecla | Posição | Bytes | Resultado |
|---|---|---|---|
| `\` | 29 | `02 00 38 00` | `/`, e `?` com Shift |
| `/` | 55 | `02 00 52 00` | ↑ |
| Alt direito | 64 | `02 00 50 00` | ← |
| Menu | 65 | `02 00 51 00` | ↓ |
| Ctrl direito | 66 | `02 00 4F 00` | → |

### FN + números

Com **Teclas F como no Mac** ligado, a gravação inclui:

| FN + | Posição | Bytes | Função |
|---|---|---|---|
| 1 | 74 | `03 70 00 00` | diminuir brilho |
| 2 | 75 | `03 6F 00 00` | aumentar brilho |
| 3 | 76 | `02 01 52 00` | Mission Control (Ctrl+↑) |
| 4 | 77 | `02 08 2C 00` | Spotlight (Command+Espaço) |
| 5 | 78 | `03 CF 00 00` | ditado |
| 6 | 79 | `00 00 00 00` | continua F6 |
| 7 | 80 | `03 B6 00 00` | música anterior |
| 8 | 81 | `03 CD 00 00` | tocar / pausar |
| 9 | 82 | `03 B5 00 00` | próxima música |
| 0 | 83 | `03 E2 00 00` | sem som |
| - | 84 | `03 EA 00 00` | diminuir volume |
| = | 85 | `03 E9 00 00` | aumentar volume |

Mission Control e Spotlight usam uma página HID da Apple que a tabela não representa. Por isso o teclado envia os atalhos padrão do macOS. Se você mudou esses atalhos, as duas teclas não vão funcionar.

### Evitar a troca dupla

Com `\ → /` no teclado e `/ → ↑` ainda ativa no Mac, a tecla `\` viraria ↑. Depois de uma gravação que deu certo, o app guarda o que foi gravado (`onboard` e `onboardFn` em `keyboards.json`) e deixa de aplicar essas trocas no Mac.

## 4. O que foi testado

| Teste | Resultado |
|---|---|
| Soma de verificação de todos os blocos gravados | confere |
| As 5 trocas e Shift + `\`, com o app fechado e nenhuma troca no Mac | certas |
| FN + 1, 3, 8 e = | confirmadas no uso |
| 9 testes automáticos (posições, bytes, camada FN, troca dupla) | passam |

**Ainda não testado:**

- as outras combinações de FN;
- desligar o cabo e ligar de novo;
- usar o teclado em outro computador;
- os perfis 2 e 3;
- a versão Kingston do teclado (`0951:1734`);
- layout ISO, em que as posições podem ser outras;
- Windows: a tela de trocas só aparece no Mac.

## 5. Cuidados

- **Gravar substitui o perfil inteiro:** luzes, trocas e macros. Não foi encontrado um comando para ler a tabela, então **não há como fazer cópia antes**.
- **Para voltar ao normal:** use **Desfazer todas**, desligue **Teclas F como no Mac** e grave de novo. Isso grava a tabela vazia.
- **Não envie comandos `04 xx` ao acaso.** O mesmo espaço de comandos inclui a atualização do firmware.

## 6. Fontes

- [`hyperx-onboard-protocol.md`](hyperx-onboard-protocol.md), do autor do Emberkeys: transporte, sequência e captura USB do NGENUITY.
- [Hyperx-LINUX](https://github.com/GabrielRoncari/Hyperx-LINUX) (GPL-3.0): tamanho da tabela, posições e camada FN do Alloy Origins 60, obtidos por análise do NGENUITY. O projeto ainda não tinha confirmação nesse modelo.
- [ngenuity-for-linux](https://github.com/DanielFreitasDev/ngenuity-for-linux) (GPL-3.0): códigos das ações, confirmados pelo autor no Alloy Origins.

O código daqui é uma implementação própria, em Rust, feita a partir dessas informações.
