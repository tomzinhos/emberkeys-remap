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
        if (s) { settings = s; selectedProfile = n; renderAll(); }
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
  $("#footText").textContent = "As luzes continuam ativas ao fechar a janela: o Emberkeys fica na barra de menus.";
  const ov = $("#kbOverlay");
  if (!connected) {
    ov.classList.remove("hidden");
    ov.replaceChildren(h("div", { class: "box" },
      h("div", { style: "color:var(--accent);display:grid;place-items:center" }, ic("keyboard", 34)),
      h("h3", {}, "Nenhum teclado com luzes conectado"),
      h("p", {}, "O Emberkeys controla diretamente o HyperX Alloy Origins 60. Para teclados RGB de outras marcas, abra o OpenRGB com o servidor SDK ativo."),
      h("p", {}, ...S.keyboards.map((k) => h("div", {}, `${k.name} · ${k.connection}`)))));
  } else ov.classList.add("hidden");
}
$("#enabled").addEventListener("change", (e) => update((s) => (s.enabled = e.target.checked)));

let keyEls = [];
function layoutKeyboard() {
  const wrap = $(".kb-wrap"), kb = $("#kb");
  const pad = 14, gap = 5;
  const W = wrap.clientWidth, H = wrap.clientHeight;
  const unit = Math.min((W - pad * 2) / 15, (H - pad * 2) / 5);
  const bw = unit * 15 + pad * 2, bh = unit * 5 + pad * 2;
  Object.assign(kb.style, { width: bw + "px", height: bh + "px", left: (W - bw) / 2 + "px", top: (H - bh) / 2 + "px" });
  if (!keyEls.length) {
    keyEls = LAYOUT.map(([id, lbl, sub]) => {
      const legend = (t, cls) => h("span", { class: cls, html: t.startsWith("i:") ? icon(t.slice(2), cls === "lbl" ? 14 : 10) : "" }, t.startsWith("i:") ? null : t);
      const el = h("div", { class: "key", "data-id": id },
        h("div", { class: "glow" }),
        h("div", { class: "cap" }, h("div", { class: "tint" }), legend(lbl, "lbl"), sub ? legend(sub, "sub") : null));
      kb.append(el);
      return el;
    });
  }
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
      c3.push(h("div", { class: "hint", style: "color:var(--warn)" }, "O Emberkeys precisa da permissão de Acessibilidade."),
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
function onboardBlock() {
  const busy = S.light.onboardBusy;
  const seg = h("div", { class: "seg", style: "width:150px" }, [1, 2, 3].map((p) =>
    h("button", { class: p === onboardProfile ? "on" : "", disabled: busy, title: "Perfil " + p,
      onclick: () => { onboardProfile = p; renderKeys(); } }, String(p))));
  const msg = busy ? "Salvando… não desconecte o teclado."
    : S.light.onboardMessage || "Salva as cores que você vê agora (efeitos animados são salvos parados). Elas continuam acesas mesmo com o Emberkeys fechado ou em outro computador.";
  return h("div", { class: "opt", style: "margin-top:6px" },
    h("div", { class: "txt" }, h("b", {}, "Salvar as luzes no teclado"),
      h("span", { style: S.light.onboardOk === false ? "color:var(--warn)" : "" }, msg)),
    seg,
    h("button", { class: "btn accent", disabled: busy, onclick: async () => {
        try {
          await invoke("save_to_keyboard", { profile: onboardProfile });
          S.light.onboardBusy = true;
        } catch (e) {
          S.light.onboardOk = false; S.light.onboardMessage = "Não foi possível salvar: " + e;
        }
        renderKeys();
      } }, ic(busy ? "hourglass" : "layers", 14), busy ? "Salvando…" : "Salvar no perfil " + onboardProfile));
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
        : "A troca de teclas já funciona. Macros e teclas que acendem precisam da permissão de Acessibilidade: clique no botão e ative o Emberkeys na lista."),
      ok ? null : h("div", {}, h("button", { class: "btn accent", onclick: () => invoke("open_privacy", { which: "accessibility" }) }, ic("external-link", 14), "Dar permissão de Acessibilidade"))));
  }
  const ext = S.keyboards.filter((k) => !k.builtIn);
  if (!ext.length) cards.push(h("div", { class: "empty" }, ic("cable", 34), "Conecte um teclado externo para configurar as teclas."));
  for (const k of ext) {
    const cfg = S.configs[k.id] || { macModifiers: false, macFunctionKeys: false, isoKeyOnRightControl: false, menuAsOption: false };
    cards.push(h("div", { class: "card" },
      h("h4", {}, ic("keyboard"), k.name, h("span", { class: "badge" }, k.connection),
        k.lighting ? h("span", { class: "badge ok" }, k.lighting === "interno" ? "luzes: driver Emberkeys" : "luzes: OpenRGB") : null),
      ...OPTIONS.map(([key, title, dMac, dWin]) => h("label", { class: "opt" },
        h("div", { class: "txt" }, h("b", {}, title), h("span", {}, mac ? dMac : dWin)),
        h("input", { type: "checkbox", class: "switch", checked: !!cfg[key], onchange: async (e) => {
            cfg[key] = e.target.checked; S.configs[k.id] = cfg;
            await invoke("set_keyboard_config", { id: k.id, config: cfg });
          } }))),
      k.lighting === "interno" ? onboardBlock() : null));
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
      h("div", { class: "txt" }, h("b", {}, "Usar o OpenRGB incluído no Emberkeys"),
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
    ? h("div", { class: "card" }, h("div", { class: "row" }, ic("triangle-alert"), h("span", { class: "grow" }, "Para as macros funcionarem, ative o Emberkeys em Privacidade e Segurança → Acessibilidade."),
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

// ---------- schede ----------
$("#tabs").addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  tab = b.dataset.tab;
  document.querySelectorAll("#tabs button").forEach((x) => x.classList.toggle("on", x === b));
  for (const t of ["light", "keys", "macro"]) $("#tab-" + t).classList.toggle("hidden", t !== tab);
  renderAll();
});

function renderAll() {
  renderLight();
  if (tab === "keys") renderKeys();
  if (tab === "macro") renderMacros();
  if (tab === "light") layoutKeyboard();
}

// stato dal motore (tastiere, permessi, OpenRGB) ogni secondo e mezzo
async function poll() {
  try {
    const n = await invoke("get_state");
    const changed = JSON.stringify([n.keyboards, n.light, n.permissions, n.profiles]) !==
      JSON.stringify([S.keyboards, S.light, S.permissions, S.profiles]);
    // l'interruttore nell'icona della barra dei menu può cambiare "enabled"
    const enabledChanged = n.settings.enabled !== settings.enabled;
    S = { ...n, macros: S.macros, configs: S.configs };
    if (enabledChanged) settings.enabled = n.settings.enabled;
    if (changed || enabledChanged) {
      renderHeader(); renderSidebar();
      if (tab === "keys") renderKeys();
      if (tab === "light") renderColumns();
    }
  } catch (_) {}
  setTimeout(poll, 1500);
}

(async function init() {
  hydrateIcons();
  S = await invoke("get_state");
  settings = S.settings;
  renderAll();
  previewLoop();
  setTimeout(poll, 1500);
})();
