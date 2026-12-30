// One finished sample character for each class, for the class tab preview. Not part of the app itself.
import { CLASS_TABS } from '../../src/ClassTab';
import { emptyChoices, featsAt, extraSkillCount, featSlots, featsForSlot, grantedSkills, prereqStatus, skillRanksAt, type Choices } from '../../src/engine/character';
import { addLines } from '../../src/engine/equipment';
import { pickedActions, pickKey, pickOptions, pickSources, pickValue } from '../../src/engine/picks';
import { canRepeat, spellSlots, spellsForSlot } from '../../src/engine/spells';
import { DEITIES } from '../../src/rules/deities';
import { CLASS_KITS } from '../../src/rules/equipment';
import { classes, heritages, ancestries, backgrounds } from '../../src/rules/pf2e';
import { SOURCE_BOOKS, setActiveSystem } from '../../src/rules/sources';
import { subclassGroups } from '../../src/rules/subclasses';
import { ATTRIBUTES, skillsFor, type Attribute, type Skill } from '../../src/rules/types';

interface Sample {
  name: string; level: number; ancestry: string; background: string; /** Attributes to raise, best first (after the key one). */ attrs: Attribute[]; skills: Skill[];
  /** Part of the name of the subclass option, one for each group. */ sub?: string[]; feats?: string[]; /** Choices the class makes: ikons, implements, apparitions... */ picks?: Record<string, string>;
  /** Kit option and extra gear. */ kit?: number; gear?: string[]; deity?: string; key?: Attribute; play?: Record<string, string>; effects?: Record<string, number>; damage?: number; tempHp?: number;
}
const SAMPLES: Record<string, Sample> = {
  animist: { name: 'Ember Vale', level: 7, ancestry: 'leshy', background: 'herbalist', attrs: ['con', 'dex', 'cha'], skills: ['Medicine', 'Diplomacy'], sub: ['liturgist'], feats: ['Circle of Spirits', "Apparition's Enhancement", 'Roaring Heart'], picks: { 'apparition-1': 'steward-of-stone-and-fire', 'apparition-2': 'witness-to-ancient-battles', 'apparition-3': 'custodian-of-groves-and-gardens' }, kit: 0 },
  barbarian: { name: 'Hroldra Ironmane', level: 6, ancestry: 'dwarf', background: 'gladiator', attrs: ['con', 'dex', 'wis'], skills: ['Athletics', 'Intimidation', 'Survival'], sub: ['dragon'], feats: ['Sudden Charge', 'No Escape', 'Scars of Steel', "Dragon's Rage Breath"], kit: 0 },
  champion: { name: 'Seris Dawnward', level: 11, ancestry: 'human', background: 'squire', attrs: ['cha', 'con', 'wis'], skills: ['Religion', 'Diplomacy', 'Athletics'], sub: ['justice'], feats: ["Deity's Domain", 'Divine Grace', 'Mercy', 'Smite'], picks: { blessing: 'armament' }, kit: 0, gear: ['Longsword'], deity: 'Iomedae', key: 'str' },
  commander: { name: 'Captain Oriel Vance', level: 7, ancestry: 'human', background: 'conscript', attrs: ['str', 'con', 'wis'], skills: ['Society', 'Diplomacy', 'Athletics'], feats: ['Combat Assessment', 'Tactical Expansion', "Banner's Inspiration", 'Reactive Strike'], picks: { 'tactic-1': 'gather-to-me', 'tactic-2': 'strike-hard', 'tactic-3': 'pincer-attack', 'tactic-4': 'defensive-retreat', 'tactic-7-1': 'shields-up' }, kit: 0, play: { squad: 'Brakka|Ember|Seris' } },
  exemplar: { name: 'Kaveh of the Broken Crown', level: 7, ancestry: 'human', background: 'gladiator', attrs: ['con', 'dex', 'cha'], skills: ['Athletics', 'Performance', 'Acrobatics'], feats: ['Vow of Mortal Defiance', 'Leap the Falls', 'Only the Worthy', 'Flow of War'], picks: { 'ikon-1': 'gleaming-blade', 'ikon-2': 'victor-s-wreath', 'ikon-3': 'skin-hard-as-horn' }, kit: 0, key: 'str' },
  guardian: { name: 'Bastion Orrick', level: 6, ancestry: 'dwarf', background: 'guard', attrs: ['con', 'wis', 'dex'], skills: ['Athletics', 'Intimidation'], feats: ['Shoulder Check', 'Shielding Taunt', 'Flying Tackle', 'Retaliating Rescue'], kit: 0 },
  gunslinger: { name: 'Marlow Quick', level: 9, ancestry: 'halfling', background: 'gambler', attrs: ['wis', 'cha', 'con'], skills: ['Deception', 'Thievery', 'Acrobatics'], sub: ['pistolero'], feats: ['Hit the Dirt!', 'Pistol Twirl', 'Alchemical Shot', "Pistolero's Challenge", 'Bullet Split'], kit: 0, gear: ['Crossbow'] },
  inventor: { name: 'Tamsin Cogwell', level: 7, ancestry: 'gnome', background: 'tinker', attrs: ['str', 'con', 'dex'], skills: ['Crafting', 'Arcana', 'Society'], sub: ['weapon'], feats: ['Explosive Leap', 'Searing Restoration', 'Megaton Strike', 'Megavolt'], picks: { 'sub:innovation-weapon/base': 'Warhammer', 'sub:innovation-weapon/mod-1': 'initial-hefty-composition', 'sub:innovation-weapon/mod-2': 'breakthrough-manifold-alloy' }, kit: 1 },
  investigator: { name: 'Inspector Quill', level: 6, ancestry: 'ratfolk', background: 'detective', attrs: ['dex', 'wis', 'con'], skills: ['Society', 'Stealth', 'Thievery'], sub: ['empiricism'], feats: ["That's Odd", 'Person of Interest', 'Strategic Assessment', 'Connect the Dots'], kit: 0, gear: ['Hand Crossbow', 'Rapier'], play: { 'case-1': 'The Case of the Silent Bell', 'ask-1': 'Who stole the temple bell?', 'clue-1': 'Rope fibers in the tower, muddy boots' } },
  kineticist: { name: 'Cinder Halloway', level: 6, ancestry: 'human', background: 'miner', attrs: ['dex', 'wis', 'str'], skills: ['Athletics', 'Survival', 'Acrobatics'], feats: ['Burning Jet', 'Flying Flame', 'Scorching Column', 'Thermal Nimbus', 'Blazing Wave', 'Crawling Fire'], picks: { gate: 'single', 'element-1': 'fire' }, kit: 0 },
  monk: { name: 'Lian Stormstep', level: 6, ancestry: 'tengu', background: 'martial-disciple', attrs: ['wis', 'con', 'str'], skills: ['Acrobatics', 'Religion', 'Stealth'], feats: ['Crane Stance', 'Stunning Blows', 'Cobra Stance', 'Crane Flutter'], key: 'dex', kit: 0 },
  oracle: { name: 'Ysolde Ashborn', level: 6, ancestry: 'elf', background: 'fortune-teller', attrs: ['con', 'dex', 'wis'], skills: ['Religion', 'Occultism', 'Diplomacy'], sub: ['flames'], feats: ['Meddling Futures', 'Thousand Visions', 'Whispers of Weakness'], kit: 0 },
  psychic: { name: 'Noor Hallow', level: 6, ancestry: 'human', background: 'scholar', attrs: ['dex', 'con', 'wis'], skills: ['Occultism', 'Society', 'Diplomacy'], sub: ['distant-grasp', 'precise-discipline'], feats: ['Psi Burst', 'Violent Unleash', 'Inertial Barrier'], key: 'int', kit: 0 },
  ranger: { name: 'Fenn Greywillow', level: 6, ancestry: 'elf', background: 'hunter', attrs: ['wis', 'con', 'str'], skills: ['Survival', 'Stealth', 'Nature'], sub: ['precision'], feats: ['Hunted Shot', "Hunter's Aim", 'Favored Prey', 'Skirmish Strike'], key: 'dex', kit: 0 },
  sorcerer: { name: 'Vesper Drakewing', level: 5, ancestry: 'kobold', background: 'noble', attrs: ['dex', 'con', 'wis'], skills: ['Deception', 'Intimidation'], sub: ['draconic-arcane'], feats: ['Anoint Ally', 'Split Shot'], kit: 0 },
  swashbuckler: { name: 'Rafaela Swift', level: 9, ancestry: 'catfolk', background: 'acrobat', attrs: ['cha', 'con', 'wis'], skills: ['Acrobatics', 'Deception', 'Athletics'], sub: ['fencer'], feats: ["You're Next", 'Unbalancing Finisher', 'Impaling Finisher', 'Precise Finisher', 'Bleeding Finisher'], gear: ['Rapier'], kit: 0 },
  thaumaturge: { name: 'Osric Thorne', level: 9, ancestry: 'human', background: 'cultist', attrs: ['dex', 'con', 'wis'], skills: ['Occultism', 'Diplomacy', 'Religion'], sub: ['mirror'], feats: ['Divine Disharmony', 'Turn Away Misfortune', 'Instructive Strike', 'Sympathetic Vulnerabilities', 'Cursed Effigy'], picks: { 'implement-2': 'implement-tome' }, kit: 0 },
  witch: { name: 'Isolde Crane', level: 6, ancestry: 'human', background: 'root-worker', attrs: ['con', 'dex', 'wis'], skills: ['Nature', 'Medicine', 'Occultism'], sub: ['resentment'], feats: ['Basic Lesson', 'Greater Lesson'], kit: 0, play: { 'fam-name': 'Hemlock', familiar: 'Flier|Speech|Scent' } },
  wizard: { name: 'Alarion Pell', level: 5, ancestry: 'elf', background: 'scholar', attrs: ['dex', 'con', 'wis'], skills: ['Arcana', 'Society', 'Crafting'], sub: ['battle-magic', 'spell-blending'], feats: ['Energy Ablation', 'Linked Focus'], kit: 0, play: { bond: 'A silver signet ring' } },
  envoy: { name: 'Jax Verrin', level: 5, ancestry: 'sf-human', background: 'sf-diplomat', attrs: ['dex', 'con', 'wis'], skills: ['Diplomacy', 'Society', 'Deception'], sub: ['from-the-front'], feats: ['Go to Ground!', 'Get in There!', 'Not in the Face'] },
  mystic: { name: 'Aiyu Starwell', level: 6, ancestry: 'sf-lashunta', background: 'sf-doctor', attrs: ['con', 'dex', 'cha'], skills: ['Medicine', 'Nature', 'Diplomacy'], sub: ['healing'], feats: ['Spot Healing', 'Extended Vitality', 'Network Shield'], play: { bond: 'Jax|Vikka' } },
  operative: { name: 'Vikka Nine', level: 9, ancestry: 'sf-android', background: 'sf-bounty-hunter', attrs: ['wis', 'con', 'int'], skills: ['Stealth', 'Acrobatics', 'Thievery'], sub: ['sniper'], feats: ['Mobile Aim', 'Double Tap', 'Hampering Shot', 'Disarming Shot', 'Opening Volley'], kit: 0 },
  solarian: { name: 'Dharr Solborne', level: 6, ancestry: 'sf-vesk', background: 'sf-disciple', attrs: ['con', 'cha', 'dex'], skills: ['Athletics', 'Intimidation'], feats: ['Hampering Flare', 'Black Hole', 'Corona', 'Eclipse Strike'] },
  soldier: { name: 'Gunny Rusk', level: 6, ancestry: 'sf-vesk', background: 'sf-trooper', attrs: ['str', 'dex', 'wis'], skills: ['Athletics', 'Intimidation'], sub: ['bombard'], feats: ['Pin Down', 'Menacing Laughter', 'Punishing Salvo', 'Covering Fire'], kit: 0 },
  witchwarper: { name: 'Oona Paradox', level: 6, ancestry: 'sf-shirren', background: 'sf-timelost', attrs: ['dex', 'con', 'wis'], skills: ['Arcana', 'Occultism', 'Society'], sub: ['precog', 'focal'], feats: ['Debris Zone', 'Meandering Mind', 'Enlarge Quantum Field'] },
};

function build(classId: string, x: Sample): Choices {
  const sf = x.ancestry.startsWith('sf-');
  setActiveSystem(sf ? 'sf2e' : 'pf2e');
  const k = classes.find((y) => y.id === classId)!, key = x.key ?? k.keyAttribute[0], order = [key, ...x.attrs, ...ATTRIBUTES].filter((a, i, all) => all.indexOf(a) === i);
  const anc = ancestries.find((a) => a.id === x.ancestry)!, bg = backgrounds.find((b) => b.id === x.background)!;
  const sources = sf ? ['sf-player-core'] : SOURCE_BOOKS.filter((b) => !b.id.startsWith('sf-')).map((b) => b.id);
  const boost = bg.boostChoices.find((b) => order.slice(0, 4).includes(b)) ?? bg.boostChoices[0];
  const subs = Object.fromEntries(subclassGroups(classId).map((g, i) => [g.id, (g.options.find((o) => x.sub?.[i] && o.id.includes(x.sub[i])) ?? g.options[0]).id]));
  let c: Choices = { ...emptyChoices(), name: x.name, sources, ancestryId: anc.id, heritageId: heritages.find((h) => h.ancestryId === anc.id)?.id ?? null, altAncestryBoosts: true, ancestryFree: [order[0], order[1]],
    backgroundId: bg.id, backgroundBoost: boost, backgroundFree: order.find((a) => a !== boost)!, classId, keyAttribute: key, level: x.level, subclass: subs, freeBoosts: order.slice(0, 4),
    levelBoosts: Object.fromEntries([5, 10].filter((l) => l <= x.level).map((l) => [l, order.slice(0, 4)])), deityId: x.deity ? DEITIES.find((d) => d.name === x.deity)!.id : null,
    classPlay: x.play, effects: x.effects, damage: x.damage, tempHp: x.tempHp };
  c = { ...c, picks: Object.fromEntries(Object.entries(x.picks ?? {}).map(([p, v]) => [p.includes('/') ? p : pickKey('class', p), v])) };
  const fill = () => {
    for (let round = 0; round < 6; round++) for (const s of pickSources(c)) for (const d of s.defs) {
      if (pickValue(c, s.owner, d.key)) continue;
      const o = d.pick.kind === 'text' || d.pick.kind === 'lore' ? { id: 'Legends' } : d.pick.kind === 'feat' ? undefined : pickOptions(c, s.owner, d).find((y) => !y.disabled && !s.defs.some((z) => pickValue(c, s.owner, z.key) === y.id));
      if (o) c = { ...c, picks: { ...c.picks, [pickKey(s.owner, d.key)]: o.id } };
    }
  };
  fill();
  for (const s of [...x.skills, ...skillsFor(sf)]) if (c.extraSkills.length < extraSkillCount(c) && !grantedSkills(c).includes(s) && !c.extraSkills.includes(s)) c = { ...c, extraSkills: [...c.extraSkills, s] };
  // The skills the class leans on go up first.
  for (let l = 3; l <= x.level; l += 2) { const r = skillRanksAt(c, l), s = x.skills.find((y) => r[y] < (l >= 7 ? 3 : 2) && r[y] > 0); if (s) c = { ...c, skillIncreases: { ...c.skillIncreases, [l]: s } }; }
  const want = [...(x.feats ?? [])];
  for (let round = 0; round < 3; round++) for (const slot of featSlots(c)) {
    if (c.feats[slot.key]) continue;
    const can = featsForSlot(c, slot).filter((f) => prereqStatus(c, f, slot.level).status !== 'unmet' && !Object.values(c.feats).includes(f.id));
    const f = can.find((y) => want.includes(y.name)) ?? (round ? can.find((y) => slot.type !== 'class' || y.traits.includes(k.name)) ?? can[0] : undefined);
    if (f) { c = { ...c, feats: { ...c.feats, [slot.key]: f.id } }; fill(); }
  }
  for (const s of spellSlots(c)) {
    const taken = Object.values(c.spells), o = spellsForSlot(c, s).filter((y) => canRepeat(c, s) || !taken.includes(y.id));
    const y = o.find((z) => !taken.includes(z.id)) ?? o[0];
    if (y) c = { ...c, spells: { ...c.spells, [s.key]: y.id } };
  }
  if (classId === 'commander') c = { ...c, classPlay: { ...c.classPlay, tactics: pickedActions(c).filter((o) => / tactic$/.test(o.note ?? '')).slice(0, 4).map((o) => o.id).join('|') } };
  const kit = CLASS_KITS[classId], lines = [...(kit ? [...kit.lines, ...(kit.options[x.kit ?? 0]?.lines ?? [])] : []), ...(x.gear ?? []).map((name) => ({ name, qty: 1 }))];
  return { ...c, ...addLines(c, lines) };
}

export const CLASS_IDS = Object.keys(CLASS_TABS);
export const sample = (classId: string, level = SAMPLES[classId].level): Choices => build(classId, { ...SAMPLES[classId], level });
export const isStarfinder = (classId: string) => SAMPLES[classId].ancestry.startsWith('sf-');
export const className = (classId: string) => classes.find((k) => k.id === classId)!.name;
/** The feats a sample asks for that it didn't get, for the test. */
export const missedFeats = (classId: string) => { const c = sample(classId), names = featsAt(c, c.level).map((f) => f.name); return (SAMPLES[classId].feats ?? []).filter((n) => !names.includes(n)); };
