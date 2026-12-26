# Emberkeys Remap: mudanças em relação ao Emberkeys v2.2.1

Fork não oficial do [Emberkeys](https://github.com/ivan-pc630/Emberkeys), de ivan-pc630. Mudanças desde 25/12/2026.

## App separado (1.0.0)

- **Base atualizada:** inclui o Emberkeys 2.2.1, com efeitos animados na memória do teclado, teclas de Mac ativas com o app fechado e suporte ao mouse Trust GXT 164.
- **Gravação única:** a animação, o efeito das teclas que acendem e as trocas vão juntos para o teclado.
- **Nome e identificador próprios:** `Emberkeys Remap` e `io.github.tomzinhos.emberkeys-remap`, para não se confundir com o Emberkeys no Mac.
- **Pasta de ajustes própria:** na primeira abertura, copia os ajustes do Emberkeys sem mexer nos originais.
- **Serviço das teclas de Mac:** também considera as trocas livres que não estão gravadas no teclado.

## Trocas de teclas e gravação no teclado

**Novidades**

- **Trocar teclas:** na aba Teclas, clique numa tecla do desenho e escolha o que ela vira. Há setas, símbolos, modificadoras, mídia, teclas F, letras e números. Só no Mac, para o HyperX Alloy Origins 60.
- **Setinhas à direita:** um botão que põe ↑ ← ↓ → em Shift, Alt, Menu e Ctrl da direita.
- **Gravar no teclado:** grava as trocas e as cores na memória do teclado. Funcionam com o Emberkeys fechado e sem permissão.
- **FN + números no teclado:** brilho, Mission Control, Spotlight, ditado, música e volume entram na gravação quando **Teclas F como no Mac** está ligado.
- **Aba Iluminação:** o desenho mostra as teclas já trocadas.
- **Ícone da barra de menus:** no Mac, um teclado de uma cor só, que acompanha a barra clara ou escura.

**Correções**

- No Mac, uma troca de letra, número ou símbolo sem a permissão Monitoramento de Entrada anulava todas as outras, sem aviso. Agora as trocas aceitas são aplicadas à parte, e a tela mostra as que estão sem efeito.
- O botão de salvar luzes gravava sempre uma tabela de teclas vazia. Agora ele inclui as trocas.
- Trocas já gravadas no teclado não são repetidas pelo Mac.

**No código**

| Arquivo | O que mudou |
|---|---|
| `src-tauri/src/lighting/hyperx.rs` | monta e grava a tabela de teclas (`key_table`) |
| `src-tauri/src/lighting/mod.rs` | leva a configuração das teclas até a gravação |
| `src-tauri/src/keys/mac.rs` | separa as teclas que precisam de permissão e evita a troca dupla |
| `src-tauri/src/keys/mod.rs` | registra o que foi gravado e reaplica quando a permissão muda |
| `src-tauri/src/store.rs` | novos campos `custom`, `onboard` e `onboardFn` |
| `src-tauri/src/main.rs` | comando de gravação e ícone da barra |
| `ui/app.js`, `ui/styles.css` | editor de teclas, botão de gravar e desenho com as trocas |

Detalhes, medições e formato dos dados: [`docs/trocas-de-teclas.md`](docs/trocas-de-teclas.md).

## Tradução

- Interface, menu do ícone e mensagens em português do Brasil.
