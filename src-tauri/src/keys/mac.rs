//! macOS: rimappatura con `hidutil` (integrato nel sistema, per singola tastiera)
//! e un "event tap" per macro ed effetto reattivo.

use super::{find_macro, is_text, site_url, KeyShared, Permissions};
use crate::devices::Keyboard;
use crate::lighting::Shared;
use crate::store::{KeyboardConfig, KeyboardConfigs, Macro, MacroAction, MAC_FUNCTION_KEYS};
use core_foundation::runloop::{kCFRunLoopCommonModes, CFRunLoop};
use core_graphics::event::{
    CGEvent, CGEventFlags, CGEventTap, CGEventTapLocation, CGEventTapOptions, CGEventTapPlacement, CGEventType,
    EventField,
};
use core_graphics::event_source::{CGEventSource, CGEventSourceStateID};
use std::process::{Command, Stdio};
use std::sync::Arc;
use std::time::Duration;

// ---------- permessi ----------

#[link(name = "ApplicationServices", kind = "framework")]
extern "C" {
    fn AXIsProcessTrusted() -> bool;
    fn AXIsProcessTrustedWithOptions(options: core_foundation::dictionary::CFDictionaryRef) -> bool;
    static kAXTrustedCheckOptionPrompt: core_foundation::string::CFStringRef;
}

/// Basta il permesso Accessibilità: copre sia le macro sia i tasti che si illuminano.
pub fn permissions() -> Permissions {
    let ax = unsafe { AXIsProcessTrusted() };
    Permissions { accessibility: ax, input_monitoring: input_monitoring(), listening: false }
}

pub fn open_privacy(_which: &str) {
    use core_foundation::base::TCFType;
    use core_foundation::boolean::CFBoolean;
    use core_foundation::dictionary::CFDictionary;
    use core_foundation::string::CFString;
    // mostra la richiesta di sistema, che aggiunge Emberkeys all'elenco Accessibilità
    unsafe {
        let key = CFString::wrap_under_get_rule(kAXTrustedCheckOptionPrompt);
        let opts = CFDictionary::from_CFType_pairs(&[(key.as_CFType(), CFBoolean::true_value().as_CFType())]);
        AXIsProcessTrustedWithOptions(opts.as_concrete_TypeRef());
    }
    let _ = Command::new("open")
        .arg("x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility")
        .spawn();
}

// ---------- rimappatura (hidutil) ----------

const KB: u64 = 0x7_0000_0000; // pagina tastiera
const CONSUMER: u64 = 0xC_0000_0000; // pagina "consumer" (volume, musica, luminosità)
const APPLE: u64 = 0xFF01_0000_0000; // pagina Apple (Mission Control, Spotlight)

pub(super) fn mapping(c: &KeyboardConfig) -> Vec<(u64, u64)> {
    let mut m = vec![];
    if c.mac_modifiers {
        m.push((KB | 0xE3, KB | 0xE2)); // Windows sinistro -> Opzione
        m.push((KB | 0xE2, KB | 0xE3)); // Alt sinistro -> Comando
        m.push((KB | 0xE6, KB | 0xE7)); // Alt destro -> Comando destro
        m.push((KB | 0xE7, KB | 0xE6)); // Windows destro -> Opzione destro
    }
    if c.menu_as_option {
        m.push((KB | 0x65, KB | 0xE6)); // Menu -> Opzione destro
    }
    if c.iso_key_on_right_control {
        m.push((KB | 0xE4, KB | 0x64)); // Ctrl destro -> tasto < >
    }
    // (gravadas no teclado, FN+números já saem como brilho, música e volume)
    if c.mac_function_keys && !(c.onboard.is_some() && c.onboard_fn) {
        m.extend(MAC_FUNCTION_KEYS.iter().map(|(f, to)| (KB | f, *to)));
    }
    // trocas livres: valem mais que as opções prontas acima
    // (gravadas no teclado, já chegam trocadas: repetir aqui trocaria duas vezes)
    let custom: &[_] = if c.onboard.is_some() { &[] } else { &c.custom };
    for c in custom {
        let page = c.to & !0xFFFF;
        if !(0x04..=0xE7).contains(&c.from) || ![KB, CONSUMER, APPLE].contains(&page) {
            continue;
        }
        let src = KB | c.from;
        m.retain(|(s, _)| *s != src);
        m.push((src, c.to));
    }
    m
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::store::CustomRemap;

    #[test]
    fn troca_livre_vale_mais_que_opcao_pronta() {
        let c = KeyboardConfig { menu_as_option: true, custom: vec![CustomRemap { from: 0x65, to: KB | 0x51 }], ..Default::default() };
        assert_eq!(mapping(&c), vec![(KB | 0x65, KB | 0x51)]);
    }

    #[test]
    fn trocas_gravadas_no_teclado_nao_se_repetem_no_mac() {
        let l = vec![CustomRemap { from: 0x31, to: KB | 0x38 }, CustomRemap { from: 0x38, to: KB | 0x52 }];
        let mut c = KeyboardConfig { custom: l.clone(), ..Default::default() };
        assert_eq!(mapping(&c).len(), 2);
        c.onboard = Some(l);
        assert!(mapping(&c).is_empty());
        c.mac_function_keys = true;
        assert_eq!(mapping(&c).len(), 11);
        assert!(mapping(&c).contains(&(KB | 0x3A, CONSUMER | 0x70)) && mapping(&c).contains(&(KB | 0x45, CONSUMER | 0xE9)));
        c.onboard_fn = true;
        assert!(mapping(&c).is_empty());
    }

    #[test]
    fn ultima_troca_da_mesma_tecla_vence_e_invalidas_sao_ignoradas() {
        let c = KeyboardConfig {
            custom: vec![
                CustomRemap { from: 0xE5, to: KB | 0x04 },
                CustomRemap { from: 0xE5, to: KB | 0x52 },
                CustomRemap { from: 0, to: KB | 0x52 },
                CustomRemap { from: 0x04, to: 0x52 },
            ],
            ..Default::default()
        };
        assert_eq!(mapping(&c), vec![(KB | 0xE5, KB | 0x52)]);
    }

    #[test]
    fn separa_teclas_livres_das_bloqueadas() {
        for livre in [0x28, 0x29, 0x2A, 0x2B, 0x2C, 0x39, 0x3A, 0x45, 0x65, 0xE0, 0xE1, 0xE2, 0xE3, 0xE4, 0xE5, 0xE6] {
            assert!(!needs_permission(KB | livre), "{livre:#x}");
        }
        for presa in [0x04, 0x1D, 0x1E, 0x27, 0x2D, 0x2E, 0x2F, 0x30, 0x31, 0x33, 0x34, 0x36, 0x37, 0x38] {
            assert!(needs_permission(KB | presa), "{presa:#x}");
        }
    }

    #[test]
    fn configuracao_antiga_continua_abrindo() {
        let c: KeyboardConfig = serde_json::from_str(r#"{"macModifiers":false,"macFunctionKeys":true,"isoKeyOnRightControl":false,"menuAsOption":true}"#).unwrap();
        assert!(c.custom.is_empty() && c.menu_as_option && c.mac_function_keys);
    }
}

/// Teclas que o macOS só deixa trocar com Monitoramento de Entrada: letras, números e símbolos.
fn needs_permission(src: u64) -> bool {
    matches!(src & 0xFFFF, 0x04..=0x27 | 0x2D..=0x38)
}

#[link(name = "IOKit", kind = "framework")]
extern "C" {
    fn IOHIDCheckAccess(request: u32) -> u32;
}

/// Só consulta a permissão, nunca a pede.
fn input_monitoring() -> bool {
    unsafe { IOHIDCheckAccess(1) == 0 } // 1 = ouvir eventos, 0 = concedida
}

pub fn apply_remaps(configs: &KeyboardConfigs, keyboards: &[Keyboard]) {
    for k in keyboards.iter().filter(|k| !k.built_in) {
        let cfg = configs.get(&k.id).cloned().unwrap_or_default();
        let list = mapping(&cfg);
        if cfg.mac_modifiers {
            // toglie l'eventuale scambio fatto da Impostazioni di Sistema (altrimenti si annullerebbero)
            let _ = Command::new("defaults")
                .args(["-currentHost", "delete", "-g", &format!("com.apple.keyboard.modifiermapping.{}-{}-0", k.vid, k.pid)])
                .stderr(Stdio::null())
                .status();
        }
        let matching = format!(r#"{{"VendorID":{},"ProductID":{}}}"#, k.vid, k.pid);
        let set = |pairs: &[(u64, u64)]| {
            let items = pairs
                .iter()
                .map(|(s, d)| format!(r#"{{"HIDKeyboardModifierMappingSrc":{s},"HIDKeyboardModifierMappingDst":{d}}}"#))
                .collect::<Vec<_>>()
                .join(",");
            let ok = Command::new("/usr/bin/hidutil")
                .args(["property", "--matching", &matching, "--set", &format!(r#"{{"UserKeyMapping":[{items}]}}"#)])
                .stdout(Stdio::null())
                .stderr(Stdio::null())
                .status()
                .is_ok_and(|s| s.success());
            if !ok {
                crate::store::log(&format!("hidutil: falha ao aplicar as trocas em {}", k.id));
            }
        };
        // sem Monitoramento de Entrada, o macOS recusa em silêncio a lista inteira se houver
        // uma única letra, número ou símbolo: primeiro só as teclas livres, depois a completa
        let free: Vec<(u64, u64)> = list.iter().copied().filter(|(s, _)| !needs_permission(*s)).collect();
        set(&free);
        if free.len() != list.len() && input_monitoring() {
            set(&list);
        }
    }
}

// ---------- event tap: macro ed effetto reattivo ----------

/// Codice tasto macOS -> codice HID (pagina 7).
pub fn keycode_to_hid(code: i64) -> u32 {
    match code {
        0 => 0x04, 11 => 0x05, 8 => 0x06, 2 => 0x07, 14 => 0x08, 3 => 0x09, 5 => 0x0A, 4 => 0x0B, 34 => 0x0C,
        38 => 0x0D, 40 => 0x0E, 37 => 0x0F, 46 => 0x10, 45 => 0x11, 31 => 0x12, 35 => 0x13, 12 => 0x14, 15 => 0x15,
        1 => 0x16, 17 => 0x17, 32 => 0x18, 9 => 0x19, 13 => 0x1A, 7 => 0x1B, 16 => 0x1C, 6 => 0x1D,
        18 => 0x1E, 19 => 0x1F, 20 => 0x20, 21 => 0x21, 23 => 0x22, 22 => 0x23, 26 => 0x24, 28 => 0x25, 25 => 0x26,
        29 => 0x27, 36 => 0x28, 53 => 0x29, 51 => 0x2A, 48 => 0x2B, 49 => 0x2C, 27 => 0x2D, 24 => 0x2E, 33 => 0x2F,
        30 => 0x30, 42 => 0x31, 41 => 0x33, 39 => 0x34, 50 => 0x35, 43 => 0x36, 47 => 0x37, 44 => 0x38, 57 => 0x39,
        10 => 0x64, 59 => 0xE0, 56 => 0xE1, 58 => 0xE2, 55 => 0xE3, 62 => 0xE4, 60 => 0xE5, 61 => 0xE6, 54 => 0xE7,
        _ => 0,
    }
}

/// Nome del tasto per le macro ("a".."z", "0".."9").
fn hid_to_name(h: u32) -> Option<String> {
    match h {
        0x04..=0x1D => Some(((b'a' + (h - 0x04) as u8) as char).to_string()),
        0x1E..=0x26 => Some(((b'1' + (h - 0x1E) as u8) as char).to_string()),
        0x27 => Some("0".into()),
        _ => None,
    }
}

pub fn start_events(keys: Arc<KeyShared>, light: Arc<Shared>) {
    std::thread::Builder::new()
        .name("emberkeys-eventtap".into())
        .spawn(move || loop {
            let need_macros = keys.macros.read().iter().any(|m| m.enabled);
            let need_reactive = light.settings.read().reactive;
            let p = permissions();
            let can_active = p.accessibility;
            let can_listen = p.accessibility;
            if !(need_macros && can_active) && !(need_reactive && can_listen) {
                keys.permissions.write().listening = false;
                std::thread::sleep(Duration::from_secs(2));
                continue;
            }
            run_tap(keys.clone(), light.clone(), can_active);
            std::thread::sleep(Duration::from_secs(1));
        })
        .expect("thread event tap");
}

fn run_tap(keys: Arc<KeyShared>, light: Arc<Shared>, active: bool) {
    let k2 = keys.clone();
    let l2 = light.clone();
    let tap = CGEventTap::new(
        CGEventTapLocation::Session,
        CGEventTapPlacement::HeadInsertEventTap,
        if active { CGEventTapOptions::Default } else { CGEventTapOptions::ListenOnly },
        vec![CGEventType::KeyDown, CGEventType::FlagsChanged],
        move |_, ty, ev| {
            let pass = Some(ev.clone());
            if !matches!(ty, CGEventType::KeyDown | CGEventType::FlagsChanged) {
                return pass;
            }
            if ev.get_integer_value_field(EventField::KEYBOARD_EVENT_AUTOREPEAT) == 1 {
                return pass;
            }
            let code = ev.get_integer_value_field(EventField::KEYBOARD_EVENT_KEYCODE);
            let mut hid = keycode_to_hid(code);
            if hid == 0 {
                return pass;
            }
            // reattivo: risale al tasto fisico annullando la rimappatura della tastiera con LED
            if l2.settings.read().reactive {
                let physical = physical_hid(&k2, hid);
                l2.key_pressed(physical);
                if physical == 0x2C {
                    hid = 0x2C;
                }
            }
            if active && matches!(ty, CGEventType::KeyDown) {
                if let Some(name) = hid_to_name(hid) {
                    let f = ev.get_flags();
                    let m = find_macro(
                        &k2.macros.read(),
                        &name,
                        f.contains(CGEventFlags::CGEventFlagControl),
                        f.contains(CGEventFlags::CGEventFlagAlternate),
                        f.contains(CGEventFlags::CGEventFlagCommand),
                        f.contains(CGEventFlags::CGEventFlagShift),
                    );
                    if let Some(m) = m {
                        std::thread::spawn(move || run_macro(&m));
                        return None; // il tasto della combinazione non arriva all'app
                    }
                }
            }
            pass
        },
    );
    let Ok(tap) = tap else {
        crate::store::log(&format!("event tap NON creato (attivo={active})"));
        keys.permissions.write().listening = false;
        return;
    };
    crate::store::log(&format!("event tap creato (attivo={active})"));
    let Ok(src) = tap.mach_port.create_runloop_source(0) else { return };
    let rl = CFRunLoop::get_current();
    unsafe { rl.add_source(&src, kCFRunLoopCommonModes) };
    tap.enable();
    keys.permissions.write().listening = true;

    // controlla periodicamente se va riavviato (macro/reattivo cambiati o tap disattivato dal sistema)
    let want_active = active;
    loop {
        CFRunLoop::run_in_mode(unsafe { core_foundation::runloop::kCFRunLoopDefaultMode }, Duration::from_secs(2), false);
        tap.enable();
        let need_macros = keys.macros.read().iter().any(|m| m.enabled);
        let need_reactive = light.settings.read().reactive;
        let p = permissions();
        if (!need_macros && !need_reactive) || (p.accessibility != want_active && need_macros) {
            break;
        }
    }
    rl.remove_source(&src, unsafe { kCFRunLoopCommonModes });
    keys.permissions.write().listening = false;
}

/// Annulla le rimappature della prima tastiera con LED, per illuminare il tasto fisico giusto.
fn physical_hid(keys: &KeyShared, received: u32) -> u32 {
    let kbs = keys.keyboards.read();
    let Some(k) = kbs.iter().find(|k| k.lighting == "interno") else { return received };
    let cfg = keys.configs.read().get(&k.id).cloned().unwrap_or_default();
    for (s, d) in mapping(&cfg) {
        if d & 0xFFFF_FFFF_0000_0000 == KB && (d & 0xFFFF) as u32 == received {
            return (s & 0xFFFF) as u32;
        }
    }
    received
}

fn run_macro(m: &Macro) {
    match m.action {
        MacroAction::App => {
            let _ = Command::new("open").arg("-a").arg(&m.value).spawn();
        }
        MacroAction::Sito => {
            let _ = Command::new("open").arg(site_url(&m.value)).spawn();
        }
        MacroAction::Testo => {
            debug_assert!(is_text(m));
            // copia negli appunti e incolla con ⌘V
            if let Ok(mut c) = Command::new("pbcopy").stdin(Stdio::piped()).spawn() {
                use std::io::Write;
                if let Some(mut i) = c.stdin.take() {
                    let _ = i.write_all(m.value.as_bytes());
                }
                let _ = c.wait();
            }
            std::thread::sleep(Duration::from_millis(60));
            if let Ok(src) = CGEventSource::new(CGEventSourceStateID::HIDSystemState) {
                for down in [true, false] {
                    if let Ok(e) = CGEvent::new_keyboard_event(src.clone(), 9, down) {
                        e.set_flags(CGEventFlags::CGEventFlagCommand);
                        e.post(CGEventTapLocation::HID);
                    }
                }
            }
        }
    }
}
