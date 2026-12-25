# Emberkeys pt-BR: troque as teclas do HyperX no Mac e grave no próprio teclado

O **HyperX Alloy Origins 60** não tem programa oficial para Mac. Esta versão do Emberkeys troca as teclas dele, grava tudo **na memória do teclado** e está em português do Brasil.

Você configura uma vez. Depois funciona com o app fechado e sem permissões do macOS.

## O que esta versão tem a mais

| | Emberkeys v2.1.0 | Esta versão |
|---|---|---|
| **Trocar teclas** | 4 opções prontas | qualquer tecla por outra, clicando no desenho do teclado (menos a FN) |
| **Onde a troca fica** | no Mac, enquanto o app estiver em uso | também na memória do teclado |
| **FN + números** (brilho, música, volume) | feito pelo Mac | também gravado no teclado |
| **Trocas que o macOS recusa** | falham sem aviso | aparecem na tela, e as outras continuam valendo |
| **Desenho na aba Iluminação** | teclas originais | mostra as suas trocas |
| **Ícone na barra do Mac** | colorido | discreto, de uma cor só |
| **Idioma** | italiano | português do Brasil |

No caminho, também documentamos:

- **por que o `hidutil` ignora trocas sem avisar**, com as 60 teclas testadas uma a uma;
- **o formato da tabela de teclas** gravada no Alloy Origins 60, testado num teclado de verdade.

Está tudo no [guia técnico](docs/trocas-de-teclas.md) e na [lista de mudanças](MUDANCAS.md).

> **Versão modificada, não oficial.** É um fork do [Emberkeys](https://github.com/ivan-pc630/Emberkeys) v2.1.0, criado por [ivan-pc630](https://github.com/ivan-pc630), e foi modificado em 25/12/2026.
>
> - **Créditos:** o app, o driver das luzes e a base da gravação no teclado são do autor original. O formato da tabela de teclas veio dos projetos citados em [Credits](#credits). As mudanças foram feitas com ajuda do Claude.
> - **Licença:** GPL-3.0-or-later, a mesma do original. Veja [LICENSE](LICENSE). Sem nenhuma garantia.
> - **Download:** aqui há só o código-fonte. O app oficial, em italiano e sem estas mudanças, está nas [Releases do projeto original](https://github.com/ivan-pc630/Emberkeys/releases).
> - **Problemas:** com a tradução, as trocas de teclas ou a gravação no teclado, neste repositório. O resto, no projeto original.
>
> *Unofficial fork of Emberkeys v2.1.0, changed on 2026-12-25. It adds free key remapping stored in the keyboard's onboard memory (HyperX Alloy Origins 60), media keys on the Fn layer and a Brazilian Portuguese interface. Same license.*

## Como usar

Para o **HyperX Alloy Origins 60**, no Mac:

1. Abra a aba **Teclas** e clique numa tecla do desenho.
2. Escolha o que ela vira: setas, símbolos, volume, brilho, letras…
3. Clique em **Gravar no teclado**.

As trocas ficam no próprio teclado. Funcionam com o Emberkeys fechado e sem nenhuma permissão do macOS. Com **Teclas F como no Mac** ligado, FN + números também vai junto: brilho, Mission Control, Spotlight, ditado, música e volume.

⚠️ **Gravar substitui tudo o que estiver naquele perfil do teclado:** luzes, trocas e macros. Não dá para fazer cópia antes.

**Testado** num Alloy Origins 60 da HP (`03F0:0C8E`), layout ANSI, perfil 1, no macOS 27.2. Os outros casos ainda não foram testados.

**Quer entender como funciona?** O [guia técnico](docs/trocas-de-teclas.md) explica o formato gravado no teclado e por que o macOS ignora algumas trocas sem avisar.

O texto abaixo é o README original, em inglês, com pequenos ajustes para esta versão.

---

# Emberkeys

**Keyboard lighting, key remapping and macros for macOS and Windows — no vendor software, no Karabiner.**

Emberkeys started as a way to use a **HyperX Alloy Origins 60** on a Mac, where HyperX offers no software.
It now does three things for any keyboard:

| | What it does | Works with |
|---|---|---|
| **Lighting** | 8 effects (static, per-key painting, rainbow wave, spectrum, breathing, gradient, pulse, off), brightness, speed, direction, and keys that light up when you press them (key, ripple or row). Colors stay on when the window is closed. | HyperX Alloy Origins 60 (built-in driver). Hundreds of other RGB keyboards through [OpenRGB](https://openrgb.org), which ships inside Emberkeys. |
| **Onboard memory** | Saves the current lighting into one of the keyboard's 3 onboard profiles, so it stays on with Emberkeys closed or on another computer (animated effects are saved as a still frame). | HyperX Alloy Origins 60. |
| **Key remapping** | Per keyboard: Mac-style function keys (brightness, Mission Control, Spotlight, media, volume), Alt/Windows swapped to ⌥/⌘, the missing ISO `< >` key on Right Ctrl, Menu as Option / AltGr. | Any keyboard. |
| **Free remapping** *(this fork)* | Turns any key into another one and stores it in the keyboard's onboard memory. | HyperX Alloy Origins 60, set up from macOS. |
| **Macros** | A key combination types a text, opens an app or opens a website. | Any keyboard. |

> ⚠️ **Status:** the macOS version is used daily. The Windows version builds, but has **not yet been tested on real hardware** — feedback is very welcome.

## Install

Download the latest build from the [Releases](../../releases) page:

- **macOS 13 or later**: `Emberkeys_x.y.z_universal.dmg` (one app for Apple Silicon and Intel).
  The bundled OpenRGB (used only for keyboards of other brands) is the Apple Silicon build; on Intel Macs run your own OpenRGB instead.
  The app is not signed with an Apple Developer ID or notarized. The first time you open it, macOS blocks it:
  go to *System Settings → Privacy & Security*, scroll down and click **Open Anyway**.
- **Windows 10/11**: `Emberkeys_x.y.z_x64-setup.exe` or the `.msi` installer.
  The installer is not code-signed, so SmartScreen may warn you: click *More info → Run anyway*.

Only download Emberkeys from this repository's Releases page.

The interface of this fork is in Brazilian Portuguese (the original is in Italian).

### Permissions (macOS)

- Lighting, the ready-made remapping options and everything stored in the keyboard work without any permission.
- Remapping letters, digits or symbols **through macOS** (without storing them in the keyboard) needs *Input Monitoring*. Without it, macOS silently ignores them.
- **Macros** and **keys that light up when pressed** need one permission:
  *System Settings → Privacy & Security → Accessibility*. Emberkeys asks for it with a button in the **Teclas** tab.

### Other RGB keyboards (OpenRGB)

Emberkeys includes [OpenRGB](https://openrgb.org) (unmodified, GPL-2.0-or-later) and starts it in the background — no window, nothing to install.
It drives every keyboard OpenRGB supports. You can turn it off in the **Teclas** tab.
Keyboards that Emberkeys drives itself (the HyperX) are excluded from the bundled OpenRGB, so the two never fight over the same LEDs.
If you already run your own OpenRGB with the SDK server enabled (port 6742), Emberkeys uses that one instead.
The HyperX Alloy Origins 60 does not need OpenRGB.

## How it works

- **App**: [Tauri 2](https://tauri.app) — a Rust core with a small HTML/CSS/JS interface (`ui/`). Icons are from [Lucide](https://lucide.dev).
- **HyperX driver** (`src-tauri/src/lighting/hyperx.rs`): sends the LED frames as USB feature reports — on macOS as raw USB control requests through IOKit (`src-tauri/native/hxusb.c`), so it works next to other software that holds the keyboard; on Windows through hidapi.
- **Onboard memory** (`hyperx::onboard`): the same packets HyperX NGENUITY sends when it saves a profile, reconstructed from a USB capture and checked with the keyboard's own 16-bit checksum after every block. See [`docs/hyperx-onboard-protocol.md`](docs/hyperx-onboard-protocol.md).
- **Remapping on macOS** uses the system's own `hidutil` key mapping for each keyboard (vendor/product ID), so it needs no driver. Function keys are mapped straight to media, brightness and Apple usages.
- **Remapping on Windows** uses a low-level keyboard hook. Windows does not tell that hook which keyboard a key came from, so remappings apply to all keyboards while a configured keyboard is connected.
- **Macros and reactive lighting** use an event tap on macOS and the same keyboard hook on Windows.
- Settings, profiles and macros are JSON files in `~/Library/Application Support/Emberkeys` (macOS) or `%APPDATA%\Emberkeys` (Windows).

## Privacy and security

- **No data leaves your computer.** Emberkeys has no account, no telemetry, no analytics and no automatic updates.
  The only network connection is to the bundled OpenRGB on `127.0.0.1` (your own computer). It is never opened to the local network.
- **Keystrokes are not recorded.** The Accessibility permission is used only to recognise macro shortcuts and to light up the key you press.
  Each key event is handled in memory and discarded: nothing is written to disk or sent anywhere.
- **Stored data:** settings, profiles and macros are plain JSON files in `~/Library/Application Support/Emberkeys` (macOS) or `%APPDATA%\Emberkeys` (Windows),
  plus a short diagnostic log (`emberkeys.log`) that records only start-up events, never keys. Macro texts are stored in plain text, so don't put passwords in them.
- A **text macro** pastes its text through the clipboard, which replaces what was on the clipboard.
- **Website macros** open only `http(s)` addresses. **App macros** open the app you chose.
- Found a security problem? Please open a private report through GitHub's *Security → Report a vulnerability*, rather than a public issue.

## Build from source

Requirements: [Rust](https://rustup.rs), [Node.js](https://nodejs.org) 20+, and on Windows the [Tauri prerequisites](https://tauri.app/start/prerequisites/).

```sh
npm install
node scripts/fetch-openrgb.mjs   # downloads the OpenRGB build to bundle
npm run dev      # run in development mode
npm run build    # build the installer for your platform
```

GitHub Actions (`.github/workflows/build.yml`) builds the macOS and Windows installers. Run the *Build* workflow with a version such as `v2.0.1` (or push that tag) and it also prepares a draft release with the installers and the OpenRGB source code attached.

## Adding a keyboard

Lighting support for a new keyboard needs its USB protocol. If OpenRGB already supports it, Emberkeys works through OpenRGB.
To add a built-in driver, see `src-tauri/src/devices.rs` (`INTERNAL`) and `src-tauri/src/lighting/hyperx.rs`. Pull requests are welcome.

## Credits

- *(this fork)* The onboard key table format comes from the protocol notes of [Hyperx-LINUX](https://github.com/GabrielRoncari/Hyperx-LINUX) and [ngenuity-for-linux](https://github.com/DanielFreitasDev/ngenuity-for-linux). The implementation here is independent.
- The HyperX Alloy Origins 60 LED protocol is documented by the [OpenRGB](https://gitlab.com/CalcProgrammer1/OpenRGB) project (Derek Huber's Alloy Origins 60/65 controller) and by [hyperrust](https://crates.io/crates/hyperrust). Emberkeys's driver is an independent implementation of that protocol.
- [OpenRGB](https://openrgb.org) is bundled unmodified in the installers (GPL-2.0-or-later; license in the app resources; the complete source code of the bundled version is attached to every release, and is also at https://codeberg.org/OpenRGB/OpenRGB). It is downloaded at build time by `scripts/fetch-openrgb.mjs`.
- Emberkeys talks to OpenRGB with its own small client for the [OpenRGB SDK protocol](https://gitlab.com/CalcProgrammer1/OpenRGB/-/wikis/OpenRGB-SDK-Documentation) (`src-tauri/src/lighting/openrgb.rs`).
- [Lucide](https://lucide.dev) icons (ISC license).
- [Tauri](https://tauri.app) and the other Rust libraries listed, with their licenses, in [`THIRD_PARTY_LICENSES.txt`](THIRD_PARTY_LICENSES.txt) (regenerate it with `python3 scripts/third-party-licenses.py`).

Emberkeys is not affiliated with HyperX, HP or Kingston. "HyperX" and "Alloy Origins" are trademarks of their owners and are used only to describe compatibility.

## License

[GPL-3.0-or-later](LICENSE). Emberkeys is provided as is, without any warranty (see the license).
Changing keyboard lighting and key mappings is done at your own risk.
