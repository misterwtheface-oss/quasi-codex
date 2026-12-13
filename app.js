/* app.js — Quasimorph Codex UI. Planner (home, PLN-1..6) + indexes (IDX-1..8); cards and pickers open in one
   overlay stack (fixed frame, scroll kept, Back closes one layer: UI-3). Data: window.QM (data/data.js), math:
   window.QMCalc (calc.js). The app shows and computes; game rules live in the extract (PRD P2). */
(function () {
  "use strict";
  const QM = window.QM, C = window.QMCalc, IDX = C.IDX, M = QM.mechanics, L = M.labels;
  const FEATURES = { appendix: false, triggers: false };   // A-feature-toggle: release-2 views stay hidden
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const num = (v, d = 2) => {
    if (v === null || v === undefined || Number.isNaN(v)) return "—";
    const r = Math.round(v * 10 ** d) / 10 ** d;
    return r.toLocaleString("en-US", { maximumFractionDigits: d });
  };
  const pct = (v, d = 1) => (v === null || v === undefined ? "—" : num(v * 100, d) + "%");
  const sgn = (v, f = num) => (v > 0 ? "+" : "") + f(v);
  const img = (src, cls = "ico", alt = "") => (src ? `<img class="${cls}" src="${esc(src)}" alt="${esc(alt)}" loading="lazy">` : `<span class="${cls}"></span>`);
  const ti = (tag) => img(QM.ticons[tag], "ti");
  const bar = (v, max) => `<div class="bar"><i style="width:${(max > 0 ? 100 * Math.max(0, v) / max : 0).toFixed(1)}%"></i></div>`;
  const nm = (o) => (o && (o.n || o.name)) || (o && (o.id || o.Id)) || "—";
  const GRADES = ["Basic", "Advanced", "Master", "Legend"];
  const RES = C.RESISTS;
  const dmgName = (t) => (QM.damagetypes[t] && QM.damagetypes[t].n) || t;
  const wClass = (c) => (L["weapon.class."] || {})[c] || c;
  const wSub = (c) => (L["weapon.subclass."] || {})[c] || c;
  const slotTypeName = (t) => (L["woundslot.type."] || {})[t] || t;
  const natureName = (t) => (L["woundslot.nature.long"] || {})[t] || t;

  /* ---------------------------------------------------------------- game UI pieces + font (stamped paths) */
  const root = document.documentElement;
  for (const [k, v] of Object.entries(QM.ui)) root.style.setProperty(`--ui-${k}`, `url("${v}")`);
  for (const [w, src] of [["400", QM.fonts.regular], ["700", QM.fonts.bold]]) {
    if (!src) continue;
    const f = new FontFace("Noto Sans", `url("${src}") format("woff2")`, { weight: w, display: "swap" });
    f.load().then((ff) => document.fonts.add(ff)).catch(() => {});
  }

  /* ---------------------------------------------------------------- build state (localStorage + share link) */
  const KEY = "qmc.build", SAVES = "qmc.saves";
  const named = (rows) => rows.filter((r) => r.n).sort((a, b) => a.n.localeCompare(b.n));
  const UNITS = named(QM.units);
  const fresh = () => ({
    merc: M.global.StartMercenaries[0], cls: M.global.StartClasses[0], rank: 0, grades: [1, 1, 1, 1, 1, 1],
    diff: M.difficulty[0].id, move: "Normal", augs: [], implants: {}, sockets: {}, bag: 0, vestLoad: 0,
    gear: { primary: null, secondary: null, third: null, helmet: null, armor: null, leggings: null, boots: null, backpack: null, vest: null },
    target: { unit: (UNITS.find((u) => u.id === "warden") || UNITS[0]).id, body: null, dist: 3 },
  });
  const normal = (b) => {
    const f = fresh(), o = Object.assign(f, b || {});
    o.gear = Object.assign(fresh().gear, (b && b.gear) || {});
    o.target = Object.assign(fresh().target, (b && b.target) || {});
    if (!IDX.mercs[o.merc]) o.merc = f.merc;
    if (!IDX.classes[o.cls]) o.cls = f.cls;
    const u = IDX.units[o.target.unit] || IDX.units[fresh().target.unit];
    o.target.unit = u.id;
    if (u.BodyTypes.indexOf(o.target.body) < 0) o.target.body = u.BodyTypes[0];
    return o;
  };
  let build;
  try { build = normal(JSON.parse(localStorage.getItem(KEY) || "null")); } catch (e) { build = normal(null); }
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(build)); } catch (e) {} };
  const saves = () => { try { return JSON.parse(localStorage.getItem(SAVES) || "{}"); } catch (e) { return {}; } };
  const encode = (b) => btoa(unescape(encodeURIComponent(JSON.stringify(b)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const decode = (s) => JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g, "+").replace(/_/g, "/")))));
  function toast(msg) {
    const t = document.createElement("div");
    t.className = "toast"; t.textContent = msg; document.body.appendChild(t);
    setTimeout(() => t.remove(), 1800);
  }

  /* ---------------------------------------------------------------- overlay stack with layer-aware Back */
  const ovRoot = $("#overlay-root");
  const stack = [];          // [{title, render: () => html, bind?: (el) => void}]
  function openOv(layer, url) {
    stack.push(layer);
    history.pushState({ ov: stack.length }, "", url || location.hash || "#/");
    drawOv();
  }
  function closeOv() { if (stack.length) history.back(); }
  function closeAll() { const n = stack.length; if (n) history.go(-n); }
  let routed = null;
  addEventListener("popstate", () => {
    if (stack.length && (history.state || {}).ov !== stack.length) {
      while (stack.length > ((history.state || {}).ov || 0)) stack.pop();
      drawOv();
      if (!stack.length) render(true);
      return;
    }
    if (!stack.length) route();
  });
  function drawOv(keepScroll) {
    if (!stack.length) {
      ovRoot.classList.add("hidden"); ovRoot.innerHTML = ""; ovRoot.setAttribute("aria-hidden", "true");
      document.body.style.overflow = "";
      return;
    }
    const top = stack[stack.length - 1];
    const prev = keepScroll ? ($(".ovb", ovRoot) || {}).scrollTop || 0 : top.scroll || 0;
    ovRoot.innerHTML = `<div class="ov" role="dialog" aria-modal="true"><div class="ovh">${stack.length > 1 ? `<button class="btn" data-act="back">‹ Back</button>` : ""}<h2>${top.title}</h2><button class="btn x" data-act="close" aria-label="Close">✕</button></div><div class="ovb">${top.render()}</div></div>`;
    ovRoot.classList.remove("hidden"); ovRoot.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    const b = $(".ovb", ovRoot);
    b.scrollTop = prev;
    b.addEventListener("scroll", () => { top.scroll = b.scrollTop; }, { passive: true });
    if (top.bind) top.bind(b);
  }
  ovRoot.addEventListener("click", (e) => {
    if (e.target === ovRoot) { closeAll(); return; }
    const a = e.target.closest("[data-act]");
    if (a && a.dataset.act === "back") closeOv();
    if (a && a.dataset.act === "close") closeAll();
  });
  addEventListener("keydown", (e) => { if (e.key === "Escape" && stack.length) closeOv(); });

  /* ---------------------------------------------------------------- sections (IDX-1..7) */
  const ITEM_SECTIONS = [["weapons", "Weapons", "weapon"], ["ammo", "Ammo", "ammo"], ["armor", "Armour", "armor"],
    ["augs", "Augmentations", "aug"], ["implants", "Implants", "implant"], ["medicine", "Medicine", "medicine"],
    ["consumables", "Consumables", "consumable"], ["grenades", "Grenades", "grenade"], ["devices", "Devices", "device"]];
  const SECTIONS = [["", "Planner"], ...ITEM_SECTIONS.map(([k, n]) => [k, n]), ["perks", "Perks"], ["classes", "Classes"],
    ["mercs", "Mercenaries"], ["pacts", "Pacts"], ["curses", "Curses"], ["enemies", "Enemies"], ["bodyparts", "Body parts"],
    ["woundeffects", "Wound effects"], ["about", "About"]];
  const KIND_OF_SECTION = Object.fromEntries(ITEM_SECTIONS.map(([k]) => [k, "item"]));
  Object.assign(KIND_OF_SECTION, { perks: "perk", classes: "class", mercs: "merc", pacts: "pact", curses: "curse",
    enemies: "unit", bodyparts: "slot", woundeffects: "effect" });
  const ITEM_KIND_SECTION = Object.fromEntries(ITEM_SECTIONS.map(([k, , kind]) => [kind, k]));
  const sectionOf = (kind, id) => kind === "item" ? ITEM_KIND_SECTION[(IDX.items[id] || {}).k] :
    Object.keys(KIND_OF_SECTION).find((s) => KIND_OF_SECTION[s] === kind);
  const ENTITY = {
    item: (id) => IDX.items[id], perk: (id) => IDX.perks[id], class: (id) => IDX.classes[id], merc: (id) => IDX.mercs[id],
    pact: (id) => IDX.pacts[id], curse: (id) => QM.curses.find((c) => c.id === id), unit: (id) => IDX.units[id],
    slot: (id) => IDX.woundslots[id], effect: (id) => IDX.woundeffects[id],
  };
  const link = (kind, id, text) => `<a href="#/${sectionOf(kind, id) || ""}/${encodeURIComponent(id)}" data-open="${kind}:${esc(id)}">${esc(text)}</a>`;
  const perkName = (p) => p ? `${p.n || p.id}${p.g ? ` (${GRADES[["basic", "advanced", "master", "legend"].indexOf(p.g)] || p.g})` : ""}` : "—";

  function listRows(sec) {
    const kind = KIND_OF_SECTION[sec];
    const item = ITEM_SECTIONS.find(([k]) => k === sec);
    if (item) return QM.items.filter((i) => i.k === item[2] && !i.h).map((i) => ({ id: i.id, n: i.n || i.id, ic: i.ic, sub: itemSub(i) }));
    if (kind === "perk") return QM.perks.map((p) => ({ id: p.id, n: perkName(p), ic: p.ic, sub: p.tt }));
    if (kind === "class") return QM.classes.map((c) => ({ id: c.id, n: c.n, ic: c.sic, sub: c.pk.map((p) => IDX.perks[p].n).join(", ") }));
    if (kind === "merc") return QM.mercs.map((m) => ({ id: m.id, n: m.name, sub: `${m.Health} HP · dodge ${pct(m.Dodge, 0)} · ranged ${pct(m.RangeAccuracy, 0)}` }));
    if (kind === "pact") return QM.pacts.map((p) => ({ id: p.id, n: p.n || p.id, ic: p.ic, sub: p.cap }));
    if (kind === "curse") return QM.curses.map((c) => ({ id: c.id, n: c.n || c.id, sub: `${c.bf} · level ${c.lvl}` }));
    if (kind === "unit") return QM.units.map((u) => ({ id: u.id, n: u.n || u.id, ic: u.ic, sub: u.BodyTypes.join(", ") }));
    if (kind === "slot") return QM.woundslots.map((w) => ({ id: w.Id, n: w.name || w.Id, ic: w.ic, sub: `${slotTypeName(w.SlotType)} · ${natureName(w.NatureType)}` }));
    if (kind === "effect") return QM.woundeffects.map((e) => ({ id: e.id, n: e.l || e.id, icTag: e.ic, sub: e.id }));
    return [];
  }
  function itemSub(i) {
    const w = C.weaponRec(i);
    if (i.k === "weapon" && w) return `${w.WeaponClass ? wClass(w.WeaponClass) : "Throwing"} · ${w.Damage.min}-${w.Damage.max} dmg`;
    if (i.k === "ammo") return `${dmgName(i.r.ammo.DmgType)} · ${i.r.ammo.AmmoType || "built-in"}`;
    if (i.k === "armor") { const r = Object.values(i.r).find((x) => x.ArmorClass || x.SlotCapacity || x.Width); return r && r.ArmorClass ? (L["armor.class."] || {})[r.ArmorClass] || r.ArmorClass : i.d; }
    if (i.k === "aug") return i.aug.slots.map((s) => slotTypeName(s.slotType)).join(" + ") + " · " + natureName(i.aug.slots[0] && i.aug.slots[0].nature);
    if (i.k === "implant") return `${slotTypeName(i.implant.slotType)} · ${i.implant.natures.map(natureName).join(", ")}`;
    return i.d || "";
  }

  /* ---------------------------------------------------------------- navigation */
  const nav = $("#nav"), main = $("#main");
  nav.innerHTML = SECTIONS.map(([k, n]) => `<option value="${k}">${n}</option>`).join("");
  nav.addEventListener("change", () => { location.hash = "#/" + nav.value; });
  let view = "";
  function route() {
    const parts = location.hash.replace(/^#\/?/, "").split("/").map(decodeURIComponent);
    let [v, id] = parts;
    if (v === "plan" && id) {                   // share link (PLN-6)
      try { build = normal(decode(id)); persist(); } catch (e) { toast("This share link could not be read"); }
      history.replaceState(null, "", "#/");
      v = ""; id = null;
    }
    view = SECTIONS.some(([k]) => k === v) ? v : "";
    nav.value = view;
    routed = location.hash;
    render(false);
    scrollTo(0, 0);
    if (id && KIND_OF_SECTION[view] && ENTITY[KIND_OF_SECTION[view]](id)) {
      history.replaceState(null, "", "#/" + view);
      openCard(KIND_OF_SECTION[view], id);
    }
  }
  addEventListener("hashchange", () => { if (!stack.length && location.hash !== routed) route(); });
  function render(keep) {
    const y = scrollY;
    if (!view) renderPlanner();
    else if (view === "about") renderAbout();
    else renderList(view);
    if (view === "mercs") renderMercCompare();
    if (view === "classes") renderClassGrid();
    if (keep) scrollTo(0, y);
  }
  document.addEventListener("click", (e) => {
    const a = e.target.closest("[data-open]");
    if (!a) return;
    e.preventDefault();
    const [kind, ...rest] = a.dataset.open.split(":");
    openCard(kind, rest.join(":"));
  });

  /* ---------------------------------------------------------------- lists (IDX shared rule) */
  const listState = {};
  function renderList(sec) {
    const st = listState[sec] || (listState[sec] = { q: "", type: "" });
    const all = listRows(sec);
    const types = sec === "perks" ? [...new Set(QM.perks.map((p) => p.tt))] : null;
    main.innerHTML = `<div class="filters"><input type="search" id="lf" placeholder="Filter ${esc(SECTIONS.find(([k]) => k === sec)[1].toLowerCase())}" value="${esc(st.q)}">
      ${types ? `<select id="lt"><option value="">All perk types</option>${types.map((t) => `<option${t === st.type ? " selected" : ""}>${esc(t)}</option>`).join("")}</select>` : ""}</div>
      <div class="count" id="lc"></div><div class="list" id="ll"></div>`;
    const draw = () => {
      const q = st.q.trim().toLowerCase();
      const rows = all.filter((r) => (!q || (r.n + " " + (r.sub || "")).toLowerCase().includes(q)) &&
        (!st.type || (IDX.perks[r.id] || {}).tt === st.type));
      $("#lc").textContent = rows.length === all.length ? `${all.length}` : `${rows.length} of ${all.length}`;
      const kind = KIND_OF_SECTION[sec];
      $("#ll").innerHTML = rows.map((r) => `<button class="slot" data-open="${kind}:${esc(r.id)}">${r.icTag ? ti(r.icTag) : img(r.ic)}<span class="nm">${esc(r.n)}<span class="sub">${esc(r.sub || "")}</span></span></button>`).join("");
    };
    $("#lf").addEventListener("input", (e) => { st.q = e.target.value; draw(); });
    if (types) $("#lt").addEventListener("change", (e) => { st.type = e.target.value; draw(); });
    draw();
  }

  /* ---------------------------------------------------------------- compare views (IDX-16 mercs, IDX-17 class niche) */
  const MERC_FIELDS = [
    { set: "survival", n: "HP", card: "Health", tag: "common_health", f: (m) => m.Health },
    { set: "combat", n: "Ranged", card: "Ranged accuracy", tag: "common_accuracy", f: (m) => m.RangeAccuracy, show: (m) => pct(m.RangeAccuracy, 0) },
    { set: "combat", n: "Melee", card: "Melee accuracy", tag: "common_accuracy_melee", f: (m) => m.MeleeAccuracy, show: (m) => pct(m.MeleeAccuracy, 0) },
    { set: "combat", n: "Dodge", tag: "common_dodge", f: (m) => m.Dodge, show: (m) => pct(m.Dodge, 0) },
    { set: "combat", n: "Hands", card: "Hands damage", tag: "common_fist", f: (m) => (m.MeleeDamage.min + m.MeleeDamage.max) / 2,
      show: (m) => `${m.MeleeDamage.min}–${m.MeleeDamage.max}<div class="muted">${pct(m.MeleeDamage.critChance, 0)} crit</div>`,
      cardShow: (m) => `${m.MeleeDamage.min}–${m.MeleeDamage.max} ${esc(dmgName(m.MeleeDamage.type))}` },
    { n: "Hands crit", tag: "common_critchance", f: (m) => m.MeleeDamage.critChance, show: (m) => `${pct(m.MeleeDamage.critChance)} · ×${num(m.MeleeDamage.crit)}` },
    { set: "combat", n: "Wounds dealt", card: "Wound chance dealt", tag: "effect_wound_chance", f: (m) => m.AttackWoundChanceMult, show: (m) => "×" + num(m.AttackWoundChanceMult) },
    { set: "survival", n: "Wounds taken", card: "Wound chance received", tag: "effect_wound_chance", f: (m) => m.ReceiveWoundChanceMult, show: (m) => "×" + num(m.ReceiveWoundChanceMult) },
    { set: "survival", n: "Amputation", card: "Amputation chance", tag: "effect_wound_chance", f: (m) => m.ReceiveAmputationChance, show: (m) => pct(m.ReceiveAmputationChance, 0) },
    { set: "survival", n: "Pain limit", tag: "common_pain", f: (m) => m.PainThresholdLimit },
    { set: "survival", n: "Pain regen", tag: "common_pain", f: (m) => m.PainThresholdRegen },
    { set: "survival", n: "Satiety", tag: "common_food", f: (m) => m.StarvationLimit },
    { set: "survival", n: "Vision", tag: "common_vision", f: (m) => m.Los },
  ].map((x) => Object.assign({ show: x.f, card: x.n, cardShow: x.show || x.f }, x, { max: Math.max(...QM.mercs.map(x.f)), varies: new Set(QM.mercs.map(x.f)).size > 1 }));
  // Merc card: each stat with its bar against the strongest of the 17 (A-magnitude-bars); a stat every merc shares gets no bar.
  const mercStats = (m) => `<table class="stats">${MERC_FIELDS.map((x) => `<tr><td class="i">${ti(x.tag)}</td><td>${esc(x.card)}${x.varies ? bar(x.f(m), x.max) : ""}</td><td class="v">${x.cardShow(m)}</td></tr>`).join("")}</table>`;
  // Folded compare block above a list; open state kept per section, closed by default.
  function foldBox(key, label) {
    const st = listState[key] || (listState[key] = {});
    const box = document.createElement("details");
    box.className = "fold";
    box.open = !!st.open;
    box.innerHTML = `<summary>${esc(label)}</summary><div></div>`;
    box.addEventListener("toggle", () => { st.open = box.open; });
    main.prepend(box);
    return [box.lastChild, st];
  }
  function renderMercCompare() {
    const [el, st] = foldBox("mercCompare", "Compare mercenaries");
    if (!st.set) Object.assign(st, { set: "combat", key: 0, dir: 1 });
    const draw = () => {
      const cols = MERC_FIELDS.filter((x) => x.set === st.set && x.varies);   // a stat every merc shares compares nothing
      const sortF = (cols[st.key] || cols[0]).f;
      const rows = [...QM.mercs].sort((a, b) => st.dir * (sortF(b) - sortF(a)) || a.name.localeCompare(b.name));
      el.innerHTML = `<div class="filters"><label class="row">Stats <select data-set>${[["combat", "Combat"], ["survival", "Survival"]].map(([k, n]) => `<option value="${k}"${k === st.set ? " selected" : ""}>${n}</option>`).join("")}</select></label></div>` +
        `<table class="vs cmp"><thead><tr><th>Mercenary</th>${cols.map((x, i) => `<th><button class="th" data-sort="${i}">${esc(x.n)}${i === st.key ? (st.dir > 0 ? " ▾" : " ▴") : ""}</button></th>`).join("")}</tr></thead><tbody>` +
        rows.map((m) => `<tr data-open="merc:${esc(m.id)}"><td><b>${esc(m.name)}</b><div class="muted">${esc((IDX.perks[m.TalentPerkId] || {}).n || "")}</div></td>${cols.map((x) => `<td>${x.show(m)}${bar(x.f(m), x.max)}</td>`).join("")}</tr>`).join("") + `</tbody></table>`;
      $("[data-set]", el).addEventListener("change", (e) => { st.set = e.target.value; st.key = 0; st.dir = 1; draw(); });
    };
    el.addEventListener("click", (e) => {
      const b = e.target.closest("[data-sort]");
      if (!b) return;
      const i = +b.dataset.sort;
      st.dir = i === st.key ? -st.dir : 1;
      st.key = i;
      draw();
    });
    draw();
  }
  const NICHE = [["offence", "Offence"], ["defence", "Defence"], ["recovery", "Recovery"], ["tempo", "Tempo"], ["control", "Control"],
    ["stealth", "Stealth"], ["support", "Allies"], ["supplies", "Supplies"]];
  const WEAPON_ORDER = ["Pistol", "Smg", "Shotgun", "AssaultRifle", "MarksmanRifle", "Machinegun", "Minigun", "GrenadeLauncher", "RocketLauncher",
    "Knife", "Blade", "Axe", "Club", "Fist"];
  const wName = (w) => (L["weapon.class."] || {})[w] || wSub(w);
  const byWeapon = (a, b) => WEAPON_ORDER.indexOf(a) - WEAPON_ORDER.indexOf(b);
  const nicheMax = (part, k) => Math.max(...QM.classes.map((c) => (c.ni[part][k] || []).length));
  function nicheStrip(c) {
    const ws = Object.keys(c.ni.weapons).sort(byWeapon);
    return `<h3>Niche</h3><p>${ws.length ? `Perks tied to ${esc(ws.map(wName).join(", "))}` : "No perk tied to a weapon type"}</p><table class="stats">` +
      NICHE.filter(([k]) => c.ni.groups[k]).map(([k, n]) => `<tr><td style="width:84px">${n}${bar(c.ni.groups[k].length, nicheMax("groups", k))}</td><td>${c.ni.groups[k].map((p) => link("perk", p, IDX.perks[p].n)).join(", ")}</td></tr>`).join("") + `</table>`;
  }
  function renderClassGrid() {
    const [box, st] = foldBox("classGrid", "Compare classes");
    if (!st.by) st.by = "weapons";
    const draw = () => {
      const used = new Set(QM.classes.flatMap((c) => Object.keys(c.ni[st.by])));
      const cols = st.by === "weapons" ? [...used].sort(byWeapon).map((w) => [w, wName(w)]) : NICHE.filter(([k]) => used.has(k));
      box.innerHTML = `<div class="filters"><label class="row">Compare by <select data-by>${[["weapons", "Weapon type"], ["groups", "Perk focus"]].map(([k, n]) => `<option value="${k}"${k === st.by ? " selected" : ""}>${n}</option>`).join("")}</select></label></div>
        <table class="vs niche"><thead><tr><th></th>${cols.map(([, n]) => `<th class="rot"><span>${esc(n)}</span></th>`).join("")}</tr></thead><tbody>` +
        [...QM.classes].sort((a, b) => a.n.localeCompare(b.n)).map((c) => `<tr data-open="class:${esc(c.id)}"><td>${img(c.sic, "ti")} ${esc(c.n)}</td>${cols.map(([k]) => {
          const n = (c.ni[st.by][k] || []).length;
          return `<td>${n ? (st.by === "weapons" ? "●".repeat(n) : n + bar(n, nicheMax(st.by, k))) : ""}</td>`;
        }).join("")}</tr>`).join("") + `</tbody></table><p class="note">Count of the class's 6 perks.</p>`;
      $("[data-by]", box).addEventListener("change", (e) => { st.by = e.target.value; draw(); });
    };
    draw();
  }

  /* ---------------------------------------------------------------- global search (IDX-8) */
  const SEARCH = [];
  for (const [sec] of SECTIONS) if (KIND_OF_SECTION[sec]) for (const r of listRows(sec)) SEARCH.push({ kind: KIND_OF_SECTION[sec], sec, ...r, key: (r.n || "").toLowerCase() });
  const q = $("#q");
  q.addEventListener("keydown", (e) => { if (e.key === "Enter") openSearch(q.value); });
  q.addEventListener("input", () => { if (q.value.trim().length >= 2) openSearch(q.value); });
  function searchHits(text) {
    const t = text.trim().toLowerCase();
    if (!t) return [];
    const score = (r) => (r.key === t ? 0 : r.key.startsWith(t) ? 1 : r.key.includes(t) ? 2 : (r.sub || "").toLowerCase().includes(t) ? 3 : 9);
    return SEARCH.map((r) => [score(r), r]).filter(([s]) => s < 9).sort((a, b) => a[0] - b[0] || a[1].key.localeCompare(b[1].key)).slice(0, 80).map(([, r]) => r);
  }
  function openSearch(text) {
    const draw = (el) => {
      const hits = searchHits(text);
      el.innerHTML = hits.length ? `<div class="list">${hits.map((r) => `<button class="slot" data-open="${r.kind}:${esc(r.id)}">${r.icTag ? ti(r.icTag) : img(r.ic)}<span class="nm">${esc(r.n)}<span class="sub">${esc(SECTIONS.find(([k]) => k === r.sec)[1])} · ${esc(r.sub || "")}</span></span></button>`).join("")}</div>` : `<p class="muted">Nothing matches “${esc(text)}”.</p>`;
    };
    if (stack.length && stack[stack.length - 1].search) {
      const top = stack[stack.length - 1];
      top.title = `Search: ${esc(text)}`; $(".ovh h2", ovRoot).innerHTML = top.title;
      top.render = () => ""; top.text = text;
      draw($(".ovb", ovRoot));
      return;
    }
    openOv({ search: true, title: `Search: ${esc(text)}`, render: () => "", bind: draw });
  }

  /* ---------------------------------------------------------------- cards (IDX-1..7) */
  function openCard(kind, id) {
    const e = ENTITY[kind] && ENTITY[kind](id);
    if (!e) return;
    const layer = { title: esc(kind === "merc" ? e.name : kind === "slot" ? e.name || e.Id : kind === "effect" ? e.l : kind === "perk" ? e.n : nm(e)), kind, id };
    layer.render = () => CARD[kind](layer);
    layer.bind = (el) => bindCard(layer, el);
    openOv(layer, `#/${sectionOf(kind, id) || ""}/${encodeURIComponent(id)}`);
  }
  const kv = (rows) => `<table class="kv">${rows.filter((r) => r && r[1] !== undefined && r[1] !== null && r[1] !== "").map(([k, v, tag]) => `<tr><td>${tag ? ti(tag) + " " : ""}${esc(k)}</td><td>${v}</td></tr>`).join("")}</table>`;
  const effLines = (lines) => (lines || []).map((l) => `<div class="row">${ti(l.icon)}<span>${link("effect", l.key, l.label || l.key)}</span><span class="v ${l.value > 0 ? "pos" : l.value < 0 ? "neg" : ""}">${esc(l.text)}</span></div>`).join("");
  const traitList = (ts) => (ts || []).map((t) => QM.traits[t]).filter(Boolean).map((t) => `<div class="row">${ti(t.ic)}<span><b class="${t.neg ? "neg" : ""}">${esc(t.n || "")}</b> <span class="muted">${esc(t.d || "")}</span></span></div>`).join("");
  function resistRows(sheet) {
    const max = Math.max(1, ...RES.map((t) => sheet[t] || 0));
    return `<table class="stats">${RES.map((t) => `<tr><td class="i">${ti("damage_" + t + "_resist")}</td><td>${esc(dmgName(t))}${bar(sheet[t] || 0, max)}</td><td class="v">${num(sheet[t] || 0, 1)} <span class="muted">(−${pct(C.reduction(sheet[t] || 0), 0)})</span></td></tr>`).join("")}</table>`;
  }
  const useBtn = (act, label) => `<div class="actions" style="margin-top:10px"><button class="btn" data-use="${act}">${label}</button></div>`;
  const GEAR_SLOT = { helmets: "helmet", armors: "armor", leggings: "leggings", boots: "boots", backpacks: "backpack", vests: "vest" };

  const CARD = {
    item(l) {
      const i = IDX.items[l.id];
      let h = `<div class="card"><div class="head">${img(i.ic)}<div><div class="t">${esc(i.n || i.id)}</div><div class="muted">${esc(i.d || "")}</div></div></div>`;
      h += kv([["Tech level", i.tl, "common_techlevel"], ["Price", num(i.pr, 0), "common_barter"], ["Weight", num(i.w, 2) + " kg", "common_weight"]]);
      const w = C.weaponRec(i);
      if (w) {
        h += `<h3>Weapon</h3>` + kv([["Class", esc(wClass(w.WeaponClass)) + (w.WeaponSubClass ? " · " + esc(wSub(w.WeaponSubClass)) : ""), "common_item_class"],
          ["Damage", `${w.Damage.min}–${w.Damage.max}`, "common_damage"], ["Crit damage", "×" + num(w.Damage.crit), "common_critdamage"],
          ["Accuracy bonus", sgn(w.BonusAccuracy * 100, (v) => num(v, 0)) + "%", "common_accuracy"],
          w.BonusScatterAngle != null ? ["Scatter bonus", num(w.BonusScatterAngle) + "°", "common_scatterangle"] : null,
          w.Range != null ? ["Range", w.Range, "common_distance"] : null, w.Falloff != null ? ["Falloff per tile", pct(w.Falloff, 0), "common_falloff_green"] : null,
          w.MagazineCapacity ? ["Magazine", w.MagazineCapacity, "common_capacity"] : null, w.RequiredAmmo ? ["Ammo", esc(w.RequiredAmmo), "ammo_" + w.RequiredAmmo.toLowerCase()] : null,
          w.ReloadDuration ? ["Reload", w.ReloadDuration + (w.ReloadDuration === 1 ? " turn" : " turns"), "common_time"] : null, w.ThrowRange ? ["Throw range", w.ThrowRange, "common_throwrange"] : null,
          w.MaxDurability ? ["Durability", w.Unbreakable ? "unbreakable" : w.MaxDurability, "common_condition"] : null]);
        if ((w.Firemodes || []).length) {
          h += `<h3>Fire modes</h3><div class="scroll-x"><table class="fm"><tr><th>Mode</th><th>Shots</th><th>Ammo</th><th>Acc.</th><th>Damage</th><th>Scatter</th></tr>${w.Firemodes.map((f, k) => {
            const m = QM.firemodes[f]; if (!m) return "";
            const o = (w.OverrideAmmo || [])[k];
            return `<tr><td>${esc(m.name || f)}${o && o !== "none" ? `<div class="muted">${link("item", o, (IDX.items[o] || {}).n || o)}</div>` : ""}</td><td>${m.WeaponCastsCount}</td><td>${m.AmmoPerShot}</td><td>${sgn(m.Accuracy * 100, (v) => num(v, 0))}%</td><td>×${num(m.DamageMult)}</td><td>${num(m.ScatterAngle)}°</td></tr>`;
          }).join("")}</table></div>`;
        }
        if ((w.Traits || []).length) h += `<h3>Traits</h3>` + traitList(w.Traits);
        const am = C.ammoFor(i).filter((a) => !a.h);
        if (am.length && w.RequiredAmmo) h += `<h3>Takes</h3><div class="refs">${am.map((a) => link("item", a.id, a.n)).join("")}</div>`;
      }
      if (i.r.ammo && !w) {
        const a = i.r.ammo;
        h += `<h3>Ammo</h3>` + kv([["Ammo type", esc(a.AmmoType || "built-in")], ["Damage type", esc(dmgName(a.DmgType)), "damage_" + a.DmgType],
          ["Crit chance", pct(a.DmgCritChance), "common_critchance"], ["Damage", "×" + num(a.DamageMult), "common_damage"],
          ["Accuracy", "×" + num(a.AccuracyMult), "common_accuracy"], ["Scatter", "×" + num(a.ScatterMult), "common_scatterangle"],
          ["Range bonus", sgn(a.RangeBonus), "common_distance"], ["Projectiles per shot", a.BulletCastsPerShot, "common_fragments"]]);
        if ((a.Traits || []).length) h += `<h3>Traits</h3>` + traitList(a.Traits);
        const ws = QM.items.filter((x) => { const r = C.weaponRec(x); return r && a.AmmoType && r.RequiredAmmo === a.AmmoType; });
        if (ws.length) h += `<h3>Used by</h3><div class="refs">${ws.map((x) => link("item", x.id, x.n || x.id)).join("")}</div>`;
      }
      for (const [t, r] of Object.entries(i.r)) {
        if (!r.ResistSheet) continue;
        h += `<h3>Resists</h3>` + kv([r.ArmorClass ? ["Armour class", esc((L["armor.class."] || {})[r.ArmorClass] || r.ArmorClass)] : null,
          r.MaxDurability ? ["Durability", r.Unbreakable ? "unbreakable" : r.MaxDurability, "common_condition"] : null,
          r.SlotCapacity ? ["Quick slots", r.SlotCapacity, "effect_bonus_vest_slot"] : null]) + resistRows(r.ResistSheet);
        if (GEAR_SLOT[t]) h += useBtn("gear:" + GEAR_SLOT[t], "Wear in planner");
      }
      if (i.r.backpacks) {
        const r = i.r.backpacks;
        h += `<h3>Backpack</h3>` + kv([["Size", `${r.Width}×${r.Height}`, "common_inventory_size"], ["Load weight", "×" + num(r.BackpackWeightMult), "common_weight_mod"], r.AddServoArm ? ["Servo arm", "yes"] : null]) + useBtn("gear:backpack", "Wear in planner");
      }
      if (i.aug) {
        h += `<h3>Replaces</h3>` + i.aug.slots.map((s) => {
          const ws = IDX.woundslots[s.id];
          return `<div class="row">${img(ws.ic, "ti")}${link("slot", s.id, ws.name || s.id)}<span class="muted">${esc(slotTypeName(s.slotType))} · ${esc(natureName(s.nature))} · ${s.sockets[0] === s.sockets[2] ? s.sockets[0] : s.sockets[0] + "–" + s.sockets[2]} implant sockets</span></div>${effLines(ws.bonusLines)}${effLines(ws.penaltyLines)}`;
        }).join("") + (i.aug.quasi ? `<p class="note">Quasi augmentation: needs the Magnum quasi-augmentation unlock to install.</p>` : "") + useBtn("aug", "Install in planner");
      }
      if (i.implant) {
        const m = i.implant;
        h += `<h3>Implant</h3>` + kv([["Slot", esc(slotTypeName(m.slotType)), "aug_implant_type"], ["Fits", esc(m.natures.map(natureName).join(", "))],
          ["Kind", m.active ? "Active" : "Passive"], m.charges ? ["Charges", m.charges] : null]) + effLines(i.effects.bonus) + effLines(i.effects.penalty);
        if (m.active && IDX.perks[i.id]) h += `<p>Active ability: ${link("perk", i.id, IDX.perks[i.id].n || i.id)}</p>`;
        h += useBtn("implant", "Install in planner");
      }
      const plain = (t) => i.r[t] && Object.entries(i.r[t]).filter(([k, v]) => typeof v === "number" && v !== 0 && !["TechLevel", "Price", "Weight", "MaxStack"].includes(k));
      for (const t of ["consumables", "fixation_medicine", "grenades", "general_devices", "placeable_devices"]) {
        const rows = plain(t);
        if (rows && rows.length) h += `<h3>${esc(t.replace(/_/g, " "))}</h3>` + kv(rows.map(([k, v]) => [k.replace(/([a-z])([A-Z])/g, "$1 $2"), num(v)]));
        if (i.r[t] && i.r[t].Explosion) h += kv([["Explosion", esc(i.r[t].Explosion)]]);
      }
      if (w && !i.r.augmentations && (i.r.rangeweapons || i.r.meleeweapons)) h += useBtn("weapon", "Equip in planner");
      return h + `</div>`;
    },
    perk(l) {
      const p0 = IDX.perks[l.id];
      const chain = [];
      // walk back to the chain start, then forward (grades: merc 3.5)
      let s = p0, guard = 0;
      while (guard++ < 6) { const prev = QM.perks.find((x) => x.nx === s.id); if (!prev) break; s = prev; }
      for (let q = s, g = 0; q && g < 6; q = IDX.perks[q.nx], g++) chain.push(q);
      const cur = IDX.perks[l.cur || l.id];
      let h = `<div class="card"><div class="head">${img(cur.ic)}<div><div class="t">${esc(cur.n)}</div><div class="muted">${esc(cur.tt || cur.t)}</div></div></div>`;
      if (chain.length > 1) h += `<label class="row"><span class="muted">Grade</span><select data-grade>${chain.map((q) => `<option value="${q.id}"${q.id === cur.id ? " selected" : ""}>${esc(perkName(q))}</option>`).join("")}</select></label>`;
      if (cur.d) h += `<p>${esc(cur.d)}</p>`;
      if (cur.ln.length) h += `<div class="lines">${cur.ln.map((x) => `<div class="row">${ti(x.icon)}<span>${esc(x.label || x.param)}</span><span class="v">${esc(x.value ?? "")}</span></div>`).join("")}</div>`;
      h += kv([cur.ac ? ["Satiety cost", cur.ac, "effect_calories"] : null, cur.du ? ["Duration", esc(cur.du), "common_duration"] : null,
        cur.cd && cur.t === "Trigger" ? ["Cooldown", esc(cur.cd), "common_cooldown"] : null, cur.lv ? ["Gains exp", esc(cur.lv), "common_gain_exp"] : null,
        cur.nx && cur.xp ? ["Exp to next grade", `${cur.xp} (× difficulty ExpMult)`] : null,
        cur.wcl.length ? ["Weapon limit", esc(cur.wcl.map(wClass).join(", ")), "common_item_class"] : null,
        cur.wscl.length ? ["Weapon type limit", esc(cur.wscl.map(wSub).join(", "))] : null]);
      if (cur.wcl.length && cur.pa.some((x) => ["FDamage", "FCritChance", "FCritDamage", "FDodge"].includes(x.name)))
        h += `<p class="note">Code note: this perk's ${cur.pa.filter((x) => ["FDamage", "FCritChance", "FCritDamage", "FDodge"].includes(x.name)).map((x) => x.name).join(", ")} is summed without a weapon class, so it applies to every weapon (research_mercenary 3.3).</p>`;
      const cls = QM.classes.filter((c) => c.pk.indexOf(chain[0].id) >= 0);
      if (cls.length) h += `<h3>Classes</h3><div class="refs">${cls.map((c) => link("class", c.id, c.n)).join("")}</div>`;
      return h + `</div>`;
    },
    class(l) {
      const c = IDX.classes[l.id];
      return `<div class="card"><div class="head">${img(c.ic, "emb")}<div class="t">${esc(c.n)}</div></div>${nicheStrip(c)}<h3>Perks</h3>${c.pk.map((p) => `<div class="row">${img(IDX.perks[p].ic, "ti")}${link("perk", p, IDX.perks[p].n)}</div>`).join("")}${useBtn("class", "Use in planner")}</div>`;
    },
    merc(l) {
      const m = IDX.mercs[l.id];
      return `<div class="card"><div class="head"><div class="t">${esc(m.name)}</div></div>` + mercStats(m) +
        kv([["Talent", link("perk", m.TalentPerkId, (IDX.perks[m.TalentPerkId] || {}).n || m.TalentPerkId), "common_star"]]) +
        `<h3>Resists</h3>${resistRows(m.ResistSheet)}${useBtn("merc", "Use in planner")}</div>`;
    },
    pact(l) {
      const p = IDX.pacts[l.id];
      return `<div class="card"><div class="head">${img(p.ic)}<div><div class="t">${esc(p.n || p.id)}</div><div class="muted">${esc(p.cap || p.bf)}</div></div></div><p>${esc(p.d || "")}</p>` +
        kv([["Bramfatura", esc(p.bf)], ["Tier", p.tier], ["Curse added", num(p.cv), "common_pact_curse"], ["Recharge", num(p.rc), "common_pact_charge"]]) +
        (p.sk.length ? `<h3>Skulls</h3><div class="refs">${p.sk.map((s) => esc(s)).join(", ")}</div>` : "") + `</div>`;
    },
    curse(l) {
      const c = ENTITY.curse(l.id);
      return `<div class="card"><div class="head"><div><div class="t">${esc(c.n || c.id)}</div><div class="muted">${esc(c.bf)} · level ${c.lvl}</div></div></div><p>${esc(c.d || "")}</p></div>`;
    },
    unit(l) {
      const u = IDX.units[l.id];
      const diff = IDX.difficulty[build.diff];
      let h = `<div class="card"><div class="head">${img(u.ic, "por")}<div><div class="t">${esc(u.n || u.id)}</div><div class="muted">${esc(u.d || "")}</div></div></div>`;
      for (const b of u.BodyTypes) {
        const t = C.target(u.id, b, diff);
        h += `<h3>Body: ${esc(b)}</h3>` + kv([["Health", `${t.hp} <span class="muted">(${esc(diff.name)})</span>`, "common_health"], ["Dodge", pct(t.dodge) + ` <span class="muted">(base ${pct(t.dodgeBase)})</span>`, "common_dodge"],
          ["Ranged accuracy", pct(t.body.RangeAccuracy + u.RangeAccuracyMod), "common_accuracy"], ["Melee accuracy", pct(t.body.MeleeAccuracy + u.MeleeAccuracyMod), "common_accuracy_melee"],
          ["Action points", t.body.BaseActionPoints + u.ActionPointsMod, "common_action_points"], ["Vision", u.Los, "common_vision"],
          t.immune.length ? ["Immune to", esc(t.immune.map(dmgName).join(", "))] : null]) + resistRows(t.resist);
      }
      h += `<p class="note">Resists and health at ${esc(diff.name)} difficulty, before armour the unit may wear (its equipment pool is listed on the planner's target card in a later release).</p>`;
      return h + useBtn("target", "Use as target") + `</div>`;
    },
    slot(l) {
      const w = IDX.woundslots[l.id];
      const augs = QM.items.filter((i) => i.aug && i.aug.slots.some((s) => s.id === w.Id));
      return `<div class="card"><div class="head">${img(w.ic)}<div><div class="t">${esc(w.name || w.Id)}</div><div class="muted">${esc(slotTypeName(w.SlotType))} · ${esc(natureName(w.NatureType))}</div></div></div>` +
        kv([["Implant sockets", w.ImplantSocketsMin === w.ImplantSocketsMax ? w.ImplantSocketsMin : `${w.ImplantSocketsMin}–${w.ImplantSocketsMax}`, "common_implant_sockets"], ["Hit weight", num(w.SlotWeight)]]) +
        (w.bonusLines.length || w.penaltyLines.length ? `<h3>While installed</h3>${effLines(w.bonusLines)}${effLines(w.penaltyLines)}` : "") +
        (w.coreLines.length ? `<h3>When wounded</h3>${effLines(w.coreLines)}` : "") +
        (w.amputationLines.length ? `<h3>When lost${w.amputatedName ? ": " + esc(w.amputatedName) : ""}</h3>${effLines(w.amputationLines)}` : "") +
        (augs.length ? `<h3>Installed by</h3><div class="refs">${augs.map((a) => link("item", a.id, a.n || a.id)).join("")}</div>` : "") + `</div>`;
    },
    effect(l) {
      const e = IDX.woundeffects[l.id];
      const imps = QM.items.filter((i) => i.effects && [...i.effects.bonus, ...i.effects.penalty].some((x) => x.key === e.id));
      const slots = QM.woundslots.filter((w) => [...w.bonusLines, ...w.penaltyLines, ...w.coreLines, ...w.amputationLines].some((x) => x.key === e.id));
      return `<div class="card"><div class="head">${ti(e.ic)}<div><div class="t">${esc(e.l || e.id)}</div><div class="muted">${esc(e.id)}${e.fx ? " · paused by fixation" : ""}</div></div></div>` +
        (imps.length ? `<h3>Implants</h3><div class="refs">${imps.map((i) => link("item", i.id, i.n || i.id)).join("")}</div>` : "") +
        (slots.length ? `<h3>Body parts</h3><div class="refs">${slots.map((w) => link("slot", w.Id, w.name || w.Id)).join("")}</div>` : "") + `</div>`;
    },
  };
  function bindCard(layer, el) {
    const g = $("[data-grade]", el);
    if (g) g.addEventListener("change", () => { layer.cur = g.value; drawOv(true); });
    el.addEventListener("click", (e) => {
      const b = e.target.closest("[data-use]");
      if (!b) return;
      const [act, arg] = b.dataset.use.split(":");
      const id = layer.id, it = IDX.items[id];
      if (act === "merc") build.merc = id;
      else if (act === "class") build.cls = id;
      else if (act === "target") { build.target.unit = id; build.target.body = IDX.units[id].BodyTypes[0]; }
      else if (act === "gear") build.gear[arg] = id;
      else if (act === "weapon") equipWeapon(build.gear.primary ? (build.gear.secondary ? "primary" : "secondary") : "primary", id);
      else if (act === "aug") installAug(id);
      else if (act === "implant") {
        const map = C.bodySlots(build), e2 = map[it.implant.slotType];
        if (!C.canImplant(it, e2)) { toast(`No ${slotTypeName(it.implant.slotType)} part here takes this implant`); return; }
        const list = (build.implants[it.implant.slotType] || []).filter((x) => C.canImplant(IDX.items[x], e2));
        if (list.length >= e2.sockets) list.shift();    // no free socket: the first implant is swapped out (merc 4)
        build.implants[it.implant.slotType] = [...list, id];
      }
      persist();
      toast("Planner updated");
      location.hash = "#/";
      stack.length = 0; drawOv(); route();
    });
  }
  function equipWeapon(slot, id) {
    const it = IDX.items[id];
    const ammo = C.ammoFor(it);
    build.gear[slot] = { id, ammo: ammo[0] ? ammo[0].id : null };
  }
  function installAug(id) {
    const it = IDX.items[id];
    const types = it.aug.slots.map((s) => s.slotType);
    // an aug replaces every slot of its types; the old aug and the replaced slots' implants come out (merc 4)
    build.augs = build.augs.filter((a) => !IDX.items[a] || !IDX.items[a].aug.slots.some((s) => types.indexOf(s.slotType) >= 0));
    build.augs.push(id);
    for (const t of types) { delete build.implants[t]; delete build.sockets[t]; }
  }

  /* ---------------------------------------------------------------- pickers */
  function openPicker(title, rows, onPick, current) {
    const layer = { title: esc(title), q: "" };
    layer.render = () => `<div class="filters"><input type="search" data-pf placeholder="Filter" value=""></div><div class="list" data-pl></div>`;
    layer.bind = (el) => {
      const inp = $("[data-pf]", el), list = $("[data-pl]", el);
      inp.value = layer.q;
      const draw = () => {
        const t = layer.q.trim().toLowerCase();
        list.innerHTML = rows.filter((r) => !t || (r.n + " " + (r.sub || "")).toLowerCase().includes(t))
          .map((r) => `<button class="slot${r.id === current ? " cur" : ""}${r.id ? "" : " empty"}" data-pick="${esc(r.id || "")}">${img(r.ic)}<span class="nm">${esc(r.n)}${r.id === current ? ' <span class="hi">(equipped)</span>' : ""}<span class="sub">${esc(r.sub || "")}</span></span></button>`).join("");
      };
      inp.addEventListener("input", () => { layer.q = inp.value; draw(); });
      list.addEventListener("click", (e) => {
        const b = e.target.closest("[data-pick]");
        if (!b) return;
        onPick(b.dataset.pick || null);
        persist();
        closeOv();
      });
      draw();
    };
    openOv(layer);
  }
  const itemRow = (i) => ({ id: i.id, n: i.n || i.id, ic: i.ic, sub: itemSub(i) });
  const byName = (a, b) => (a.n || "").localeCompare(b.n || "");

  /* ---------------------------------------------------------------- planner (PLN-1..6) */
  const GEAR = [["helmet", "Helmet", "helmets"], ["armor", "Armour", "armors"], ["leggings", "Leggings", "leggings"],
    ["boots", "Boots", "boots"], ["backpack", "Backpack", "backpacks"], ["vest", "Vest", "vests"]];
  function renderPlanner() {
    build = normal(build);
    const s = C.sheet(build);
    const m = s.merc, c = IDX.classes[build.cls];
    const diff = s.diff;
    const opt = (v, t, cur) => `<option value="${esc(v)}"${String(v) === String(cur) ? " selected" : ""}>${esc(t)}</option>`;
    // merc + class + rank + perks (PLN-1)
    let h = `<div class="grid"><section class="panel"><div class="ph">Mercenary</div>
      <div class="merc">${img(c.ic, "emb", c.n)}<div><div class="nm">${esc(m.name)}</div><div class="muted">${esc(c.n)} · rank ${build.rank}</div>
      <div class="muted">Talent: ${link("perk", m.TalentPerkId, (IDX.perks[m.TalentPerkId] || {}).n || m.TalentPerkId)}</div></div></div>
      <div class="row"><label>Mercenary<select data-f="merc">${[...QM.mercs].sort((a, b) => a.name.localeCompare(b.name)).map((x) => opt(x.id, x.name, build.merc)).join("")}</select></label>
      <label>Class<select data-f="cls">${[...QM.classes].sort(byName).map((x) => opt(x.id, x.n, build.cls)).join("")}</select></label></div>
      <div class="row"><label>Rank<select data-f="rank">${[0, 1, 2, 3, 4, 5].map((r) => opt(r, "Rank " + r, build.rank)).join("")}</select></label>
      <label>Difficulty<select data-f="diff">${M.difficulty.map((d) => opt(d.id, d.name || d.id, build.diff)).join("")}</select></label>
      <label>Stance<select data-f="move">${[["Slow", "Sneak"], ["Normal", "Walk"], ["Run", "Run"]].map(([v, t]) => opt(v, t, build.move)).join("")}</select></label></div>
      <div class="ph" style="margin-top:8px">Class perks</div>
      ${c.pk.map((pid, k) => { const p = C.perkAt(pid, build.grades[k]); return `<div class="perkrow">${img(p.ic, "ti")}<span class="nm">${link("perk", p.id, p.n)}</span><select data-grade="${k}" aria-label="Grade of ${esc(p.n)}">${GRADES.map((g, gi) => opt(gi + 1, g, build.grades[k])).join("")}</select></div>`; }).join("")}
      <div class="perkrow">${img((IDX.perks["rank_" + build.rank] || {}).ic, "ti")}<span class="nm">${link("perk", "rank_" + build.rank, (IDX.perks["rank_" + build.rank] || {}).n || "Rank")}</span></div>
    </section>`;
    // body (PLN-2)
    const map = s.map;
    h += `<section class="panel"><div class="ph">Body</div><div class="slots">${Object.entries(map).map(([type, e]) => {
      const imps = e.implants.map((id) => IDX.items[id]);
      const free = e.sockets - imps.length;
      return `<button class="slot" data-body="${esc(type)}">${img(e.aug ? e.aug.ic : e.slot.ic)}<span class="nm"><span class="kind">${esc(slotTypeName(type))} · ${esc(natureName(e.slot.NatureType))}</span>${esc(e.aug ? e.aug.n : e.slot.name || e.slot.Id)}<span class="sub muted">${imps.length ? imps.map((i) => esc(i.n)).join(", ") : ""}${e.sockets ? ` ${imps.length ? "· " : ""}${free} of ${e.sockets} socket${e.sockets > 1 ? "s" : ""} free` : " · no sockets"}</span></span></button>`;
    }).join("")}</div></section>`;
    // gear (PLN-3)
    const wslots = [["primary", "Primary"], ["secondary", "Secondary"], ...(s.thirdSlot || build.gear.third ? [["third", "Third weapon"]] : [])];
    h += `<section class="panel"><div class="ph">Gear</div><div class="slots">`;
    for (const [k, n] of wslots) {
      const g = build.gear[k], it = g && IDX.items[g.id];
      const wr = it && C.weaponRec(it);
      h += `<button class="slot${it ? "" : " empty"}" data-weapon="${k}">${img(it && it.ic)}<span class="nm"><span class="kind">${n}</span>${it ? esc(it.n) : "Choose a weapon"}${wr ? `<span class="sub muted">${esc(wClass(wr.WeaponClass))} · ${wr.Damage.min}–${wr.Damage.max}</span>` : ""}</span></button>`;
      if (wr && wr.RequiredAmmo) {
        const am = C.ammoFor(it);
        h += `<div class="row"><label>${n} ammo<select data-ammo="${k}">${am.map((a) => opt(a.id, a.n, g.ammo)).join("")}</select></label></div>`;
      }
    }
    for (const [k, n] of GEAR) {
      const it = IDX.items[build.gear[k]];
      h += `<button class="slot${it ? "" : " empty"}" data-gear="${k}">${img(it && it.ic)}<span class="nm"><span class="kind">${n}</span>${it ? esc(it.n) : "Choose " + n.toLowerCase()}</span></button>`;
    }
    h += `</div><div class="row"><label>Backpack contents (kg)<input type="number" min="0" step="0.1" inputmode="decimal" data-f="bag" value="${esc(build.bag)}"></label>
      <label>Vest contents (kg)<input type="number" min="0" step="0.1" inputmode="decimal" data-f="vestLoad" value="${esc(build.vestLoad)}"></label></div></section>`;
    // stats (PLN-4)
    const R = (tag, label, value, cls = "") => `<tr><td class="i">${ti(tag)}</td><td>${label}</td><td class="v ${cls}">${value}</td></tr>`;
    h += `<section class="panel"><div class="ph">Final stats</div><table class="stats">
      ${R("common_health", "Max health", s.hp)}
      ${R("common_action_points", "Action points", `${s.ap.Slow} / ${s.ap.Normal} / ${s.ap.Run} <span class="muted">sneak / walk / run</span>`)}
      ${R("common_dodge", "Dodge", pct(s.dodge) + (s.weightDodge ? ` <span class="muted">(weight −${pct(s.weightDodge)})</span>` : ""))}
      ${R("common_accuracy", "Ranged accuracy", pct(s.accRanged))}
      ${R("common_accuracy_melee", "Melee accuracy", pct(s.accMelee))}
      ${R("common_damage", "Weapon damage bonus", sgn(s.rangeDmgBonus * 100, (v) => num(v, 0)) + "%")}
      ${R("common_damage_melee", "Melee damage bonus", sgn(s.meleeDmgBonus * 100, (v) => num(v, 0)) + "%")}
      ${R("common_fist", "Hands damage", `${s.hands.min}–${s.hands.max}`)}
      ${R("common_critchance", "Crit chance bonus", `${sgn(s.rangeCritBonus * 100, (v) => num(v, 0))}% ranged · ${pct(s.hands.critChance, 0)} hands`)}
      ${R("common_critdamage", "Crit damage", `${sgn(s.critDmgBonus * 100, (v) => num(v, 0))}% <span class="muted">(hands ×${num(s.hands.crit)})</span>`)}
      ${R("common_vision", "Vision", s.los)}
      ${R("common_pain", "Pain limit · regen", `${num(s.painMax, 1)} · ${s.painRegen}/AP`)}
      ${R("common_food", "Satiety · cost per action", `${s.satietyMax} · ${s.satiety.Slow} / ${s.satiety.Normal} / ${s.satiety.Run}`)}
      ${R("common_weight", "Carried weight", num(s.weight.total, 2) + " kg")}
      ${R("effect_wound_chance", "Wound chance received · dealt", `×${num(s.woundReceive)} · ×${num(s.woundAttack)}`)}
      ${s.vest != null ? R("effect_bonus_vest_slot", "Vest slots", s.vest) : ""}
      ${s.implantCount ? R("common_implant_sockets", "Implants installed", s.implantCount) : ""}
      </table><div class="ph" style="margin-top:8px">Resists <span class="muted" style="font-weight:400;font-size:13px">points (damage blocked)</span></div>${resistRows(s.resist)}
      <p class="note">Full satiety and health assumed; trigger perks off (they switch on in a later release).</p></section>`;
    // vs enemy (PLN-5)
    const u = IDX.units[build.target.unit];
    const tgt = C.target(u.id, build.target.body, diff);
    h += `<section class="panel wide"><div class="ph">Weapon vs enemy</div>
      <div class="row"><label>Target<select data-f="tunit">${UNITS.map((x) => opt(x.id, x.n, u.id)).join("")}</select></label>
      ${u.BodyTypes.length > 1 ? `<label>Body<select data-f="tbody">${u.BodyTypes.map((b) => opt(b, b, build.target.body)).join("")}</select></label>` : ""}
      <label>Distance (tiles)<input type="number" min="1" max="40" step="1" inputmode="numeric" data-f="dist" value="${esc(build.target.dist)}"></label></div>
      <div class="row">${link("unit", u.id, "Target card")} <span class="muted">dodge ${pct(tgt.dodge)} · ${tgt.hp} HP · ${esc(diff.name)}</span></div>`;
    const atks = wslots.map(([k, n]) => [n, C.attack(s, k, tgt, +build.target.dist || 1, build)]).filter(([, a]) => a);
    if (!atks.length) h += `<p class="muted">Choose a weapon in Gear to see hit chance and damage.</p>`;
    else {
      const maxE = Math.max(1e-9, ...atks.flatMap(([, a]) => a.modes.map((r) => r.expected || 0)));
      h += `<div class="scroll-x"><table class="vs"><thead><tr><th>Mode</th><th>Hit</th><th>Crit</th><th>Per hit</th><th>Crit hit</th><th>Per pull</th></tr></thead><tbody>`;
      for (const [n, a] of atks) {
        h += `<tr class="w"><td colspan="6">${esc(n)}: ${link("item", a.item.id, a.item.n)} · ${a.ammo ? esc(a.ammo.n || "built-in") : ""}</td></tr>`;
        for (const r of a.modes) {
          h += `<tr><td>${esc(r.fmName || r.fm)}<div class="muted">${r.casts}×${r.pellets > 1 ? r.pellets + " " : ""}${esc(dmgName(r.dmgType))}${a.melee ? "" : ` · range ${r.range}`}</div></td>
            <td>${pct(r.hit, 0)}${r.laser ? '<div class="muted">laser</div>' : ""}</td><td>${pct(r.crit, 0)}</td>
            <td>${r.hitDmg[0]}–${r.hitDmg[1]}</td><td>${r.critHitDmg[0]}–${r.critHitDmg[1]}</td>
            <td>${num(r.expected, 1)}${bar(r.expected, maxE)}</td></tr>`;
        }
      }
      h += `</tbody></table></div><p class="note">Per hit = damage of one projectile after falloff and the target's resist (armour piercing applied). Per pull = shots × projectiles × hit chance × average damage with crits. Accuracy over 95% turns into crit chance at half rate.</p>`;
    }
    h += `</section>`;
    // saved builds + share (PLN-6)
    const sv = saves();
    h += `<section class="panel wide"><div class="ph">Builds</div><div class="actions">
      <button class="btn" data-act2="share">Copy share link</button><button class="btn" data-act2="save">Save build</button>
      ${Object.keys(sv).length ? `<select data-f="load" aria-label="Load a saved build"><option value="">Load a saved build</option>${Object.keys(sv).sort().map((k) => opt(k, k, "")).join("")}</select><button class="btn" data-act2="delete">Delete saved</button>` : ""}
      <button class="btn" data-act2="reset">Reset build</button></div></section></div>`;
    main.innerHTML = h;
  }

  main.addEventListener("change", (e) => {
    if (view) return;
    const t = e.target;
    const f = t.dataset.f;
    if (f === "merc" || f === "cls" || f === "diff" || f === "move") {
      build[f] = t.value;
      if (f === "merc") { build.augs = []; build.implants = {}; build.sockets = {}; }
    } else if (f === "rank") build.rank = +t.value;
    else if (f === "bag" || f === "vestLoad") build[f] = Math.max(0, +t.value || 0);
    else if (f === "tunit") { build.target.unit = t.value; build.target.body = IDX.units[t.value].BodyTypes[0]; }
    else if (f === "tbody") build.target.body = t.value;
    else if (f === "dist") build.target.dist = Math.max(1, Math.round(+t.value || 1));
    else if (f === "load") { const sv = saves()[t.value]; if (sv) { build = normal(sv); toast(`Loaded “${t.value}”`); } }
    else if (t.dataset.grade != null) build.grades[+t.dataset.grade] = +t.value;
    else if (t.dataset.ammo) build.gear[t.dataset.ammo].ammo = t.value;
    else return;
    persist(); render(true);
  });
  main.addEventListener("click", (e) => {
    if (view) return;
    const b = e.target.closest("[data-body],[data-weapon],[data-gear],[data-act2]");
    if (!b) return;
    if (b.dataset.weapon) {
      const k = b.dataset.weapon, cur = build.gear[k] && build.gear[k].id;
      const rows = QM.items.filter((i) => i.k === "weapon" && !i.h && (i.r.rangeweapons || i.r.meleeweapons)).sort(byName).map(itemRow);
      openPicker(`Choose ${k} weapon`, [{ id: null, n: "Empty hands", sub: "Remove the weapon" }, ...rows], (id) => { if (id) equipWeapon(k, id); else build.gear[k] = null; render(true); }, cur);
    } else if (b.dataset.gear) {
      const k = b.dataset.gear, tbl = GEAR.find((g) => g[0] === k)[2];
      const rows = QM.items.filter((i) => i.p === tbl).sort(byName).map(itemRow);
      openPicker(`Choose ${GEAR.find((g) => g[0] === k)[1].toLowerCase()}`, [{ id: null, n: "Nothing", sub: "Take it off" }, ...rows], (id) => { build.gear[k] = id; render(true); }, build.gear[k]);
    } else if (b.dataset.body) openBody(b.dataset.body);
    else if (b.dataset.act2 === "share") {
      const url = location.href.split("#")[0] + "#/plan/" + encode(build);
      (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(() => toast("Share link copied"), () => openOv({ title: "Share link", render: () => `<p>Copy this link:</p><input type="text" readonly value="${esc(url)}" style="width:100%" onfocus="this.select()">` }));
    } else if (b.dataset.act2 === "save") {
      openOv({ title: "Save build", render: () => `<div class="row"><label style="flex:1">Name<input type="text" data-name maxlength="40" value="${esc(IDX.mercs[build.merc].name + " · " + IDX.classes[build.cls].n)}" style="min-height:44px;background:var(--q-slot);border:2px solid var(--q-teal)"></label></div><div class="actions"><button class="btn" data-savebtn>Save build</button></div>`,
        bind: (el) => $("[data-savebtn]", el).addEventListener("click", () => {
          const n = $("[data-name]", el).value.trim();
          if (!n) return;
          const sv = saves(); sv[n] = JSON.parse(JSON.stringify(build));
          try { localStorage.setItem(SAVES, JSON.stringify(sv)); } catch (e2) {}
          toast(`Saved “${n}”`); closeOv(); render(true);
        }) });
    } else if (b.dataset.act2 === "delete") {
      const sel = $("[data-f=load]", main);
      const n = sel && sel.value;
      if (!n) { toast("Pick a saved build in the list first"); return; }
      const sv = saves(); delete sv[n];
      try { localStorage.setItem(SAVES, JSON.stringify(sv)); } catch (e2) {}
      toast(`Deleted “${n}”`); render(true);
    } else if (b.dataset.act2 === "reset") { build = normal(null); persist(); render(true); toast("Build reset"); }
  });

  // body slot overlay: aug choice, sockets, implants (PLN-2)
  function openBody(type) {
    const layer = { title: esc(slotTypeName(type)) };
    layer.render = () => {
      const map = C.bodySlots(build), e = map[type];
      if (!e) return `<p class="muted">This mercenary has no ${esc(slotTypeName(type))} slot.</p>`;
      const w = e.slot;
      let h = `<div class="card"><div class="head">${img(e.aug ? e.aug.ic : w.ic)}<div><div class="t">${esc(e.aug ? e.aug.n : w.name || w.Id)}</div><div class="muted">${esc(natureName(w.NatureType))}</div></div></div>
        <div class="actions"><button class="btn" data-b="aug">Change part</button>${e.aug ? `<button class="btn" data-b="unaug">Restore original part</button>` : ""}</div>`;
      if (w.bonusLines.length || w.penaltyLines.length) h += `<h3>Part effects</h3>${effLines(w.bonusLines)}${effLines(w.penaltyLines)}`;
      if (e.aug && w.ImplantSocketsMin !== w.ImplantSocketsMax)
        h += `<label class="row"><span class="muted">Sockets on this item</span><select data-b="sockets">${Array.from({ length: w.ImplantSocketsMax - w.ImplantSocketsMin + 1 }, (_, k) => w.ImplantSocketsMin + k).map((n) => `<option${n === e.sockets ? " selected" : ""}>${n}</option>`).join("")}</select></label>`;
      h += `<h3>Implants (${e.implants.length} of ${e.sockets})</h3>`;
      for (let k = 0; k < e.sockets; k++) {
        const it = IDX.items[e.implants[k]];
        h += `<button class="slot${it ? "" : " empty"}" data-b="imp" data-k="${k}">${img(it && it.ic)}<span class="nm">${it ? esc(it.n) : "Choose an implant"}${it ? `<span class="sub">${[...it.effects.bonus, ...it.effects.penalty].map((x) => esc(`${x.label} ${x.text}`)).join(" · ")}</span>` : ""}</span></button>`;
      }
      if (!e.sockets) h += `<p class="muted">This part has no implant sockets.</p>`;
      return h + `</div>`;
    };
    layer.bind = (el) => {
      el.addEventListener("click", (ev) => {
        const b = ev.target.closest("[data-b]");
        if (!b) return;
        const map = C.bodySlots(build), e = map[type];
        if (b.dataset.b === "aug") {
          const rows = QM.items.filter((i) => i.aug && i.aug.slots.some((s) => s.slotType === type)).sort(byName).map(itemRow);
          openPicker(`${slotTypeName(type)} augmentation`, rows, (id) => { if (id) installAug(id); render(true); }, e.aug && e.aug.id);
        } else if (b.dataset.b === "unaug") {
          build.augs = build.augs.filter((a) => a !== e.aug.id);
          for (const s of e.aug.aug.slots) { delete build.implants[s.slotType]; delete build.sockets[s.slotType]; }
          persist(); render(true); drawOv(true);
        } else if (b.dataset.b === "imp") {
          const k = +b.dataset.k;
          // only implants this part can take: slot type, nature (PLN-2)
          const rows = QM.items.filter((i) => i.implant && C.canImplant(i, e)).sort(byName).map(itemRow);
          openPicker(`Implant for ${slotTypeName(type)}`, [{ id: null, n: "Empty socket", sub: "Remove the implant" }, ...rows], (id) => {
            const list = [...(build.implants[type] || [])].filter((x) => C.canImplant(IDX.items[x], e)).slice(0, e.sockets);
            if (id) list[k] = id; else list.splice(k, 1);
            build.implants[type] = list.filter(Boolean);
            render(true);
          }, e.implants[k]);
        }
      });
      const sk = $("[data-b=sockets]", el);
      if (sk) sk.addEventListener("change", () => { build.sockets[type] = +sk.value; persist(); render(true); drawOv(true); });
    };
    openOv(layer);
  }

  /* ---------------------------------------------------------------- about (OPS-5) */
  function renderAbout() {
    main.innerHTML = `<section class="panel"><div class="ph">About</div>
      <p>Quasimorph Codex is a fan-made planner and reference for <b>Quasimorph</b>. It is not affiliated with or endorsed by Magnum Scriptum.</p>
      <p>Every number is read from the game's own data and code (game build ${esc(QM.meta.buildId || "?")}). The planner reproduces the game's formulas for one stat sheet or one attack; it does not simulate a fight.</p>
      <p>Game art, names and text belong to Magnum Scriptum. Font: Noto Sans (SIL Open Font License), the face the game itself uses.</p>
      <p class="muted">Data version ${esc(QM.v)}.</p></section>`;
  }

  route();
})();
