//! Salvataggio su disco: impostazioni, profili, macro e configurazione dei tasti.
//! macOS: ~/Library/Application Support/Emberkeys Remap   Windows: %APPDATA%\Emberkeys Remap

use crate::model::{LightSettings, Rgb, LAYOUT};
use serde::{de::DeserializeOwned, Deserialize, Serialize};
use std::collections::{BTreeMap, HashMap};
use std::path::{Path, PathBuf};

pub fn dir() -> PathBuf {
    let base = dirs::config_dir().unwrap_or_else(|| PathBuf::from("."));
    let d = base.join("Emberkeys Remap");
    if !d.exists() {
        // primeira abertura: aproveita os ajustes do Emberkeys, sem mexer na pasta dele
        copy_settings(&base.join("Emberkeys"), &d);
    }
    let _ = std::fs::create_dir_all(&d);
    d
}

/// Copia só os arquivos de ajustes (.json) de uma pasta para outra.
fn copy_settings(old: &Path, new: &Path) {
    let Ok(files) = std::fs::read_dir(old) else { return };
    let _ = std::fs::create_dir_all(new);
    for f in files.flatten().map(|f| f.path()).filter(|f| f.is_file() && f.extension().is_some_and(|e| e == "json")) {
        if let Some(name) = f.file_name() {
            let _ = std::fs::copy(&f, new.join(name));
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn copia_os_ajustes_e_deixa_os_originais() {
        let base = std::env::temp_dir().join(new_id());
        let (old, new) = (base.join("Emberkeys"), base.join("Emberkeys Remap"));
        std::fs::create_dir_all(old.join("openrgb")).unwrap();
        std::fs::write(old.join("keyboards.json"), "{}").unwrap();
        std::fs::write(old.join("emberkeys.log"), "x").unwrap();
        copy_settings(&old, &new);
        assert!(old.join("keyboards.json").exists() && new.join("keyboards.json").exists());
        assert!(!new.join("emberkeys.log").exists() && !new.join("openrgb").exists());
        let _ = std::fs::remove_dir_all(&base);
    }
}

pub fn load<T: DeserializeOwned>(name: &str) -> Option<T> {
    let s = std::fs::read_to_string(dir().join(name)).ok()?;
    serde_json::from_str(&s).ok()
}

pub fn save<T: Serialize>(name: &str, v: &T) {
    if let Ok(s) = serde_json::to_string_pretty(v) {
        let tmp = dir().join(format!("{name}.tmp"));
        if std::fs::write(&tmp, s).is_ok() {
            let _ = std::fs::rename(tmp, dir().join(name));
        }
    }
}

/// Le versioni precedenti salvavano i colori "per tasto" con il numero del LED:
/// li converte nel nome del tasto.
pub fn migrate(mut s: LightSettings) -> LightSettings {
    let mut out: HashMap<String, Rgb> = HashMap::new();
    for (k, v) in s.per_key.drain() {
        if let Ok(led) = k.parse::<usize>() {
            if let Some(key) = LAYOUT.iter().find(|d| d.hyperx.contains(&led)) {
                out.insert(key.id.to_string(), v);
            }
        } else {
            out.insert(k, v);
        }
    }
    s.per_key = out;
    s
}

pub fn load_settings() -> LightSettings {
    load::<LightSettings>("current.json").map(migrate).unwrap_or_default()
}

pub fn load_profiles() -> BTreeMap<String, LightSettings> {
    if let Some(p) = load::<BTreeMap<String, LightSettings>>("profiles.json") {
        return p.into_iter().map(|(k, v)| (k, migrate(v))).collect();
    }
    let mut p = BTreeMap::new();
    let mut a = LightSettings::default();
    a.effect = crate::model::Effect::Onda;
    p.insert("Arcobaleno".into(), a);
    let mut t = LightSettings::default();
    t.effect = crate::model::Effect::Gradiente;
    t.color1 = Rgb::hex(0xFF3D00);
    t.color2 = Rgb::hex(0xC51DFF);
    p.insert("Tramonto".into(), t);
    let mut n = LightSettings::default();
    n.effect = crate::model::Effect::Respiro;
    n.color1 = Rgb::hex(0x2E5BFF);
    n.speed = 0.6;
    n.brightness = 0.5;
    p.insert("Notte".into(), n);
    save("profiles.json", &p);
    p
}

// ---------- macro ----------

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub enum MacroAction {
    Testo,
    App,
    Sito,
}

fn d_true() -> bool { true }
fn d_name() -> String { "Nova macro".into() }
fn d_key() -> String { "1".into() }
fn d_action() -> MacroAction { MacroAction::Testo }

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Macro {
    #[serde(default = "new_id")]
    pub id: String,
    #[serde(default = "d_name")]
    pub name: String,
    #[serde(default = "d_true")]
    pub control: bool,
    #[serde(default = "d_true")]
    pub option: bool,
    #[serde(default)]
    pub command: bool,
    #[serde(default)]
    pub shift: bool,
    /// tasto: "a".."z", "0".."9"
    #[serde(default = "d_key")]
    pub key: String,
    #[serde(default = "d_action")]
    pub action: MacroAction,
    #[serde(default)]
    pub value: String,
    #[serde(default = "d_true")]
    pub enabled: bool,
}

fn new_id() -> String {
    uuid::Uuid::new_v4().to_string()
}

pub fn load_macros() -> Vec<Macro> {
    load("macros.json").unwrap_or_default()
}

// ---------- configurazione dei tasti per ogni tastiera ----------

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct KeyboardConfig {
    /// Alt e Windows si scambiano, così ⌘ sta accanto allo spazio come sul Mac
    #[serde(default)]
    pub mac_modifiers: bool,
    /// FN+1…= diventano luminosità, Mission Control, Spotlight, musica e volume
    #[serde(default)]
    pub mac_function_keys: bool,
    /// Ctrl destro diventa il tasto < > delle tastiere europee
    #[serde(default)]
    pub iso_key_on_right_control: bool,
    /// il tasto Menu diventa Opzione destro (Alt Gr su Windows)
    #[serde(default)]
    pub menu_as_option: bool,
    /// trocas livres escolhidas pelo usuário, uma tecla por outra (só macOS)
    #[serde(default)]
    pub custom: Vec<CustomRemap>,
    /// trocas gravadas na memória do teclado: se existe, quem troca é o teclado e não o Mac
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub onboard: Option<Vec<CustomRemap>>,
    /// FN+números (brilho, música, volume…) também gravadas no teclado
    #[serde(default)]
    pub onboard_fn: bool,
}

/// Teclas F como no Mac: (código HID da tecla F, uso HID que ela passa a enviar).
pub const MAC_FUNCTION_KEYS: [(u64, u64); 11] = [
    (0x3A, 0xC_0000_0070),    // F1 brilho -
    (0x3B, 0xC_0000_006F),    // F2 brilho +
    (0x3C, 0xFF01_0000_0010), // F3 Mission Control
    (0x3D, 0xFF01_0000_0001), // F4 Spotlight
    (0x3E, 0xC_0000_00CF),    // F5 ditado
    (0x40, 0xC_0000_00B6),    // F7 música anterior
    (0x41, 0xC_0000_00CD),    // F8 tocar / pausar
    (0x42, 0xC_0000_00B5),    // F9 próxima música
    (0x43, 0xC_0000_00E2),    // F10 sem som
    (0x44, 0xC_0000_00EA),    // F11 volume -
    (0x45, 0xC_0000_00E9),    // F12 volume +
];

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
pub struct CustomRemap {
    /// código HID da tecla física (página 7)
    pub from: u64,
    /// uso HID completo (página << 32 | código) que ela passa a enviar
    pub to: u64,
}

/// chiave: "vid:pid" in esadecimale, es. "03f0:0c8e"
pub type KeyboardConfigs = BTreeMap<String, KeyboardConfig>;

pub fn load_keyboard_configs() -> KeyboardConfigs {
    if let Some(c) = load::<KeyboardConfigs>("keyboards.json") {
        return c;
    }
    // la HyperX era già configurata come il Mac (prima con Karabiner)
    let mut c = KeyboardConfigs::new();
    c.insert(
        "03f0:0c8e".into(),
        KeyboardConfig { mac_modifiers: true, mac_function_keys: true, iso_key_on_right_control: true, menu_as_option: true, custom: vec![], onboard: None, onboard_fn: false },
    );
    c
}

// ---------- impostazioni generali ----------

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct General {
    /// avvia l'OpenRGB incluso per le tastiere RGB di altre marche
    #[serde(default = "d_true")]
    pub openrgb_builtin: bool,
    /// macOS: servizio che riapplica i tasti Mac anche con Emberkeys chiusa
    #[serde(default)]
    pub keep_mac_keys: bool,
}

impl Default for General {
    fn default() -> Self {
        General { openrgb_builtin: true, keep_mac_keys: false }
    }
}

pub fn load_general() -> General {
    load("general.json").unwrap_or_default()
}

/// Registro diagnostico (Emberkeys.log nella cartella dei dati), utile per segnalare problemi.
pub fn log(msg: &str) {
    use std::io::Write;
    let p = dir().join("emberkeys.log");
    if std::fs::metadata(&p).map(|m| m.len() > 512 * 1024).unwrap_or(false) {
        let _ = std::fs::remove_file(&p);
    }
    if let Ok(mut f) = std::fs::OpenOptions::new().create(true).append(true).open(p) {
        let t = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0);
        let _ = writeln!(f, "[{t}] {msg}");
    }
}
