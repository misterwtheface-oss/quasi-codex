/* calc.js — Quasimorph Codex planner math (PLN-1..5). No DOM. Every formula follows decoded game code; the comment
   names the code site and the extract note section (_quasi_extract/notes/research_mercenary.md = "merc",
   research_combat.md = "combat", research_effect_keys.md = "fx"). Game rules and joins are decided in the extract
   (PRD P2); this file only evaluates them for one build and one attack (P7). */
(function () {
  "use strict";
  const QM = window.QM;
  const G = QM.mechanics.global;
  const by = (rows, key = "id") => Object.fromEntries(rows.map((r) => [r[key], r]));
  const IDX = {
    items: by(QM.items), perks: by(QM.perks), classes: by(QM.classes), mercs: by(QM.mercs), units: by(QM.units),
    bodytypes: by(QM.bodytypes, "Id"), woundslots: by(QM.woundslots, "Id"), woundeffects: by(QM.woundeffects),
    pacts: by(QM.pacts), difficulty: by(QM.mechanics.difficulty),
  };
  const RESISTS = ["blunt", "pierce", "lacer", "fire", "cold", "poison", "shock", "beam"];
  const roundInt = (v) => {            // Mathf.RoundToInt = banker's rounding
    const f = Math.floor(v), d = v - f;
    if (Math.abs(d - 0.5) < 1e-9) return f % 2 === 0 ? f : f + 1;
    return Math.round(v);
  };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const rec = (it, ...tables) => { for (const t of tables) if (it && it.r[t]) return it.r[t]; return null; };
  const weaponRec = (it) => rec(it, "rangeweapons", "meleeweapons", "throwingweapons");
  const isMelee = (it) => !!(it && it.r.meleeweapons);
  const trait = (traits, name) => {     // ItemTraitSystem.TryGetValue: first trait carrying the parameter
    for (const t of traits || []) {
      const tr = QM.traits[t];
      const p = tr && tr.pa.find((x) => x.name === name);
      if (p) return p.value;
    }
    return undefined;
  };

  /* ---------------------------------------------------------------- perks (merc 3) */
  // Perk list = talent (Perks[0]) + rank perk (Perks[1]) + the 6 class perks at their grades
  // (MercenarySystem.CloneMercenary / ApplyClassForMercenary). Grade g = follow NextPerkId g-1 times (merc 3.5).
  function perkAt(basic, grade) {
    let p = IDX.perks[basic];
    for (let i = 1; i < grade && p && p.nx; i++) p = IDX.perks[p.nx];
    return p;
  }
  function activePerks(b) {
    const m = IDX.mercs[b.merc], c = IDX.classes[b.cls];
    const out = [];
    if (m && IDX.perks[m.TalentPerkId]) out.push(IDX.perks[m.TalentPerkId]);
    if (IDX.perks["rank_" + b.rank]) out.push(IDX.perks["rank_" + b.rank]);
    if (c) c.pk.forEach((id, i) => { const p = perkAt(id, b.grades[i] || 1); if (p) out.push(p); });
    return out;
  }
  // PerkSystem.GetPerkParameterSumFloat/Int (PerkSystem.cs:398): skip Ultimate, skip a class/subclass mismatch only
  // when the caller passes a class, skip Trigger perks unless active (release 1: no trigger is active, PLN-7 later).
  function perkSum(perks, name, wc, wsc) {
    let s = 0;
    for (const p of perks) {
      if (p.t === "Ultimate" || p.t === "Trigger") continue;
      if (wc && p.wcl.length && p.wcl.indexOf(wc) < 0) continue;
      if (wsc && p.wscl.length && p.wscl.indexOf(wsc) < 0) continue;
      for (const x of p.pa) if (x.name === name && typeof x.value === "number") s += x.value;
    }
    return s;
  }

  /* ---------------------------------------------------------------- body: augs + implants (merc 4) */
  // Current slot map: profile WoundSlots, then each aug replaces every slot of its slots' SlotTypes
  // (AugmentationSystem.Augment). Implants sit on the slot of their SlotType (WoundSystem.GetWoundSlotBySlotType).
  function bodySlots(b) {
    const m = IDX.mercs[b.merc];
    const map = {};                                    // slotType -> {slot, aug}
    for (const id of (m ? m.WoundSlots : [])) {
      const w = IDX.woundslots[id];
      if (w) map[w.SlotType] = { slot: w, aug: null };
    }
    for (const augId of b.augs || []) {
      const it = IDX.items[augId];
      if (!it || !it.aug) continue;
      for (const s of it.aug.slots) {
        const w = IDX.woundslots[s.id];
        if (w) map[w.SlotType] = { slot: w, aug: it };
      }
    }
    for (const [type, e] of Object.entries(map)) {
      const w = e.slot;
      const want = (b.sockets || {})[type];
      // sockets rolled per item in [Min, Max] (AugmentationComponent.SetImplantSockets); default otherwise
      e.sockets = e.aug ? clamp(want == null ? w.ImplantSocketsDefault : want, w.ImplantSocketsMin, w.ImplantSocketsMax)
        : w.ImplantSocketsDefault;
      e.implants = ((b.implants || {})[type] || []).filter((id) => canImplant(IDX.items[id], e)).slice(0, e.sockets);
    }
    return map;
  }
  // AugmentationSystem.Implant: slot of the implant's SlotType must exist, its NatureType must be in NatureTypes,
  // and it needs a free socket (PLN-2).
  function canImplant(it, entry) {
    return !!(it && it.implant && entry && it.implant.slotType === entry.slot.SlotType &&
      it.implant.natures.indexOf(entry.slot.NatureType) >= 0 && entry.sockets > 0);
  }

  // Effects from augmented slots and implants: ImplicitBonusEffects + ImplicitPenaltyEffects
  // (AugmentationSystem.ApplyAllEffects / ProcessImplicitEffects, AugmentationSystem.cs:276-596). Resist keys are
  // rescaled: bonus x AugResistBonusMult, penalty floor(x AugResistDebuffMult) (PerkSystem.cs:176-180 sets the mults
  // to 1 + ΣFAugResist*Mult). Every source is a separate effect; numeric readers sum (fx "Stacking rule").
  function bodyEffects(map, perks) {
    const bonusMult = 1 + perkSum(perks, "FAugResistBonusMult"), debuffMult = 1 + perkSum(perks, "FAugResistDebuffMult");
    const list = [];
    const add = (fx, bonus, src) => {
      for (const [k, v0] of Object.entries(fx || {})) {
        let v = v0;
        if (k.startsWith("resist_")) v = bonus ? v * bonusMult : Math.floor(v * debuffMult);
        list.push({ key: k, value: v, src });
      }
    };
    for (const e of Object.values(map)) {
      // default (profile) slots carry no implicit effects in the data; applied anyway like the game does
      add(e.slot.ImplicitBonusEffects, true, e.aug ? e.aug.id : e.slot.Id);
      add(e.slot.ImplicitPenaltyEffects, false, e.aug ? e.aug.id : e.slot.Id);
      for (const id of e.implants) {
        const r = IDX.items[id].r.implants;
        add(r.ImplicitBonusEffects, true, id);
        add(r.ImplicitPenaltyEffects, false, id);
      }
    }
    return list;
  }
  const fxSum = (fx, key, round) => fx.reduce((s, e) => s + (e.key === key ? (round ? roundInt(e.value) : e.value) : 0), 0);
  const fxHas = (fx, key) => fx.some((e) => e.key === key);

  /* ---------------------------------------------------------------- weight (merc 6) */
  // CreatureData.GetItemsWeight (CreatureData.cs:1068): armour slots (helmet, leggings, boots, armour, backpack,
  // vest) x max(0, 1+FEquipmentWeight); weapon slots (with loaded ammo, ItemStorage.HandleLoadedAmmoWeight)
  // x max(0, 1+FEquipmentWeight+FEquipWeaponWeight); backpack contents x max(0, BackpackWeightMult+Σbackpack_weight);
  // all x max(1+Σitems_weight, ItemsWeightModCap). The rest (vest contents) counts plain.
  function weight(b, perks, fx) {
    const W = (id) => (IDX.items[id] ? IDX.items[id].w || 0 : 0);
    let armor = 0, weapons = 0;
    for (const s of ["helmet", "armor", "leggings", "boots", "backpack", "vest"]) armor += W(b.gear[s]);
    for (const s of ["primary", "secondary", "third"]) {
      const g = b.gear[s];
      if (!g || !g.id) continue;
      weapons += W(g.id);
      const wr = weaponRec(IDX.items[g.id]);
      if (wr && wr.RequiredAmmo && g.ammo) weapons += (wr.MagazineCapacity || 0) * W(g.ammo); // full magazine
    }
    const bag = Math.max(0, +b.bag || 0), vest = Math.max(0, +b.vestLoad || 0);
    const bp = IDX.items[b.gear.backpack];
    const bpMult = (bp && bp.r.backpacks ? bp.r.backpacks.BackpackWeightMult : 1) + fxSum(fx, "backpack_weight");
    const eq = perkSum(perks, "FEquipmentWeight");
    const total = (vest + bag * Math.max(0, bpMult) + weapons * Math.max(0, 1 + eq + perkSum(perks, "FEquipWeaponWeight")) +
      armor * Math.max(0, 1 + eq)) * Math.max(1 + fxSum(fx, "items_weight"), G.ItemsWeightModCap);
    return { total, armor, weapons, bag, vest, bpMult };
  }

  /* ---------------------------------------------------------------- the stat sheet (PLN-4; merc 2, merc 7) */
  function sheet(b) {
    const m = IDX.mercs[b.merc];
    if (!m) return null;
    const diff = IDX.difficulty[b.diff] || QM.mechanics.difficulty[0];
    const perks = activePerks(b);
    const P = (n, wc, wsc) => perkSum(perks, n, wc, wsc);
    const map = bodySlots(b);
    const fx = bodyEffects(map, perks);
    const E = (k, r) => fxSum(fx, k, r);
    const implantCount = Object.values(map).reduce((s, e) => s + e.implants.length, 0);
    const wt = weight(b, perks, fx);
    const s = { merc: m, perks, map, fx, weight: wt, diff, implantCount };

    // Max HP: AugmentationSystem.UpdateMaxHealth = round(BaseHealth + Σ max_health + ΣIMaxHealth) (merc 2.1)
    s.hp = roundInt(m.Health + E("max_health", true) + P("IMaxHealth"));
    // AP: MoveSystem.GetMaxActionPoints: stance base 1/2/3 or the *_ap override, + bonus AP (merc 2.2, fx run_ap)
    const bonusAP = P("IAddedAP") + E("added_ap", true);
    s.ap = {
      Slow: roundInt((fxHas(fx, "stealth_ap") ? E("stealth_ap") : 1) + bonusAP),
      Normal: roundInt((fxHas(fx, "walk_ap") ? E("walk_ap") : 2) + bonusAP),
      Run: roundInt((fxHas(fx, "run_ap") ? E("run_ap") : 3) + bonusAP),
    };
    // Dodge: CreatureData.GetDodge (CreatureData.cs:1087). fullness_dodge x satiety regen tier; the sheet assumes
    // full satiety (tier value StarvationRegenValues[last] = 2, table global). RunAPUsedThisTurn = 0.
    const wMultPerk = P("FWeightAffectDodge");
    s.weightDodgeMult = G.BaseWeightAffectDodgeMult * (wMultPerk !== 0 ? Math.abs(wMultPerk) : 1);
    s.weightDodge = wt.total / 100 * s.weightDodgeMult;
    s.dodge = (m.Dodge + P("FCyberCompDodge") * implantCount) - s.weightDodge + P("FDodge") + E("dodge_reduce") +
      E("fullness_dodge") * 2;
    // Class-screen accuracy with no weapon: GetRangeAccuracyNorm(null) / GetMeleeAccuracyNorm(null): base x (1 + Σ
    // accuracy_reduce + ranged_accuracy | melee_accuracy); weapon-class perks enter only with a weapon (merc 7).
    s.accRanged = m.RangeAccuracy * (1 + E("accuracy_reduce") + E("ranged_accuracy"));
    s.accMelee = m.MeleeAccuracy * (1 + E("accuracy_reduce") + E("melee_accuracy"));
    // "Weapons damage %": GetTotalPerkRangeDamageBonus = ΣFRangeDamage + ΣFDamage (merc 2.5); melee likewise
    s.rangeDmgBonus = P("FRangeDamage") + P("FDamage");
    s.meleeDmgBonus = P("FMeleeDamage") + P("FDamage");
    // Crit: GetCritChanceBonus = max(ΣFCritChance + Σcritchance_reduce, 0) (+ off-hand trait, per weapon below);
    // GetCritDamageBonus = ΣFCritDamage + Σcrit_damage (CreatureData.cs)
    s.critBonus = Math.max(P("FCritChance") + E("critchance_reduce"), 0);
    s.rangeCritBonus = Math.max(P("FRangeCritChance") + s.critBonus, 0);
    s.critDmgBonus = P("FCritDamage") + E("crit_damage");
    // Bare hands: GetFinalMeleeCritChance (no weapon) and hands damage round(min/max x OverallMeleeDamageMult(null))
    s.meleeMult = meleeMult(s, null, null);
    s.hands = {
      min: roundInt(m.MeleeDamage.min * s.meleeMult), max: roundInt(m.MeleeDamage.max * s.meleeMult),
      crit: m.MeleeDamage.crit + s.critDmgBonus,
      critChance: clamp(m.MeleeDamage.critChance + s.critBonus + E("melee_crit_chance"), 0, 1),
    };
    // Resists: CreatureSystem.GetResist (merc 2.6) per type. Sheet = profile + every worn item's ResistSheet
    // (ResistSheet.RefreshResists, not broken); flat IResists, aug resist_<type>, weight physical bonus; percent pool.
    s.resist = {};
    const worn = ["helmet", "armor", "leggings", "boots", "backpack", "vest"].map((k) => IDX.items[b.gear[k]]).filter(Boolean);
    for (const t of RESISTS) {
      let flat = m.ResistSheet[t] || 0;
      for (const it of worn) for (const r of Object.values(it.r)) if (r.ResistSheet) flat += r.ResistSheet[t] || 0;
      flat += P("IResists") + fxSum(fx.filter((e) => e.key === "resist_" + t), "resist_" + t, true);
      let pct = P("FResists");
      if (QM.damagetypes[t] && QM.damagetypes[t].phys) {
        flat += roundInt(wt.total * P("FPhysicalResistsWeightModifier"));
        pct += P("FPhysicalResists");
      } else pct += P("FElementalResists");
      let v;
      if (Math.abs(flat) <= 1e-6 && pct < 0) v = pct;
      else {
        v = flat;                                         // OverallResistMult = 1 for the merc
        if (Math.abs(pct) > 1e-6) v *= 1 + pct;
        v *= 1 + E("more_resist_mult");
        v = Math.max(v, 0);
      }
      s.resist[t] = v;
    }
    // Vision: CreatureSystem.GetLos = BaseLosLevel + Σ los_reduce, min 1 (merc 2.7)
    s.los = Math.max(1, m.Los + E("los_reduce", true));
    // Pain: max = (PainThresholdLimit + ΣIMaxPain) x (1 + ΣFMaxPainThreshold); regen = profile regen
    // (PainThreshold effect) + Σpain_threshold_regen + ΣIPainRegen (CreatureData.GetPainRegen) (merc 2.7)
    s.painMax = (m.PainThresholdLimit + P("IMaxPain")) * (1 + P("FMaxPainThreshold"));
    s.painRegen = m.PainThresholdRegen + E("pain_threshold_regen", true) + P("IPainRegen");
    // Satiety per action: floor(min(-1, delta + weightDrain - ΣIStarvStanceBonus) x GetStarvMult) (MoveSystem.
    // GetCaloriesPerAction; merc 2.7); delta -1/-2/-10, weightDrain -round(weight x WeightSatietyDrainMult / 7)
    s.satietyMax = m.StarvationLimit + P("IMaxStarvation");
    const starvMult = Math.max(0.1, 1 + P("FStarvDelta") + E("food_calories"));
    const drain = -roundInt(wt.total * (diff.WeightSatietyDrainMult / G.WeightSatietyDrainMod));
    const stance = P("IStarvStanceBonus");
    s.satiety = {};
    for (const [k, g] of [["Slow", "SlowMoveStarvationMult"], ["Normal", "NormalMoveStarvationMult"], ["Run", "RunMoveStarvationMult"]])
      s.satiety[k] = -Math.floor(Math.min(-1, -G[g] + drain - stance) * starvMult);
    // Wounds: receive mult = (1 + Σwound_chance_mult) x (profile ReceiveWoundChanceMult + ΣFWoundChance)
    // (WoundSystem.GetWoundReceiveMult, PerkSystem.RefreshPerkPassives); attack mult = profile AttackWoundChanceMult
    s.woundReceive = (1 + E("wound_chance_mult")) * (m.ReceiveWoundChanceMult + P("FWoundChance"));
    s.woundAttack = m.AttackWoundChanceMult;
    // Vest: SlotCapacity + ΣIVestSlots + round(Σbonus_vest_slot) (Inventory.UpdateTotalBonusVestSize, merc 6)
    const v = IDX.items[b.gear.vest];
    s.vest = v && v.r.vests ? v.r.vests.SlotCapacity + P("IVestSlots") + E("bonus_vest_slot", true) : null;
    // Third weapon slot: BThirdWeaponSlot (Inventory.EnableAdditionalSlot) (merc 3.7)
    s.thirdSlot = perks.some((p) => p.pa.some((x) => x.name === "BThirdWeaponSlot" && x.value === true));
    return s;
  }

  // CreatureData.OverallMeleeDamageMult (ignoreFiremode; the caller multiplies the fire mode): base x ammo mults +
  // pool (merc 2.5). Hunger and missing-health terms are 0 at full satiety and HP.
  function meleeMult(s, it, ammo) {
    const P = (n) => perkSum(s.perks, n);
    let num = 1, pool = 0;
    if (it) {
      const wr = weaponRec(it);
      num *= ammo ? ammo.DamageMult : 1;
      if (wr.RequiredAmmo === "BatteryCells") pool += P("FBatteryAmmoDamage");
    }
    pool += fxSum(s.fx, "melee_dmg_reduce") + fxSum(s.fx, "more_dmg_mult") + P("FDamage") + P("FMeleeDamage");
    const per = P("FWeightMeleeDmgIncrease");                // GetWeightMeleeDamageModifier
    if (per > 0) pool += per * Math.floor(s.weight.total / Math.max(1, P("IKiloDmgThreshold")));
    return num + pool;
  }

  /* ---------------------------------------------------------------- one attack vs one target (PLN-5; combat) */
  function ammoFor(it) {
    // ammo the weapon takes: AmmoType == RequiredAmmo (WeaponComponent.RequireAmmo); otherwise its DefaultAmmoId
    const wr = weaponRec(it);
    if (!wr) return [];
    if (!wr.RequiredAmmo) return wr.DefaultAmmoId && IDX.items[wr.DefaultAmmoId] ? [IDX.items[wr.DefaultAmmoId]] : [];
    return QM.items.filter((a) => !a.h && a.r.ammo && a.r.ammo.AmmoType === wr.RequiredAmmo);
  }

  function target(unitId, bodyId, diff) {
    const u = IDX.units[unitId], bt = IDX.bodytypes[bodyId];
    if (!u || !bt) return null;
    // CreatureSystem.cs:281-313: BaseDodge = body Dodge + DodgeMod; resist sheet = body + ResistMod, x EnemyResistance
    // (OverallResistMult); HP = round((body Health + HealthMod) x EnemyHealth)
    const resist = {};
    for (const t of RESISTS) resist[t] = ((bt.ResistSheet[t] || 0) + ((u.ResistMod || {})[t] || 0)) * diff.EnemyResistance;
    return {
      unit: u, body: bt, hp: roundInt((bt.Health + u.HealthMod) * diff.EnemyHealth), dodgeBase: bt.Dodge + u.DodgeMod,
      dodge: (bt.Dodge + u.DodgeMod) * diff.EnemyDodgeMult, resist, immune: [...(bt.Immunity || []), ...(u.AdditImmunity || [])],
    };
  }

  // DamageSystem.FalloffDamage (DamageSystem.cs:420): past range lose round(step x tiles over); inside an optic's
  // effective start lose round(step x tiles short); step = dmg x falloff, |step| at least 1 when nonzero.
  function falloffDamage(dmg, dist, start, range, falloff) {
    const step = (d) => { const x = d * falloff; return x > 0 && x < 1 ? 1 : x < 0 && x > -1 ? -1 : x; };
    if (dist > range) return dmg - roundInt(step(dmg) * (dist - range));
    if (start > 0 && dist < start) return dmg - roundInt(step(dmg) * (start - dist));
    return dmg;
  }
  // DamageSystem.CalculateDamage (DamageSystem.cs:317): x 1.75^(-0.035 x resist x max(0, 1 - pen)), floor 1
  const afterResist = (dmg, resist, pen) =>
    Math.max(1, roundInt(dmg * Math.pow(G.ExponentCoef, -G.CurveSmoothingCoef * resist * Math.max(0, 1 - pen))));
  const reduction = (resist) => 1 - Math.pow(G.ExponentCoef, -G.CurveSmoothingCoef * resist);

  function attack(s, slot, tgt, dist, b) {
    const g = b.gear[slot];
    const it = g && IDX.items[g.id];
    const wr = weaponRec(it);
    if (!wr) return null;
    const P = (n, wc, wsc) => perkSum(s.perks, n, wc, wsc);
    const E = (k, r) => fxSum(s.fx, k, r);
    const melee = isMelee(it);
    const loaded = IDX.items[g.ammo] || IDX.items[wr.DefaultAmmoId] || ammoFor(it)[0];
    const out = { item: it, melee, ammo: loaded, modes: [] };
    if (!loaded || !loaded.r.ammo) return out;
    const wc = wr.WeaponClass, wsc = wr.WeaponSubClass;
    // off-hand crit: weapons in the other weapon slots with FOffHandCritBonus (CreatureData.GetOffhandCritBonus)
    let offhand = 0;
    for (const o of ["primary", "secondary", "third"]) {
      if (o === slot || !b.gear[o] || !IDX.items[b.gear[o].id]) continue;
      offhand += trait(weaponRec(IDX.items[b.gear[o].id]).Traits, "FOffHandCritBonus") || 0;
    }
    const critBonusBase = Math.max(P("FCritChance") + offhand + E("critchance_reduce"), 0);   // GetCritChanceBonus
    (wr.Firemodes || []).forEach((fmId, i) => {
      const fm = QM.firemodes[fmId];
      if (!fm) return;
      // WeaponComponent.OverridenAmmo: per-firemode OverrideAmmo unless "none"; HasModifierAmmo when it differs
      const oId = (wr.OverrideAmmo || [])[i];
      const ov = (oId && oId !== "none" && IDX.items[oId]) || loaded;
      const A = ov.r.ammo, L = loaded.r.ammo;
      const hasMod = !!wr.RequiredAmmo && ov.id !== loaded.id;
      const traits = [...(wr.Traits || [])];
      const ammoTraits = A.Traits || [];
      let acc, mult, critChanceBase, critDmg, dmgMin, dmgMax, casts, pellets, range = 1, falloff = 0, start = 0, laser = false;
      if (!melee) {
        // CreatureData.GetRangeAccuracyNorm (combat 2.1)
        acc = s.merc.RangeAccuracy + fm.Accuracy + wr.BonusAccuracy + P("FRangeAccuracy", wc, wsc) +
          P("FMarksmanAccuracy", wc, wsc) + P("FAccuracyBonus", wc, wsc) + (wc === "Pistol" ? P("FPistolAccuracy", wc, wsc) : 0);
        if (hasMod) acc *= L.AccuracyMult;
        acc = acc * A.AccuracyMult * (1 + E("accuracy_reduce") + E("ranged_accuracy"));
        // CreatureData.OverallRangeDamageMult (combat 3.5)
        mult = fm.DamageMult * A.DamageMult * (hasMod ? L.DamageMult : 1);
        let pool = ({ Shells: P("FShellAmmoDamage"), Bullets: P("F9mm42AmmoDamage"), Medium: P("F9mm42AmmoDamage"),
          Heavy: P("FHeavyAmmoDamage"), BatteryCells: P("FBatteryAmmoDamage") })[wr.RequiredAmmo] || 0;
        if (wc === "Machinegun" || wc === "Minigun") pool += P("FMachineGunDamage");
        pool += P("FRangeDamage", wc) + P("FDamage") + E("more_dmg_mult");
        mult += pool;
        // crit: ammo DmgCritChance + GetRangeCritChanceBonus (+ modifier ammo) (combat 3.4)
        critChanceBase = A.DmgCritChance + Math.max(P("FRangeCritChance") + critBonusBase, 0) + (hasMod ? L.DmgCritChance : 0);
        critDmg = wr.Damage.crit + s.critDmgBonus;
        dmgMin = wr.Damage.min; dmgMax = wr.Damage.max;
        // casts: WeaponCastsCount + added projectiles when AmmoPerShot <= casts (Creature.ProcessShooting:1671)
        casts = fm.WeaponCastsCount + (fm.AmmoPerShot <= fm.WeaponCastsCount ? E("added_projectile", true) + P("IAddedProj") : 0);
        pellets = wc === "GrenadeLauncher" ? 1 : A.BulletCastsPerShot;
        // range: WeaponComponent.GetRange + CreatureData.GetFirearmRangeBonus (combat 3.3)
        start = trait(traits, "IEffRangeStarts") || 0;
        range = wr.Range + A.RangeBonus + start + (trait(traits, "IAddedEffectiveRange") || 0) + P("IWeaponDistance") +
          E("firearm_range", true) + (start ? P("IOpticalRange") : 0) + P("IAddedPistolRange", wc, wsc) + (hasMod ? L.RangeBonus : 0);
        falloff = Math.max(wr.Falloff + (trait(traits, "FFalloffBonus") || 0) + E("falloff_bonus") +
          (trait(traits, "BSuppressor") ? P("FSandmanFalloff") : 0), 0);
        laser = !!trait(traits, "BLaserSight");
      } else {
        // Player.ProcessMeleeAttackOnEnemy (combat 7.1): weapon dice + creature melee dice (DmgInfo operator +
        // sums min, max, critChance, critDmg); accuracy GetMeleeAccuracyNorm; mult x firemode DamageMult
        acc = s.merc.MeleeAccuracy + fm.Accuracy + wr.BonusAccuracy + P("FMeleeAccuracy", wc, wsc) + P("FAccuracyBonus", wc, wsc);
        if (hasMod) acc *= L.AccuracyMult;
        acc = acc * A.AccuracyMult * (1 + E("accuracy_reduce") + E("melee_accuracy"));
        if (wr.GetMeleeDamageFromCreature) { dmgMin = s.merc.MeleeDamage.min; dmgMax = s.merc.MeleeDamage.max; critDmg = s.merc.MeleeDamage.crit; }
        else { dmgMin = wr.Damage.min + s.merc.MeleeDamage.min; dmgMax = wr.Damage.max + s.merc.MeleeDamage.max; critDmg = wr.Damage.crit + s.merc.MeleeDamage.crit; }
        critDmg += s.critDmgBonus;
        critChanceBase = A.DmgCritChance + (wr.GetMeleeDamageFromCreature ? 0 : s.merc.MeleeDamage.critChance) + critBonusBase + (hasMod ? L.DmgCritChance : 0);
        mult = meleeMult(s, it, A) * fm.DamageMult;
        casts = fm.WeaponCastsCount + P("IMultiHit", wc) + E("multi_hit", true);
        pellets = 1;
      }
      // Run penalty: x (1 - 0.25 x GetSprintAccDebuffMult) (combat 2.1)
      if (b.move === "Run") acc = Math.max(acc * (1 - G.RunAccuracyDebuff * (1 + P("FSprintAccDebuff") + E("sprint_accuracy_mult"))), 0);
      const inRange = melee || (dist <= range && !(start > 0 && dist < start));   // DamageSystem.IsWithinEffectiveRange
      if (laser) acc = G.CapAccuracy;
      const row = { fm: fmId, fmName: fm.name, acc, mult, casts, pellets, range, falloff, start, ammo: ov, hasMod,
        dmgMin, dmgMax, critDmg, ammoPerShot: fm.AmmoPerShot, laser };
      // armour penetration: ammo trait FArmorPenetration + ΣFArmorPenetration(class) (CreatureData.GetArmorPenetration)
      row.pen = (trait(ammoTraits, "FArmorPenetration") || 0) + P("FArmorPenetration", wc);
      if (tgt) {
        // hit: clamp(acc - dodge, 0.05, 0.95); laser sight in effective range -> 0.95 (combat 2.3)
        const raw = acc - tgt.dodge;
        row.hit = laser && inRange ? G.CapAccuracy : clamp(raw, G.MinHitChance, G.CapAccuracy);
        // crit: clamp((base + max(0, raw - 0.95) x 0.5) x income mult 1, 0, 1); laser in range -> no crit (combat 3.4)
        row.crit = laser && inRange ? 0 : clamp(critChanceBase + Math.max(0, raw - G.CapAccuracy) * G.OvercapCritModifier, 0, 1);
        row.overcap = Math.max(0, raw - G.CapAccuracy) * G.OvercapCritModifier;
        // target resist: lowest over the damage type's ResistTypes (DamageSystem.CalculateMinimalResist)
        const dt = QM.damagetypes[A.DmgType];
        const types = dt ? dt.rt : [A.DmgType];
        row.dmgType = A.DmgType;
        row.resist = Math.min(...types.map((t) => tgt.resist[t] ?? 0));
        row.immune = tgt.immune.indexOf(A.DmgType) >= 0;
        // per projectile: roll, crit = round(d x critDmg), falloff, x mult (/ pellets when > 1), floor 1, then resist
        const perMult = pellets > 1 ? mult / pellets : mult;
        const one = (d, crit) => {
          let x = crit ? roundInt(d * critDmg) : d;
          if (!melee) x = falloffDamage(x, dist, start, range, falloff);
          x = Math.max(1, roundInt(x * perMult));
          return row.immune ? 0 : afterResist(x, row.resist, row.pen);
        };
        let nMin = Infinity, nMax = 0, cMin = Infinity, cMax = 0, nSum = 0, cSum = 0, n = 0;
        for (let d = dmgMin; d <= dmgMax; d++) {
          const a = one(d, false), c = one(d, true);
          nMin = Math.min(nMin, a); nMax = Math.max(nMax, a); cMin = Math.min(cMin, c); cMax = Math.max(cMax, c);
          nSum += a; cSum += c; n++;
        }
        n = n || 1;
        row.hitDmg = [nMin, nMax]; row.critHitDmg = [cMin, cMax];
        row.meanHit = (1 - row.crit) * nSum / n + row.crit * cSum / n;
        // expected damage per trigger pull: casts x pellets x hit x crit-weighted mean (SPEC § 4)
        row.expected = casts * pellets * row.hit * row.meanHit;
        row.reduction = row.immune ? 1 : reduction(row.resist * Math.max(0, 1 - row.pen));
      }
      out.modes.push(row);
    });
    return out;
  }

  window.QMCalc = { IDX, RESISTS, sheet, attack, target, ammoFor, perkAt, activePerks, bodySlots, canImplant,
    weaponRec, isMelee, reduction, roundInt, falloffDamage, afterResist };
})();
