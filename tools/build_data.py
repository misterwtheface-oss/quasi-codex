"""Build the Quasimorph Codex's shipped data + art from the sibling ../_quasi_extract datamine.

usage: python tools/build_data.py [--strict] [--force]

In:   ../_quasi_extract/data/app/*.json (built there by tools/build_app_data.py; every join and game rule is decided
      there with its code citation, never here: PRD P2)
      ../_quasi_extract/assets/images/Sprite/ (icons via the provenance paths in data/app), assets/fonts/ (Noto Sans,
      the game's face: notes/research_ui.md § 1)
Out:  data/data.js          window.QM = {...} (SPEC § 3; the only data file the app loads)
      data/provenance.json  every shipped asset -> its source file in the extract
      assets/icons|ui|fonts, precache-list.json, then ../tools/app/stamp_cache.py
Guards (A-provenance-guards, DAT-2..4): dangling ids, duplicate ids, a missing icon on any row except the 61 known
implicit melee-ammo rows (and the 2 other known nulls), the boss profile or a test row in the output, and data over
budget are errors; every path in data.js exists and has provenance. --strict exits non-zero on any error.
"""
import hashlib
import json
import os
import re
import sys

APP = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WS = os.path.dirname(APP)
X = os.path.join(WS, '_quasi_extract')
DATA = os.path.join(X, 'data', 'app')
sys.path.insert(0, os.path.join(WS, 'tools', 'app'))
from assets import Shipper  # noqa: E402

STRICT = '--strict' in sys.argv
sh = Shipper(APP, X, force='--force' in sys.argv)
errors = sh.errors
BUDGET = 3_500_000  # DAT-2
KNOWN_NO_ICON = {'shatter_grenade', 'ron_shock_wrist'}  # no name / icon key in the game (extract CONTEXT_MAP § App data)
EXCLUDE_MERCS = {'john_hawkwood_boss'}  # D-004


def load(name):
    with open(os.path.join(DATA, f'{name}.json'), encoding='utf-8') as f:
        return json.load(f)


def icon(ref, group, what, required=True):
    """provenance-tagged {path, source} from the extract -> shipped, versioned URL; missing = error"""
    if not ref:
        if required:
            errors.append(f'{what}: no icon')
        return None
    return sh.ver(sh.ship(ref['path'], group))


# ---- items (IDX-1, PLN-2/3) ----------------------------------------------------------------------------------
NOISE = {'Categories', 'Disassembly', 'RepairItemIds', 'InventoryWidthSize', 'CanPutInVest', 'MinRandomAmmoCount',
         'DropChanceOnBroken', 'MinAmmoAmount', 'MaxAmmoAmount', 'Downgrade', 'Upgrade', 'Sidegrade', 'HideHair',
         'GarbageItemId', 'ShowConfirmBox', 'CanBaronUse', 'OverrideProjectileId', 'ProjectileId'}
SKIP_TABLES = {'trash', 'repairs', 'datadisks', 'pactcomponents', 'expgainers', 'skulls'}


def kind_of(it):
    """index section per IDX-1, from the item's record tables (an item can carry several records)"""
    t = set(it['tables'])
    if 'augmentations' in t:
        return 'aug'
    if 'implants' in t:
        return 'implant'
    if 'fixation_medicine' in t:
        return 'medicine'
    p = it['primary']
    return {'rangeweapons': 'weapon', 'meleeweapons': 'weapon', 'throwingweapons': 'weapon', 'ammo': 'ammo',
            'armors': 'armor', 'helmets': 'armor', 'leggings': 'armor', 'boots': 'armor', 'vests': 'armor',
            'backpacks': 'armor', 'consumables': 'consumable', 'grenades': 'grenade', 'general_devices': 'device',
            'placeable_devices': 'device'}.get(p)


items_x = load('items')
items, item_ids = [], set()
for it in items_x:
    k = kind_of(it)
    if not k or it['id'] == 'placeholder_ammo':  # placeholder_ammo: runtime stand-in (WeaponComponent.OverridenAmmo)
        continue
    hidden = it['id'].startswith('implicted_')  # built-in melee ammo: no name / icon in the game, used by calc only
    if not it['name'] and not hidden and it['id'] not in KNOWN_NO_ICON:
        errors.append(f'item {it["id"]}: no name')
    rec = {t: {f: v for f, v in r.items() if f not in NOISE} for t, r in it['records'].items() if t not in SKIP_TABLES}
    row = {'id': it['id'], 'n': it['name'], 'd': it['desc'], 'k': k, 'p': it['primary'], 'tl': it['techLevel'],
           'pr': it['price'], 'w': it['weight'], 'r': rec,
           'ic': icon(it['icon'], 'icons', f'item {it["id"]}', required=not hidden and it['id'] not in KNOWN_NO_ICON)}
    if hidden:
        row['h'] = 1
    for key in ('effects', 'aug', 'implant'):
        if key in it:
            row[key] = it[key]
    items.append(row)
    item_ids.add(it['id'])

# ---- perks, classes, mercs (IDX-2..4, PLN-1) -------------------------------------------------------------------
perks = []
for p in load('perks'):
    perks.append({'id': p['id'], 'b': p['base'], 'g': p['grade'], 't': p['type'], 'tt': p['typeText'], 'n': p['name'],
                  'd': p['desc'], 'lv': p['levelUp'], 'nx': p['next'], 'xp': p['expToLevel'],
                  'wcl': p['weaponClassLimit'], 'wscl': p['weaponSubClassLimit'], 'cl': p['classes'],
                  'pa': p['parameters'], 'ln': p['lines'], 'ac': p.get('activationCost'), 'du': p.get('duration'),
                  'cd': p.get('cooldown'), 'ic': icon(p['icon'], 'icons', f'perk {p["id"]}', required=False)})
perk_ids = {p['id'] for p in perks}
classes = [{'id': c['id'], 'n': c['name'], 'pk': c['perks'], 'ni': c['niche'], 'ic': icon(c['icon'], 'ui', f'class {c["id"]}'),
            'sic': icon(c['smallIcon'], 'icons', f'class {c["id"]} small')} for c in load('classes')]
mercs = [{k: v for k, v in m.items() if k not in ('Id', 'ActorId', 'SkinIndex', 'HairType', 'HairColorHex',
                                                    'VoiceBank', 'ModifyStartCost', 'ModifyStep', 'ModifyLevelLimit')}
         for m in load('mercs') if m['id'] not in EXCLUDE_MERCS]

# ---- pacts, curses (IDX-5) --------------------------------------------------------------------------------------
skull_icon = {it['id']: it['icon'] for it in items_x if it['primary'] == 'skulls'}
pacts = [{'id': p['id'], 'bf': p['bramfatura'], 'tier': p['tier'], 'n': p['name'], 'cap': p['caption'],
          'd': p['desc'], 'cv': p['curseValue'], 'rc': p['recharge'], 'sk': p['skulls'],
          'ic': icon(p['icon'], 'icons', f'pact {p["id"]}', required=False)
          or icon(skull_icon.get((p['skulls'] or [None])[0]), 'icons', f'pact {p["id"]} skull')} for p in load('pacts')]
TOKEN = re.compile(r'%[A-Za-z][^%\s]*%|<no value>|<invalid')  # an unfilled %Param:Format% (IDX-5, cards)
for p in pacts:
    if p['d'] and TOKEN.search(p['d']):
        errors.append(f'pact {p["id"]}: unresolved token in description')
curses = [{'id': c['id'], 'bf': c['bramfatura'], 'lvl': c['level'], 'n': c['name'], 'd': c['desc']}
          for c in load('curses')]

# ---- enemies (IDX-6, PLN-5) -------------------------------------------------------------------------------------
UNIT_KEEP = ('BodyTypes', 'HealthMod', 'DodgeMod', 'RangeAccuracyMod', 'MeleeAccuracyMod', 'ResistMod',
             'ActionPointsMod', 'Los', 'MeleeDamageMod', 'AdditImmunity', 'PrimaryWeapon', 'SecondaryWeapon', 'Head',
             'Armor', 'Leggings', 'Boots', 'GrantedAugmentations', 'GrantedImplants', 'EquipmentTechLevelBonus')
units = []
for u in load('units'):
    name = u['name'] or ' / '.join(dict.fromkeys(u['factionNames'].values())) or None
    units.append(dict({k: u[k] for k in UNIT_KEEP}, id=u['id'], n=name, d=u['desc'],
                      ic=icon(u['portrait'], 'icons', f'unit {u["id"]}', required=False)))
BODY_KEEP = ('Id', 'CreatureClass', 'Health', 'PainThresholdLimit', 'MeleeDamage', 'ResistSheet', 'WoundSlots',
             'BaseActionPoints', 'MeleeAccuracy', 'RangeAccuracy', 'Dodge', 'Immunity', 'Immobile', 'CanFly')
bodytypes = [{k: b[k] for k in BODY_KEEP} for b in load('bodytypes')]

# ---- body (IDX-7, PLN-2) ----------------------------------------------------------------------------------------
WS_KEEP = ('Id', 'SlotType', 'NatureType', 'ImplicitBonusEffects', 'ImplicitPenaltyEffects', 'SlotWeight',
           'BareHandWeapon', 'ImplantSocketsDefault', 'ImplantSocketsMin', 'ImplantSocketsMax', 'name',
           'amputatedName', 'coreLines', 'amputationLines', 'bonusLines', 'penaltyLines')
woundslots = [dict({k: w[k] for k in WS_KEEP}, ic=icon(w['icon'], 'icons', f'woundslot {w["Id"]}', required=False))
              for w in load('woundslots')]
woundeffects = [{'id': e['Id'], 'l': e['label'], 'f': e['ValueFormat'], 'ic': e['TooltipIconTag'],
                 'fx': e['IsFixable']} for e in load('woundeffects')]
for e in woundeffects:
    if not e['l']:
        errors.append(f'wound effect {e["id"]}: no label (IDX-7)')

# ---- tables the planner computes from (DAT-1) -------------------------------------------------------------------
firemodes = {f['Id']: {k: v for k, v in f.items() if k not in ('Id', 'DelayInSecsBetweenShots')} for f in load('firemodes')}
damagetypes = {d['Id']: {'n': d['name'], 'rt': d['ResistTypes'], 'phys': d['IsPhysical']} for d in load('damagetypes')}
traits = {t['Id']: {'n': t['name'], 'd': t['desc'], 'pa': t['Parameters'], 'neg': t['IsNegative'],
                    'ic': t['TooltipIconTag']} for t in load('traits')}
for t in traits.values():
    if t['d'] and TOKEN.search(t['d']):
        errors.append(f'trait {t["n"]}: unresolved token in description')
for p in perks:
    if p['d'] and TOKEN.search(p['d']):
        errors.append(f'perk {p["id"]}: unresolved token in description')
mechanics = load('mechanics')
ticons = {tag: sh.ver(sh.ship(ref['path'], 'ti', name=tag)) for tag, ref in load('tooltipicons').items() if tag}

# ---- UI sprites and fonts (DESIGN.md § Signature, research_ui.md) ----------------------------------------------
UI = ['tooltypeGreenBorder @803', 'tooltypeGreenHeaderBorder @758', 'tooltypeRedBorder @781', 'slothItem @841',
      'slothHovered @776', 'slothEmpty @752', 'RegularButton_Normal @16507', 'RegularButton_Hover @19190',
      'RegularButton_Pressed @17801', 'MenuButton_Normal @16200', 'MenuButton_Selected @15261',
      'dropdownBackground @16970', 'headerBackground @20517']
ui = {}
for key in UI:
    name = key.split(' @')[0]
    ui[name] = sh.ver(sh.ship(f'assets/images/Sprite/{key}.png', 'ui', name=name))
KEEP = ''.join(chr(c) for c in range(0x20, 0x7f)) + '–—‘’“”…×·°±≤≥→←↑↓€£ÀÁÂÄÇÈÉÊËÍÎÏÑÓÔÖÚÛÜàáâäçèéêëíîïñóôöúûü'
fonts = {'regular': sh.ver(sh.font('assets/fonts/NotoSans-Regular.ttf', 'NotoSans-Regular', KEEP)),
         'bold': sh.ver(sh.font('assets/fonts/NotoSans-Bold.ttf', 'NotoSans-Bold', KEEP))}
sh.copy(os.path.join(X, 'assets', 'fonts', 'OFL.txt'), 'fonts', 'OFL.txt')

# ---- guards -----------------------------------------------------------------------------------------------------
woundslot_ids = {w['Id'] for w in woundslots}
for group, rows, key in (('items', items, 'id'), ('perks', perks, 'id'), ('units', units, 'id'),
                         ('woundslots', woundslots, 'Id'), ('pacts', pacts, 'id')):
    seen = set()
    for r in rows:
        if r[key] in seen:
            errors.append(f'{group}: duplicate id {r[key]}')
        seen.add(r[key])
for c in classes:
    for p in c['pk']:
        if p not in perk_ids:
            errors.append(f'class {c["id"]}: perk {p} missing')
for c in classes:  # IDX-17: niche lists only perks of that class
    for part in ('groups', 'weapons'):
        for k, ps in c['ni'][part].items():
            if any(x not in c['pk'] for x in ps):
                errors.append(f'class {c["id"]}: niche {part} {k} names a perk outside the class')
for p in perks:
    if p['nx'] and p['nx'] not in perk_ids:
        errors.append(f'perk {p["id"]}: next {p["nx"]} missing')
for m in mercs:
    if m['TalentPerkId'] not in perk_ids:
        errors.append(f'merc {m["id"]}: talent {m["TalentPerkId"]} missing')
    for w in m['WoundSlots']:
        if w not in woundslot_ids:
            errors.append(f'merc {m["id"]}: wound slot {w} missing')
for it in items:
    for t, r in it['r'].items():
        for f in ('Firemodes',):
            for fm in r.get(f) or []:
                if fm not in firemodes:
                    errors.append(f'item {it["id"]}: firemode {fm} missing')
        for f in ('DefaultAmmoId',):
            if r.get(f) and r[f] not in item_ids:
                errors.append(f'item {it["id"]}: default ammo {r[f]} missing')
        for oa in r.get('OverrideAmmo') or []:
            if oa and oa != 'none' and oa not in item_ids:  # "none" = no override (ItemInteractionSystem.cs:662)
                errors.append(f'item {it["id"]}: override ammo {oa} missing')
        for tr in r.get('Traits') or []:
            if tr not in traits:
                errors.append(f'item {it["id"]}: trait {tr} missing')
    for s in (it.get('aug') or {}).get('slots', []):
        if s['id'] not in woundslot_ids:
            errors.append(f'aug {it["id"]}: wound slot {s["id"]} missing')
bt_ids = {b['Id'] for b in bodytypes}
for u in units:
    for b in u['BodyTypes']:
        if b not in bt_ids:
            errors.append(f'unit {u["id"]}: body type {b} missing')
if len(mercs) != 17 or any(m['id'] in EXCLUDE_MERCS for m in mercs):
    errors.append(f'mercs: {len(mercs)} rows, expected 17 without the boss profile (DAT-4)')
no_icon = [i['id'] for i in items if not i['ic']]
odd = [i for i in no_icon if not i.startswith('implicted_') and i not in KNOWN_NO_ICON]
if odd:
    errors.append(f'items without icon beyond the known nulls: {odd}')

dossiers = load('dossiers')  # IDX-19: authored analysis, refs checked in the extract; dangling ids here are errors
cls_ids = {c['id'] for c in classes}
for m in mercs:
    d = dossiers['mercs'].get(m['id'])
    if not d:
        errors.append(f'merc {m["id"]}: no dossier')
        continue
    for c in d['classes'] + d['avoid']:
        if c['id'] not in cls_ids:
            errors.append(f'dossier {m["id"]}: class {c["id"]} missing')

fx = load('factions')  # IDX-20: faction cards; reward/unlock ids link to item cards when the codex ships that item
item_ids = {i['id'] for i in items}
unlinked = set()
for f in fx['factions']:
    f['ic'] = icon(f.pop('icon'), 'ui', f'faction {f["id"]}')
    f['sic'] = icon(f.pop('smallIcon'), 'icons', f'faction {f["id"]} small')
    for pool in f['rewards'].values():
        for tier in pool:
            for r in tier['items']:
                refs = r.get('unlocks', []) if r.get('unlockType', 'ProductionItem') == 'ProductionItem' else []
                unlinked |= {x['id'] for x in [r] + refs if 'unlocks' not in x and x['id'] not in item_ids}
print(f'faction reward items with no codex card (shown as plain names): {len(unlinked)}')
fdoss = load('faction_dossiers')
for f in fx['factions']:
    if f['id'] not in fdoss['factions']:
        errors.append(f'faction {f["id"]}: no dossier')

meta = load('meta')
out = {'meta': meta, 'items': items, 'perks': perks, 'classes': classes, 'mercs': mercs, 'pacts': pacts,
       'curses': curses, 'units': units, 'bodytypes': bodytypes, 'woundslots': woundslots,
       'woundeffects': woundeffects, 'firemodes': firemodes, 'damagetypes': damagetypes, 'traits': traits,
       'mechanics': mechanics, 'ticons': ticons, 'ui': ui, 'fonts': fonts, 'dossiers': dossiers, 'factions': fx, 'fdossiers': fdoss}


def walk(o):
    if isinstance(o, dict):
        for v in o.values():
            yield from walk(v)
    elif isinstance(o, list):
        for v in o:
            yield from walk(v)
    elif isinstance(o, str) and o.startswith('assets/'):
        yield o


sh.check(walk(out))
body = json.dumps(out, ensure_ascii=False, separators=(',', ':'))
out_v = hashlib.md5(body.encode('utf-8')).hexdigest()[:8]
js = f'window.QM={{"v":"{out_v}",' + body[1:] + ';\n'
size = len(js.encode('utf-8'))
if size > BUDGET:
    errors.append(f'data.js {size:,} bytes over budget {BUDGET:,} (DAT-2)')
for e in errors[:40]:
    print('ERROR', e)
if len(errors) > 40:
    print(f'... {len(errors) - 40} more errors')
if errors and STRICT:
    sys.exit(1)
os.makedirs(os.path.join(APP, 'data'), exist_ok=True)
with open(os.path.join(APP, 'data', 'data.js'), 'w', encoding='utf-8', newline='\n') as f:
    f.write(js)

# Offline (sw.js): every URL the app can fetch beyond the shell, exactly as requested (with ?v=).
urls = sorted(set(walk(out)) | {f'data/data.js?v={hashlib.md5(js.encode("utf-8")).hexdigest()[:8]}'})
with open(os.path.join(APP, 'precache-list.json'), 'w', encoding='utf-8', newline='\n') as f:
    json.dump({'v': hashlib.md5('\n'.join(urls).encode()).hexdigest()[:8], 'urls': urls}, f, indent=0)
    f.write('\n')
sh.write_provenance()
print(f'items {len(items)} (no icon {len(no_icon)}) | perks {len(perks)} | classes {len(classes)} | mercs {len(mercs)} | '
      f'pacts {len(pacts)} | units {len(units)} | woundslots {len(woundslots)} | assets {len(sh.prov)} | '
      f'errors {len(errors)}')
print(f'data.js {size:,} bytes (budget {BUDGET:,})')
stamp = os.path.join(WS, 'tools', 'app', 'stamp_cache.py')
if os.path.isfile(stamp) and os.path.isfile(os.path.join(APP, 'index.html')):
    os.system(f'python "{stamp}" "{APP}"')
