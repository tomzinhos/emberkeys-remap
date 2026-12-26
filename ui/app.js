// Emberkeys — interfaccia. Parla con il motore in Rust tramite i comandi di Tauri.
const invoke = (cmd, args) => window.__TAURI__.core.invoke(cmd, args);
const $ = (s, el = document) => el.querySelector(s);
const h = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") e.className = v;
    else if (k === "html") e.innerHTML = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (v === true) e.setAttribute(k, "");
    else if (v !== false && v != null) e.setAttribute(k, v);
  }
  for (const c of kids.flat()) if (c != null) e.append(c.nodeType ? c : document.createTextNode(c));
  return e;
};
const ic = (name, size = 16) => h("span", { class: "ic", html: icon(name, size) });
function hydrateIcons(root = document) {
  root.querySelectorAll("[data-icon]").forEach((e) => (e.innerHTML = icon(e.dataset.icon, 16)));
}

// ---------- dati ----------
const EFFECTS = [
  ["statico", "Cor fixa", "circle"], ["perTasto", "Tecla por tecla", "paintbrush"], ["onda", "Onda arco-íris", "waves"],
  ["spettro", "Espectro", "rainbow"], ["respiro", "Respiração", "wind"], ["gradiente", "Degradê", "contrast"],
  ["pulsazione", "Pulsação", "activity"], ["spento", "Desligado", "moon"],
];
const uses = {
  c1: ["statico", "respiro", "gradiente", "pulsazione"], c2: ["gradiente", "pulsazione"],
  speed: ["onda", "spettro", "respiro", "gradiente", "pulsazione"], dir: ["onda", "gradiente"],
};
const DIRS = [["destra", "arrow-right"], ["sinistra", "arrow-left"], ["giu", "arrow-down"], ["su", "arrow-up"], ["centro", "radio"]];
const DIR_PT = { destra: "Direita", sinistra: "Esquerda", giu: "Baixo", su: "Cima", centro: "Centro" };
const PERFIL_PT = { Arcobaleno: "Arco-íris", Tramonto: "Pôr do sol", Notte: "Noite" };
const SWATCHES = ["#FF2D2D", "#FF5A1F", "#FFB300", "#3DFF6E", "#00E5FF", "#2E5BFF", "#9B3DFF", "#FF3DB8", "#FFFFFF"];

// stessa disposizione di src-tauri/src/model.rs: [id, legenda, sotto-legenda, x, y, larghezza]
// legende che iniziano con "i:" sono icone Lucide
const LAYOUT = [
  ["Esc","Esc","",0,0,1],["1","1","i:sun-dim",1,0,1],["2","2","i:sun",2,0,1],["3","3","i:layout-grid",3,0,1],
  ["4","4","i:search",4,0,1],["5","5","i:mic",5,0,1],["6","6","",6,0,1],["7","7","i:skip-back",7,0,1],
  ["8","8","i:play",8,0,1],["9","9","i:skip-forward",9,0,1],["0","0","i:volume-x",10,0,1],["-","-","i:volume-1",11,0,1],
  ["=","=","i:volume-2",12,0,1],["Backspace","i:delete","",13,0,2],
  ["Tab","Tab","",0,1,1.5],["Q","Q","",1.5,1,1],["W","W","",2.5,1,1],["E","E","",3.5,1,1],["R","R","",4.5,1,1],
  ["T","T","",5.5,1,1],["Y","Y","",6.5,1,1],["U","U","",7.5,1,1],["I","I","",8.5,1,1],["O","O","",9.5,1,1],
  ["P","P","",10.5,1,1],["[","[","è",11.5,1,1],["]","]","+",12.5,1,1],["\\","\\","ù",13.5,1,1.5],
  ["Caps Lock","Caps","",0,2,1.75],["A","A","",1.75,2,1],["S","S","",2.75,2,1],["D","D","",3.75,2,1],["F","F","",4.75,2,1],
  ["G","G","",5.75,2,1],["H","H","",6.75,2,1],["J","J","",7.75,2,1],["K","K","",8.75,2,1],["L","L","",9.75,2,1],
  [";",";","ò",10.75,2,1],["'","'","à",11.75,2,1],["Enter","Enter","",12.75,2,2.25],
  ["Left Shift","Shift","",0,3,2.25],["Z","Z","",2.25,3,1],["X","X","",3.25,3,1],["C","C","",4.25,3,1],["V","V","",5.25,3,1],
  ["B","B","",6.25,3,1],["N","N","",7.25,3,1],["M","M","",8.25,3,1],[",",",","",9.25,3,1],[".",".","",10.25,3,1],
  ["/","/","-",11.25,3,1],["Right Shift","Shift","",12.25,3,2.75],
  ["Left Control","Ctrl","i:chevron-up",0,4,1.25],["Left Windows","Win","i:option",1.25,4,1.25],["Left Alt","Alt","i:command",2.5,4,1.25],
  ["Space","","",3.75,4,6.25],["Right Alt","Alt","i:command",10,4,1.25],["Right Fn","Fn","",11.25,4,1.25],
  ["Menu","Menu","i:option",12.5,4,1.25],["Right Control","Ctrl","i:chevron-left",13.75,4,1.25],
];

let S = null;              // istantanea dal motore
let settings = null;       // impostazioni luci (modificate qui e inviate al motore)
let tab = "light";
let brush = "#FF5A1F", eraser = false, selectedProfile = null;

const rgbToHex = (c) => "#" + [c.r, c.g, c.b].map((v) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, "0")).join("").toUpperCase();
const hexToRgb = (x) => { const n = parseInt(x.replace("#", ""), 16); return { r: ((n >> 16) & 255) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255 }; };

let pushTimer = null;
// render=false mentre si trascina un cursore o si usa la tavolozza: ridisegnare
// la colonna chiuderebbe il controllo che si sta usando
function update(mut, render = true) {
  mut(settings);
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => invoke("set_settings", { settings }), 25);
  if (render) renderLight();
}

// ---------- barra laterale ----------
function renderSidebar() {
  const fx = $("#effects");
  fx.replaceChildren(...EFFECTS.map(([id, title, icn]) =>
    h("button", { class: settings.effect === id ? "on" : "", onclick: () => update((s) => (s.effect = id)) }, ic(icn), title)));
  const pr = $("#profiles");
  pr.replaceChildren(...S.profiles.map((n) =>
    h("button", { class: selectedProfile === n ? "on" : "", onclick: async () => {
        const s = await invoke("load_profile", { name: n });
        if (s) { settings = s; selectedProfile = n; S = { ...S, ...(await invoke("get_state")) }; mouse = null; renderAll(); }
      } },
      h("span", { class: "row" }, ic("layers", 14), PERFIL_PT[n] || n),
      h("span", { class: "del", title: "Excluir perfil", onclick: async (e) => {
          e.stopPropagation();
          S.profiles = await invoke("delete_profile", { name: n }); renderSidebar();
        } }, ic("trash-2", 14)))));
}
$("#profileForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const n = $("#profileName").value.trim();
  if (!n) return;
  S.profiles = await invoke("save_profile", { name: n });
  selectedProfile = n; $("#profileName").value = ""; renderSidebar();
});

// ---------- scheda Illuminazione ----------
function lightingKeyboard() {
  return S.keyboards.find((k) => k.lighting === "interno") || S.keyboards.find((k) => k.lighting === "openrgb");
}
function renderHeader() {
  const lk = lightingKeyboard();
  const name = S.light.internalDevice || (S.light.openrgbKeyboards[0]) || (lk && lk.name) || "Nenhum teclado com luzes";
  $("#kbName").textContent = name;
  $("#kbMenuBtn").innerHTML = icon("keyboard", 16) + `<span>${S.keyboards.length}</span>`;
  const connected = !!S.light.internalDevice || S.light.openrgbKeyboards.length > 0;
  let dot = "bad", text = "Conecte um teclado com luzes compatível · macros e troca de teclas funcionam com todos";
  if (!settings.enabled) { dot = ""; text = "Luzes personalizadas desligadas · efeito de fábrica"; }
  else if (connected) { dot = "ok"; text = "Conectado · " + EFFECTS.find((e) => e[0] === settings.effect)[1]; }
  else if (lk) { dot = "warn"; text = "Teclado encontrado · conectando…"; }
  $("#statusDot").className = "dot " + dot;
  $("#statusText").textContent = text;
  $("#enabled").checked = settings.enabled;
  $("#footDot").className = "dot ok";
  $("#footText").textContent = "As luzes continuam ativas ao fechar a janela: o Emberkeys Remap fica na barra de menus.";
  const ov = $("#kbOverlay");
  if (!connected) {
    ov.classList.remove("hidden");
    ov.replaceChildren(h("div", { class: "box" },
      h("div", { style: "color:var(--accent);display:grid;place-items:center" }, ic("keyboard", 34)),
      h("h3", {}, "Nenhum teclado com luzes conectado"),
      h("p", {}, "O Emberkeys Remap controla diretamente o HyperX Alloy Origins 60. Para teclados RGB de outras marcas, abra o OpenRGB com o servidor SDK ativo."),
      h("p", {}, ...S.keyboards.map((k) => h("div", {}, `${k.name} · ${k.connection}`)))));
  } else ov.classList.add("hidden");
}
$("#enabled").addEventListener("change", (e) => update((s) => (s.enabled = e.target.checked)));

let keyEls = [];
// a troca escolhida para uma tecla do HyperX, para o desenho mostrar o que ela faz de verdade
function legendaTroca(id) {
  if (!S) return "";
  const k = S.keyboards.find((k) => k.lighting === "interno");
  const cfg = k ? S.configs[k.id] : Object.values(S.configs).find((c) => (c.custom || []).length);
  const t = ((cfg && cfg.custom) || []).find((c) => c.from === HID[id]);
  return (t && (DESTINO.get(t.to) || [])[2]) || "";
}
function layoutKeyboard() {
  const wrap = $(".kb-wrap"), kb = $("#kb");
  const pad = 14, gap = 5;
  const W = wrap.clientWidth, H = wrap.clientHeight;
  const unit = Math.min((W - pad * 2) / 15, (H - pad * 2) / 5);
  const bw = unit * 15 + pad * 2, bh = unit * 5 + pad * 2;
  Object.assign(kb.style, { width: bw + "px", height: bh + "px", left: (W - bw) / 2 + "px", top: (H - bh) / 2 + "px" });
  if (!keyEls.length) {
    keyEls = LAYOUT.map(([id]) => {
      const el = h("div", { class: "key", "data-id": id },
        h("div", { class: "glow" }),
        h("div", { class: "cap" }, h("div", { class: "tint" })));
      kb.append(el);
      return el;
    });
  }
  const legend = (t, cls) => h("span", { class: cls, html: t.startsWith("i:") ? icon(t.slice(2), cls === "lbl" ? 14 : 10) : "" }, t.startsWith("i:") ? null : t);
  LAYOUT.forEach(([id, lbl, sub], i) => {
    const troca = legendaTroca(id), el = keyEls[i];
    if (el.dataset.troca === troca) return;
    el.dataset.troca = troca;
    el.querySelectorAll(".lbl, .sub").forEach((s) => s.remove());
    el.querySelector(".cap").append(...(troca ? [legend(troca, "lbl")] : [legend(lbl, "lbl"), ...(sub ? [legend(sub, "sub")] : [])]));
  });
  LAYOUT.forEach(([, , , x, y, w], i) => Object.assign(keyEls[i].style, {
    left: pad + x * unit + gap / 2 + "px", top: pad + y * unit + gap / 2 + "px",
    width: w * unit - gap + "px", height: unit - gap + "px",
  }));
}
new ResizeObserver(layoutKeyboard).observe($(".kb-wrap"));

// colorare i tasti in modalità "Per tasto" (clic o trascinamento)
let painting = false;
function paintKey(el) {
  if (!el || settings.effect !== "perTasto") return;
  const id = el.dataset.id;
  update((s) => { if (eraser) delete s.perKey[id]; else s.perKey[id] = hexToRgb(brush); });
}
$("#kb").addEventListener("pointerdown", (e) => { painting = true; paintKey(e.target.closest(".key")); });
$("#kb").addEventListener("pointerover", (e) => { if (painting) paintKey(e.target.closest(".key")); });
window.addEventListener("pointerup", () => (painting = false));

async function previewLoop() {
  try {
    if (tab === "light" && !document.hidden) {
      const p = await invoke("get_preview");
      p.forEach((cols, i) => {
        const el = keyEls[i];
        if (!el) return;
        const css = cols.map(([r, g, b]) => `rgb(${r},${g},${b})`);
        const fill = css.length > 1 ? `linear-gradient(90deg, ${css.join(",")})` : css[0];
        el.children[0].style.background = fill;
        el.children[1].children[0].style.background = fill;
        const [r, g, b] = cols[0];
        const lum = (r * 0.3 + g * 0.59 + b * 0.11) / 255;
        const lbl = el.querySelector(".lbl");
        lbl.style.color = lum < 0.12 ? "rgba(255,255,255,.55)" : `rgb(${r + (255 - r) * 0.35},${g + (255 - g) * 0.35},${b + (255 - b) * 0.35})`;
        lbl.style.textShadow = `0 0 3px ${css[0]}`;
      });
    }
  } catch (_) {}
  setTimeout(previewLoop, 33);
}

function colorRow(title, key) {
  const v = rgbToHex(settings[key]);
  const hex = h("input", { class: "hex", value: v, onchange: (e) => {
      const t = e.target.value.trim().replace("#", "");
      if (/^[0-9a-fA-F]{6}$/.test(t)) update((s) => (s[key] = hexToRgb(t)));
    } });
  return h("div", { class: "colorrow" },
    h("div", { class: "row" }, h("span", { class: "grow" }, title), hex,
      h("input", { type: "color", value: v, oninput: (e) => {
          update((s) => (s[key] = hexToRgb(e.target.value)), false);
          hex.value = e.target.value.toUpperCase();
          renderHeader();
        } })),
    h("div", { class: "swatches", style: "margin-top:7px" },
      SWATCHES.map((c) => h("button", { class: "swatch", style: `background:${c}`, title: c, onclick: () => update((s) => (s[key] = hexToRgb(c))) }))));
}
function slider(title, key, min, max, step, lo, hi, showPct) {
  const pct = showPct ? h("span", { class: "hint" }, Math.round(settings[key] * 100) + "%") : null;
  return h("div", {},
    h("div", { class: "row" }, h("span", { class: "grow" }, title), pct),
    h("div", { class: "row", style: "margin-top:4px;color:var(--soft)" }, ic(lo, 13),
      h("input", { type: "range", min, max, step, value: settings[key], oninput: (e) => {
          update((s) => (s[key] = +e.target.value), false);
          if (pct) pct.textContent = Math.round(settings[key] * 100) + "%";
        } }), ic(hi, 13)));
}
function seg(options, value, onpick) {
  return h("div", { class: "seg" }, options.map(([v, label, icn]) =>
    h("button", { class: v === value ? "on" : "", title: label, onclick: () => onpick(v) }, icn ? ic(icn, 14) : label)));
}

function renderColumns() {
  const e = settings.effect;
  // colonna 1: colori / pennello
  const c1 = [h("h3", {}, e === "perTasto" ? "Pincel" : "Cores")];
  if (e === "perTasto") {
    c1.push(
      h("div", { class: "row" },
        h("input", { type: "color", value: brush, oninput: (ev) => { brush = ev.target.value; eraser = false; } }),
        h("button", { class: "btn small" + (eraser ? " toggled" : ""), onclick: () => { eraser = !eraser; renderColumns(); } }, ic("eraser", 14), "Borracha")),
      h("div", { class: "swatches" }, SWATCHES.map((c) => h("button", { class: "swatch", style: `background:${c}`, onclick: () => { brush = c; eraser = false; renderColumns(); } }))),
      h("div", { class: "row" },
        h("button", { class: "btn small", onclick: () => update((s) => LAYOUT.forEach(([id]) => (s.perKey[id] = hexToRgb(brush)))) }, "Pintar todas"),
        h("button", { class: "btn small", onclick: () => update((s) => (s.perKey = {})) }, "Apagar tudo")),
      h("div", { class: "hint" }, "Clique ou arraste sobre as teclas para pintá-las."));
  } else if (uses.c1.includes(e)) {
    c1.push(colorRow(uses.c2.includes(e) ? "Cor 1" : "Cor", "color1"));
    if (uses.c2.includes(e)) {
      c1.push(colorRow("Cor 2", "color2"));
      c1.push(h("div", {}, h("button", { class: "btn small", onclick: () => update((s) => ([s.color1, s.color2] = [s.color2, s.color1])) }, ic("arrow-left-right", 14), "Inverter cores")));
    }
  } else c1.push(h("div", { class: "hint" }, e === "spento" ? "Com este efeito, os LEDs ficam apagados." : "Este efeito usa todas as cores do arco-íris."));
  $("#col1").replaceChildren(...c1);

  // colonna 2: movimento + luminosità
  const c2 = [h("h3", {}, e === "perTasto" ? "Base" : "Movimento")];
  if (e === "perTasto") c2.push(colorRow("Teclas não pintadas", "perKeyBase"));
  else if (uses.speed.includes(e) || uses.dir.includes(e)) {
    if (uses.speed.includes(e)) c2.push(slider("Velocidade", "speed", 0.2, 3, 0.01, "turtle", "rabbit"));
    if (uses.dir.includes(e)) c2.push(h("div", { class: "row" }, h("span", { class: "grow" }, "Direção"),
      h("div", { style: "width:190px" }, seg(DIRS.map(([v, i]) => [v, DIR_PT[v], i]), settings.direction, (v) => update((s) => (s.direction = v))))));
    if (e === "gradiente") c2.push(h("label", { class: "row" },
      h("input", { type: "checkbox", checked: settings.animatedGradient, onchange: (ev) => update((s) => (s.animatedGradient = ev.target.checked)) }), "Degradê em movimento"));
  } else c2.push(h("div", { class: "hint" }, "Este efeito é fixo."));
  c2.push(slider("Brilho", "brightness", 0, 1, 0.01, "sun-dim", "sun", true));
  $("#col2").replaceChildren(...c2);

  // colonna 3: tasti premuti
  const c3 = [h("h3", {}, "Teclas pressionadas"),
    h("label", { class: "row" }, h("span", { class: "grow" }, "Iluminar as teclas que você aperta"),
      h("input", { type: "checkbox", class: "switch", checked: settings.reactive, onchange: (ev) => update((s) => (s.reactive = ev.target.checked)) }))];
  if (settings.reactive) {
    c3.push(seg([["tasto", "Tecla"], ["increspatura", "Ondulação"], ["riga", "Linha"]], settings.reactiveStyle, (v) => update((s) => (s.reactiveStyle = v))));
    c3.push(h("div", { class: "row" }, h("span", { class: "grow" }, "Cor"),
      h("button", { class: "btn small" + (settings.reactiveRainbow ? " toggled" : ""), onclick: () => update((s) => (s.reactiveRainbow = !s.reactiveRainbow)) }, ic("rainbow", 14), "Arco-íris"),
      h("input", { type: "color", value: rgbToHex(settings.reactiveColor), disabled: settings.reactiveRainbow, oninput: (ev) => update((s) => (s.reactiveColor = hexToRgb(ev.target.value)), false) })));
    c3.push(slider("Duração", "reactiveDuration", 0.2, 2.5, 0.01, "timer", "hourglass"));
    if (S.platform === "macos" && !S.permissions.accessibility) {
      c3.push(h("div", { class: "hint", style: "color:var(--warn)" }, "O Emberkeys Remap precisa da permissão de Acessibilidade."),
        h("div", {}, h("button", { class: "btn small", onclick: () => invoke("open_privacy", { which: "accessibility" }) }, ic("shield-check", 14), "Dar permissão")));
    }
  } else c3.push(h("div", { class: "hint" }, "As teclas acendem quando você as aperta, por cima do efeito escolhido."));
  $("#col3").replaceChildren(...c3);
  $("#kb").classList.toggle("paint", e === "perTasto");
}

function renderLight() {
  renderSidebar();
  renderHeader();
  renderColumns();
}

// menu delle tastiere collegate
$("#kbMenuBtn").addEventListener("click", (e) => {
  const m = $("#kbMenu");
  if (!m.classList.contains("hidden")) return m.classList.add("hidden");
  const r = e.currentTarget.getBoundingClientRect();
  m.style.left = r.left + "px"; m.style.top = r.bottom + 6 + "px";
  m.replaceChildren(h("div", { class: "title" }, "Teclados conectados"), ...S.keyboards.map((k) =>
    h("div", { class: "item" }, ic(k.lighting ? "lightbulb" : "keyboard", 15), h("span", { class: "grow" }, k.name),
      h("span", { class: "badge" + (k.lighting ? " ok" : "") }, k.lighting ? "luzes, teclas e macros" : "teclas e macros"),
      h("span", { class: "hint" }, k.connection))));
  m.classList.remove("hidden");
});
document.addEventListener("pointerdown", (e) => { if (!e.target.closest("#kbMenu,#kbMenuBtn")) $("#kbMenu").classList.add("hidden"); });

// ---------- scheda Tasti ----------
const OPTIONS = [
  ["macFunctionKeys", "Teclas F como no Mac", "FN+1…= viram brilho, Mission Control, Spotlight, ditado, música e volume.", "FN+F3…F12 viram visão de tarefas, busca, ditado, música e volume."],
  ["macModifiers", "Alt e Windows como ⌥ e ⌘", "Troca as teclas para o Command ficar ao lado do espaço, como no Mac.", "Troca as teclas Alt e Windows."],
  ["isoKeyOnRightControl", "Tecla < > no Ctrl direito", "Adiciona a tecla dos teclados europeus que falta no layout americano.", "Adiciona a tecla dos teclados europeus que falta no layout americano."],
  ["menuAsOption", "Menu como Option direito", "A tecla Menu vira ⌥, útil para @ # [ ] no layout italiano.", "A tecla Menu vira Alt Gr, útil para @ # [ ] no layout italiano."],
];
// salvataggio delle luci nella memoria interna della HyperX (3 profili)
let onboardProfile = 1;
async function gravarNoTeclado(k) {
  try {
    await invoke("save_to_keyboard", { profile: onboardProfile, id: k.id });
    S.light.onboardBusy = true;
  } catch (e) {
    S.light.onboardOk = false; S.light.onboardMessage = "Não foi possível gravar: " + e;
  }
  renderKeys();
}
function onboardBlock(k) {
  const busy = S.light.onboardBusy;
  const seg = h("div", { class: "seg", style: "width:150px" }, [1, 2, 3].map((p) =>
    h("button", { class: p === onboardProfile ? "on" : "", disabled: busy, title: "Perfil " + p,
      onclick: () => { onboardProfile = p; renderKeys(); } }, String(p))));
  const msg = busy ? "Gravando (até 15 segundos nas animações)… não desconecte o teclado."
    : S.light.onboardMessage || "Grava as trocas de teclas e o efeito que você vê agora, mesmo animado: o teclado repete sozinho, com o Emberkeys Remap fechado ou em outro computador. As teclas que acendem usam o efeito do próprio teclado (Tecla = Fade, Ondulação = Explosion, Linha = Flame). Substitui as macros, trocas e luzes que estiverem nesse perfil.";
  return h("div", { class: "opt", style: "margin-top:6px" },
    h("div", { class: "txt" }, h("b", {}, "Gravar luzes e trocas no teclado"),
      h("span", { style: S.light.onboardOk === false ? "color:var(--warn)" : "" }, msg)),
    seg,
    h("button", { class: "btn accent", disabled: busy, onclick: () => gravarNoTeclado(k) }, ic(busy ? "hourglass" : "layers", 14), busy ? "Salvando…" : "Gravar no perfil " + onboardProfile));
}

// ---------- trocar teclas (troca livre, uma tecla por outra) ----------
const HID = {
  Esc: 0x29, "1": 0x1E, "2": 0x1F, "3": 0x20, "4": 0x21, "5": 0x22, "6": 0x23, "7": 0x24, "8": 0x25, "9": 0x26, "0": 0x27, "-": 0x2D, "=": 0x2E, Backspace: 0x2A,
  Tab: 0x2B, Q: 0x14, W: 0x1A, E: 0x08, R: 0x15, T: 0x17, Y: 0x1C, U: 0x18, I: 0x0C, O: 0x12, P: 0x13, "[": 0x2F, "]": 0x30, "\\": 0x31,
  "Caps Lock": 0x39, A: 0x04, S: 0x16, D: 0x07, F: 0x09, G: 0x0A, H: 0x0B, J: 0x0D, K: 0x0E, L: 0x0F, ";": 0x33, "'": 0x34, Enter: 0x28,
  "Left Shift": 0xE1, Z: 0x1D, X: 0x1B, C: 0x06, V: 0x19, B: 0x05, N: 0x11, M: 0x10, ",": 0x36, ".": 0x37, "/": 0x38, "Right Shift": 0xE5,
  "Left Control": 0xE0, "Left Windows": 0xE3, "Left Alt": 0xE2, Space: 0x2C, "Right Alt": 0xE6, Menu: 0x65, "Right Control": 0xE4,
};
const NOME_TECLA = {
  "Left Shift": "Shift da esquerda", "Right Shift": "Shift da direita", "Left Control": "Ctrl da esquerda", "Right Control": "Ctrl da direita",
  "Left Windows": "Windows", "Left Alt": "Alt da esquerda", "Right Alt": "Alt da direita", Space: "Espaço",
};
const nomeTecla = (id) => NOME_TECLA[id] || id;
const KB_PAGE = 0x700000000, CONSUMER_PAGE = 0xC00000000, APPLE_PAGE = 0xFF0100000000;
// [uso HID, nome na lista, legenda curta na tecla]
const kbd = (code, nome, curto) => [KB_PAGE + code, nome, curto || nome];
const DESTINOS = [
  ["Setinhas e navegação", [kbd(0x52, "↑ Seta para cima", "↑"), kbd(0x51, "↓ Seta para baixo", "↓"), kbd(0x50, "← Seta para a esquerda", "←"), kbd(0x4F, "→ Seta para a direita", "→"),
    kbd(0x4C, "Delete (apaga à frente)", "Del"), kbd(0x4A, "Home"), kbd(0x4D, "End"), kbd(0x4B, "Page Up", "PgUp"), kbd(0x4E, "Page Down", "PgDn")]],
  ["Símbolos (o segundo sai com Shift)", [["/", "?"], [";", ":"], [",", "<"], [".", ">"], ["'", '"'], ["[", "{"], ["]", "}"], ["\\", "|"], ["-", "_"], ["=", "+"]]
    .map(([a, b]) => kbd(HID[a], a + "  e  " + b, a + " " + b))],
  ["Modificadoras", [kbd(0xE3, "⌘ Command", "⌘"), kbd(0xE2, "⌥ Option", "⌥"), kbd(0xE0, "⌃ Control", "⌃"), kbd(0xE1, "⇧ Shift", "⇧"), kbd(0xE7, "⌘ Command direito", "⌘"), kbd(0xE6, "⌥ Option direito", "⌥"),
    kbd(0x39, "Caps Lock", "Caps")]],
  ["Som, música e brilho", [[CONSUMER_PAGE + 0xE9, "Aumentar volume", "Vol+"], [CONSUMER_PAGE + 0xEA, "Diminuir volume", "Vol−"], [CONSUMER_PAGE + 0xE2, "Sem som", "Mudo"],
    [CONSUMER_PAGE + 0xCD, "Tocar / pausar", "Play"], [CONSUMER_PAGE + 0xB5, "Próxima música", "Próx"], [CONSUMER_PAGE + 0xB6, "Música anterior", "Ant"],
    [CONSUMER_PAGE + 0x6F, "Aumentar brilho da tela", "Bri+"], [CONSUMER_PAGE + 0x70, "Diminuir brilho da tela", "Bri−"]]],
  ["Mac", [[APPLE_PAGE + 0x10, "Mission Control", "MC"], [APPLE_PAGE + 0x01, "Spotlight", "Busca"]]],
  ["Teclas F", Array.from({ length: 12 }, (_, i) => kbd(0x3A + i, "F" + (i + 1)))],
  ["Outras", [kbd(0x29, "Esc"), kbd(0x2B, "Tab"), kbd(0x28, "Enter"), kbd(0x2A, "Backspace"), kbd(0x2C, "Espaço"), kbd(0x64, "Tecla < > (teclado europeu)", "< >")]],
  ["Letras e números", LAYOUT.map(([id]) => id).filter((id) => /^[A-Z0-9]$/.test(id)).map((id) => kbd(HID[id], id))],
];
const DESTINO = new Map(DESTINOS.flatMap(([, l]) => l).map((d) => [d[0], d]));
const SETINHAS = [["Right Shift", 0x52], ["Right Alt", 0x50], ["Menu", 0x51], ["Right Control", 0x4F]];
let teclaSel = null;
// letras, números e símbolos: o macOS só deixa trocar com Monitoramento de Entrada
const presaNoMac = (id) => { const c = HID[id]; return !S.permissions.inputMonitoring && ((c >= 0x04 && c <= 0x27) || (c >= 0x2D && c <= 0x38)); };

function remapCard(k, cfg) {
  const lista = cfg.custom || [];
  const gravadas = cfg.onboard || null, busy = S.light.onboardBusy;
  const chave = (l) => JSON.stringify(l.map((c) => [c.from, c.to]).sort((a, b) => a[0] - b[0]));
  const pendente = gravadas ? chave(gravadas) !== chave(lista) || !!cfg.onboardFn !== !!cfg.macFunctionKeys : lista.length > 0;
  const presa = (id) => !gravadas && presaNoMac(id);
  const troca = (id) => lista.find((c) => c.from === HID[id]);
  const salvar = async (nova) => {
    cfg.custom = nova; S.configs[k.id] = cfg;
    renderKeys();
    await invoke("set_keyboard_config", { id: k.id, config: cfg });
  };
  const definir = (pares) => salvar([...lista.filter((c) => !pares.some(([id]) => c.from === HID[id])),
    ...pares.filter(([, to]) => to).map(([id, to]) => ({ from: HID[id], to }))]);
  const teclas = LAYOUT.map(([id, lbl, , x, y, w]) => {
    const t = troca(id), semTroca = !HID[id];
    const legenda = t ? (DESTINO.get(t.to) || [0, "", "?"])[2] : lbl.startsWith("i:") ? ic(lbl.slice(2), 13) : lbl;
    return h("button", { class: "rkey" + (t ? " changed" : "") + (presa(id) ? " locked" : "") + (teclaSel === id ? " sel" : ""), disabled: semTroca,
      title: semTroca ? "O Mac não enxerga a tecla FN" : presa(id) ? nomeTecla(id) + ": o macOS não deixa trocar" : t ? nomeTecla(id) + " → " + (DESTINO.get(t.to) || [0, "?"])[1] : nomeTecla(id),
      style: `left:${x / 15 * 100}%;top:${y * 20}%;width:${w / 15 * 100}%`,
      onclick: () => { teclaSel = teclaSel === id ? null : id; renderKeys(); } }, h("span", {}, legenda));
  });
  const atual = teclaSel && troca(teclaSel);
  const editor = teclaSel && presa(teclaSel)
    ? h("div", { class: "row" }, h("b", {}, nomeTecla(teclaSel)),
        h("span", { class: "hint grow", style: "color:var(--warn)" }, (atual ? "Esta troca não está valendo. " : "")
          + "O macOS só deixa trocar letras, números e símbolos com a permissão Monitoramento de Entrada, que permite ao app ver o que você digita. As teclas claras são livres. Gravando no teclado, nada disso é preciso."),
        atual ? h("button", { class: "btn small", onclick: () => definir([[teclaSel, 0]]) }, ic("x", 13), "Tirar esta troca") : null)
    : teclaSel
    ? h("div", { class: "row" }, h("b", {}, nomeTecla(teclaSel)), h("span", { class: "hint" }, "vira"),
        h("select", { style: "min-width:240px", onchange: (e) => definir([[teclaSel, +e.target.value]]) },
          h("option", { value: 0, selected: !atual }, "Normal (sem troca)"),
          DESTINOS.map(([grupo, l]) => h("optgroup", { label: grupo }, l.map(([v, nome]) => h("option", { value: v, selected: !!atual && atual.to === v }, nome))))),
        atual ? h("button", { class: "btn small", onclick: () => definir([[teclaSel, 0]]) }, ic("x", 13), "Voltar ao normal") : null)
    : h("div", { class: "hint" }, "Clique numa tecla clara do desenho para escolher o que ela vira.");
  const ativas = LAYOUT.filter(([id]) => troca(id) && !presa(id)).length;
  const setinhasOn = SETINHAS.every(([id, c]) => (troca(id) || {}).to === KB_PAGE + c);
  return h("div", { class: "card" },
    h("h4", {}, ic("arrow-left-right"), "Trocar teclas", h("span", { class: "badge" }, k.name),
      ativas ? h("span", { class: "badge accent" }, ativas === 1 ? "1 troca" : ativas + " trocas") : null,
      lista.length > ativas ? h("span", { class: "badge", style: "color:var(--warn)" }, (lista.length - ativas) + " sem efeito") : null,
      gravadas && !pendente ? h("span", { class: "badge accent" }, "gravadas no teclado") : null,
      gravadas && pendente ? h("span", { class: "badge", style: "color:var(--warn)" }, "mudanças não gravadas") : null),
    h("div", { class: "rkb" }, teclas),
    editor,
    h("div", { class: "row" },
      h("button", { class: "btn small" + (setinhasOn ? " toggled" : ""), title: "Shift, Alt, Menu e Ctrl da direita viram ↑ ← ↓ →",
        onclick: () => definir(SETINHAS.map(([id, c]) => [id, setinhasOn ? 0 : KB_PAGE + c])) }, "Setinhas à direita"),
      lista.length ? h("button", { class: "btn small", onclick: () => { teclaSel = null; salvar([]); } }, ic("eraser", 13), "Desfazer todas") : null,
      pendente || busy ? h("button", { class: "btn small accent", disabled: busy, onclick: () => gravarNoTeclado(k) },
        ic(busy ? "hourglass" : "layers", 13), busy ? "Gravando…" : "Gravar no teclado") : null,
      h("span", { class: "hint grow", style: S.light.onboardOk === false ? "color:var(--warn)" : "" },
        busy ? "Gravando… não desconecte o teclado."
        : S.light.onboardOk === false ? S.light.onboardMessage
        : pendente ? "Grava as trocas e as cores no perfil " + onboardProfile + " do teclado, no lugar do que estiver lá. Valem em qualquer computador."
        : gravadas ? "Ficam no teclado: valem em qualquer computador, com o Emberkeys Remap fechado."
        : "As trocas têm prioridade sobre as opções prontas abaixo.")));
}

function renderKeys() {
  const mac = S.platform === "macos";
  const el = $("#tab-keys");
  const head = h("div", { class: "page-head" }, h("div", {}, h("h2", {}, "Teclas"),
    h("div", { class: "hint" }, "Troca de teclas para cada teclado, sem programas externos. As mudanças valem na hora.")));
  const cards = [];
  if (mac) {
    const ok = S.permissions.accessibility;
    cards.push(h("div", { class: "card" }, h("h4", {}, ic("shield-check"), "Permissão do macOS",
        h("span", { class: "badge" + (ok ? " ok" : "") }, ok ? "concedida" : "não concedida")),
      h("div", { class: "hint" }, ok
        ? "Acessibilidade concedida: macros e teclas que acendem estão ativas."
        : "A troca de teclas já funciona. Macros e teclas que acendem precisam da permissão de Acessibilidade: clique no botão e ative o Emberkeys Remap na lista."),
      ok ? null : h("div", {}, h("button", { class: "btn accent", onclick: () => invoke("open_privacy", { which: "accessibility" }) }, ic("external-link", 14), "Dar permissão de Acessibilidade"))));
    cards.push(h("div", { class: "card" },
      h("h4", {}, ic("keyboard"), "Teclas de Mac sempre ativas",
        h("span", { class: "badge" + (S.general.keepMacKeys ? " ok" : "") }, S.general.keepMacKeys ? "ativo" : "desligado")),
      h("label", { class: "opt" },
        h("div", { class: "txt" }, h("b", {}, "Manter as teclas de Mac com o Emberkeys Remap fechado"),
          h("span", {}, "O macOS reaplica teclas F, ⌘/⌥ e as outras trocas quando você conecta o teclado e ao iniciar. Nada fica rodando: o app abre por uns dois segundos só nesses momentos. O que está gravado no teclado não precisa disso, e as macros continuam precisando do app aberto.")),
        h("input", { type: "checkbox", class: "switch", checked: !!S.general.keepMacKeys, onchange: async (e) => {
            const on = e.target.checked;
            try { await invoke("set_keep_mac_keys", { enabled: on }); S.general.keepMacKeys = on; }
            catch (err) { e.target.checked = !on; alert("Não foi possível ativar: " + err); }
            renderKeys();
          } }))));
  }
  const ext = S.keyboards.filter((k) => !k.builtIn);
  if (!ext.length) cards.push(h("div", { class: "empty" }, ic("cable", 34), "Conecte um teclado externo para configurar as teclas."));
  for (const k of ext) {
    const cfg = S.configs[k.id] || { macModifiers: false, macFunctionKeys: false, isoKeyOnRightControl: false, menuAsOption: false };
    if (mac && k.lighting === "interno") cards.push(remapCard(k, cfg));
    cards.push(h("div", { class: "card" },
      h("h4", {}, ic("keyboard"), k.name, h("span", { class: "badge" }, k.connection),
        k.lighting ? h("span", { class: "badge ok" }, k.lighting === "interno" ? "luzes: driver Emberkeys Remap" : "luzes: OpenRGB") : null),
      ...OPTIONS.map(([key, title, dMac, dWin]) => h("label", { class: "opt" },
        h("div", { class: "txt" }, h("b", {}, title), h("span", {}, mac ? dMac : dWin)),
        h("input", { type: "checkbox", class: "switch", checked: !!cfg[key], onchange: async (e) => {
            cfg[key] = e.target.checked; S.configs[k.id] = cfg;
            await invoke("set_keyboard_config", { id: k.id, config: cfg });
            renderKeys();
          } }))),
      k.lighting === "interno" ? onboardBlock(k) : null));
  }
  const orgbText = !S.general.openrgbBuiltin && !S.light.openrgbRunning
    ? "Desligado. Ative se usar um teclado RGB de outra marca. O HyperX Alloy Origins 60 não precisa dele."
    : !S.light.openrgbRunning ? "Iniciando… na primeira vez leva alguns segundos."
    : S.light.openrgbKeyboards.length ? "Teclados controlados: " + S.light.openrgbKeyboards.join(", ")
    : "Funcionando: nenhum teclado RGB de outra marca encontrado.";
  cards.push(h("div", { class: "card" },
    h("h4", {}, ic("lightbulb"), "Luzes de outros teclados",
      h("span", { class: "badge" + (S.light.openrgbRunning ? " ok" : "") }, S.light.openrgbRunning ? (S.light.openrgbBundled ? "OpenRGB incluído ativo" : "OpenRGB externo conectado") : "inativo")),
    h("label", { class: "opt" },
      h("div", { class: "txt" }, h("b", {}, "Usar o OpenRGB incluído no Emberkeys Remap"),
        h("span", {}, "Controla centenas de teclados RGB de outras marcas, em segundo plano e sem instalar nada.")),
      h("input", { type: "checkbox", class: "switch", checked: S.general.openrgbBuiltin, onchange: async (e) => {
          S.general.openrgbBuiltin = e.target.checked;
          await invoke("set_openrgb_builtin", { enabled: e.target.checked });
          renderKeys();
        } })),
    h("div", { class: "hint" }, orgbText),
    h("div", { class: "hint" }, "O OpenRGB é um projeto de código aberto (GPL-2.0) de openrgb.org, incluído sem modificações.")));
  el.replaceChildren(head, h("div", { class: "cards" }, cards));
}

// ---------- scheda Macro ----------
const KEYS = "1234567890abcdefghijklmnopqrstuvwxyz".split("");
let macroTimer = null;
function saveMacros() { clearTimeout(macroTimer); macroTimer = setTimeout(() => invoke("set_macros", { macros: S.macros }), 300); }
function renderMacros() {
  const mac = S.platform === "macos";
  const mods = mac ? [["control", "Ctrl", "chevron-up"], ["option", "Option", "option"], ["command", "Command", "command"], ["shift", "Shift", "arrow-up"]]
                   : [["control", "Ctrl", "chevron-up"], ["option", "Alt", "option"], ["command", "Win", "command"], ["shift", "Shift", "arrow-up"]];
  const el = $("#tab-macro");
  const head = h("div", { class: "page-head" },
    h("div", {}, h("h2", {}, "Macros"), h("div", { class: "hint" }, "Combinações de teclas que escrevem um texto ou abrem um app ou site. Funcionam com qualquer teclado, mesmo com a janela fechada.")),
    h("button", { class: "btn accent", onclick: () => {
        const used = new Set(S.macros.filter((m) => m.control && m.option && !m.command && !m.shift).map((m) => m.key));
        S.macros.push({ id: crypto.randomUUID(), name: "Nova macro", control: true, option: true, command: false, shift: false,
          key: KEYS.find((k) => !used.has(k)) || "1", action: "testo", value: "", enabled: true });
        saveMacros(); renderMacros();
      } }, ic("plus", 14), "Nova macro"));
  const warn = mac && !S.permissions.accessibility && S.macros.length
    ? h("div", { class: "card" }, h("div", { class: "row" }, ic("triangle-alert"), h("span", { class: "grow" }, "Para as macros funcionarem, ative o Emberkeys Remap em Privacidade e Segurança → Acessibilidade."),
        h("button", { class: "btn small", onclick: () => invoke("open_privacy", { which: "accessibility" }) }, "Abrir ajustes")))
    : null;
  if (!S.macros.length) {
    el.replaceChildren(head, h("div", { class: "empty" }, ic("command", 40), h("div", {}, "Nenhuma macro. Clique em “Nova macro” para criar uma."),
      h("div", { class: "hint" }, "Dica: use Ctrl + " + (mac ? "Option" : "Alt") + " mais um número, para não conflitar com outros atalhos.")));
    return;
  }
  const combo = (m) => m.control + m.option + m.command + m.shift + m.key;
  const rows = S.macros.map((m) => {
    const dup = S.macros.filter((x) => x.enabled && combo(x) === combo(m)).length > 1;
    const set = (k, v, rerender = true) => { m[k] = v; saveMacros(); if (rerender) renderMacros(); };
    const placeholder = { testo: "ex.: seu e-mail, uma assinatura, um trecho de código…", app: mac ? "ex.: Safari" : "ex.: notepad.exe", sito: "ex.: youtube.com" }[m.action];
    return h("div", { class: "card", style: m.enabled ? "" : "opacity:.55" },
      h("div", { class: "row" },
        h("input", { type: "checkbox", class: "switch", checked: m.enabled, onchange: (e) => set("enabled", e.target.checked) }),
        h("input", { value: m.name, style: "width:220px", oninput: (e) => set("name", e.target.value, false) }),
        h("span", { class: "grow" }),
        h("span", { class: "badge accent", style: "display:inline-flex;gap:3px;align-items:center;font-size:13px" },
          ...mods.filter(([k]) => m[k]).map(([, , i]) => ic(i, 13)), m.key.toUpperCase()),
        h("button", { class: "icon-btn", title: "Excluir", onclick: () => { S.macros = S.macros.filter((x) => x !== m); saveMacros(); renderMacros(); } }, ic("trash-2", 14))),
      h("div", { class: "row" }, h("span", { class: "label" }, "Combinação"),
        ...mods.map(([k, label, i]) => h("button", { class: "btn small" + (m[k] ? " toggled" : ""), onclick: () => set(k, !m[k]) }, ic(i, 13), label)),
        ic("plus", 13),
        h("select", { onchange: (e) => set("key", e.target.value) }, KEYS.map((k) => h("option", { value: k, selected: k === m.key }, k.toUpperCase()))),
        dup ? h("span", { class: "hint", style: "color:var(--warn);display:inline-flex;gap:4px;align-items:center" }, ic("triangle-alert", 13), "Combinação já usada") : null),
      h("div", { class: "row" }, h("span", { class: "label" }, "Ação"),
        h("div", { style: "width:340px" }, seg([["testo", "Escrever texto"], ["app", "Abrir app"], ["sito", "Abrir site"]], m.action, (v) => set("action", v)))),
      h("div", { class: "row" }, h("span", { class: "label" }, { testo: "Texto", app: "App", sito: "Endereço" }[m.action]),
        h("input", { class: "grow", value: m.value, placeholder, oninput: (e) => set("value", e.target.value, false) })),
      m.action === "testo" ? h("div", { class: "hint" }, "O texto é colado onde está o cursor (passa pela área de transferência).") : null);
  });
  el.replaceChildren(head, ...(warn ? [warn] : []), h("div", { class: "cards" }, rows));
}

// ---------- scheda Mouse ----------
const MOUSE_EFFECTS = [["fisso", "Fixa", "circle"], ["respiro", "Respiração", "wind"], ["cambioColore", "Arco-íris", "rainbow"], ["spento", "Desligado", "moon"]];
const LEVELS = [[1, "Baixo"], [2, "Médio"], [3, "Alto"]];
const SPEEDS = [[1, "Lenta"], [2, "Média"], [3, "Rápida"]];
let mouse = null; // scelta fatta qui; null = quella salvata, o quello che il mouse mostra già

function mouseSettings() {
  return mouse || S.mouseSettings || S.mouse.shown || { linked: false, linkColor: "primo", effect: "fisso", color: hexToRgb("#FF5A1F"), level: 3, speed: 2 };
}
function setMouse(change, render = true) {
  mouse = { ...mouseSettings(), ...change };
  S.mouseSettings = mouse;
  invoke("set_mouse", { settings: mouse });
  if (render) renderMouse();
}
// modello 3D (assets/mouse/model.py): sopra il mouse a luci spente, la sola luce colorata dal vivo
function mouseArt(l) {
  const on = !!l && l.effect !== "spento";
  const cls = on && l.effect === "cambioColore" ? " cycle" : on && l.effect === "respiro" ? " breathe" : "";
  const alpha = on ? [0, 0.45, 0.7, 1][l.level] : 0;
  const dur = l ? [0, 5, 3, 1.6][l.speed] : 3;
  return `<div class="model" role="img" aria-label="Prévia das luzes do mouse"><img src="img/mouse-base.webp" alt="" draggable="false">
    <div class="lit" style="opacity:${alpha}"><div class="led${cls}" style="background-color:${on ? rgbToHex(l.color) : "#000"};animation-duration:${dur}s"></div></div></div>`;
}
function renderMouse() {
  const el = $("#tab-mouse"), m = S.mouse, cfg = mouseSettings();
  const head = h("div", { class: "page-head" }, h("div", {}, h("h2", {}, m.connected ? m.name : "Mouse"),
    h("div", { class: "status" }, h("i", { class: "dot " + (m.error ? "bad" : !m.connected ? "" : m.busy ? "warn" : "ok") }),
      h("span", {}, m.error ? "Erro: " + m.error : !m.connected ? "Não conectado" : m.busy ? "Gravando no mouse…" : "Conectado · luzes gravadas no mouse"))));
  if (!m.connected) {
    el.replaceChildren(head, h("div", { class: "empty" }, ic("mouse", 40),
      h("div", {}, m.error ? "O mouse está conectado, mas não é possível alterá-lo." : "Conecte um Trust GXT 164 Sikanda por USB."),
      h("div", { class: "hint" }, "Por enquanto, é o único mouse compatível. Mouses HyperX ainda não funcionam aqui.")));
    return;
  }
  // collegato alla tastiera: si mostra quello che il mouse riceve davvero
  const shown = cfg.linked ? m.shown || cfg : cfg;
  const art = h("div", { class: "mouse-art", html: mouseArt(shown) });
  const link = h("div", { class: "card" },
    h("h4", {}, ic("link"), "Acompanhar o teclado", h("span", { class: "badge" + (cfg.linked ? " ok" : "") }, cfg.linked ? "ativo" : "desligado")),
    h("label", { class: "opt" },
      h("div", { class: "txt" }, h("b", {}, "O mouse segue as cores e o efeito do teclado"),
        h("span", {}, linkText(cfg.linked))),
      h("input", { type: "checkbox", class: "switch", checked: cfg.linked, onchange: (e) =>
        // scollegando, il mouse tiene le luci che ha in quel momento
        setMouse(e.target.checked ? { linked: true } : { ...(m.shown || {}), linked: false }) })));
  if (cfg.linked && settings.enabled && (settings.effect === "gradiente" || settings.effect === "pulsazione")) {
    const mid = { r: (settings.color1.r + settings.color2.r) / 2, g: (settings.color1.g + settings.color2.g) / 2, b: (settings.color1.b + settings.color2.b) / 2 };
    link.append(h("div", { class: "row" }, h("span", { class: "label" }, "Cor do mouse"),
      h("div", { class: "seg", style: "width:420px" }, [["primo", "Cor 1", settings.color1], ["secondo", "Cor 2", settings.color2], ["intermedio", "Intermediária", mid]].map(([v, t, c]) =>
        h("button", { class: v === (cfg.linkColor || "primo") ? "on" : "", onclick: () => setMouse({ linkColor: v }) },
          h("span", { class: "row", style: "gap:7px" }, h("i", { class: "pick", style: `background:${rgbToHex(c)}` }), t))))));
  }
  const cards = [link];
  if (!cfg.linked) {
    const animated = cfg.effect === "respiro" || cfg.effect === "cambioColore";
    const rows = [h("h4", {}, ic("lightbulb"), "Luzes"),
      h("div", { class: "row" }, h("span", { class: "label" }, "Efeito"),
        h("div", { class: "seg grow" }, MOUSE_EFFECTS.map(([v, t, i]) =>
          h("button", { class: v === cfg.effect ? "on" : "", onclick: () => setMouse({ effect: v }) }, h("span", { class: "row", style: "gap:6px" }, ic(i, 14), t)))))];
    if (cfg.effect === "fisso" || cfg.effect === "respiro") {
      const v = rgbToHex(cfg.color);
      rows.push(h("div", { class: "row" }, h("span", { class: "label" }, "Cor"),
        h("div", { class: "swatches grow" }, SWATCHES.map((c) => h("button", { class: "swatch", style: `background:${c}`, title: c, "aria-label": "Cor " + c, onclick: () => setMouse({ color: hexToRgb(c) }) }))),
        h("input", { class: "hex", value: v, "aria-label": "Cor em hexadecimal", onchange: (e) => {
            const t = e.target.value.trim().replace("#", "");
            if (/^[0-9a-fA-F]{6}$/.test(t)) setMouse({ color: hexToRgb(t) });
          } }),
        // mentre si trascina cambia solo l'anteprima; nel mouse si scrive alla fine
        h("input", { type: "color", value: v, "aria-label": "Escolher cor",
          oninput: (e) => { art.innerHTML = mouseArt({ ...cfg, color: hexToRgb(e.target.value) }); },
          onchange: (e) => setMouse({ color: hexToRgb(e.target.value) }) })));
    }
    if (cfg.effect === "cambioColore") rows.push(h("div", { class: "hint" }, "Todas as cores, uma depois da outra: quem decide é o mouse, e não dá para escolher."));
    if (cfg.effect !== "spento") rows.push(h("div", { class: "row" }, h("span", { class: "label" }, "Brilho"),
      h("div", { style: "width:300px" }, seg(LEVELS, cfg.level, (v) => setMouse({ level: v })))));
    if (animated) rows.push(h("div", { class: "row" }, h("span", { class: "label" }, "Velocidade"),
      h("div", { style: "width:300px" }, seg(SPEEDS, cfg.speed, (v) => setMouse({ speed: v })))));
    cards.push(h("div", { class: "card" }, rows));
  }
  if (m.buttons.length) cards.push(mouseButtons());
  el.replaceChildren(head, art, h("div", { class: "cards" }, cards),
    h("footer", { class: "foot" }, h("i", { class: "dot ok" }), h("span", {}, "Luzes e botões ficam no mouse, mesmo com o Emberkeys Remap fechado.")));
}
// tasti laterali, DPI e clic della rotella: il mouse esegue le azioni da solo
const MOUSE_KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "DPI +", "DPI −", "Rodinha"];
const TRACKPAD = ["schermataPrec", "schermataSucc", "missionControl", "expose", "indietro", "avanti", "scrivania", "cerca"];
let mouseActions = [], buttonsMsg = "";
async function setButtons(list) {
  buttonsMsg = "";
  try {
    await invoke("set_mouse_buttons", { buttons: list });
    for (const [i, id] of list) S.mouse.buttons[i] = id;
    S.mouse.buttonsPending = list.length; S.mouse.buttonsError = null;
  } catch (e) { buttonsMsg = String(e); }
  renderMouse();
}
function mouseButtons() {
  const m = S.mouse, busy = m.buttonsPending > 0;
  const groups = [...new Set(mouseActions.map((a) => a.group))];
  const row = (name, i) => {
    const now = m.buttons[i];
    const sel = h("select", { class: "grow", "aria-label": "Ação do botão " + name, disabled: busy, onchange: (e) => { const v = e.target.value; e.target.blur(); setButtons([[i, v]]); } },
      now ? null : h("option", { value: "", selected: true, disabled: true }, "Outra (definida fora do Emberkeys Remap)"),
      groups.map((g) => {
        const opts = mouseActions.filter((a) => a.group === g && !(i === 10 && a.id === "clicCentrale")).map((a) =>
          h("option", { value: a.id, selected: a.id === now, disabled: !a.available },
            (a.id === "fabbrica" ? (i < 8 ? "Número " + name : i === 10 ? "Clique do meio" : name) + " (original)" : a.name) + (a.available ? "" : " (desativada no macOS)")));
        return g ? h("optgroup", { label: g }, opts) : opts;
      }).flat());
    return h("div", { class: "mkey" }, h("span", { class: "cap" }, name), sel);
  };
  const err = buttonsMsg || m.buttonsError;
  return h("div", { class: "card" },
    h("h4", {}, ic("mouse"), "Botões", busy ? h("span", { class: "badge" }, "gravando no mouse…") : null),
    h("div", { class: "row" }, h("div", { class: "hint grow" }, "O mouse faz as ações sozinho: funcionam com o Emberkeys Remap fechado e sem permissões."),
      h("button", { class: "btn accent", disabled: busy, onclick: () => setButtons(TRACKPAD.map((id, i) => [i, id]).filter(([, id]) => mouseActions.find((a) => a.id === id)?.available)) }, ic("layout-grid", 14), "Gestos do trackpad"),
      h("button", { class: "btn", disabled: busy, onclick: () => setButtons(MOUSE_KEYS.map((_, i) => [i, "fabbrica"])) }, ic("refresh-cw", 14), "Originais")),
    err ? h("div", { class: "hint", style: "color:var(--warn)" }, err) : null,
    h("div", { class: "mkeys" }, MOUSE_KEYS.map(row)));
}
function linkText(on) {
  if (!on) return "Você muda o teclado e o mouse acompanha sozinho.";
  if (!settings.enabled) return "As luzes personalizadas do teclado estão desligadas: o mouse fica como está.";
  return {
    statico: "A mesma cor do teclado.",
    perTasto: "A cor mais usada entre as teclas que você pintou.",
    gradiente: settings.animatedGradient ? "O mouse mostra uma cor por vez: respira com a que você escolher abaixo." : "O mouse mostra uma cor por vez: escolha qual abaixo.",
    respiro: "Mesma cor e mesmo efeito. O ritmo é o do mouse: parecido, não idêntico.",
    pulsazione: "O mouse mostra uma cor por vez: respira com a que você escolher abaixo.",
    onda: "Arco-íris do mouse. O ritmo é o dele, não o do teclado.",
    spettro: "Arco-íris do mouse. O ritmo é o dele, não o do teclado.",
    spento: "Desligado, como o teclado.",
  }[settings.effect];
}

// ---------- schede ----------
$("#tabs").addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  tab = b.dataset.tab;
  document.querySelectorAll("#tabs button").forEach((x) => x.classList.toggle("on", x === b));
  for (const t of ["light", "keys", "macro", "mouse"]) $("#tab-" + t).classList.toggle("hidden", t !== tab);
  renderAll();
});

function renderAll() {
  renderLight();
  if (tab === "keys") renderKeys();
  if (tab === "macro") renderMacros();
  if (tab === "mouse") renderMouse();
  if (tab === "light") layoutKeyboard();
}

// stato dal motore (tastiere, permessi, OpenRGB) ogni secondo e mezzo
async function poll() {
  try {
    const n = await invoke("get_state");
    // trocas já gravadas na memória do teclado (o resto da configuração quem manda é a tela)
    const gravadas = (c) => Object.entries(c).map(([id, k]) => [id, k.onboard || null, !!k.onboardFn]);
    const changed = JSON.stringify([n.keyboards, n.light, n.permissions, n.profiles, gravadas(n.configs)]) !==
      JSON.stringify([S.keyboards, S.light, S.permissions, S.profiles, gravadas(S.configs)]);
    for (const [id, k] of Object.entries(n.configs)) S.configs[id] = { ...(S.configs[id] || k), onboard: k.onboard, onboardFn: k.onboardFn };
    // l'interruttore nell'icona della barra dei menu può cambiare "enabled"
    const enabledChanged = n.settings.enabled !== settings.enabled;
    const mouseChanged = JSON.stringify(n.mouse) !== JSON.stringify(S.mouse);
    S = { ...n, macros: S.macros, configs: S.configs };
    // non ridisegnare mentre si usa la tavolozza o il campo del colore
    if (mouseChanged && tab === "mouse" && !$("#tab-mouse").querySelector("input:not([type=checkbox]):focus, select:focus")) renderMouse();
    if (enabledChanged) settings.enabled = n.settings.enabled;
    if (changed || enabledChanged) {
      renderHeader(); renderSidebar();
      if (tab === "keys") renderKeys();
      if (tab === "light") { renderColumns(); layoutKeyboard(); }
    }
  } catch (_) {}
  setTimeout(poll, 1500);
}

(async function init() {
  hydrateIcons();
  S = await invoke("get_state");
  mouseActions = await invoke("get_mouse_actions");
  settings = S.settings;
  renderAll();
  previewLoop();
  setTimeout(poll, 1500);
})();
