import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { PointerEvent, ReactNode } from 'react';
import { ancestries, backgroundFeats, backgrounds, classes, heritagesFor, versatileHeritages } from './rules/pf2e';
import { ATTRIBUTES, ATTRIBUTE_NAMES, RANK_NAMES, SKILL_ATTRIBUTE, skillsFor } from './rules/types';
import type { Attribute, Rank, Skill } from './rules/types';
import {
  ancestryFixed, ancestryFreeCount, ancestryProblems, attributes, backgroundProblems, buildSheet,
  backgroundBoostOptions, backgroundLore, backgroundSkill, classProblems, emptyChoices, extraSkillCount, extraSkillReasons, freeBoostProblems, getAncestry,
  featsGivenBy, getBackground, getClass, getHeritage, grantedSkills, skillProblems,
  allowedKeyAttributes, getFeatByName, getGrantedFeat, getSubclasses, subclassProblems,
  attributesAt, featSlots, featsForSlot, getFeat, levelProblems, prereqStatus, skillRanksAt, SLOT_NAMES,
} from './engine/character';
import type { FeatSlot, SpellUse } from './engine/character';
import { skillAttackPenalties, type AttackPenalty } from './engine/attacks';
import { armorCategories, bonusContext, heritageFeats, freshUse, grantsExperience, handOptions, handsUsed, prof, profPart, weaponRanks, wieldedWeapons } from './engine/character';
import { archetypeCastingRanks, archetypeSpellSlots, slotsFromFeat, spellRoll, casterOf, castingRanks, focusPool, fontPool, getSpell, spellByName, grantedSpells, RANK_LABEL, spellProblems, spellSlots, spellsForSlot, canRepeat, nextSlot, slotGroup } from './engine/spells';
import type { GrantedSpell, SpellSlot } from './engine/spells';
import type { SpellDef } from './rules/types';
import { BOOST_LEVELS, maxSkillRank, skillIncreaseLevels } from './rules/progression';
import { annotateUpgrades, optionOn, subclassGroups } from './rules/subclasses';
import { type ActionDef } from './rules/pf2e-actions';
import { CHAMPION_REACTIONS, CLASS_ACTIONS, actionLists } from './rules/actions';
import type { FeatDef } from './rules/types';
import type { Choices } from './engine/character';
import type { Heritage } from './rules/types';
import { hasIcon, Icon } from './icons';
import { BioTab, NotesTab } from './Notes';
import { SimpleTab } from './Simple';
import { CLASS_TABS, ClassTab } from './ClassTab';
import { canRefocus, classNeedsRest, fullRest, refocus } from './engine/classtab';
import { traitText as pfTraitText } from './rules/pf2e-traits';
import { traitText as sfTraitText } from './rules/sf2e-traits';
import { senseText } from './rules/pf2e-senses';
import { SECTIONS, equipmentOf, typeOfSection, versionsOf, type LibraryItem } from './rules/library';
import { versionLine } from './engine/itemnotes';
import { LibraryText } from './PlayerTools';
import { CLASS_KITS, findItem, PACK_CONTENTS, bulkText, coins, itemByName, linesPrice, startingWealth } from './rules/equipment';
import type { KitLine } from './rules/equipment';
import { affixesOnto, looseQty, upgradeSlots } from './engine/upgrades';
import { bodyArmor, etchesOnto, runeProblem } from './engine/runes';
import { addLines, carryShield, wield, bulkLimits, equipmentProblems, foundQty, owned, paidFor, purse, setQty, spent, totalBulk } from './engine/equipment';
import type { ItemDef } from './rules/types';
import { getCharacter, normalize, saveCharacter } from './roster';
import { currentHp, gainTemp, heal, takeDamage } from './engine/hp';
import { ammoOf, areaSave, weaponFacts, type WeaponFact } from './engine/weaponstats';
import { activeSystem, aonUrl, bookOn, isSf, setActiveSystem, systemOf } from './rules/sources';
import { BackButton, ConfirmDialog, ReadOnly, useReadOnly } from './Common';
import { useRemembered } from './remember';
import { spellBonuses, type Bonused } from './engine/bonuses';
import { InventoryTab } from './Inventory';
import { PutOn, UpgradeLine, UpgradeSheet } from './Upgrades';
import { ActiveEffects, EffectsPanel, fxClass } from './Effects';
import { featTraining, trainingNote } from './engine/training';
import { clearOwner, PickControls, PickOptions } from './Picks';
import { weaponOptions } from './engine/weaponpicks';
import { layOutTables } from './rules/tables';
import { heritageActions, heritageText } from './rules/heritageactions';
import { ANCESTRY_PICKS, APPRENTICE_SOLAR_PICKS, HERITAGE_PICKS, SUBCLASS_PICKS } from './rules/picks';
import { resistances, type Resistance } from './engine/resistances';
import { activePicks, classPicks, extraSpells, featPicks, innateSpells, pickLabel, pickProblems, pickSummary, pickKey, pickedActions, pruneClassPicks } from './engine/picks';
import { toLines, type BreakdownLine } from './engine/dice';
import { archetypeAlchemy, bestVariant, bombAttack, bombAttackParts, itemDamageParts, itemDamageFor, dailyFormulas, dailyItems, formulaBook, formulaProblems, formulaSlots, formulasForSlot, getFormula, hasAlchemy, isAlchemist, isApprenticeAlchemist, itemHealing, preparedCount, preparedItems, vialMax } from './engine/alchemy';
import type { Formula, FormulaSlot } from './engine/alchemy';
import { DcHelp, DcTag } from './CheckDcs';
import { RulesButton } from './RulesPanel';
import { checkDc } from './engine/checkdcs';
import { DiceProvider, RollCheck, RollDamage } from './Dice';
import { SourcePicker, sourceNames } from './Sources';
import { DeityCard, DeityPicker } from './Deity';
import { deityBackground, getDeity, needsDeity, sanctificationOf } from './engine/deity';
import { ACTION_GLYPH, ActionText, actionGlyph, costLabel } from './ActionChoices';
import { featActions, featAsAction, type FeatActionGroup } from './engine/featactions';
import { archetypeActions, archetypeFocusSpells, castings, archetypeNames, archetypeOffers, type Casting } from './engine/archetypes';
import { GRANTED_FEATURES, isArchetypeFeat } from './rules/archetypes';
import { classFeatures } from './rules/all';
import { AutoBonusPanel, CampaignPicker, CharacterRules, RuleTags } from './OptionalRules';
import { campaignLink, campaignOf, getCampaign } from './campaignStore';
import { rulesOn } from './rules/optional';
import { useCampaignRules } from './partyCloud';
import { useCloud } from './cloud';
import {
  LEVEL_0_CLASS, SOLAR_MANIFESTATIONS, apprenticeBenefit, apprenticeKind, apprenticeOf, hasRule, inPlay, trainingGroups, trainingOptions,
} from './engine/optional';
import { AreaList, AreaMark, AreaText, AreaZone } from './AreaShapes';
import { areasIn, itemAreas, spellAreas, weaponAreas } from './engine/areas';
import './App.css';

const fmt = (n: number) => (n >= 0 ? `+${n}` : `${n}`);
const short = (a: Attribute) => a.toUpperCase();

const STEPS = ['Ancestry', 'Heritage', 'Background', 'Class', 'Subclass', 'Boosts', 'Skills', 'Feats', 'Spells', 'Equipment'] as const;
const STEP_ICONS = ['human', 'ancient-elf', 'scholar', 'fighter', 'subclass', 'boosts', 'skill', 'feat', 'spells', 'pouch'];
/** A step's sidebar icon: the picked option's own (the first one when there are several), or the step's usual one until something is picked. */
function stepIcon(i: number, c: Choices): string {
  const picked = [
    getAncestry(c)?.id, getHeritage(c)?.id, getBackground(c)?.id, (apprenticeOf(c) ?? getClass(c))?.id, trainingOptions(c)[0]?.id,
  ][i];
  return picked && hasIcon(picked) ? picked : STEP_ICONS[i];
}

/** The reset button shows only when the step has something to clear. */
function canReset(step: number, c: Choices): boolean {
  const patch = resetPatch(step, c);
  // At level 0 the class in play is a stand-in: compare with the class an apprentice trains for.
  const now: Choices = c.classId === LEVEL_0_CLASS ? { ...c, classId: c.apprentice?.classId ?? null, keyAttribute: c.apprentice?.key ?? null } : c;
  return Boolean(patch && Object.entries(patch).some(([k, v]) => JSON.stringify(now[k as keyof Choices] ?? null) !== JSON.stringify(v ?? null)));
}

/** The choices of the Subclass step that aren't a subclass (elements, ikons, tactics...), as filled in and in total. */
function classStepPicks(c: Choices): { key: string; optional?: boolean }[] {
  return classPicks(c).filter((d) => (d.level ?? 1) === 1 && d.pick.kind !== 'feat').map((d) => ({ key: pickKey('class', d.key), optional: d.optional }));
}

/** Clears those choices, with the feats that came from them. Empty when there is nothing to clear. */
function withoutClassChoices(c: Choices): Partial<Choices> {
  const keys = classStepPicks(c).map((d) => d.key).filter((k) => c.picks?.[k]);
  if (!keys.length) return {};
  return pruneClassPicks({ ...c, picks: Object.fromEntries(Object.entries(c.picks ?? {}).filter(([k]) => !keys.includes(k))) });
}

/** The Subclass line in the sidebar for a class without subclasses: how many of its own choices are made. */
function classChoiceCount(c: Choices): string {
  const need = classStepPicks(c).filter((d) => !d.optional);
  return need.length ? `${need.filter((d) => c.picks?.[d.key]).length}/${need.length}` : 'None';
}

/** What each step's "Reset choices" button clears. */
function resetPatch(step: number, c: Choices): Partial<Choices> | null {
  const levelZero = c.classId === LEVEL_0_CLASS;
  switch (STEPS[step]) {
    case 'Ancestry': return { ancestryId: null, heritageId: null, altAncestryBoosts: false, ancestryFree: [] };
    case 'Heritage': return { heritageId: null };
    case 'Background': return { backgroundId: null, backgroundSkill: null, backgroundLore: null, backgroundBoost: null, backgroundFree: null, ...(c.deityId && !needsDeity(c) ? { deityId: null, sanctification: null } : {}) };
    case 'Class': if (levelZero && !c.apprentice) return { simpleWeapon: null };
      return { ...(levelZero ? { simpleWeapon: null, apprenticeWeapon: null, apprenticeSolar: null } : {}), classId: null, keyAttribute: null, classSkillChoice: null, subclass: {}, subclassSkill: null, feats: {}, skillIncreases: {}, spells: {}, classPlay: undefined };
    case 'Subclass': if (levelZero && !c.apprentice) return null;
      return { subclass: {}, subclassSkill: null, spells: {}, ...withoutClassChoices(c), ...(c.classId === 'rogue' || c.classId === 'psychic' ? { keyAttribute: null } : {}), ...(c.deityId && needsDeity(c) ? { deityId: null, sanctification: null } : {}) };
    case 'Boosts': return { freeBoosts: [null, null, null, null] };
    case 'Skills': return { extraSkills: [], ...(c.paragonSkill ? { paragonSkill: null } : {}) };
    case 'Feats': return { feats: {}, levelBoosts: {}, skillIncreases: {}, ...(c.potencySkills?.some(Boolean) ? { potencySkills: [] } : {}), ...(c.apex ? { apex: null } : {}) };
    case 'Spells': return { spells: {}, formulas: {} };
    case 'Equipment': return { inventory: {}, found: undefined, coinsAdded: undefined, armorWorn: null, shieldId: null };
    default: return null;
  }
}
const LAST = STEPS.length - 1;
/** Alchemists fill a formula book instead of picking spells. */
const stepLabel = (i: number, c: Choices) => (STEPS[i] === 'Spells' && (isAlchemist(c) || (formulaSlots(c).length > 0 && !casterOf(c) && !archetypeSpellSlots(c).length)) ? 'Formulas' : STEPS[i]);
const ANCESTRY_SUFFIX = new RegExp(` (${[...new Set(ancestries.map((a) => a.name))].join('|')})$`);
/** Rules text for traits, from the game on screen (with the other game's as a fallback). */
const traitTextFor = () => (activeSystem() === 'sf2e' ? { ...pfTraitText, ...sfTraitText } : { ...sfTraitText, ...pfTraitText });

/**
 * Someone else's character, shared into a campaign: the whole sheet to look at (and roll dice from),
 * with every editing control hidden. Nothing here is ever saved.
 */
export function SharedSheet({ choices, label, onBack, backLabel, onEdit }: { choices: Choices; label: string; onBack: () => void; backLabel: string; /** Only for the character's own player: open it to change it. */ onEdit?: () => void }) {
  const c = inPlay(normalize(structuredClone(choices)));
  setActiveSystem(systemOf(c.sources));
  const brand = systemOf(c.sources) === 'sf2e' ? 'SF2E' : 'PF2E';
  const nothing = () => { /* read only */ };
  return (
    <ReadOnly.Provider value={true}>
    <DiceProvider>
    <div className="sheet-page read-only">
      <SheetTop>
        <header className="sheet-bar">
          <BackButton label={backLabel} onClick={onBack} />
          <div className="brand">{brand}<small>{label}</small></div>
          <HeroPoints c={c} set={nothing} />
          {onEdit
            ? <button className="cog" aria-label="Edit character" title="Edit character" onClick={onEdit}><Icon name="cog" size={26} /></button>
            : <span className="view-only-badge" title="You can look at this sheet and roll from it, but only its player can change it">View only</span>}
        </header>
        <SheetHead c={c} set={nothing} />
      </SheetTop>
      <main className="panel">
        <div className="panel-inner">
          <SheetStep c={c} set={nothing} problems={[]} goTo={nothing} />
        </div>
      </main>
    </div>
    </DiceProvider>
    </ReadOnly.Provider>
  );
}

/** The step each character's builder was on, so a reload (or a visit to another page) doesn't go back to Ancestry. */
const stepKey = (id: string) => `builder-step:${id}`;
const keptSteps = new Map<string, number>(); // used when the browser blocks saving
function keptStep(id: string): number {
  let n = keptSteps.get(id);
  try { n ??= Number(sessionStorage.getItem(stepKey(id)) ?? 0); } catch { /* storage blocked */ }
  return n !== undefined && Number.isInteger(n) && n >= 0 && n <= LAST ? n : 0;
}
function keepStep(id: string, step: number) {
  keptSteps.set(id, step);
  try { sessionStorage.setItem(stepKey(id), String(step)); } catch { /* storage blocked */ }
}

/** The builder and character sheet for one saved character. onBack goes to where it was opened from (the character list or a campaign). */
export function CharacterEditor({ id, address, onBack, backLabel, startOnSheet, fresh = 0 }: { /** Goes up when this character changed on another device. */ fresh?: number; id: string; address: string; onBack: () => void; backLabel: string; startOnSheet?: boolean }) {
  // `address` is the builder (#pf2e/c/<id>, or #pf2e/campaign/<campaign>/c/<id> from a campaign); the character sheet adds /sheet.
  const system = activeSystem();
  const BUILDER_HASH = address;
  const SHEET_HASH = `${BUILDER_HASH}/sheet`;
  const isSheetHash = () => location.hash === SHEET_HASH;
  const [saved, setC] = useState<Choices>(() => getCharacter(id)?.choices ?? emptyChoices());
  const c = inPlay(saved);
  // Money, rules text and look-ups follow this character's game.
  setActiveSystem(systemOf(c.sources));
  const brand = systemOf(c.sources) === 'sf2e' ? 'SF2E' : 'PF2E';
  const [step, setStep] = useState(() => keptStep(id));
  useEffect(() => keepStep(id, step), [id, step]);
  // A new step opens at its top, not wherever the last one was scrolled to.
  const goStep = (to: number) => { setStep(to); window.scrollTo(0, 0); };
  const [pickingSources, setPickingSources] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [pickingCampaign, setPickingCampaign] = useState(false);
  const [pickingRules, setPickingRules] = useState(false);
  // The character sheet is its own page (#sheet), so the browser's back button returns to the builder.
  const [onSheet, setOnSheet] = useState(() => startOnSheet ?? isSheetHash());
  useEffect(() => {
    const sync = () => setOnSheet(isSheetHash());
    addEventListener('hashchange', sync);
    return () => removeEventListener('hashchange', sync);
  }, []);
  // Switch pages first, then try to update the address. Some ways of opening the file (a preview
  // window, a sandboxed frame) don't allow changing the address, and that must not block the switch.
  const openSheet = () => {
    setOnSheet(true);
    try { if (location.hash !== SHEET_HASH) location.hash = SHEET_HASH; } catch { /* address can't change here */ }
    window.scrollTo(0, 0);
  };
  const openBuilder = (to?: number) => {
    if (to !== undefined) setStep(to);
    setOnSheet(false);
    try { if (location.hash !== BUILDER_HASH) location.hash = BUILDER_HASH; } catch { /* address can't change here */ }
    window.scrollTo(0, 0);
  };
  // Take in the other device's version without leaving the step, tab or window the player is on.
  const [taken, setTaken] = useState(fresh);
  if (taken !== fresh) {
    setTaken(fresh);
    const now = getCharacter(id)?.choices;
    if (now) setC(now);
  }
  useEffect(() => { saveCharacter(id, saved); }, [id, saved]);
  const set = (patch: Partial<Choices>) => setC((prev) => ({ ...prev, ...patch }));
  // The GM changed the campaign's optional rules while this character is open.
  const account = useCloud();
  useCampaignRules(c.campaignId, account.status !== 'signed-out' && Boolean(account.name), () => setC((prev) => {
    const link = campaignLink(prev.campaignId ?? null);
    return getCampaign(prev.campaignId ?? '') && link.rules.join() !== (prev.rules ?? []).join() ? { ...prev, ...link } : prev;
  }));
  const campaignName = c.campaignId ? getCampaign(c.campaignId)?.name ?? 'Another campaign' : 'None';

  const anc = ancestryProblems(c);
  const heritageMsg = 'Pick a heritage.';
  const problems = [
    anc.filter((p) => p !== heritageMsg), getAncestry(c) && !c.heritageId ? [heritageMsg] : (getAncestry(c) ? pickProblems(c, 'heritage') : ['Pick an ancestry first.']),
    backgroundProblems(c), classProblems(c), getClass(c) ? subclassProblems(c) : ['Pick a class first.'], freeBoostProblems(c), skillProblems(c), levelProblems(c), [...formulaProblems(c), ...spellProblems(c)], equipmentProblems(c),
  ];
  const done = problems.map((p) => p.length === 0);
  const skillPicks = c.extraSkills.filter((s) => !grantedSkills(c).includes(s)).length;
  const allSpells = [...spellSlots(c), ...archetypeSpellSlots(c)];
  const values = [
    getAncestry(c)?.name, getHeritage(c)?.name, getBackground(c)?.name, getClass(c)?.name,
    getClass(c) ? (trainingGroups(c).length || needsDeity(c) ? [...(needsDeity(c) && getDeity(c) ? [getDeity(c)!.name] : []), ...trainingOptions(c).map((o) => o.name)].join(' · ') || undefined : classChoiceCount(c)) : undefined,
    `${c.freeBoosts.filter(Boolean).length}/4`, getClass(c) ? `${skillPicks}/${extraSkillCount(c)}` : undefined,
    getClass(c) ? `Level ${c.level} · ${featSlots(c).filter((x) => getFeat(c.feats[x.key])).length}/${featSlots(c).length}` : undefined,
    getClass(c) ? [formulaSlots(c).length ? `${formulaBook(c).length}/${formulaSlots(c).length} formulas` : '', casterOf(c) || allSpells.length ? `${allSpells.filter((x) => c.spells[x.key]).length}/${allSpells.length}` : ''].filter(Boolean).join(' · ') || 'None' : undefined,
    getClass(c) ? `${coins(purse(c))} left` : undefined,
  ];

  // On phones the steps are a strip that slides sideways: keep the current one in view.
  const strip = useRef<HTMLElement>(null);
  const stripText = values.join();
  useLayoutEffect(() => {
    const nav = strip.current, on = nav?.querySelector<HTMLElement>('.active');
    if (!nav || !on || nav.scrollWidth <= nav.clientWidth) return;
    nav.scrollLeft += on.getBoundingClientRect().left - nav.getBoundingClientRect().left - (nav.clientWidth - on.offsetWidth) / 2;
  }, [step, onSheet, stripText]);

  if (onSheet) return (
    <DiceProvider>
    <div className="sheet-page">
      <SheetTop>
        <header className="sheet-bar">
          <BackButton label={backLabel} onClick={onBack} />
          <div className="brand">{brand}<small>Character Sheet</small></div>
          <HeroPoints c={c} set={set} />
          <button className="cog" aria-label="Edit character" title="Edit character" onClick={() => openBuilder()}><Icon name="cog" size={26} /></button>
        </header>
        <SheetHead c={c} set={set} />
      </SheetTop>
      <main className="panel">
        <div className="panel-inner">
          <SheetStep c={c} set={set} problems={problems} goTo={openBuilder} />
        </div>
      </main>
    </div>
    </DiceProvider>
  );

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="side-head">
          <BackButton label={backLabel} onClick={onBack} />
          <div className="brand">{brand}<small>Character Builder</small></div>
          <button className="books-btn" onClick={() => setPickingSources(true)} title="Change source books">Books</button>
          <button className="books-btn" onClick={() => setPickingCampaign(true)} title="Choose a campaign">Campaign</button>
          <button className="books-btn" onClick={() => setPickingRules(true)} title="Optional rules">Rules</button>
        </div>
        <nav className="steps" ref={strip}>
          {STEPS.map((s, i) => (
            <button key={s} className={`${i === step ? 'active' : ''} ${done[i] ? 'done' : ''}`} onClick={() => goStep(i)}>
              <span className="ring"><Icon name={stepIcon(i, c)} size={18} /></span>
              <span className="label">{stepLabel(i, c)}<em className={(values[i]?.length ?? 0) > 22 ? 'long' : undefined} title={values[i]}>{values[i] ?? '—'}</em></span>
            </button>
          ))}
        </nav>
        <AttributeBar c={c} />
        <button className="open-sheet" onClick={openSheet}><Icon name="sheet" size={18} /> Character sheet</button>
        <button className="link source-link" onClick={() => setPickingSources(true)} title="Change source books">Books: {sourceNames(c.sources)}</button>
        <button className="link source-link" onClick={() => setPickingCampaign(true)} title="Choose a campaign">Campaign: {campaignName}</button>
        <button className="link source-link" onClick={() => setPickingRules(true)} title="Optional rules">Optional rules: {rulesOn(system, c.rules).map((r) => r.name).join(', ') || 'None'}</button>
      </aside>
      {confirmReset && (
        <ConfirmDialog title="Reset choices?" confirmLabel="Reset" danger onClose={() => setConfirmReset(false)}
          onConfirm={() => { set(resetPatch(step, c)!); setConfirmReset(false); }}>
          Clear your {stepLabel(step, c).toLowerCase()} choices?{STEPS[step] === 'Equipment' && (c.found || c.coinsAdded) ? ` This also clears the ${isSf(c.sources) ? 'credits' : 'gold'} and items you added from the inventory.` : ''}
        </ConfirmDialog>
      )}
      {pickingCampaign && <CampaignPicker system={system} current={c.campaignId} onClose={() => setPickingCampaign(false)} onPick={(k) => { set(campaignLink(k)); setPickingCampaign(false); }} />}
      {pickingRules && <CharacterRules system={system} rules={c.rules} campaignId={campaignOf(id, c)} onClose={() => setPickingRules(false)}
        // Without the level 0 rule a character can't stay at level 0.
        onSave={(rules) => { set({ rules, ...(c.level < 1 && !rules.includes('level-0') ? { level: 1 } : {}) }); setPickingRules(false); }} />}
      {pickingSources && <SourcePicker system={systemOf(c.sources)} initial={c.sources} confirmLabel="Save" onClose={() => setPickingSources(false)} onConfirm={(sources) => { set({ sources }); setPickingSources(false); }} />}
      <main className="panel">
        <div className="panel-inner">
          <h1 className="panel-title"><span>{stepLabel(step, c)}</span></h1>
          {/* Always shown (greyed out until there's something to clear) so the page doesn't jump when you pick. */}
          <div className="reset-row">
            <button className="reset" disabled={!canReset(step, c)} title={canReset(step, c) ? undefined : 'Nothing to reset yet'} onClick={() => setConfirmReset(true)}>↺ Reset choices</button>
          </div>
          {step === 0 && <AncestryStep c={c} set={set} />}
          {step === 1 && <HeritageStep c={c} set={set} />}
          {step === 2 && <BackgroundStep c={c} set={set} />}
          {step === 3 && (c.classId === LEVEL_0_CLASS ? <LevelZeroStep c={c} set={set} /> : <ClassStep c={c} set={set} />)}
          {step === 4 && <SubclassStep c={c} set={set} />}
          {step === 5 && <FreeBoostStep c={c} set={set} />}
          {step === 6 && <SkillStep c={c} set={set} />}
          {step === 7 && <FeatsStep c={c} set={set} />}
          {step === 8 && formulaSlots(c).length > 0 && <FormulasStep c={c} set={set} />}
          {step === 8 && (!formulaSlots(c).length || casterOf(c) || allSpells.length > 0) && <SpellsStep c={c} set={set} />}
          {step === 9 && <EquipmentStep c={c} set={set} />}
          <StepStatus key={step} problems={problems[step]} />
        </div>
        <footer>
          <button disabled={step === 0} onClick={() => goStep(step - 1)}>Back</button>
          {step < LAST
            ? <button className="primary" onClick={() => goStep(step + 1)}>{stepLabel(step + 1, c)}</button>
            : <button className="primary" onClick={openSheet}>Character sheet</button>}
        </footer>
      </main>
    </div>
  );
}

/** How many open points a step lists before "and N more". */
const TODO_SHOWN = 5;
/** What is still open on a step. It keeps the most room it has needed, so the page doesn't slide under the pointer when a point is settled. */
function StepStatus({ problems }: { problems: string[] }) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (el) el.style.minHeight = `${Math.max(parseFloat(el.style.minHeight) || 0, el.offsetHeight)}px`;
  });
  const all = [...new Set(problems)];
  return (
    <div className="step-status" ref={box} role="status">
      {all.length > 0
        ? <ul className="todo">{all.slice(0, TODO_SHOWN).map((p) => <li key={p}>{p}</li>)}{all.length > TODO_SHOWN && <li>And {all.length - TODO_SHOWN} more.</li>}</ul>
        : <p className="todo-done">✓ This step is done.</p>}
    </div>
  );
}

export type StepProps = { c: Choices; set: (p: Partial<Choices>) => void };

function AttributeBar({ c }: { c: Choices }) {
  const lvl = attributesAt(c, c.level);
  const a = Object.fromEntries(ATTRIBUTES.map((k) => [k, { mod: lvl[k] }])) as Record<Attribute, { mod: number }>;
  return (
    <div className="attrbar">
      {ATTRIBUTES.map((k) => (
        <div key={k} title={ATTRIBUTE_NAMES[k]}>
          <small>{short(k)}</small>
          <strong>{fmt(a[k].mod)}</strong>
        </div>
      ))}
    </div>
  );
}

export function TileGrid<T extends { id: string; name: string; rarity?: string }>({ items, selected, onPick, small }: { items: T[]; selected: string | null; onPick: (id: string) => void; small?: boolean }) {
  return (
    <div className={`tiles ${small ? 'compact' : ''}`}>
      {items.map((it) => (
        <button key={it.id} className={`tile ${selected === it.id ? 'selected' : ''}`} onClick={() => onPick(it.id)} title={it.name}>
          <span className="tile-icon"><Icon name={it.id} size={small ? 42 : 52} />{(it.rarity === 'uncommon' || it.rarity === 'rare') && <span className="rare" title={it.rarity === 'rare' ? 'Rare' : 'Uncommon'}>{it.rarity === 'rare' ? 'R' : 'U'}</span>}</span>
          <span className="tile-name">{it.name.replace(ANCESTRY_SUFFIX, '')}</span>
        </button>
      ))}
    </div>
  );
}

/** Labels marked **like this** in bold, each on its own line. */
const boldLabels = (text: string) => text.replace(/([^\n]) (\*\*[^*]+\*\*)/g, '$1\n$2').split('**').map((part, i) => (i % 2 ? <b key={i}>{part}</b> : part));

function Detail({ title, text, features, children, rarity }: { title?: string; text?: string; features?: { icon: string; label: string; value: ReactNode }[]; children?: ReactNode; rarity?: string }) {
  const head = useRef<HTMLHeadingElement>(null);
  const [below, setBelow] = useState(false);
  // After a pick high up in a long grid, the text about it can be off the screen. A button then says so and goes there.
  useEffect(() => {
    const el = head.current;
    if (!el) return;
    // The large top margin counts everything above the window as seen, so only "further down" shows the button.
    const see = new IntersectionObserver(([e]) => setBelow(!e.isIntersecting), { rootMargin: '100000px 0px -90px 0px' });
    see.observe(el);
    return () => see.disconnect();
  }, [title]);
  if (!title) return <p className="empty">Choose one above to see what it gives you.</p>;
  return (
    <>
    <div className="detail">
      <h2 ref={head}>{title}</h2>
      {(rarity === 'uncommon' || rarity === 'rare') && <p className="uncommon">{rarity === 'rare' ? 'Rare' : 'Uncommon'}: ask your Game Master before picking this.</p>}
      {text && <p className="desc">{boldLabels(text)}</p>}
      {features && features.length > 0 && (
        <div className="features">
          {features.map((f) => (
            <div key={f.label} className="feature" title={typeof f.value === 'string' ? f.label : undefined}>
              <span className="ring small"><Icon name={f.icon} size={20} /></span>
              <span><small>{f.label}</small>{f.value}</span>
            </div>
          ))}
        </div>
      )}
      {children}
    </div>
    {below && <div className="see-detail"><button onClick={() => head.current?.scrollIntoView({ block: 'center' })}>About {title} ↓</button></div>}
    </>
  );
}

/** A row of six attribute buttons. `taken` are disabled (already boosted by this source). */
function AttributePicker({ value, onChange, allowed = [...ATTRIBUTES], taken = [] }: {
  value: Attribute | null; onChange: (a: Attribute) => void; allowed?: Attribute[]; taken?: (Attribute | null)[];
}) {
  return (
    <div className={`picker ${allowed.length > 4 ? 'six' : ''}`}>
      {allowed.map((a) => (
        <button key={a} className={value === a ? 'on' : ''} disabled={value !== a && taken.includes(a)} onClick={() => onChange(a)} title={ATTRIBUTE_NAMES[a]}>
          {short(a)}
        </button>
      ))}
    </div>
  );
}

function AncestryStep({ c, set }: StepProps) {
  const anc = getAncestry(c);
  const n = ancestryFreeCount(anc, c.altAncestryBoosts);
  const fixed = ancestryFixed(anc, c.altAncestryBoosts);
  return (
    <section>
      <TileGrid items={ancestries.filter((x) => bookOn(c.sources, x.source))} selected={c.ancestryId} onPick={(id) => id !== c.ancestryId && set({ ancestryId: id, heritageId: c.heritageId && versatileHeritages.some((h) => h.id === c.heritageId) ? c.heritageId : null, ancestryFree: [], picks: clearOwner(c, 'ancestry').picks })} />
      <Detail title={anc?.name} text={anc?.summary} rarity={anc?.rarity === 'rare' ? 'rare' : undefined} features={anc && [
        { icon: 'hp', label: 'Hit Points', value: anc.varies?.hp ?? `${anc.hp}` },
        { icon: 'speed', label: 'Speed', value: anc.varies ? anc.varies.speed.replace(/^./, (x) => x.toUpperCase()) : `${anc.speed} ft` },
        { icon: 'size', label: 'Size', value: anc.varies?.size ?? anc.size },
        { icon: 'senses', label: 'Senses', value: anc.vision },
        { icon: 'language', label: 'Languages', value: anc.languages.join(', ') },
        { icon: 'boosts', label: 'Boosts', value: anc.boosts.map((b) => (b === 'free' ? 'Free' : short(b))).join(', ') + (anc.flaws.length ? ` · Flaw ${anc.flaws.map(short).join(', ')}` : '') },
        ...(anc.special ? [{ icon: 'feat', label: 'Special', value: anc.special }] : []),
      ]}>
        {anc && ANCESTRY_PICKS[anc.id] && <PickControls c={c} set={set} owner="ancestry" defs={ANCESTRY_PICKS[anc.id]} title={`Your ${anc.name.toLowerCase()} choices`} />}
        {anc && (
          <div className="choices">
            <h3>Ancestry boosts</h3>
            {anc.flaws.length > 0 && (
              <label className="check">
                <input type="checkbox" checked={c.altAncestryBoosts} onChange={(e) => set({ altAncestryBoosts: e.target.checked, ancestryFree: [] })} />
                Take two free boosts and no flaw instead
              </label>
            )}
            {fixed.boosts.length > 0 && <p className="small">Already given: {fixed.boosts.map(short).join(', ')}{fixed.flaws.length > 0 && ` · Flaw: ${fixed.flaws.map(short).join(', ')}`}</p>}
            {Array.from({ length: n }, (_, i) => (
              <div key={i} className="boost-row">
                <span>Free boost {n > 1 ? i + 1 : ''}</span>
                <AttributePicker value={c.ancestryFree[i] ?? null}
                  taken={[...fixed.boosts, ...c.ancestryFree.filter((_, j) => j !== i)]}
                  onChange={(a) => { const next = [...c.ancestryFree]; next[i] = a; set({ ancestryFree: next }); }} />
              </div>
            ))}
          </div>
        )}
      </Detail>
    </section>
  );
}

function HeritageStep({ c, set }: StepProps) {
  const anc = getAncestry(c);
  const h = getHeritage(c);
  if (!anc) return <p className="empty">Choose an ancestry first. Each ancestry has its own heritages.</p>;
  const pick = (id: string) => id !== c.heritageId && set({ picks: clearOwner(c, 'heritage').picks, heritageId: id });
  return (
    <section>
      <p className="hint">A heritage is a smaller group within your ancestry, with its own special ability. Pick one.</p>
      <h3 className="group">{anc.name} heritages</h3>
      <TileGrid items={heritagesFor(anc.id).filter((x) => bookOn(c.sources, x.source))} selected={c.heritageId} onPick={pick} />
      <h3 className="group">Versatile heritages <small>(any ancestry, in place of the ones above)</small></h3>
      <TileGrid items={versatileHeritages.filter((x) => bookOn(c.sources, x.source))} selected={c.heritageId} onPick={pick} />
      <Detail title={h?.name} text={h && heritageText(h)} rarity={h?.rarity}>
        {h && HERITAGE_PICKS[h.id] && <PickControls c={c} set={set} owner="heritage" defs={HERITAGE_PICKS[h.id]} title={`Your ${h.name} choices`} />}
        {h && <HeritageActions h={h} />}
        {h && <HeritageFeats c={c} h={h} />}
      </Detail>
    </section>
  );
}

function BackgroundStep({ c, set }: StepProps) {
  const bg = getBackground(c);
  // Raised by Belief / Disciple: the deity fills in skill, Lore and boost options.
  const byDeity = deityBackground(c);
  const deity = getDeity(c);
  const boostOpts = backgroundBoostOptions(c);
  const skillOptions: Skill[] = !bg || (byDeity && deity) ? [] : bg.skill === 'any' ? skillsFor(isSf(c.sources)) : Array.isArray(bg.skill) ? bg.skill : [];
  const skillLabel = !bg ? '' : byDeity ? (deity?.skill ?? "Your deity's skill") : bg.skill === 'any' ? 'Any one skill' : Array.isArray(bg.skill) ? `One of ${bg.skill.join(', ')}` : bg.skill;
  const loreLabel = !bg ? '' : byDeity && deity ? backgroundLore(c) ?? '' : typeof bg.lore === 'string' ? bg.lore : Array.isArray(bg.lore) ? bg.lore.join(' or ') : `A Lore you name (like ${bg.lore.example})`;
  return (
    <section>
      <TileGrid small items={backgrounds.filter((x) => bookOn(c.sources, x.source))} selected={c.backgroundId} onPick={(id) => id !== c.backgroundId && set({ backgroundId: id, backgroundBoost: null, backgroundFree: null, backgroundSkill: null, backgroundLore: null })} />
      <Detail title={bg?.name} text={bg?.summary} features={bg && [
        { icon: 'skill', label: 'Trained skills', value: `${skillLabel}, ${loreLabel}` },
        { icon: 'feat', label: 'Skill feat', value: <GrantedFeatNames names={backgroundFeats(bg, backgroundSkill(c)).map((n) => n.replace("your deity's skill", deity?.skill ?? "your deity's skill"))} classId={c.classId} sources={c.sources} /> },
        { icon: 'boosts', label: 'Boosts', value: `${boostOpts.length > 2 ? (byDeity ? "Deity's attribute" : 'Any') : boostOpts.map(short).join(' or ')}, plus one free` },
      ]}>
        {bg && (
          <div className="choices">
            {bg.note && <p className="small">{bg.note}</p>}
            {skillOptions.length > 0 && (
              <div className="boost-row">
                <span>Trained skill</span>
                <div className="picker">
                  {skillOptions.map((s) => <button key={s} className={c.backgroundSkill === s ? 'on' : ''} onClick={() => set({ backgroundSkill: s })}>{s}</button>)}
                </div>
              </div>
            )}
            {Array.isArray(bg.lore) && (
              <div className="boost-row">
                <span>Lore skill</span>
                <div className="picker">
                  {bg.lore.map((l) => <button key={l} className={c.backgroundLore === l ? 'on' : ''} onClick={() => set({ backgroundLore: l })}>{l}</button>)}
                </div>
              </div>
            )}
            {typeof bg.lore === 'object' && !Array.isArray(bg.lore) && !(byDeity && deity) && (
              <div className="boost-row">
                <span>Lore skill</span>
                <input className="text" placeholder={`${bg.lore.prompt}, e.g. ${bg.lore.example}`} value={c.backgroundLore ?? ''} onChange={(e) => set({ backgroundLore: e.target.value })} />
              </div>
            )}
            <h3>Background boosts</h3>
            <div className="boost-row">
              <span>{byDeity ? 'Deity\'s attribute' : boostOpts.length > 2 ? 'Free boost' : `${short(boostOpts[0])} or ${short(boostOpts[1])}`}</span>
              <AttributePicker value={c.backgroundBoost} allowed={boostOpts} taken={[c.backgroundFree]} onChange={(a) => set({ backgroundBoost: a })} />
            </div>
            <div className="boost-row">
              <span>Free boost</span>
              <AttributePicker value={c.backgroundFree} taken={[c.backgroundBoost]} onChange={(a) => set({ backgroundFree: a })} />
            </div>
          </div>
        )}
        {bg && (byDeity || !needsDeity(c)) && <DeityPicker c={c} set={set} />}
        {bg && !byDeity && needsDeity(c) && deity && <p className="small">Deity: {deity.name} (change it on the Subclass step).</p>}
      </Detail>
    </section>
  );
}

/** What picking a class sets, and what it clears from the class before it. */
function classPatch(id: string): Partial<Choices> {
  const k = classes.find((x) => x.id === id)!;
  return { classId: id, keyAttribute: k.keyAttribute.length === 1 ? k.keyAttribute[0] : null, classSkillChoice: null, subclass: {}, subclassSkill: null, feats: {}, skillIncreases: {}, spells: {}, classPlay: undefined };
}

/** Level 0 characters (optional rule) have no class: they choose a simple weapon and, as apprentices, the class they are training for. */
function LevelZeroStep({ c, set }: StepProps) {
  const training = hasRule(c, 'apprentice');
  const cls = apprenticeOf(c);
  const kind = apprenticeKind(c);
  const benefit = apprenticeBenefit(c);
  const choice = cls?.trainedSkills.find(Array.isArray) as Skill[] | undefined;
  const fixedSkills = cls?.trainedSkills.filter((s): s is Skill => !Array.isArray(s)) ?? [];
  const later = cls && (trainingGroups(c).length > 0 || needsDeity(c));
  const skillText = cls && [...fixedSkills, ...(choice ? [choice.join(' or ')] : []), ...(later ? [needsDeity(c) ? "your deity's skill (next step)" : `from your ${trainingGroups(c)[0].label.toLowerCase()} (next step)`] : [])].join(', ');
  const weaponRow = (category: string, label: string, value: string | null | undefined, put: (name: string | null) => void) => {
    return (
      <div className="boost-row">
        <span>{label}</span>
        <select className="text" aria-label={label} value={value ?? ''} onChange={(e) => put(e.target.value || null)}>
          <option value="">Choose a weapon…</option>
          <PickOptions options={weaponOptions(c, (w) => w.category === category, value)} />
        </select>
      </div>
    );
  };
  return (
    <section>
      <p className="hint">At level 0 your character has no class yet, only an ancestry, a background and a few skills. Raise the level to 1 when they become a hero.</p>
      <LevelControl c={c} set={set} />
      {kind !== 'martial' && weaponRow('Simple', 'Simple weapon you know how to use', c.simpleWeapon, (simpleWeapon) => set({ simpleWeapon }))}
      {training && (
        <>
          <h3 className="group">The class you are training for</h3>
          <TileGrid items={classes.filter((x) => bookOn(c.sources, x.source))} selected={cls?.id ?? null} onPick={(id) => { if (id !== cls?.id) set({ ...classPatch(id), apprenticeWeapon: null }); }} />
          <Detail title={cls && `Apprentice ${cls.name}`} text={cls?.intro} features={cls && [
            ...(skillText ? [{ icon: 'skill', label: 'Trained skills', value: skillText }] : []),
            ...(benefit ? [{ icon: 'feat', label: benefit.name, value: benefit.text }] : []),
          ]}>
            {cls && (choice || kind === 'martial' || kind === 'solarian' || (kind === 'caster' && cls.keyAttribute.length > 1)) && (
              <div className="choices">
                {choice && (
                  <div className="boost-row">
                    <span>Class skill</span>
                    <div className="picker">{choice.map((s) => <button key={s} className={c.classSkillChoice === s ? 'on' : ''} onClick={() => set({ classSkillChoice: s })}>{s}</button>)}</div>
                  </div>
                )}
                {kind === 'caster' && cls.keyAttribute.length > 1 && (
                  <div className="boost-row">
                    <span>Attribute you cast with</span>
                    <AttributePicker value={c.apprentice?.key ?? null} allowed={cls.keyAttribute} onChange={(a) => set({ keyAttribute: a })} />
                  </div>
                )}
                {kind === 'martial' && weaponRow('Martial', 'Martial weapon you train with', c.apprenticeWeapon, (apprenticeWeapon) => set({ apprenticeWeapon }))}
                {kind === 'solarian' && (
                  <div className="boost-row">
                    <span>Solar manifestation</span>
                    <div className="picker">{SOLAR_MANIFESTATIONS.map((m) => <button key={m.id} className={c.apprenticeSolar === m.id ? 'on' : ''} onClick={() => set({ apprenticeSolar: m.id })}>{m.name}</button>)}</div>
                  </div>
                )}
                {kind === 'solarian' && c.apprenticeSolar === 'weapon' && <PickControls c={c} set={set} owner="class" defs={APPRENTICE_SOLAR_PICKS} title="Your solar weapon" />}
              </div>
            )}
          </Detail>
        </>
      )}
    </section>
  );
}

function ClassStep({ c, set }: StepProps) {
  const cls = getClass(c);
  const choice = cls?.trainedSkills.find(Array.isArray) as Skill[] | undefined;
  const fixedSkills = cls?.trainedSkills.filter((s): s is Skill => !Array.isArray(s)) ?? [];
  const groups = subclassGroups(cls?.id);
  const fromSubclass = groups.length && groups[0].options.some((o) => o.skills) ? [`1 or more from your ${groups[0].label.toLowerCase()}`] : [];
  const skillText = cls && [...fixedSkills, ...(choice ? [choice.join(' or ')] : []), ...fromSubclass, ...(cls.subclassSkill ? [`1 from ${cls.subclassSkill}`] : [])].join(', ');
  return (
    <section>
      <TileGrid items={classes.filter((x) => bookOn(c.sources, x.source))} selected={c.classId} onPick={(id) => { if (id !== c.classId) set(classPatch(id)); }} />
      <Detail title={cls?.name} text={cls?.intro} features={cls && [
        { icon: 'hp', label: 'Hit Points', value: `${cls.hp} + CON` },
        { icon: 'boosts', label: 'Key attribute', value: cls.keyAttribute.length > 2 ? 'Dexterity (or set by racket)' : cls.id === 'psychic' ? 'Intelligence or Charisma (set by your subconscious mind)' : cls.keyAttribute.map((a) => ATTRIBUTE_NAMES[a]).join(' or ') },
        ...(groups.length ? [{ icon: 'subclass', label: 'Subclass', value: `${groups.map((g) => g.label).join(' and ')} (next step)` }] : []),
        { icon: 'skill', label: 'Skills', value: `${skillText ? skillText + ', plus ' : ''}${cls.extraSkills} + INT more` },
        { icon: 'fighter', label: 'Weapons', value: cls.weapons },
        { icon: 'warrior', label: 'Armor', value: cls.armor },
        ...(cls.spellcasting ? [{ icon: 'wizard', label: 'Spells', value: cls.spellcasting.tradition }] : []),
      ]}>
        {cls && ((cls.keyAttribute.length > 1 && cls.id !== 'rogue' && cls.id !== 'psychic') || choice) && (
          <div className="choices">
            {cls.keyAttribute.length > 1 && cls.id !== 'rogue' && cls.id !== 'psychic' && (
              <div className="boost-row">
                <span>Key attribute</span>
                <AttributePicker value={c.keyAttribute} allowed={cls.keyAttribute} onChange={(a) => set({ keyAttribute: a })} />
              </div>
            )}
            {choice && (
              <div className="boost-row">
                <span>Class skill</span>
                <div className="picker">
                  {choice.map((s) => <button key={s} className={c.classSkillChoice === s ? 'on' : ''} onClick={() => set({ classSkillChoice: s })}>{s}</button>)}
                </div>
              </div>
            )}
          </div>
        )}
        {cls && (
          <div className="roleplay">
            <div><span className="ring small"><Icon name="combat" size={20} /></span><h4>During combat encounters</h4><p>{cls.combat}</p></div>
            <div><span className="ring small"><Icon name="exploring" size={20} /></span><h4>While exploring</h4><p>{cls.exploring}</p></div>
            <div><span className="ring small"><Icon name="social" size={20} /></span><h4>During social encounters</h4><p>{cls.social}</p></div>
          </div>
        )}
      </Detail>
    </section>
  );
}
export function RulesText({ text }: { text: string }) {
  // "- **Cantrip** Shield" stays one bullet line; a label alone on a line ("**Tradition**") joins the value under it.
  const lines = layOutTables(text).replace(/(^|\n)- /g, '$1• ').replace(/([^•\n]) (\*\*[^*]+\*\*)/g, '$1\n$2').split('\n')
    .filter((l) => l.trim() && !l.startsWith('**PFS Note**'));
  const joined: string[] = [];
  for (const l of lines) {
    const prev = joined[joined.length - 1];

    if (prev && /^\*\*[^*]+\*\*$/.test(prev) && !/^(\*\*|• )/.test(l)) joined[joined.length - 1] = `${prev} ${l}`;
    else joined.push(l);
  }
  return <div className="rules-text">{joined.map((line, i) => {
    const bullet = line.startsWith('• ');
    const body = bullet ? line.slice(2) : line;
    const m = body.match(/^\*\*(.+?)\*\*\s*(.*)$/);
    return <p key={i} className={bullet ? 'bullet' : undefined}>{bullet && '• '}{m ? <><b>{m[1]}</b> <AreaText text={m[2].replace(/\*\*/g, '')} /></> : <AreaText text={body.replace(/\*\*/g, '')} />}</p>;
  })}</div>;
}

/** What takes the place of a subclass for classes without one. */
const NO_SUBCLASS: Record<string, string> = {
  exemplar: 'Exemplars have no subclass. Your power sits in three ikons instead: pick them here. Your epithets come at 3rd, 7th and 15th level, on the Feats step.',
  commander: 'Commanders have no subclass. Pick the five tactics in your folio here. You prepare some of them each day.',
  guardian: 'Guardians have no subclass to pick. You shape yours with your feats instead. Go on to the next step.',
  fighter: 'Fighters have no subclass to pick. They choose their fighting style through their feats instead. Go on to the next step.',
  monk: 'Monks have no subclass to pick. You shape your martial art with your feats instead: stances, ki spells and special strikes. Go on to the next step.',
  kineticist: 'Kineticists have no subclass. Pick your kinetic gate and your element here. They decide which impulses you can take.',
};

function SubclassStep({ c, set }: StepProps) {
  const cls = getClass(c);
  const groups = trainingGroups(c);
  const apprentice = apprenticeOf(c);
  const [focus, setFocus] = useState<string | null>(null);
  if (!cls) return <p className="empty">Pick a class first.</p>;
  // Class choices made at 1st level (solar weapon, champion devotion spell).
  const firstPicks = classPicks(c).filter((d) => (d.level ?? 1) === 1);
  const firstFeats = featSlots(c, 1).filter((s) => s.key.startsWith('class>')).length;
  const classControls = firstPicks.length > 0 && (
    <div className="subclass-group"><PickControls c={c} set={set} owner="class" defs={firstPicks} title={cls.id === 'solarian' ? 'Your solar weapon' : `${cls.name} choices`} />
      {cls.id === 'solarian' && <p className="small">Pick its damage type, up to two traits (Reach or Two-Hand 1d10 count as both) and a weapon group. You can change these later with Re-Forge Solar Weapon.</p>}
      {firstFeats > 0 && <p className="small">These also give you {firstFeats} impulse feat{firstFeats > 1 ? 's' : ''}. Pick {firstFeats > 1 ? 'them' : 'it'} on the Feats step.</p>}
    </div>
  );
  if (apprentice && !groups.length && needsDeity(c)) return <section><p className="hint">Your deity decides one of the skills you are trained in.</p><DeityPicker c={c} set={set} /></section>;
  if (!groups.length) return (
    <section>
      <p className="empty">{cls.id === 'solarian'
        ? 'Solarians have no subclass to pick: every solarian gets all three solar manifestations (solar flare, solar nimbus and solar weapon). They show on your character sheet.'
        : NO_SUBCLASS[cls.id] ? NO_SUBCLASS[cls.id]
        : cls.id === LEVEL_0_CLASS ? `Nothing to choose here at level 0.${apprentice ? ` Your ${apprentice.name.toLowerCase()} choices come at level 1.` : ''}` : `The ${cls.name} has no subclass to pick. Go on to the next step.`}</p>
      {classControls}
    </section>
  );
  const picked = trainingOptions(c);
  const shown = picked.find((o) => o.id === focus) ?? (focus ? undefined : picked[picked.length - 1]);
  const all = groups.flatMap((g) => g.options);
  const detail = all.find((o) => o.id === focus) ?? shown;
  const keys = allowedKeyAttributes(c);
  // Clerics and champions start with their deity. When the subclass itself asks for one (the avenger racket), or for
  // another choice (a tome implement), that goes under the icons, so they stay where they are when you tap one.
  const deityFirst = cls.id === 'cleric' || cls.id === 'champion' || Boolean(apprentice);
  const deity = needsDeity(c) && <div className="subclass-group"><DeityPicker c={c} set={set} /></div>;
  return (
    <section>
      {deityFirst && deity}
      {apprentice && <p className="small">As an apprentice you only get the skills{groups.some((g) => g.options.some((o) => o.tradition)) ? ' and the spell list' : ''} from this for now. The rest starts at level 1.</p>}
      {groups.map((g) => (
        <div key={g.id} className="subclass-group">
          {groups.length > 1 && <h3 className="group-title">{g.label}</h3>}
          <p className="hint">{g.prompt}</p>
          <TileGrid items={g.options.filter((o) => optionOn(c.sources, o))} selected={c.subclass[g.id] ?? null} small={g.options.length > 5} onPick={(id) => {
            setFocus(id);
            const patch: Partial<Choices> = { subclass: { ...c.subclass, [g.id]: id } };
            // Changing racket can make the old key attribute or extra skill invalid.
            if (g.id === 'racket') {
              const opt = g.options.find((o) => o.id === id)!;
              patch.keyAttribute = opt.keyAttribute ?? 'dex';
              patch.subclassSkill = null;
            }
            if (g.id === 'subconscious-mind') patch.keyAttribute = g.options.find((o) => o.id === id)?.keyAttribute ?? null;
            // Extra feat slots belong to one option; drop a pick made in another option's slot.
            const feats = Object.fromEntries(Object.entries(c.feats).filter(([k]) => !k.startsWith(`1-class-${g.id}-`) || k === `1-class-${id}`));
            // A new patron changes the spell list; a new school changes the curriculum.
            if (g.id === 'patron' || (apprentice && g.options.some((o) => o.tradition))) patch.spells = {};
            if (g.id === 'arcane-school') patch.spells = Object.fromEntries(Object.entries(c.spells).filter(([k]) => !k.endsWith('cur')));
            set({ ...patch, feats, ...(classPicks(c).length ? pruneClassPicks({ ...c, ...patch, feats }) : {}) });
          }} />
        </div>
      ))}
      {!deityFirst && deity}
      {classControls}
      <Detail title={detail?.name} features={detail && [
        { icon: 'subclass', label: 'What you get', value: detail.summary },
        ...(detail.tradition ? [{ icon: 'wizard', label: 'Spell list', value: detail.tradition }] : []),
        ...(detail.skills ? [{ icon: 'skill', label: 'Trained skills', value: [...detail.skills, ...(detail.skillChoice ? [detail.skillChoice.join(', ') + ' (pick one)'] : [])].join(', ') }] : []),
        ...(detail.feats && !apprentice ? [{ icon: 'feat', label: 'Free feat', value: detail.feats.join(', ') }] : []),
      ]}>
        {detail && !apprentice && picked.some((o) => o.id === detail.id) && SUBCLASS_PICKS[detail.id] && (
          <PickControls c={c} set={set} owner={`sub:${detail.id}`} defs={SUBCLASS_PICKS[detail.id].filter((d) => (d.level ?? 1) <= c.level)} title={`Your ${detail.name} choices`} />
        )}
        {detail && !apprentice && SUBCLASS_PICKS[detail.id]?.some((d) => (d.level ?? 1) > c.level) && (
          <p className="small">More to choose at higher levels: {SUBCLASS_PICKS[detail.id].filter((d) => (d.level ?? 1) > c.level).map((d) => d.label).join(', ')}.</p>
        )}
        {picked.length > 0 && (cls.id === 'rogue' || picked.some((o) => o.skillChoice)) && (
          <div className="choices">
            {cls.id === 'rogue' && <div className="boost-row">
              <span>Key attribute</span>
              <AttributePicker value={c.keyAttribute} allowed={keys} onChange={(a) => set({ keyAttribute: a })} />
            </div>}
            {picked.map((o) => o.skillChoice && (
              <div key={o.id} className="boost-row">
                <span>Extra skill</span>
                <div className="picker">
                  {o.skillChoice.map((s) => <button key={s} className={c.subclassSkill === s ? 'on' : ''} onClick={() => set({ subclassSkill: s })}>{s}</button>)}
                </div>
              </div>
            ))}
          </div>
        )}
        {detail && <RulesText text={annotateUpgrades(apprentice?.id ?? c.classId, detail.text, c.level)} />}
        {!apprentice && detail?.feats?.map((name) => {
          const f = getFeatByName(name, cls.id, c.sources);
          return f && (
            <div key={name} className="granted-feat">
              <h3>Free feat: {f.name} <span className="row-sub">Level {f.level}{f.actions ? ` · ${f.actions}` : ''}</span></h3>
              <FeatDetail f={f} pre={{ status: 'met', unmet: [], unknown: [] }} />
            </div>
          );
        })}
        {detail && <p className="small"><a href={aonUrl(detail.url)} target="_blank" rel="noreferrer">Full rules on Archives of Nethys</a></p>}
      </Detail>
    </section>
  );
}

function FreeBoostStep({ c, set }: StepProps) {
  const a = attributes(c);
  return (
    <section>
            <p className="hint">Every character gets four more boosts. Each must go to a different attribute. A boost adds +1.</p>
      <table className="boosts">
        <tbody>
          {ATTRIBUTES.map((k) => {
            const on = c.freeBoosts.includes(k);
            const full = !on && c.freeBoosts.every(Boolean);
            return (
              <tr key={k}>
                <td>{ATTRIBUTE_NAMES[k]}</td>
                <td className="src">{a[k].sources.filter((s) => s.source !== 'Free').map((s) => `${s.source} ${fmt(s.delta)}`).join(', ') || '—'}</td>
                <td>
                  <button className={`toggle ${on ? 'on' : ''}`} disabled={full}
                    onClick={() => {
                      const next = [...c.freeBoosts];
                      if (on) next[next.indexOf(k)] = null; else next[next.indexOf(null)] = k;
                      set({ freeBoosts: next });
                    }}>{on ? 'Boosted' : 'Boost'}</button>
                </td>
                <td className="total">{fmt(a[k].mod)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

function SkillStep({ c, set }: StepProps) {
  const granted = grantedSkills(c);
  const n = extraSkillCount(c);
  const picks = c.extraSkills.filter((s) => !granted.includes(s));
  // Skills that feats train by themselves. Taking one here makes the feat ask for another skill.
  const fromFeats = new Map(featTraining(c).flatMap((t) => t.skills.map((s) => [s, t.name] as const)));
  if (!getClass(c)) return <p className="empty">Choose a class first. It decides how many skills you get.</p>;
  return (
    <section>
      <p className="hint">You can train {n} more skill{n === 1 ? '' : 's'}: {extraSkillReasons(c).join(', ')}. Picked {picks.length} of {n}.</p>
      {hasRule(c, 'skill-paragon') && (
        <div className="boost-row">
          <span>Paragon skill</span>
          <select className="text" aria-label="Paragon skill" value={c.paragonSkill ?? ''} onChange={(e) => set({ paragonSkill: (e.target.value || null) as Skill | null })}>
            <option value="">Choose the skill you shine in…</option>
            {skillsFor(isSf(c.sources)).map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>
      )}
      <div className="skills">
        {skillsFor(isSf(c.sources)).map((s) => {
          const isGranted = granted.includes(s);
          const on = isGranted || picks.includes(s);
          return (
            <button key={s} className={`${on ? 'on' : ''}`} disabled={isGranted || (!on && picks.length >= n)}
              onClick={() => set({ extraSkills: on ? picks.filter((x) => x !== s) : [...picks, s] })}>
              {s}{isGranted ? <small> already trained</small> : fromFeats.has(s) && <small> from {fromFeats.get(s)}</small>}
            </button>
          );
        })}
      </div>
    </section>
  );
}

function LevelControl({ c, set }: StepProps) {
  const lowest = hasRule(c, 'level-0') ? 0 : 1;
  return (
    <div className="level-control">
      <button aria-label="Lower level" disabled={c.level <= lowest} onClick={() => set({ level: c.level - 1 })}>−</button>
      <span><small>Level</small>{c.level}</span>
      <button aria-label="Raise level" disabled={c.level >= 20} onClick={() => set({ level: c.level + 1 })}>+</button>
    </div>
  );
}


function FeatsStep({ c, set }: StepProps) {
  const [picking, setPicking] = useState<FeatSlot | null>(null);
  const [pickingSpell, setPickingSpell] = useState<SpellSlot | null>(null);
  const cls = getClass(c);
  if (!cls) return <p className="empty">Choose a class first. It decides which feats you get and when.</p>;
  const slots = featSlots(c);
  const levels = Array.from({ length: c.level }, (_, i) => i + 1);
  const incLevels = skillIncreaseLevels(cls.id);
  const laterPicks = classPicks(c).filter((d) => d.pick.kind !== 'feat');
  return (
    <section>
      <p className="hint">Raise your level to unlock more feats, attribute boosts and skill increases. Pick a feat for each slot.</p>
      <LevelControl c={c} set={set} />
      {c.level === 0 && <p className="empty">Level 0 characters have no feats to pick yet, only the one from their background. Raise the level to 1 when they become a hero.</p>}
      <AutoBonusPanel c={c} set={set} />
      {levels.map((L) => {
        const here = slots.filter((x) => x.level === L);
        const boosts = BOOST_LEVELS.includes(L);
        const inc = incLevels.includes(L);
        if (!here.length && !boosts && !inc && !laterPicks.some((d) => d.level === L)) return null;
        return (
          <div key={L} className="level-block">
            <h3 className="level-title">Level {L}</h3>
            {here.map((slot) => {
              const f = getFeat(c.feats[slot.key]);
              const pre = f ? prereqStatus(c, f, slot.level, slot.key) : null;
              return (
                <div key={slot.key} className={slot.parent ? 'slot-nested' : undefined}>
                <button className={`slot ${f ? 'filled' : ''}`} onClick={() => setPicking(slot)}>
                  <span className="ring small"><Icon name={slot.type === 'class' ? cls.id : slot.type === 'ancestry' ? (c.ancestryId ?? 'human') : slot.type === 'skill' ? 'skill' : 'feat'} size={18} /></span>
                  <span className="slot-label"><small>{slot.label}</small>{f ? f.name : 'Choose a feat'}</span>
                  {pre?.status === 'unmet' && <span className="flag bad" title={pre.unmet.join('; ')}>Requirement not met</span>}
                  <span className="chev">›</span>
                </button>
                {f && trainingNote(c, slot.key) && <p className="small trains">Trains {trainingNote(c, slot.key)}.</p>}
                {f && <PickControls c={c} set={set} owner={slot.key} defs={featPicks(c, slot, f).filter((d) => (d.level ?? slot.level) <= c.level)} />}
                {f && <FeatSpellSlots c={c} feat={f.name} onPick={setPickingSpell} />}
                </div>
              );
            })}
            {laterPicks.filter((d) => d.level === L).map((d) => (
              <div key={d.key} className="class-pick">
                <PickControls c={c} set={set} owner="class" defs={[d]} />
              </div>
            ))}
            {boosts && <LevelBoosts c={c} set={set} level={L} />}
            {inc && <SkillIncrease c={c} set={set} level={L} />}
          </div>
        );
      })}
      {pickingSpell && <SpellPicker c={c} set={set} slot={pickingSpell} onClose={() => setPickingSpell(null)} />}
      {picking && <FeatPicker c={c} slot={picking} onClose={() => setPicking(null)}
        onPick={(id) => { const cl = id === c.feats[picking.key] ? { feats: c.feats } : clearOwner(c, picking.key); set({ ...cl, feats: { ...cl.feats, [picking.key]: id } }); setPicking(null); }}
        onClear={() => { const cl = clearOwner(c, picking.key); const next = { ...cl.feats }; delete next[picking.key]; set({ ...cl, feats: next }); setPicking(null); }} />}
    </section>
  );
}

function LevelBoosts({ c, set, level }: StepProps & { level: number }) {
  const picks = c.levelBoosts[level] ?? [null, null, null, null];
  const before = attributesAt(c, level - 1);
  return (
    <div className="boost-row level-boosts">
      <span>4 attribute boosts</span>
      <div className="picker six">
        {ATTRIBUTES.map((a) => {
          const on = picks.includes(a);
          return (
            <button key={a} className={on ? 'on' : ''} disabled={!on && picks.filter(Boolean).length >= 4}
              title={before[a] >= 4 ? 'Already +4 or more: this is a partial boost (two make +1)' : ATTRIBUTE_NAMES[a]}
              onClick={() => {
                const next = picks.filter(Boolean) as Attribute[];
                set({ levelBoosts: { ...c.levelBoosts, [level]: on ? next.filter((x) => x !== a) : [...next, a] } });
              }}>{short(a)}{before[a] >= 4 ? '½' : ''}</button>
          );
        })}
      </div>
    </div>
  );
}

function SkillIncrease({ c, set, level }: StepProps & { level: number }) {
  const ranks = skillRanksAt(c, level - 1);
  const value = c.skillIncreases[level] ?? '';
  return (
    <div className="boost-row">
      <span>Skill increase</span>
      <select className="text" value={value} onChange={(e) => set({ skillIncreases: { ...c.skillIncreases, [level]: (e.target.value || null) as Skill | null } })}>
        <option value="">Choose a skill to improve…</option>
        {skillsFor(isSf(c.sources)).map((s) => {
          const next = ranks[s] + 1;
          const ok = next <= maxSkillRank(level);
          return <option key={s} value={s} disabled={!ok}>{s}: {next > 4 ? 'already Legendary' : <>{RANK_NAMES[ranks[s]]} → {ok ? RANK_NAMES[next] : `${RANK_NAMES[next]} (needs level ${next === 3 ? 7 : 15})`}</>}</option>;
        })}
      </select>
    </div>
  );
}

function FeatPicker({ c, slot, onPick, onClose, onClear }: { c: Choices; slot: FeatSlot; onPick: (id: string) => void; onClose: () => void; onClear: () => void }) {
  const [q, setQ] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [open, setOpen] = useState<string | null>(c.feats[slot.key] ?? null);
  const [from, setFrom] = useState<'all' | 'own' | 'archetype'>('all');
  // Class feat slots also take archetype feats: dedications, and the feats of archetypes already started.
  const own = getClass(c)?.name ?? '';
  const everything = featsForSlot(c, slot).map((f) => {
    const via = f.traits.includes(slot.of ?? own) ? [] : archetypeOffers(c, f, slot).map((x) => x.archetype.name);
    return { f, via, pre: prereqStatus(c, f, slot.level, slot.key) };
  });
  const mixed = everything.some((x) => x.via.length) && everything.some((x) => !x.via.length);
  const list = everything.filter((x) => !mixed || from === 'all' || (from === 'archetype') === x.via.length > 0);
  const shown = list.filter(({ f, pre }) => (showAll || pre.status !== 'unmet') && (!q || `${f.name} ${f.traits.join(' ')} ${f.text}`.toLowerCase().includes(q.toLowerCase())));
  const hidden = list.filter(({ pre }) => pre.status === 'unmet').length;
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal" role="dialog" aria-label={`Choose a ${slot.label}`} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>{slot.archetypeOnly ? 'Free archetype feat' : slot.of ? `${slot.of} feat` : slot.dedication ? 'Dedication feat' : SLOT_NAMES[slot.type]} <small>level {slot.level}</small></h2>
          <button className="x" aria-label="Close" onClick={onClose}>×</button>
        </div>
        <div className="modal-tools">
          <input className="text" placeholder="Search feats" value={q} onChange={(e) => setQ(e.target.value)} />
          {mixed && (
            <div className="picker" role="group" aria-label="Which feats to show">
              {([['all', 'All'], ['own', slot.type === 'class' ? `${own} feats` : `${SLOT_NAMES[slot.type]}s`], ['archetype', 'Archetype feats']] as const).map(([k, label]) => (
                <button key={k} className={from === k ? 'on' : ''} aria-pressed={from === k} onClick={() => setFrom(k)}>{label}</button>))}
            </div>
          )}
          {hidden > 0 && <label className="check"><input type="checkbox" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} />Show {hidden} you can't take yet</label>}
        </div>
        <div className="feat-list">
          {(slot.archetypeOnly || (mixed && from === 'archetype')) && <p className="small">Start an archetype with its dedication feat (level 2 or higher). That opens the archetype's other feats, and you need two of them before you can take another dedication.</p>}
          {shown.length === 0 && <p className="empty">No feats match.</p>}
          {shown.map(({ f, via, pre }) => (
            <div key={f.id} className={`feat ${open === f.id ? 'open' : ''} ${pre.status === 'unmet' ? 'locked' : ''} ${c.feats[slot.key] === f.id ? 'current' : ''}`}>
              <button className="feat-row" onClick={() => setOpen(open === f.id ? null : f.id)}>
                <span className="feat-lvl">{f.level}</span>
                <AreaZone className="feat-name" areas={areasIn(f.text)}>{f.name} {f.actions && <span className="act" title={f.actions}>{actionGlyph(f.actions)}</span>}<AreaMark areas={areasIn(f.text)} />{via.length > 0 && <small className="row-sub"> {via.join(', ')} archetype</small>}</AreaZone>
                {f.rarity !== 'common' && <span className="flag rare-flag">{f.rarity}</span>}
                {pre.status === 'unmet' && <span className="flag bad">Not yet</span>}
                {pre.status === 'unknown' && <span className="flag warn-flag">Check</span>}
              </button>
              {open === f.id && <FeatDetail f={f} pre={pre} onPick={() => onPick(f.id)} current={c.feats[slot.key] === f.id} onClear={onClear} />}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * A tappable label that opens a small pop-up card. Closes on outside tap, ×, or Esc.
 * With `hover`, pointing at it with a mouse also opens it until the mouse leaves; a click keeps it open.
 */
export function Popover({ label, buttonClass, title, children, hover }: { label: ReactNode; buttonClass: string; title: string; children: ReactNode; hover?: boolean }) {
  const [open, setOpen] = useState(false);
  const pinned = useRef(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => { if (!open) pinned.current = false; }, [open]);
  // Short waits: passing over the label doesn't flash the card, and the mouse can cross the gap to reach it.
  const hoverTo = (next: boolean) => (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { if (next || !pinned.current) setOpen(next); }, next ? 120 : 250);
  };
  const click = () => {
    window.clearTimeout(timer.current);
    if (hover && open && !pinned.current) { pinned.current = true; return; }
    pinned.current = !open;
    setOpen(!open);
  };
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => { if (!(e.target as Element).closest?.('.trait-wrap.open')) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', esc); };
  }, [open]);
  // On wide screens the card is placed on the window itself, so no box around the label can cut it off. It opens
  // where there is more room (below or above), and scrolls inside when it's taller than that. Phones: see App.css.
  const card = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const pop = card.current, anchor = pop?.previousElementSibling;
    if (!open || !pop || !anchor) return;
    const place = () => {
      if (matchMedia('(max-width: 760px)').matches) {
        pop.removeAttribute('style');
        // Inside the pulled-down header "bottom" counts from the header, which would push the card off the top.
        const bottom = parseFloat(getComputedStyle(pop).bottom), short = innerHeight - bottom - pop.getBoundingClientRect().bottom;
        if (Math.abs(short) > 100) pop.style.bottom = `${bottom - short}px`;
        return;
      }
      const a = anchor.getBoundingClientRect(), gap = 6, edge = 8;
      Object.assign(pop.style, { position: 'fixed', right: 'auto', bottom: 'auto', overflowY: 'auto' });
      const full = pop.scrollHeight + 2;
      const below = innerHeight - a.bottom - gap - edge, above = a.top - gap - edge;
      const up = full > below && above > below;
      const height = Math.min(full, up ? above : below);
      pop.style.maxHeight = `${height}px`;
      const top = up ? a.top - gap - height : a.bottom + gap;
      const left = Math.max(edge, Math.min(a.left, document.documentElement.clientWidth - pop.offsetWidth - edge));
      pop.style.top = `${top}px`;
      pop.style.left = `${left}px`;
      // Inside a moving panel "fixed" counts from that panel: correct for the difference.
      const r = pop.getBoundingClientRect();
      if (Math.abs(r.top - top) > 1) pop.style.top = `${2 * top - r.top}px`;
      if (Math.abs(r.left - left) > 1) pop.style.left = `${2 * left - r.left}px`;
    };
    const moved = (e: Event) => { if (!(e.target instanceof Node && pop.contains(e.target))) place(); };
    place();
    const size = new ResizeObserver(place);
    size.observe(pop);
    addEventListener('scroll', moved, true);
    addEventListener('resize', place);
    return () => { size.disconnect(); removeEventListener('scroll', moved, true); removeEventListener('resize', place); };
  }, [open]);
  return (
    <span className={`trait-wrap ${open ? 'open' : ''}`} onPointerEnter={hover ? hoverTo(true) : undefined} onPointerLeave={hover ? hoverTo(false) : undefined}>
      <button type="button" className={buttonClass} aria-expanded={open} onClick={(e) => { e.stopPropagation(); click(); }}>{label}</button>
      {open && (
        <span ref={card} className={`trait-pop ${hover ? 'hover-pop' : ''}`} role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
          <span className="trait-pop-head"><b>{title}</b><button type="button" className="x" aria-label="Close" onClick={() => setOpen(false)}>×</button></span>
          {children}
        </span>
      )}
    </span>
  );
}

/** A trait tag. Tap it for a small pop-up with what the trait means. */
export function TraitTag({ name, rare }: { name: string; rare?: boolean }) {
  const key = name.charAt(0).toUpperCase() + name.slice(1);
  // Traits like "Deadly d10" or "Thrown 10 ft." are described under their base name.
  const traitText = traitTextFor();
  const info = traitText[key] ?? traitText[key.replace(/ (d\d+|\d+.*|[A-Z]|[a-z]+)$/, '')] ?? traitText[key.split(' ')[0]];
  return (
    <Popover label={name} buttonClass={`trait ${rare ? 'rare-trait' : ''}`} title={key}>
      {(info?.text ?? 'No description for this trait yet.').split('\n').map((line, i) => <span key={i} className="trait-pop-line"><AreaText text={line.replace(/\*\*/g, '')} /></span>)}
      {info && <a href={aonUrl(info.url)} target="_blank" rel="noreferrer">More on Archives of Nethys</a>}
    </Popover>
  );
}

/** A sense (darkvision, scent) or movement type (swim Speed). Tap it for the rules. */
function SenseTag({ name }: { name: string }) {
  const key = /darkvision/i.test(name) ? 'Darkvision' : /low-light/i.test(name) ? 'Low-Light Vision' : /scent/i.test(name) ? 'Scent'
    : /normal vision/i.test(name) ? 'Precise Senses' : (['Swim', 'Climb', 'Fly', 'Burrow'].find((m) => new RegExp(`${m} speed`, 'i').test(name)) ?? '') + ' Speed';
  const info = senseText[key];
  const lines: string[] = [];
  if (/normal vision/i.test(name)) lines.push('You see normally in bright light, but dim light makes things concealed to you and you can\'t see in darkness.');
  if (/imprecise/i.test(name)) lines.push('Imprecise: you can tell roughly where something is, but it is hidden to you rather than seen.');
  if (/breathe underwater/i.test(name)) lines.push('You can breathe in water as well as air, so you never have to hold your breath or risk drowning underwater.');
  if (info) lines.push(...info.text.split('\n'));
  return (
    <Popover label={name.charAt(0).toUpperCase() + name.slice(1)} buttonClass="trait sense-tag" title={name.charAt(0).toUpperCase() + name.slice(1)}>
      {lines.map((line, i) => <span key={i} className="trait-pop-line"><AreaText text={line.replace(/\*\*/g, '')} /></span>)}
      {info && <a href={aonUrl(info.url)} target="_blank" rel="noreferrer">More on Archives of Nethys</a>}
    </Popover>
  );
}

/** An item's rules text inside a pop-up, line by line. */
const ItemLines = ({ text }: { text: string }) => text.split('\n').map((line, i) => (
  <span key={i} className="trait-pop-line"><AreaText text={line.replace(/^## |\*\*/g, '').replace(/^\| /, '').replace(/\[\[([^\]]+)\]\]/g, (_, a) => ACTION_GLYPH[a] ?? a)} /></span>
));

/** The price as text. Items without one (a philosopher's stone) can't be bought, only found or made. */
export const itemPrice = (i: { price: number; priceNote?: string }) => i.priceNote || (i.price ? coins(i.price) : 'no price');

/** Every version of an item (Lesser, Moderate, Greater...) with its level, price and what it gives. `item` is the one being looked at. */
function VersionList({ item }: { item: ItemDef }) {
  const list = versionsOf(item);
  if (list.length < 2) return null;
  return (
    <span className="pop-versions">
      <b className="pop-sub">All versions</b>
      {list.map((v) => (
        <span key={v.id} className={`pop-version-row ${v.name === item.name ? 'on' : ''}`}>
          <span className="pop-version-head"><b>{v.name}</b><small>Level {v.level} · {itemPrice(v)}</small></span>
          {v.kind !== 'gear' && <small>{itemStats(v)}</small>}
          {versionLine(v) && <small>{versionLine(v)}</small>}
        </span>
      ))}
    </span>
  );
}

/** A weapon's range, reload, magazine and hands in one line. Tap one to read what it means. */
export function WeaponStats({ facts }: { facts: WeaponFact[] }) {
  return <span className="weapon-stats">{facts.map((f) => (
    <Popover key={f.key} label={f.label} buttonClass={`weapon-stat ${f.key}`} title={f.title}>{f.lines.map((l) => <span key={l} className="trait-pop-line">{l}</span>)}</Popover>
  ))}</span>;
}

/** Under an item's name in a list of gear: its level and the bonuses it gives. */
function GearNote({ item }: { item: ItemDef }) {
  const parts = [versionsOf(item).length > 1 || item.level ? `Level ${item.level}` : '', versionLine(item)].filter(Boolean);
  const problem = runeProblem(item);
  return <>
    {parts.length > 0 && <small className="row-sub gear-note">{parts.join(' · ')}</small>}
    {item.kind === 'weapon' && <WeaponStats facts={weaponFacts(item)} />}
    {item.runes && <small className="row-sub gear-note gear-runes">With {item.runes.join(', ')}</small>}
    {problem && <small className="row-sub gear-note bad">{problem}</small>}
  </>;
}

/** An item's name. Tap it for a pop-up with its price, stats and description. */
export function ItemName({ item, label }: { item: ItemDef | undefined; label?: ReactNode }) {
  if (!item) return <>{label}</>;
  const facts = [`${itemPrice(item)}${item.kind === 'ammo' ? ' for 10' : ''}`, `${bulkText(item.bulk)} Bulk`, item.level ? `level ${item.level}` : ''].filter(Boolean).join(' · ');
  return (
    <AreaZone areas={itemAreas(item)}><Popover label={label ?? item.name} buttonClass="item-name" title={item.name}>
      <span className="trait-pop-line pop-facts">{facts}</span>
      {item.kind !== 'gear' && <span className="trait-pop-line pop-stats">{itemStats(item)}{item.group ? ` · ${item.group} group` : ''}</span>}
      {weaponAreas(item).length > 0 && <span className="trait-pop-line"><b>Area</b> <AreaList areas={weaponAreas(item)} /></span>}
      {item.traits.length > 0 && <span className="traits">{item.traits.map((t) => <TraitTag key={t} name={t} />)}</span>}
      <ItemLines text={item.text || item.summary} />
      {item.version && <span className="pop-version"><b className="pop-sub">{item.name}</b><ItemLines text={item.version} /></span>}
      <VersionList item={item} />
      <a href={aonUrl(item.url)} target="_blank" rel="noreferrer">More on Archives of Nethys</a>
    </Popover><AreaMark areas={itemAreas(item)} /></AreaZone>
  );
}

/** Names of feats something gives you. Point at one (or tap it) to read what it does. */
export function GrantedFeatNames({ names, classId, sources }: { names: string[]; classId?: string | null; sources?: string[] }) {
  return names.map((name, i) => {
    const f = getGrantedFeat(name, classId, sources);
    return (
      <Fragment key={name}>
        {i > 0 && ' or '}
        {f ? <Popover hover label={name} buttonClass="item-name" title={name}><FeatDetail f={f} pre={{ status: 'met', unmet: [], unknown: [] }} /></Popover> : name}
      </Fragment>
    );
  });
}

/** The special actions the picked heritage gives, with their full rules. */
function HeritageActions({ h }: { h: Heritage }) {
  return heritageActions(h).map((a) => (
    <div key={a.name} className="granted-feat">
      <h3>{a.name} {a.actions && <span className="act" title={a.actions}>{actionGlyph(a.actions)}</span>} <span className="row-sub">Action you get from {h.name}</span></h3>
      <ActionRules a={a} />
    </div>
  ));
}

/** Feats that need the picked heritage. Tap one to read it. */
function HeritageFeats({ c, h }: { c: Choices; h: Heritage }) {
  const list = heritageFeats(c, h);
  return (
    <div className="heritage-feats">
      <h3 className="group">Feats that need {h.name}</h3>
      {list.length === 0 ? <p className="small">No feats in your books have this heritage as a prerequisite.</p> : (
        <ul>
          {list.map((f) => (
            <li key={f.id}>
              <Popover label={f.name} buttonClass="item-name" title={f.name}>
                <FeatDetail f={f} pre={prereqStatus(c, f, Math.max(c.level, f.level))} />
              </Popover>
              <small>Level {f.level} · {f.traits.filter((t) => t !== 'Uncommon').join(', ')}</small>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** A pack or kit's contents, shown under its row when the ▸ next to its name is tapped. */
export function PackName({ item, qty, children }: { item: ItemDef; qty: number; children?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const parts = PACK_CONTENTS[item.name];
  return (
    <span className="row-name">
      {qty > 1 ? `${qty} × ` : ''}<ItemName item={item} />{item.kind === 'ammo' ? ' (10 each)' : ''}
      <GearNote item={item} />
      {parts && <button className={`pack-toggle ${open ? 'open' : ''}`} aria-expanded={open} title={open ? 'Hide contents' : 'Show contents'} onClick={() => setOpen(!open)}>{open ? "▾" : "▸"} Contents</button>}
      {parts && open && (
        <ul className="pack-contents">
          {parts.map((p) => <li key={p.label}>{p.item && findItem(p.item) ? <ItemName item={findItem(p.item)} label={p.label} /> : p.label}</li>)}
        </ul>
      )}
      {children}
    </span>
  );
}

/** A feat's rules, with the rules of any feat it gives you below. `given`: this is one of those, so go no deeper. */
export function FeatDetail({ f, pre, onPick, current, onClear, given }: { f: FeatDef; pre: ReturnType<typeof prereqStatus>; onPick?: () => void; current?: boolean; onClear?: () => void; given?: boolean }) {
  return (
    <div className="feat-detail">
      <div className="traits">{f.rarity !== 'common' && <TraitTag name={f.rarity} rare />}{f.traits.map((t) => <TraitTag key={t} name={t} />)}</div>
      {f.prerequisites && <p><b>Prerequisites</b> {f.prerequisites}
        {pre.status === 'unmet' && <em className="bad"> You don't meet: {pre.unmet.join('; ')}.</em>}
        {pre.status === 'unknown' && <em className="warn-text"> The app can't check: {pre.unknown.join('; ')}. Make sure you qualify.</em>}</p>}
      {f.frequency && <p><b>Frequency</b> {f.frequency}</p>}
      {f.trigger && <p><b>Trigger</b> {f.trigger}</p>}
      {f.requirements && <p><b>Requirements</b> {f.requirements}</p>}
      <ActionText text={f.text} name={f.name} actions={f.actions} render={(t) => t.split('\n').map((line, i) => <p key={i}><AreaText text={line.replace(/\*\*/g, '')} /></p>)} />
      {isArchetypeFeat(f) && <GrantedFeatures feat={f.name} />}
      {!given && featsGivenBy(f).map((g) => (
        <div key={g.id} className="granted-feat">
          <h3>{g.name} <span className="row-sub">Feat you get from {f.name}{g.actions ? ` · ${g.actions}` : ''}</span></h3>
          <FeatDetail f={g} pre={{ status: 'met', unmet: [], unknown: [] }} given />
        </div>
      ))}
      {onPick && (
        <div className="feat-actions">
          {current ? <button onClick={onClear}>Remove this feat</button> : <button className="primary" onClick={onPick}>Take {f.name}</button>}
        </div>
      )}
    </div>
  );
}

/** Rules of the class features an archetype feat gives (Sneak Attack, Panache...), folded away until asked for. */
function GrantedFeatures({ feat }: { feat: string }) {
  const [open, setOpen] = useState<string | null>(null);
  const list = (GRANTED_FEATURES[feat] ?? []).flatMap(([classId, name]) => {
    const x = (classFeatures[classId as keyof typeof classFeatures] as { name: string; text: string }[]).find((y) => y.name === name);
    return x ? [{ ...x, cls: classes.find((k) => k.id === classId)?.name ?? '' }] : [];
  });
  return list.map((x) => (
    <div key={x.name} className="granted-feature">
      <button className="link" aria-expanded={open === x.name} onClick={() => setOpen(open === x.name ? null : x.name)}>{open === x.name ? '▾' : '▸'} {x.cls} class feature: {x.name}</button>
      {open === x.name && <><p className="small">This is the full {x.cls.toLowerCase()} version. Where the feat above says something different, the feat wins.</p>
        {layOutTables(x.text).split('\n').map((line, i) => <p key={i}><AreaText text={line.replace(/\*\*/g, '')} /></p>)}</>}
    </div>
  ));
}

function SpellsStep({ c, set }: StepProps) {
  const [picking, setPicking] = useState<SpellSlot | null>(null);
  const cls = getClass(c);
  const caster = casterOf(c);
  if (!cls) return <p className="empty">Choose a class first. It decides whether you cast spells.</p>;
  const extra = <ArchetypeSpells c={c} onPick={setPicking} />;
  const picker = picking && <SpellPicker c={c} set={set} slot={picking} onClose={() => setPicking(null)} />;
  if (!caster && (castings(c).length || archetypeFocusSpells(c).length)) return <section>{!isAlchemist(c) && <LevelControl c={c} set={set} />}{extra}{picker}</section>;
  if (!caster) return <p className="empty">The {cls.name} doesn't cast spells. Go on to your character sheet.</p>;
  if (!caster.tradition) return <p className="empty">Pick your {cls.id === 'sorcerer' ? 'bloodline' : 'patron'} on the Subclass step first. It decides which spell list you use.</p>;
  const slots = spellSlots(c);
  const ranks = [...new Set(slots.filter((s) => s.kind !== 'choice').map((s) => s.rank))];
  const granted = grantedSpells(c);
  return (
    <section>
      <p className="hint">
        {caster.focusOnly
          ? `${cls.name}s don't have spell slots. They cast focus spells, which use Focus Points instead.`
          : caster.spontaneous
          ? `${cls.name}s know a set list of spells, called a repertoire, and can cast any of them using a slot of the right rank.`
          : `Each day you prepare one spell for each slot. A spell can go in a slot of its own rank or higher, which makes it stronger.`}
        {!caster.focusOnly && <>{' '}You use the {caster.tradition.toLowerCase()} spell list. Raise your level to get more and stronger spells.</>}
      </p>
      <LevelControl c={c} set={set} />
      {slots.filter((s) => s.kind === 'choice').map((s) => (
        <div key={s.key} className="boost-row">
          <span>{s.label}</span>
          <div className="picker">
            {spellsForSlot(c, s).map((sp) => <button key={sp.id} className={c.spells[s.key] === sp.name ? 'on' : ''} onClick={() => set({ spells: { ...c.spells, [s.key]: sp.name } })}>{sp.name}</button>)}
          </div>
        </div>
      ))}
      {granted.length > 0 && (
        <div className="level-block">
          <h3 className="level-title">Spells you already have</h3>
          <GrantedSpells list={granted} />
        </div>
      )}
      {ranks.map((r) => (
        <div key={r} className="level-block">
          <h3 className="level-title">{RANK_LABEL(r)}{r === 10 ? ' (level 19 class feature)' : ''}</h3>
          {slots.filter((s) => s.rank === r && s.kind !== 'choice').map((slot) => {
            const sp = getSpell(c.spells[slot.key]);
            return (
              <button key={slot.key} className={`slot ${sp ? 'filled' : ''}`} onClick={() => setPicking(slot)}>
                <span className="ring small"><Icon name={slot.kind === 'curriculum' ? 'book' : r === 0 ? 'sparkle' : 'spells'} size={18} /></span>
                <span className="slot-label"><small>{slot.label}</small>{sp ? `${sp.name}${sp.rank < r && r > 0 ? ` (heightened from ${RANK_LABEL(sp.rank).toLowerCase()})` : ''}` : 'Choose a spell'}</span>
                {sp && sp.rarity !== 'common' && <span className="flag rare-flag">{sp.rarity}</span>}
                <span className="chev">›</span>
              </button>
            );
          })}
        </div>
      ))}
      {extra}
      {picker}
    </section>
  );
}

const castingTitle = (x: Casting) => (x.fixed ? 'Your apparitions' : x.apprentice ? `Apprentice ${x.name}` : `${x.name} archetype`);

/** Spells an animist's apparitions lend. They come with the apparitions, so there is nothing to pick. */
function FixedSpells({ fixed }: { fixed: Record<number, string[]> }) {
  const list = Object.entries(fixed).flatMap(([r, names]) => names.map((name) => ({ name, why: r === '0' ? 'Cantrip' : RANK_LABEL(Number(r)), spell: spellByName(name) })));
  if (!list.length) return <p className="small warn-text">Pick your apparitions on the Subclass step first. They bring their own spells.</p>;
  return <><p className="small">These spells come with the apparitions you picked. You can cast any of them with an apparition slot of the same rank or higher.</p><GrantedSpells list={list} /></>;
}

function ArchetypeSlot({ c, slot, onPick }: { c: Choices; slot: SpellSlot; onPick: (s: SpellSlot) => void }) {
  const sp = getSpell(c.spells[slot.key]);
  return (
    <button className={`slot ${sp ? 'filled' : ''}`} onClick={() => onPick(slot)}>
      <span className="ring small"><Icon name={slot.rank === 0 ? 'sparkle' : 'spells'} size={18} /></span>
      <span className="slot-label"><small>{slot.label}{slot.rank ? ` · ${RANK_LABEL(slot.rank).toLowerCase()}` : ''}</small>{sp?.name ?? 'Choose a spell'}</span>
      {sp && sp.rarity !== 'common' && <span className="flag rare-flag">{sp.rarity}</span>}
      <span className="chev">›</span>
    </button>
  );
}

/** Spells an archetype feat lets you pick, right under the feat. They are the same slots as on the Spells step. */
function FeatSpellSlots({ c, feat, onPick }: { c: Choices; feat: string; onPick: (s: SpellSlot) => void }) {
  const slots = slotsFromFeat(c, feat);
  if (!slots.length) return null;
  return <div className="picks"><span className="picks-title">Spells from this feat</span>{slots.map((s) => <ArchetypeSlot key={s.key} c={c} slot={s} onPick={onPick} />)}</div>;
}

/** The spells each archetype asks you to pick, under its own heading. */
function ArchetypeSpells({ c, onPick }: { c: Choices; onPick: (s: SpellSlot) => void }) {
  const slots = archetypeSpellSlots(c);
  // Apparition cantrips are already listed under "Your apparitions".
  const focus = archetypeFocusSpells(c).filter((x) => x.casting !== 'apparition');
  return (
    <>
      {castings(c).map((x) => (
        <div key={x.id} className="level-block">
          <h3 className="level-title">{castingTitle(x)}</h3>
          {x.fixed ? <FixedSpells fixed={x.fixed} /> : x.tradition
            ? <p className="small">{x.tradition} spells, using {ATTRIBUTE_NAMES[x.attr]}. {x.apprentice ? 'You know two cantrips and can cast them as often as you like.' : x.spontaneous ? 'You can cast any spell you pick here with a slot of its rank.' : 'Each spell you prepare fills one slot.'}</p>
            : x.apprentice ? <p className="small warn-text">Pick your {trainingGroups(c)[0]?.label.toLowerCase() ?? 'subclass'} on the Subclass step first. It decides which spell list you use.</p>
            : <p className="small warn-text">Finish the choices under {x.name} Dedication on the Feats step first. They decide which spell list you use.</p>}
          {slots.filter((s) => s.casting === x.id).map((slot) => <ArchetypeSlot key={slot.key} c={c} slot={slot} onPick={onPick} />)}
        </div>
      ))}
      {focus.length > 0 && (
        <div className="level-block">
          <h3 className="level-title">{focus.every((x) => x.spell?.type === 'Cantrip') ? 'Cantrips from feats' : 'Focus spells from feats'}</h3>
          <GrantedSpells list={focus} />
        </div>
      )}
    </>
  );
}

function GrantedSpells({ list }: { list: GrantedSpell[] }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <div className="feat-list flat">
      {list.map((g) => (
        <div key={g.name + g.why} className={`feat ${open === g.name ? 'open' : ''}`}>
          <button className="feat-row" onClick={() => setOpen(open === g.name ? null : g.name)}>
            <span className="feat-name">{g.name} {g.spell?.actions && <span className="act" title={g.spell.actions}>{ACTION_GLYPH[g.spell.actions] ?? ''}</span>}</span>
            <span className="row-sub">{g.why}</span>
          </button>
          {open === g.name && (
            <div className="feat-detail">
              {g.note && <p><em>{g.note}.</em></p>}
              {g.spell ? <SpellDetail s={g.spell} /> : <p>See the rules for your subclass.</p>}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

/** Pick spells for a slot. The + on each spell adds it and keeps the window open, filling the other empty slots of that rank too. */
function SpellPicker({ c, set, slot, onClose }: StepProps & { slot: SpellSlot; onClose: () => void }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(c.spells[slot.key] ?? null);
  const group = slotGroup(c, slot);
  const repeat = canRepeat(c, slot);
  // No empty slot left: nothing more can be added until a spell is taken off.
  const target = nextSlot(c, slot);
  const count = (id: string) => group.filter((s) => c.spells[s.key] === id).length;
  const filled = group.filter((s) => getSpell(c.spells[s.key])).length;
  const put = (key: string, id: string) => set({ spells: { ...c.spells, [key]: id } });
  const remove = (id: string) => {
    const key = c.spells[slot.key] === id ? slot.key : group.findLast((s) => c.spells[s.key] === id)?.key;
    if (!key) return;
    const next = { ...c.spells };
    delete next[key];
    set({ spells: next });
  };
  // Spells picked in this window stay on the list, so it doesn't jump and they can be taken off again.
  const others = Object.fromEntries(Object.entries(c.spells).filter(([k]) => !group.some((s) => s.key === k)));
  const list = spellsForSlot({ ...c, spells: others }, slot);
  const shown = list.filter((s) => !q || `${s.name} ${s.traits.join(' ')} ${s.summary}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal" role="dialog" aria-label={`Choose a ${slot.label}`} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>{slot.label} <small>{RANK_LABEL(slot.rank).toLowerCase()}</small></h2>
          <button className="x" aria-label="Close" onClick={onClose}>×</button>
        </div>
        <div className="modal-tools">
          <input className="text" placeholder="Search spells" value={q} onChange={(e) => setQ(e.target.value)} />
          <span className="spell-count" role="status"><b>{filled} of {group.length}</b> chosen{target ? '' : '. Remove one to add another.'}</span>
        </div>
        <div className="feat-list">
          {shown.length === 0 && <p className="empty">No spells match.</p>}
          {shown.map((s) => {
            const n = count(s.id);
            const add = <button className="quick-add" aria-label={`Add ${s.name}`} title={target ? `Add ${s.name}` : 'All chosen. Remove a spell first.'} disabled={!target} onClick={() => target && put(target.key, s.id)}>+</button>;
            return (
              <div key={s.id} className={`feat ${open === s.id ? 'open' : ''} ${n ? 'current' : ''}`}>
                <div className="spell-line">
                  <button className="feat-row" onClick={() => setOpen(open === s.id ? null : s.id)}>
                    <span className="feat-lvl" title={s.type === 'Cantrip' ? 'Cantrip' : RANK_LABEL(s.rank)}>{s.type === 'Cantrip' ? 'C' : s.rank}</span>
                    <span className="feat-name">{s.name} {s.actions && <span className="act" title={s.actions}>{ACTION_GLYPH[s.actions] ?? ''}</span>}<AreaMark areas={spellAreas(s)} /><small className="row-sub"> {s.summary}</small></span>
                    {s.rarity !== 'common' && <span className="flag rare-flag">{s.rarity}</span>}
                  </button>
                  {repeat ? <>
                    {n > 0 && <><button className="quick-add" aria-label={`Remove ${s.name}`} title={`Remove ${s.name}`} onClick={() => remove(s.id)}>−</button><b className="quick-count">{n}</b></>}
                    {add}
                  </> : n ? <button className="quick-add on" aria-label={`Remove ${s.name}`} title={`Added. Tap to remove ${s.name}`} onClick={() => remove(s.id)}>✓</button> : add}
                </div>
                {open === s.id && (
                  <div className="feat-detail">
                    <SpellDetail s={s} />
                    <div className="feat-actions">
                      {n > 0 && (!repeat || !target || c.spells[slot.key] === s.id) ? <button onClick={() => remove(s.id)}>Remove this spell</button>
                        : <button className="primary" disabled={!target} title={target ? undefined : 'All chosen. Remove a spell first.'} onClick={() => { if (target) put(target.key, s.id); onClose(); }}>Take {s.name}</button>}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function SpellDetail({ s }: { s: SpellDef }) {
  const stats: [string, string | undefined][] = [['Cast', s.actions ? costLabel(s.actions) : s.cast], ['Range', s.range], ['Area', s.area], ['Targets', s.targets],
    ['Defense', s.defense], ['Duration', s.duration], ['Trigger', s.trigger], ['Requirements', s.requirements]];
  return (
    <>
      <div className="traits">{s.rarity !== 'common' && <TraitTag name={s.rarity} rare />}{s.traits.map((t) => <TraitTag key={t} name={t} />)}</div>
      {s.rarity !== 'common' && <p className="uncommon">Uncommon: ask your Game Master before picking this.</p>}
      {s.traditions.length > 0 && <p><b>Traditions</b> {s.traditions.join(', ')}</p>}
      <p className="spell-stats">{stats.filter(([, v]) => v).map(([k, v]) => <span key={k}><b>{k}</b> {k === 'Area' ? <AreaText text={v!} field /> : v}</span>)}</p>
      <ActionText text={s.text} name={s.name} actions={s.actions} render={(t) => t.split('\n').map((line, i) => {
        const m = line.match(/^\*\*(.+?)\*\*\s*(.*)$/);
        return m ? <p key={i}><b>{m[1]}</b> <AreaText text={m[2].replace(/\*\*/g, '')} /></p> : <p key={i}><AreaText text={line.replace(/\*\*/g, '')} /></p>;
      })} />
    </>
  );
}

/** The shop's tabs: weapons, armor and shields (ordinary and magic together), then the book's other kinds of gear. */
const KIND_TABS: Partial<Record<ItemDef['kind'], string>> = { weapon: 'Weapons', ammo: 'Ammunition', armor: 'Armor', shield: 'Shields' };
export const shopTab = (e: LibraryItem) => KIND_TABS[e.item!.kind] ?? typeOfSection(e.section);
export const SHOP_TABS = [...new Set(['Weapons', 'Ammunition', 'Armor', 'Shields', ...SECTIONS.map(([, type]) => type)])];

/** Everything the shop has for a character: their game's items, from the books they use. */
export const shopStock = (c: Choices) => equipmentOf(systemOf(c.sources)).filter((e) => e.item && [e.source, ...(e.also ?? [])].some((b) => bookOn(c.sources, b)));

export function itemStats(i: ItemDef): string {
  if (i.kind === 'weapon') return [i.damage, i.category, ...weaponFacts(i).map((f) => f.label.toLowerCase()), ammoOf(i) && `uses ${ammoOf(i)}`].filter(Boolean).join(' · ');
  if (i.kind === 'armor') return [`${i.category}`, `AC +${i.ac}`, i.category !== 'Unarmored' && `Dex cap +${i.dexCap}`, i.strength ? `Str +${i.strength}` : '', i.speedPenalty ? `${i.speedPenalty} ft. speed` : ''].filter(Boolean).join(' · ');
  if (i.kind === 'shield') return [`+${i.ac} AC when raised`, `Hardness ${i.hardness}`, `HP ${i.hp}`].join(' · ');
  if (i.kind === 'ammo') return 'Bundle of 10';
  return i.summary;
}

/** Wear or take off armor, carry or stow a shield, hold a weapon in 1 or 2 hands or stow it. */
export function GearControls({ c, set, item }: StepProps & { item: ItemDef }) {
  if (useReadOnly()) return null;
  if (etchesOnto(item) || affixesOnto(item)) {
    const on = [...(bodyArmor(c) ? [bodyArmor(c)!] : []), ...owned(c).map((x) => x.item)].filter((h) => upgradeSlots(c, h.id).some((x) => x.item?.id === item.id)).map((h) => h.name);
    return <>{on.length > 0 && <span className="row-sub">On {on.join(' and ')}</span>}{looseQty(c, item) > 0 && <PutOn c={c} set={set} item={item} />}</>;
  }
  if (item.kind === 'armor' && bodyArmor(c)) return <p className="small">Can't be worn: your {bodyArmor(c)!.name.toLowerCase()} can't come off.</p>;
  if (item.kind === 'armor') {
    const on = c.armorWorn === item.id;
    return <div className="seg"><button className={on ? 'on' : ''} onClick={() => set({ armorWorn: on ? null : item.id })}>{on ? 'Worn' : 'Wear'}</button>
      {on && <button onClick={() => set({ armorWorn: null })}>Take off</button>}</div>;
  }
  if (item.kind === 'shield') {
    const on = c.shieldId === item.id;
    const patch = carryShield(c, on ? null : item);
    return <div className="seg"><button className={!on ? 'on' : ''} onClick={() => { const p = carryShield(c, null); if (p) set(p); }}>Stowed</button>
      <button className={on ? 'on' : ''} disabled={!on && !patch} title={!on && !patch ? 'Both hands are full' : undefined} onClick={() => { if (!on && patch) set(patch); }}>In hand</button></div>;
  }
  if (item.kind === 'weapon') {
    const current = wieldedWeapons(c).find((x) => x.item.id === item.id)?.hands ?? 0;
    const opts = handOptions(item);
    return (
      <div className="seg">
        <button className={current === 0 ? 'on' : ''} onClick={() => { const p = wield(c, item, 0); if (p) set(p); }}>Stowed</button>
        {opts.map((h) => {
          const p = wield(c, item, h);
          return <button key={h} className={current === h ? 'on' : ''} disabled={!p && current !== h} title={!p && current !== h ? 'Not enough free hands' : undefined}
            onClick={() => { if (p) set(p); }}>{h === 1 ? (item.hands === '1+' ? '1 hand (2 to shoot)' : '1 hand') : '2 hands'}</button>;
        })}
      </div>
    );
  }
  return null;
}

type Part = SheetData['acParts'][number];

/** Under a number's parts: bonuses that only count for some rolls, each with what the number becomes (tap to roll it). */
function Sometimes({ list, total, parts, roll, plain }: { list: SheetData['sometimes'][string]; total: number; parts: Part[]; roll?: string; plain?: boolean }) {
  if (!list.length) return null;
  return (
    <span className="sometimes">
      <b className="pop-sub">Only sometimes</b>
      {list.map((n, i) => (
        <span key={n.from + i} className="sometimes-row">
          <span className="sometimes-head"><b>{n.from}</b>
            {n.add !== undefined && (roll && !plain
              ? <RollCheck label={`${roll}: ${n.from}`} bonus={total + n.add} className="dmg-chip hit-chip" parts={[...toLines(parts), { label: n.from, value: fmt(n.add) }]}>{fmt(n.add)}, roll {fmt(total + n.add)}</RollCheck>
              : <span className="sometimes-num">{fmt(n.add)}, for {total + n.add}</span>)}</span>
          <span className="sometimes-text">{n.text.replace(/\*\*/g, '')}{n.covered && <small>A bonus you already have is as good, so this adds nothing right now.</small>}</span>
        </span>
      ))}
    </span>
  );
}
/** A small mark next to a number that is sometimes higher or lower. */
function SometimesFlag({ list }: { list?: SheetData['sometimes'][string] }) {
  if (!list?.length) return null;
  const adds = list.map((n) => n.add ?? 0), best = Math.max(...adds), worst = Math.min(...adds);
  return <span className="flag some-flag">{best > 0 ? `${fmt(best)} sometimes` : worst < 0 ? `${fmt(worst)} sometimes` : 'see note'}</span>;
}

/** A number with a pop-up that shows the parts it adds up to. */
function Breakdown({ label, title, parts, total, totalLabel, plain, children, roll, notes, notesRoll }: { label: ReactNode; title: string; parts: Part[]; total: number; totalLabel: string; plain?: boolean; children?: ReactNode; roll?: string; notes?: SheetData['sometimes'][string]; notesRoll?: string }) {
  return (
    <Popover label={label} buttonClass="ac-btn" title={title}>
      <span className="ac-parts">
        {parts.map((p, i) => (
          <span key={p.label + i} className="ac-part"><span>{p.label}{p.note && <small>{p.note}</small>}</span><b>{i === 0 && plain ? p.value : fmt(p.value)}</b></span>
        ))}
        <span className="ac-part total"><span>{totalLabel}</span><b>{plain ? total : fmt(total)}</b></span>
      </span>
      {children}
      {notes && <Sometimes list={notes} total={total} parts={parts} roll={notesRoll ?? roll} plain={plain} />}
      {roll && <RollCheck label={roll} bonus={total} className="pop-roll" parts={toLines(parts)}>Roll d20 {fmt(total)}</RollCheck>}
    </Popover>
  );
}

/** AC with a pop-up that shows how it adds up. */
function ACBreakdown({ s, label }: { s: SheetData; label: ReactNode }) {
  return (
    <Breakdown label={label} title="How your AC adds up" parts={s.acParts} total={s.ac} totalLabel="Armor Class" plain notes={s.sometimes.ac}>
      {s.shield && !s.effects.some((e) => e.def.id === 'shield-raised') && <span className="trait-pop-line">Raise a Shield ({s.shield.name}): +{s.shield.ac} more until your next turn, for {s.ac + (s.shield.ac ?? 0)}. Turn on "Shield raised" under Effects on the Combat tab to count it.</span>}
    </Breakdown>
  );
}

/** Under an area weapon's to hit number: the save everyone in the area makes. Some abilities (a soldier's Primary Target) use both. */
export function AreaSave({ s, traits }: { s: SheetData; traits: string[] }) {
  const save = areaSave(traits, s.classDC);
  if (!save || !s.level) return null;
  return (
    <span className="area-save">{save.auto && <small>Auto-Fire</small>}
      <Breakdown label={`Reflex DC ${save.dc}`} title={`${save.auto ? 'Auto-Fire' : 'Area Fire'}: Reflex save`} total={save.dc} totalLabel="Reflex DC" plain
        parts={[{ label: 'Class DC', value: s.classDC }, ...(save.tracking ? [{ label: 'Weapon tracking', value: save.tracking }] : [])]}>
        <span className="trait-pop-line">Everyone in the area rolls a basic Reflex save against this. Use the to hit number only when an ability also has you Strike.</span>
      </Breakdown></span>
  );
}

/** The character's damage resistances, inside the Hit Points pop-up. */
function Resistances({ c }: { c: Choices }) {
  const list = resistances(c);
  const row = (r: Resistance, i: number) => (
    <span key={`${r.type}-${r.from}-${i}`} className="ac-part"><span>{r.type}<small>{r.when ? `${r.when} · ` : ''}{r.from}</small></span><b>{r.value}</b></span>
  );
  const always = list.filter((r) => !r.when), sometimes = list.filter((r) => r.when);
  return (
    <span className="hp-resist">
      <b className="pop-sub">Resistances</b>
      {list.length === 0 && <span>None from your choices so far.</span>}
      {always.length > 0 && <span className="ac-parts">{always.map(row)}</span>}
      {sometimes.length > 0 && <><span className="hp-resist-when">Only sometimes</span><span className="ac-parts">{sometimes.map(row)}</span></>}
      {list.length > 0 && <small className="hp-hint">Take this much off damage of that type before you enter it. If more than one fits the same damage, use only the highest.</small>}
    </span>
  );
}

/** Hit Points: tap to take damage, heal, or gain temporary Hit Points. */
function HPTracker({ c, set, s }: StepProps & { s: SheetData }) {
  const [amount, setAmount] = useState('');
  const [showMath, setShowMath] = useState(false);
  const cur = currentHp(c, s.hp);
  const temp = c.tempHp ?? 0;
  const n = Math.max(0, Math.floor(Number(amount) || 0));
  const act = (patch: Partial<Choices>) => { set(patch); setAmount(''); };
  const ro = useReadOnly();
  const label = (
    <span className={`hp-now ${cur === 0 ? 'down' : cur < s.hp / 2 ? 'low' : ''}`}>
      {cur}{cur < s.hp && <small className="hp-max">/{s.hp}</small>}{temp > 0 && <small className="hp-temp">+{temp}</small>}
    </span>
  );
  return (
    <Popover label={label} buttonClass="ac-btn" title="Hit Points">
      <span className="hp-panel">
        <span className="hp-big"><b className={cur === 0 ? 'down' : ''}>{cur}</b> / {s.hp}{temp > 0 && <span className="hp-temp-chip">+{temp} temp</span>}</span>
        {cur === 0 && <span className="trait-pop-line bad">You're at 0 Hit Points: you fall unconscious and are dying.</span>}
        <span className="hp-bar"><span style={{ width: `${(cur / s.hp) * 100}%` }} />{temp > 0 && <span className="temp" style={{ width: `${Math.min(100, (temp / s.hp) * 100)}%` }} />}</span>
        {!ro && <>
        <input className="hp-input" type="number" inputMode="numeric" min={0} placeholder="Amount" value={amount}
          onChange={(e) => setAmount(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && n) act(takeDamage(c, s.hp, n)); }} aria-label="Amount" />
        <span className="hp-actions">
          <button className="hp-dmg" disabled={!n} onClick={() => act(takeDamage(c, s.hp, n))}>− Damage</button>
          <button className="hp-heal" disabled={!n || cur >= s.hp} onClick={() => act(heal(c, n))}>+ Heal</button>
          <button className="hp-tmp" disabled={!n} onClick={() => act(gainTemp(c, n))}>+ Temp HP</button>
        </span>
        </>}
        <Resistances c={c} />
        <span className="hp-links">
          {!ro && <button className="link" disabled={cur >= s.hp} onClick={() => act({ damage: 0 })}>Heal to full</button>}
          {!ro && temp > 0 && <button className="link" onClick={() => act({ tempHp: 0 })}>Clear temp HP</button>}
          <button className="link" onClick={() => setShowMath((v) => !v)}>{showMath ? 'Hide' : 'How max HP adds up'}</button>
        </span>
        {!ro && <small className="hp-hint">Damage comes off temporary HP first. Temporary HP don't stack: you keep the higher amount.</small>}
        {showMath && (
          <span className="ac-parts">
            {s.hpParts.map((p, i) => <span key={p.label + i} className="ac-part"><span>{p.label}{p.note && <small>{p.note}</small>}</span><b>{i === 0 ? p.value : fmt(p.value)}</b></span>)}
            <span className="ac-part total"><span>Maximum Hit Points</span><b>{s.hp}</b></span>
          </span>
        )}
      </span>
    </Popover>
  );
}

function SpeedBreakdown({ s }: { s: SheetData }) {
  return (
    <Breakdown label={s.speed} title="How your Speed adds up" parts={s.speedParts} total={s.speed} totalLabel="Land Speed (feet)" plain>
      <span className="trait-pop-line"><b className="pop-sub">Other movement</b> {s.movement.length ? <span className="traits">{s.movement.map((m) => <SenseTag key={m} name={m} />)}</span> : 'None. You have no swim, climb, fly or burrow Speed from your choices so far.'}</span>
    </Breakdown>
  );
}

function PerceptionBreakdown({ s, label }: { s: SheetData; label?: ReactNode }) {
  return (
    <Breakdown label={label ?? fmt(s.perception)} title="How your Perception adds up" parts={s.perceptionParts} total={s.perception} totalLabel="Perception" roll="Perception check" notes={s.sometimes.perception}>
      <span className="trait-pop-line"><b className="pop-sub">Senses</b> <span className="traits">{s.senseList.map((m) => <SenseTag key={m} name={m} />)}</span></span>
    </Breakdown>
  );
}

const LevelFlag = ({ level, max }: { level: number; max: number }) => (level > 0 ? <span className={`flag ${level > max ? 'bad' : 'warn-flag'}`}>level {level}</span> : null);

/** Buy one more of an item, or take one back. */
function Quantity({ c, set, item, left }: StepProps & { item: ItemDef; left: number }) {
  const qty = c.inventory[item.id] ?? 0;
  return (
    <div className="qty">
      {qty > 0 && <button aria-label={`Remove one ${item.name}`} onClick={() => set(setQty(c, item, qty - 1))}>−</button>}
      {qty > 0 && <b>{qty}</b>}
      <button aria-label={`Buy ${item.name}`} disabled={item.price > left} title={item.price > left ? 'Not enough money left' : undefined} onClick={() => set(setQty(c, item, qty + 1))}>+</button>
    </div>
  );
}

/** One version of an item in the shop: its level, price, numbers and full text, with its own buy button. */
function ShopVersion({ v, max, children }: { v: ItemDef; max: number; children: ReactNode }) {
  return (
    <div className="lib-version shop-version">
      <div>
        <div className="lib-version-head"><b>{v.name}</b><span><LevelFlag level={v.level} max={max} /> {itemPrice(v)}{v.bulk ? ` · ${bulkText(v.bulk)} Bulk` : ''}</span></div>
        <VersionBody v={v} />
      </div>
      {children}
    </div>
  );
}

/** What a version gives: numbers for weapons, armor and shields, its bonuses, and its full text. */
export function VersionBody({ v }: { v: ItemDef }) {
  const line = versionLine(v);
  // Often the line is the text itself, or its start: show it once.
  const words = (v.version ?? '').replace(/\*\*/g, '').replace(/\s+/g, ' ');
  const showLine = line && !(words && words.startsWith(line.replace(/…$/, '')));
  const showText = v.version && (!showLine || !line.includes(words));
  return <>
    {v.kind !== 'gear' && <p className="small">{itemStats(v)}{v.traits.length ? ` · ${v.traits.join(', ')}` : ''}</p>}
    {showLine && <p className="version-bonus">{line}</p>}
    {showText && <LibraryText text={v.version!} />}
  </>;
}

function EquipmentStep({ c, set }: StepProps) {
  const cls = getClass(c);
  const [tab, setTab] = useState('Weapons');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [opts, setOpts] = useState<number[]>([]);
  const [upgrading, setUpgrading] = useState<string | null>(null);
  if (!cls) return <p className="empty">Choose a class first. It decides what gear you can use well.</p>;
  const kit = CLASS_KITS[cls.id] as (typeof CLASS_KITS)[string] | undefined; // none at level 0
  const wealth = startingWealth(c.level);
  const left = purse(c);
  const kitLines: KitLine[] = kit ? [...kit.lines, ...opts.flatMap((i) => kit.options[i].lines)] : [];
  const kitPrice = linesPrice(kitLines);
  const kitOwned = kitLines.every((l) => (c.inventory[itemByName(l.name).id] ?? 0) >= l.qty);
  const trainedArmor = ['Unarmored', ...armorCategories(c)];
  const rankWith = weaponRanks(c), knows = (i: ItemDef) => rankWith(i) > 0;
  const maxLevel = Math.max(0, c.level - 1);
  // A search looks through the whole shop, not just the open tab.
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const stock = shopStock(c);
  const tabs = SHOP_TABS.filter((t) => stock.some((e) => shopTab(e) === t));
  const list = stock.filter((e) => (words.length ? true : shopTab(e) === tab) && words.every((w) => `${e.name} ${e.versions?.map((v) => v.name).join(' ') ?? ''} ${e.traits.join(' ')} ${e.text}`.toLowerCase().includes(w)))
    .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
  const mine = owned(c);
  const limits = bulkLimits(c);
  const bulk = totalBulk(c);
  const untrained = (i: ItemDef) => (i.kind === 'armor' && !trainedArmor.includes(i.category ?? '')) || (i.kind === 'weapon' && !knows(i));
  return (
    <section className="shop">
      <div className="purse">
        <div><small>Starting money</small><b>{coins(wealth)}</b></div>
        {c.coinsAdded ? <div><small>{c.coinsAdded > 0 ? 'Gained in play' : 'Used in play'}</small><b>{coins(Math.abs(c.coinsAdded))}</b></div> : null}
        <div><small>Spent</small><b>{coins(spent(c))}</b></div>
        <div className={left < 0 ? 'over' : ''}><small>Left</small><b>{coins(left)}</b></div>
      </div>
      <p className="hint">
        {c.level === 0 ? `Level 0 characters start with ${coins(wealth)}.` : isSf(c.sources)
          ? (c.level === 1 ? 'Every new 1st-level character starts with 150 credits.' : `A level ${c.level} character starts with ${coins(wealth)} to spend on items up to level ${maxLevel}. Starfinder Player Core only gives 1st-level money, so this uses the Pathfinder GM Core lump sum (1 gold = 10 credits); check with your Game Master.`)
          : <>{c.level === 1 ? 'Every new 1st-level character starts with 15 gold pieces.' : `A level ${c.level} character starts with ${coins(wealth)} to spend on items up to level ${maxLevel} (the "lump sum" option; check with your Game Master).`}
            {' '}1 gold piece (gp) = 10 silver (sp) = 100 copper (cp).</>}
      </p>

      {kit && <div className="kit">
        <h3>Recommended: {cls.name} kit</h3>
        <ul className="kit-lines">
          {kit.lines.map((l) => <li key={l.name}><span>{l.qty > 1 ? `${l.qty} × ` : ''}<ItemName item={itemByName(l.name)} />{itemByName(l.name).kind === 'ammo' ? ` (${l.qty * 10})` : ''}</span><span>{coins(itemByName(l.name).price * l.qty)}</span></li>)}
        </ul>
        {kit.options.length > 0 && (
          <div className="kit-options">
            <small>Options{kit.note ? `. ${kit.note}` : ''}</small>
            <div className="picker">
              {kit.options.map((o, i) => (
                <button key={o.label} className={opts.includes(i) ? 'on' : ''} onClick={() => setOpts(opts.includes(i) ? opts.filter((x) => x !== i) : [...opts, i])}>
                  {o.label} ({coins(linesPrice(o.lines))})
                </button>
              ))}
            </div>
          </div>
        )}
        {kit.options.length === 0 && kit.note && <p className="small">{kit.note}</p>}
        <div className="kit-buy">
          <span>Total {coins(kitPrice)}</span>
          {kitOwned
            ? <span className="flag warn-flag">✓ In your gear</span>
            : <button className="primary" disabled={kitPrice > left} title={kitPrice > left ? 'Not enough money left' : undefined} onClick={() => set(addLines(c, kitLines))}>Buy this kit</button>}
        </div>
      </div>}

      <h3>Shop</h3>
      <div className="sheet-tabs shop-tabs" role="tablist">
        {tabs.map((t) => <button key={t} role="tab" aria-selected={!words.length && tab === t} className={!words.length && tab === t ? 'on' : ''} onClick={() => { setTab(t); setQ(''); }}>{t}</button>)}
      </div>
      <input className="text shop-search" placeholder="Search the whole shop" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="feat-list flat shop-list">
        {list.length === 0 && <p className="empty">Nothing here matches.</p>}
        {list.map((e) => {
          const i = e.item!;
          const versions = e.versions?.map((v) => v.item!) ?? [i];
          const grouped = versions.length > 1;
          const prices = versions.map((v) => v.price).filter(Boolean);
          const have = versions.reduce((t, v) => t + (c.inventory[v.id] ?? 0), 0);
          return (
            <div key={e.id} className={`feat ${open === e.id ? 'open' : ''}`}>
              <div className="cast-line">
                <button className="feat-row" aria-expanded={open === e.id} onClick={() => setOpen(open === e.id ? null : e.id)}>
                  <AreaZone className="feat-name" areas={itemAreas(i)}>{e.name}<AreaMark areas={itemAreas(i)} />
                    <LevelFlag level={e.level} max={maxLevel} />
                    {untrained(i) && <span className="flag bad">untrained</span>}
                    {e.rarity !== 'common' && <span className="flag rare-flag">{e.rarity}</span>}
                    <small className="row-sub">{grouped ? `${versions.length} versions, level ${versions[0].level} to ${versions[versions.length - 1].level}` : versionLine(i)}{i.kind !== 'gear' && <>{grouped || versionLine(i) ? ' · ' : ''}{itemStats(i)}</>}</small></AreaZone>
                  <span className="price">{prices.length ? `${grouped && Math.min(...prices) !== Math.max(...prices) ? 'from ' : ''}${coins(Math.min(...prices))}` : 'no price'}<small>{bulkText(i.bulk)} Bulk</small></span>
                </button>
                {grouped ? have > 0 && <div className="qty"><b title="In your gear">{have}</b></div> : <Quantity c={c} set={set} item={i} left={left} />}
              </div>
              {open === e.id && (
                <div className="feat-detail">
                  <div className="traits">{e.traits.map((t) => <TraitTag key={t} name={t} />)}</div>
                  {weaponAreas(i).length > 0 && <p><b>Area</b> <AreaList areas={weaponAreas(i)} /></p>}
                  <LibraryText text={e.text} />
                  {grouped && <div className="lib-versions">{versions.map((v) => <ShopVersion key={v.id} v={v} max={maxLevel}><Quantity c={c} set={set} item={v} left={left} /></ShopVersion>)}</div>}
                  {PACK_CONTENTS[i.name] && <><b>Contains</b><ul className="pack-contents">{PACK_CONTENTS[i.name].map((p) => <li key={p.label}>{p.item && findItem(p.item) ? <ItemName item={findItem(p.item)} label={p.label} /> : p.label}</li>)}</ul></>}
                  {untrained(i) && <p className="warn-text">You aren't trained with this, so you {i.kind === 'weapon' && grantsExperience(c) ? 'only add your level' : "won't add your proficiency bonus"}.</p>}
                  <p className="small"><a href={aonUrl(e.url)} target="_blank" rel="noreferrer">Full rules on Archives of Nethys</a></p>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {upgrading && <UpgradeSheet c={c} set={set} id={upgrading} onClose={() => setUpgrading(null)} />}
      <h3>Your gear <small className="row-sub">Bulk {bulkText(bulk)} · encumbered over {limits.encumbered}, max {limits.max} · hands in use {handsUsed(c)}/2</small></h3>
      {mine.length === 0 && <p className="small">Nothing yet. Buy the kit or pick items from the shop.</p>}
      <div className="rows">
        {mine.map(({ item, qty }) => (
          <div key={item.id} className="row gear-row shop-gear">
            <PackName item={item} qty={qty}><UpgradeLine c={c} item={item} onOpen={setUpgrading} /></PackName>
            <GearControls c={c} set={set} item={item} />
            <span className="row-sub">{foundQty(c, item.id) === qty ? 'found' : coins(paidFor(c, item))}</span>
            <button className="x" aria-label={`Sell back ${item.name}`} title="Remove" onClick={() => set(setQty(c, item, 0))}>×</button>
          </div>
        ))}
      </div>
    </section>
  );
}

// 'Class' is the tab with the class's own name for it (Apparitions, Ikons, Psyche...): see ClassTab.tsx.
const SHEET_TABS = ['Combat', 'Class', 'Actions', 'Skills', 'Spells', 'Alchemy', 'Feats', 'Inventory', 'Character', 'Bio', 'Notes', 'Simple'] as const;
type SheetTab = (typeof SHEET_TABS)[number];
const RANK_LETTER = ['U', 'T', 'E', 'M', 'L'];

/** Reads an image file and shrinks it to a 360×420 JPEG (cropped to the frame), small enough to save with the character. */
export function shrinkImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const W = 360, H = 420;
      const scale = Math.max(W / img.width, H / img.height);
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      const g = cv.getContext('2d')!;
      g.drawImage(img, (W - img.width * scale) / 2, (H - img.height * scale) / 2, img.width * scale, img.height * scale);
      URL.revokeObjectURL(url);
      resolve(cv.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('not an image')); };
    img.src = url;
  });
}

/** The portrait frame. Tap it to upload a picture; the small × removes it. */
function Portrait({ c, set }: StepProps) {
  const input = useRef<HTMLInputElement>(null);
  const [removing, setRemoving] = useState(false);
  const [bad, setBad] = useState(false);
  const ro = useReadOnly();
  if (ro) return (
    <div className="portrait-wrap">
      <span className={`portrait ${c.portrait ? 'has-image' : ''}`}>{c.portrait ? <img src={c.portrait} alt={`${c.name || 'Character'} portrait`} /> : <Icon name="portrait" size={72} />}</span>
    </div>
  );
  const pick = async (f: File | undefined) => {
    if (!f) return;
    try { set({ portrait: await shrinkImage(f) }); setBad(false); } catch { setBad(true); }
  };
  return (
    <div className="portrait-wrap">
      <button className={`portrait ${c.portrait ? 'has-image' : ''}`} title={c.portrait ? 'Change portrait' : 'Upload a portrait'} onClick={() => input.current?.click()}>
        {c.portrait ? <img src={c.portrait} alt={`${c.name || 'Character'} portrait`} /> : <><Icon name="portrait" size={72} /><small>{bad ? 'Not an image' : 'Add image'}</small></>}
      </button>
      {c.portrait && <button className="portrait-x" aria-label="Remove portrait" title="Remove portrait" onClick={() => setRemoving(true)}>×</button>}
      <input ref={input} type="file" accept="image/*" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
      {removing && (
        <ConfirmDialog title="Remove portrait?" confirmLabel="Remove" danger onClose={() => setRemoving(false)} onConfirm={() => { set({ portrait: undefined }); setRemoving(false); }}>
          The picture will be taken off this character. You can upload another one any time.
        </ConfirmDialog>
      )}
    </div>
  );
}

/** Portrait, name, level, class and the four big numbers at the top of the sheet. */
export function SheetHead({ c, set }: StepProps) {
  const s = buildSheet(c);
  const ro = useReadOnly();
  if (!s) return null;
  const classLine = [s.cls.name, ...s.subclasses.map((o) => o.name)].join(' · ');
  return (
    <div className="sheet">
    <div className="sheet-head">
      <Portrait c={c} set={set} />
      <div className="who">
        <input className="name" placeholder={ro ? 'Unnamed hero' : 'Character name'} readOnly={ro} value={c.name} onChange={(e) => set({ name: e.target.value })} />
        <div className="lvl"><span className="badge">Level {s.level}</span><span className={`lvl-class ${classLine.length > 16 ? 'long' : ''}`}>{classLine}</span>{!ro && <LevelControl c={c} set={set} />}</div>
        <div className="sub">{s.heritage || s.ancestry.name} · {s.background.name}</div>
        <RuleTags c={c} />
      </div>
      <div className="vitals">
        <Vital icon="shield-ac" label="AC" fx={s.fx.ac} value={<ACBreakdown s={s} label={s.ac} />} />
        <Vital icon="hp" label="Hit Points" fx={s.fx.hp} value={<HPTracker c={c} set={set} s={s} />} />
        <Vital icon="senses" label="Perception" fx={s.fx.perception} value={<PerceptionBreakdown s={s} />} />
        <Vital icon="speed" label="Speed" fx={s.fx.speed} value={<SpeedBreakdown s={s} />} sub="feet" />
      </div>
    </div>
    <ActiveEffects c={c} set={set} />
    </div>
  );
}

/**
 * The top of the sheet (hero points, cogwheel and the character header). It scrolls away with the
 * page; once it's gone a small tab stays at the top. Tap the tab, or drag it down, to slide the
 * whole area back into view; tap or drag it up to put it away again.
 */
export function SheetTop({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);
  const [past, setPast] = useState(false);
  const [open, setOpen] = useState(false);
  // Dragging moves the panel directly (no re-render per mouse move), so it follows the finger smoothly.
  const drag = useRef<{ y: number; from: number; moved: boolean; at: number } | null>(null);
  const frame = useRef(0);

  /** Slide the floating panel so `shown` pixels of it are on screen. Only taps and releases animate. */
  const place = (shown: number, animate: boolean) => {
    const el = box.current;
    if (!el) return;
    el.style.transition = animate ? 'transform .26s cubic-bezier(.2, .8, .2, 1)' : 'none';
    el.style.transform = `translate3d(0, ${shown - el.offsetHeight}px, 0)`;
  };

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setHeight(el.offsetHeight);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    let queued = 0;
    const check = () => {
      queued = 0;
      const isPast = window.scrollY > height;
      setPast(isPast);
      if (!isPast) setOpen(false);
    };
    const onScroll = () => { if (!queued) queued = requestAnimationFrame(check); };
    check();
    addEventListener('scroll', onScroll, { passive: true });
    return () => { removeEventListener('scroll', onScroll); cancelAnimationFrame(queued); };
  }, [height]);
  // Going into or out of floating mode happens off screen, so it never animates (no flash over the page).
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    if (past) place(open ? el.offsetHeight : 0, false);
    else { el.style.transition = ''; el.style.transform = ''; }
  }, [past]);

  const toggle = (to: boolean) => { setOpen(to); place(to ? (box.current?.offsetHeight ?? 0) : 0, true); };
  const onDown = (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    drag.current = { y: e.clientY, from: open ? height : 0, moved: false, at: open ? height : 0 };
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dy = e.clientY - d.y;
    if (Math.abs(dy) > 4) d.moved = true;
    if (!d.moved) return;
    d.at = Math.max(0, Math.min(height, d.from + dy));
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => place(d.at, false));
  };
  const onUp = () => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    cancelAnimationFrame(frame.current);
    // A short pull is enough either way: about a third of the way opens it, or closes it.
    toggle(d.moved ? d.at > height * (d.from === 0 ? 0.35 : 0.65) : !open);
  };

  return (
    <div className="sheet-top-wrap" style={past ? { height } : undefined}>
      <div ref={box} className={`sheet-top ${past ? 'floating' : ''}`}>
        {children}
        {past && (
          <button className="pull-tab" aria-label={open ? 'Hide the top bar' : 'Show the top bar'} aria-expanded={open}
            onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(!open); } }}>
            <span className="grip" /><span className="chev">{open ? '▲' : '▼'}</span>
          </button>
        )}
      </div>
    </div>
  );
}

/** The row of sheet tabs. It slides sideways only; arrows at the edges show (and scroll to) tabs that are off screen. */
function SheetTabs({ tabs, current, onPick, className }: { tabs: readonly SheetTab[]; current: SheetTab; onPick: (t: SheetTab) => void; /** What this class calls its own tab. */ className?: string }) {
  const row = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState({ left: false, right: false });
  const measure = () => {
    const el = row.current; if (!el) return;
    setMore({ left: el.scrollLeft > 2, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 2 });
  };
  useEffect(() => { measure(); addEventListener('resize', measure); return () => removeEventListener('resize', measure); }, [tabs.length]);
  // Keep the picked tab in view (for example after picking one half off the edge).
  useEffect(() => {
    const el = row.current, btn = el?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!el || !btn) return;
    const pad = 40;
    if (btn.offsetLeft - pad < el.scrollLeft) el.scrollLeft = btn.offsetLeft - pad;
    else if (btn.offsetLeft + btn.offsetWidth + pad > el.scrollLeft + el.clientWidth) el.scrollLeft = btn.offsetLeft + btn.offsetWidth + pad - el.clientWidth;
  }, [current]);
  const nudge = (dir: number) => row.current?.scrollBy({ left: dir * row.current.clientWidth * 0.7 });
  return (
    <div className="tabs-wrap">
      <button className={`tab-more left ${more.left ? 'show' : ''}`} aria-label="More tabs to the left" tabIndex={-1} onClick={() => nudge(-1)}>‹</button>
      <div ref={row} className="sheet-tabs" role="tablist" onScroll={measure}>
        {tabs.map((t) => <button key={t} role="tab" aria-selected={t === current} className={t === current ? 'on' : ''} onClick={() => onPick(t)}>{t === 'Class' ? className : t}</button>)}
      </div>
      <button className={`tab-more right ${more.right ? 'show' : ''}`} aria-label="More tabs to the right" tabIndex={-1} onClick={() => nudge(1)}>›</button>
    </div>
  );
}

export function SheetStep({ c, set, problems, goTo, startTab = 'Combat' }: StepProps & { problems: string[][]; goTo: (n: number) => void; startTab?: SheetTab }) {
  const [tab, setTab] = useState<SheetTab>(startTab);
  const s = buildSheet(c);
  const ro = useReadOnly();
  const open = problems.flatMap((p, i) => p.map((msg) => ({ msg, i })));
  const tabs = SHEET_TABS.filter((t) => (t !== 'Spells' || s?.spell || s?.casting.length) && (t !== 'Alchemy' || hasAlchemy(c)) && (t !== 'Class' || CLASS_TABS[c.classId ?? '']));
  const current = tabs.includes(tab) ? tab : 'Combat';
  return (
    <section className="sheet">
      {open.length > 0 && !ro && (
        <div className="warn">
          <b>Not finished yet:</b>
          <ul>{open.map(({ msg, i }) => <li key={msg}><button className="link" onClick={() => goTo(i)}>{stepLabel(i, c)}</button>: {msg}</li>)}</ul>
        </div>
      )}
      {!s ? <p className="empty">Pick an ancestry, background, and class to see your sheet.</p> : (
        <>
          <SheetTabs tabs={tabs} current={current} onPick={setTab} className={CLASS_TABS[c.classId ?? '']?.name} />
          <div className="sheet-body">
            {current === 'Combat' && <CombatTab c={c} set={set} s={s} />}
            {current === 'Class' && <ClassTab c={c} set={set} s={s} />}
            {current === 'Skills' && <SkillsTab s={s} />}
            {current === 'Spells' && <SpellsTab c={c} set={set} s={s} />}
            {current === 'Alchemy' && hasAlchemy(c) && <AlchemyTab c={c} set={set} s={s} />}
            {current === 'Feats' && <FeatsTab c={c} s={s} />}
            {current === 'Actions' && <ActionsTab c={c} set={set} s={s} />}
            {current === 'Inventory' && <InventoryTab c={c} set={set} s={s} />}
            {current === 'Character' && <CharacterTab c={c} s={s} />}
            {current === 'Bio' && <BioTab c={c} set={set} />}
            {current === 'Notes' && <NotesTab c={c} set={set} />}
            {current === 'Simple' && <SimpleTab c={c} set={set} s={s} />}
          </div>
          <RulesButton c={c} set={set} s={s} />
        </>
      )}
    </section>
  );
}

export type SheetData = NonNullable<ReturnType<typeof buildSheet>>;

function Vital({ icon, label, value, sub, fx }: { icon: string; label: string; value: ReactNode; sub?: string; fx?: number }) {
  return (
    <div className="vital">
      <span className="vital-icon"><Icon name={icon} size={22} /></span>
      <strong className={fxClass(fx)}>{value}</strong>
      <small>{label}{sub && <em> {sub}</em>}</small>
    </div>
  );
}

/** Under a strike, spell or item: which bonuses are already in the damage, and chips that roll situational extras. */
export function DamageNotes({ name, b, parts }: { name: string; b: Pick<Bonused, 'applied' | 'extras'>; parts?: BreakdownLine[] }) {
  if (!b.applied.length && !b.extras.length) return null;
  return (
    <span className="dmg-notes">
      {b.applied.length > 0 && <span className="row-sub dmg-incl">Damage includes {b.applied.map((a) => `${a.label} ${a.value}`).join(', ')}</span>}
      {b.extras.length > 0 && <span className="dmg-extras">{b.extras.map((x) => (
        <RollDamage key={x.label} className="dmg-chip" label={`${name}: ${x.label}`} text={x.damage} title={`${x.when}. Tap to roll ${x.damage}`} parts={parts && [...parts, { label: `${x.label} (${x.when})`, value: '' }]}>
          {x.label} <small>{x.when}</small>
        </RollDamage>))}</span>}
    </span>
  );
}

/** Chips that roll to hit with an ability that changes one attack (Hunter's Aim, Double Shot...). */
export function HitNotes({ x }: { x: SheetData['strikes'][number] }) {
  if (!x.hitExtras.length) return null;
  return (
    <span className="dmg-notes"><span className="dmg-extras">{x.hitExtras.map((h) => (
      <RollCheck key={h.label} className="dmg-chip hit-chip" label={`${x.name}: ${h.label}`} bonus={h.attack} parts={toLines(h.parts)}>
        {h.label} to hit <small>{h.when}</small>
      </RollCheck>))}</span></span>
  );
}

/** Second and third attack in a turn. Smaller penalties that only count sometimes (Flurry against your prey) get their own line. */
function LaterAttacks({ name, attack, parts, main, others }: { name: string; attack: number; parts: Part[]; main: AttackPenalty; others: AttackPenalty[] }) {
  const rolls = (p: AttackPenalty) => [p.second, p.third].map((n, i) => (
    <span key={i}>{i > 0 && ' / '}<RollCheck label={`${name}: ${i ? '3rd' : '2nd'} attack${p.when ? ` (${p.when})` : ''}`} bonus={attack + n} className="roll-small"
      parts={[...toLines(parts), { label: `Multiple attack penalty${p.label ? ` (${p.label})` : ''}`, value: `${n}` }]}>{fmt(attack + n)}</RollCheck></span>));
  return (<>
    <span className={`row-sub map ${main.label ? 'fx-up' : ''}`} title={`2nd and 3rd attack in a turn${main.label ? ` (${main.label})` : ''}`}>{rolls(main)}</span>
    {others.map((p) => (
      <span key={p.label} className="row-sub map map-when" title={`2nd and 3rd attack in a turn with ${p.label}: ${p.when}`}><small>{p.when}</small><span>{rolls(p)}</span></span>
    ))}
  </>);
}

/** Column names above a list of weapons or spells. */
export function ColHead({ first, last }: { first: string; last?: boolean }) {
  return (
    <div className={`row col-head ${last ? 'cast-cols' : ''}`} aria-hidden="true">
      <span className="row-name">{first}</span><span className="c-hit">To hit</span><span className="c-dmg">Damage</span>{last && <span className="c-act" />}
    </div>
  );
}

/** Attacks with their to hit and damage rolls. */
export function StrikeRows({ s, strikes }: { s: SheetData; strikes: SheetData['strikes'] }) {
  return (
    <div className="rows">
      <ColHead first="Weapon" />
      {strikes.map((x) => (
        <div key={x.name} className="row strike">
          <span className="row-name"><span><ItemName item={findItem(x.name.replace(/ \(2 hands\)$/, ''))} label={x.name} /></span>{!x.trained && <span className="flag bad">untrained</span>}
            <WeaponStats facts={x.facts} />
            {x.traits.length > 0 && <span className="traits">{x.traits.map((t) => <TraitTag key={t} name={t} />)}</span>}
            <HitNotes x={x} />
            <DamageNotes name={x.name} b={x} parts={x.damageParts} /></span>
          <span className="c-hit"><RollCheck className={`pill ${fxClass(x.fx?.hit)}`} label={`${x.name}: to hit`} bonus={x.attack} parts={toLines(x.attackParts)} />
            <LaterAttacks name={x.name} attack={x.attack} parts={x.attackParts} main={x.penalty} others={x.otherPenalties} /><AreaSave s={s} traits={x.traits} /></span>
          <span className="c-dmg"><RollDamage className={fxClass(x.fx?.dmg)} label={`${x.name}: damage`} text={x.damage} parts={x.damageParts} /></span>
        </div>
      ))}
    </div>
  );
}

/** What a save's results are always bumped to, in a word or two. */
const betterText = (s: SheetData, save: string) => { const b = s.better[save.toLowerCase()]; return !b ? '' : b.success && b.failure ? 'better results' : b.success ? 'success is critical' : 'no critical failures'; };
/** A save's name: opens how it adds up, and what changes it only sometimes. */
function SaveBreakdown({ s, x }: { s: SheetData; x: SheetData['saves'][number] }) {
  const b = s.better[x.name.toLowerCase()];
  return (
    <Breakdown label={x.name} title={`How ${x.name} adds up`} parts={x.parts} total={x.total} totalLabel={x.name} roll={`${x.name} save`} notes={s.sometimes[x.name.toLowerCase()]}>
      {b?.success && <span className="trait-pop-line">When you roll a success on a {x.name} save, you get a critical success instead.</span>}
      {b?.failure && <span className="trait-pop-line">When you roll a critical failure on a {x.name} save, you get a failure instead.</span>}
    </Breakdown>
  );
}

function CombatTab({ c, set, s }: StepProps & { s: SheetData }) {
  return (
    <>
      <EffectsPanel c={c} set={set} />
      <h3>Strikes</h3>
      <StrikeRows s={s} strikes={s.strikes} />
      <PinnedActions c={c} set={set} s={s} />
      <h3>Saving throws and initiative</h3>
      <div className="stats rolls-four">{s.saves.map((x) => <Stat key={x.name} label={<SaveBreakdown s={s} x={x} />} value={<RollCheck label={`${x.name} save`} bonus={x.total} className={`roll-stat ${fxClass(x.fx)}`} parts={toLines(x.parts)} />} note={<>{RANK_NAMES[x.rank]}<SometimesFlag list={s.sometimes[x.name.toLowerCase()]} />{betterText(s, x.name) && <span className="flag some-flag">{betterText(s, x.name)}</span>}</>} />)}
        <Stat label={<Breakdown label="Initiative" title="How your initiative adds up" parts={s.initiativeParts} total={s.initiative} totalLabel="Initiative" roll="Initiative" notes={s.sometimes.initiative}>
          <span className="trait-pop-line">You usually roll Perception for initiative. If your GM asks for a skill instead, such as Stealth when you were sneaking, roll that skill.</span></Breakdown>}
          value={<RollCheck label="Initiative" bonus={s.initiative} className="roll-stat" parts={toLines(s.initiativeParts)} />} note={<>Perception<SometimesFlag list={s.sometimes.initiative} /></>} /></div>
      <h3>Defenses and DCs</h3>
      <div className="stats">
        <Stat label="Armor Class" value={<span className={fxClass(s.fx.ac)}><ACBreakdown s={s} label={s.ac} /></span>} note={<>{s.armorNote}<SometimesFlag list={s.sometimes.ac} /></>} />
        {s.shield && <Stat label="Raise shield" value={`+${s.shield.ac}`} note={`${s.shield.name} · Hardness ${s.shield.hardness}, HP ${s.shield.hp}`} />}
        {s.level > 0 && <Stat label="Class DC" value={<span className={fxClass(s.fx.classDC)}>{s.classDC}</span>} note={RANK_NAMES[s.classDCRank]} />}
        {s.otherDCs.map((x) => <Stat key={x.name} label={`${x.name} DC`} value={x.dc} note={`${RANK_NAMES[x.rank]}, archetype`} />)}
        {s.spell && <Stat label="Spell DC" value={<span className={fxClass(s.fx.spellDC)}>{s.spell.dc}</span>} note={`attack ${fmt(s.spell.attack)}`} />}
        {s.casting.map((x) => <Stat key={x.id} label={`${x.name} spell DC`} value={x.dc} note={`attack ${fmt(x.attack)}`} />)}
      </div>
      {(s.spell || s.casting.length > 0) && <CastingPanel c={c} set={set} s={s} />}
      <InnateSpells c={c} s={s} />
      {hasAlchemy(c) && <AlchemyCombat c={c} set={set} s={s} />}
    </>
  );
}

function SkillsTab({ s }: { s: SheetData }) {
  return (
    <div className="rows">
      <div className="row trained"><span className="rank" title={RANK_NAMES[s.perceptionRank]}>{RANK_LETTER[s.perceptionRank]}</span><span className="row-name skill-name"><PerceptionBreakdown s={s} label={<>Perception<SometimesFlag list={s.sometimes.perception} /></>} /></span><span className="row-sub">WIS</span><RollCheck className={`pill ${fxClass(s.fx.perception)}`} label="Perception check" bonus={s.perception} parts={toLines(s.perceptionParts)} /></div>
      {s.skills.map((x) => (
        <div key={x.name} className={`row ${x.rank ? 'trained' : ''}`}>
          <span className="rank" title={RANK_NAMES[x.rank]}>{RANK_LETTER[x.rank]}</span>
          <span className="row-name skill-name"><Breakdown label={<>{x.name}<SometimesFlag list={s.sometimes[x.name]} /></>} title={`How ${x.name} adds up`} parts={x.parts} total={x.total} totalLabel={x.name} roll={`${x.name} check`} notes={s.sometimes[x.name]} />
            {x.assurance !== undefined && <span className="flag warn-flag assurance" title="Assurance: you can take this result instead of rolling (10 + proficiency, no other modifiers)">Assurance {x.assurance}</span>}</span>
          <span className="row-sub">{x.name in SKILL_ATTRIBUTE ? short(SKILL_ATTRIBUTE[x.name as Skill]) : 'INT'}</span>
          <RollCheck className={`pill ${fxClass(x.fx)}`} label={`${x.name} check`} bonus={x.total} parts={toLines(x.parts)} />
        </div>
      ))}
      <p className="small">Tap a skill's name to see how it's worked out, or its number to roll it. U untrained · T trained · E expert · M master · L legendary</p>
    </div>
  );
}

function SpellsTab({ c, set, s }: StepProps & { s: SheetData }) {
  const rows = [...(s.spell ? [{ ...s.spell, id: 'class', from: s.casting.length ? `${s.cls.name}: ` : '' }] : []), ...s.casting.map((x) => ({ ...x, from: `${x.name}: ` }))];
  return (
    <>
      {rows.map((sp) => (
        <div key={sp.id} className="stats">
          <Stat label={`${sp.from}Tradition`} value={<span className="word">{sp.tradition ?? '—'}</span>} />
          <Stat label="Spell attack" value={fmt(sp.attack)} note={RANK_NAMES[sp.rank]} />
          <Stat label="Spell DC" value={sp.dc} note={RANK_NAMES[sp.rank]} />
        </div>
      ))}
      <CastingPanel c={c} set={set} s={s} />
    </>
  );
}

/** Hero Points: up to 3. Tap a coin to set the count; tap the last full coin to spend it. */
function HeroPoints({ c, set }: StepProps) {
  const n = Math.max(0, Math.min(3, c.heroPoints ?? 1));
  const ro = useReadOnly();
  return (
    <div className="hero-points" role="group" aria-label={`Hero Points: ${n} of 3`}>
      <span className="hp-label">Hero Points</span>
      <div className="hero-coins">
        {[1, 2, 3].map((i) => (
          <button key={i} type="button" disabled={ro} className={`hero-coin ${i <= n ? 'full' : ''}`} aria-label={`Set Hero Points to ${i === n ? i - 1 : i}`}
            title={i === n ? 'Spend this Hero Point' : `Set to ${i}`} onClick={() => set({ heroPoints: i === n ? i - 1 : i })}>
            <Icon name="star" size={18} />
          </button>
        ))}
      </div>
    </div>
  );
}

export function Pips({ total, used, onTap }: { total: number; used: number; onTap?: (i: number) => void }) {
  const ro = useReadOnly();
  if (ro) onTap = undefined;
  return (
    <span className="pips" aria-label={`${total - used} of ${total} left`}>
      {Array.from({ length: total }, (_, i) => (
        <button key={i} className={`pip ${i < total - used ? 'full' : ''}`} disabled={!onTap}
          title={i < total - used ? 'Available' : 'Used. Tap to get it back'} onClick={() => onTap?.(i)} />
      ))}
    </span>
  );
}

export function CastRow({ c, fromSlot = false, id, spell, sub, action, open, onToggle, dc, rank, attack, attackParts }: { c: Choices; fromSlot?: boolean; id: string; spell: SpellDef; sub?: string; action?: ReactNode; open: string | null; onToggle: (id: string | null) => void; dc: number; rank: number; attack: number; attackParts?: { label: string; value: number }[] }) {
  const base = spellRoll(spell, rank, attack, dc);
  const bonus = spellBonuses(bonusContext(c), spell, rank, fromSlot, base.damage);
  const roll = { ...base, damage: bonus.damage };
  const dmgParts = [{ label: `${spell.name}${rank !== spell.rank ? ` (at ${RANK_LABEL(rank).toLowerCase()})` : ''}`, value: base.damage }, ...bonus.applied];
  return (
    <div className={`feat cast-row ${open === id ? 'open' : ''}`}>
      <div className="cast-line">
        <button className="feat-row" onClick={() => onToggle(open === id ? null : id)}>
          <span className="feat-name">{spell.name} {spell.actions && <span className="act" title={spell.actions}>{ACTION_GLYPH[spell.actions] ?? ''}</span>}<AreaMark areas={spellAreas(spell)} />
            <small className="row-sub">{[sub, spell.range].filter(Boolean).join(' · ')}</small></span>
        </button>
        <span className="c-hit">{/^[+-]\d+$/.test(roll.hit) ? <RollCheck label={`${spell.name}: spell attack`} bonus={Number(roll.hit)} parts={attackParts && toLines(attackParts)} /> : roll.hit}</span>
        <span className="c-dmg"><RollDamage label={`${spell.name}: ${/healing/.test(roll.damage) ? 'healing' : 'damage'}`} text={roll.damage} parts={bonus.applied.length ? dmgParts : undefined} /></span>
        <span className="c-act">{action}</span>
      </div>
      {(bonus.applied.length > 0 || bonus.extras.length > 0) && <div className="cast-notes"><DamageNotes name={spell.name} b={bonus} parts={dmgParts} /></div>}
      {open === id && <div className="feat-detail"><SpellDetail s={spell} /></div>}
    </div>
  );
}

/** Innate spells from heritages and ancestry feats (Otherworldly Magic...): Charisma, trained (expert at 12th), or your class rank if higher. */
function InnateSpells({ c, s }: { c: Choices; s: SheetData }) {
  const [open, setOpen] = useState<string | null>(null);
  const list = innateSpells(c);
  if (!list.length) return null;
  const rank = Math.max(s.level >= 12 ? 2 : 1, s.spell?.rank ?? 0) as Rank;
  const cha = s.attrs.cha;
  const attack = cha + prof(rank, s.profLevel);
  const parts = [{ label: 'Charisma (innate spells)', value: cha }, profPart(rank, s.profLevel)];
  return (
    <div className="casting">
      <div className="casting-head"><h3>Innate spells <small className="row-sub">Spell DC {10 + attack} · attack {fmt(attack)}</small></h3></div>
      <ColHead first="Spell" last />
      {list.map((x) => (
        <CastRow key={x.spell.id + x.why} c={c} open={open} onToggle={setOpen} id={`i-${x.spell.id}`} spell={x.spell} sub={`${x.tradition}, from ${x.why}`}
          dc={10 + attack} attack={attack} attackParts={parts} rank={x.spell.type === 'Cantrip' ? Math.max(1, Math.ceil(s.level / 2)) : x.castRank ?? x.spell.rank}
          action={<span className="flag warn-flag">{x.perDay ? `${x.perDay}/day` : 'At will'}</span>} />
      ))}
    </div>
  );
}

/** Spells ready to cast, with Use buttons that mark slots, Focus Points and font slots as spent. */
function CastingPanel({ c, set, s }: StepProps & { s: SheetData }) {
  const [open, setOpen] = useState<string | null>(null);
  const caster = casterOf(c);
  const used: SpellUse = { ...freshUse(), ...c.used };
  const setUsed = (patch: Partial<SpellUse>) => set({ used: { ...used, ...patch } });
  const ranks = castingRanks(c);
  const granted = grantedSpells(c);
  // A cantrip can come from two places (prepared, and from a feat): it is one line on the sheet.
  const cantrips = [
    ...spellSlots(c).filter((x) => x.rank === 0 && x.kind !== 'choice').map((x) => getSpell(c.spells[x.key])).filter((x): x is SpellDef => Boolean(x)).map((spell) => ({ spell, why: '' })),
    ...granted.filter((g) => g.spell?.type === 'Cantrip').map((g) => ({ spell: g.spell!, why: g.why })),
  ].filter((x, i, list) => list.findIndex((y) => y.spell.id === x.spell.id) === i);
  // Focus spells from the class and from archetypes share one pool, but each uses its own spell DC.
  const archetypeGiven = archetypeFocusSpells(c);
  const statsOf = (id?: string) => s.casting.find((x) => x.id === id) ?? s.spell ?? s.casting[0];
  const focusSpells: { name: string; why: string; spell?: SpellDef; casting?: string }[] = [...granted, ...archetypeGiven.filter((g) => !granted.some((x) => x.name === g.name))].filter((g) => g.spell?.type === 'Focus');
  const focusMax = focusPool(c);
  const font = fontPool(c);
  const fontSpell = font ? granted.find((g) => g.why === 'Divine font')?.spell : undefined;
  const nothingPicked = ranks.every((r) => r.spells.every((x) => !x.spell)) && cantrips.length === 0 && Boolean(caster && !caster.focusOnly);
  const anyUsed = Object.values(used.slots).some(Boolean) || Object.values(used.ranks).some((n) => n > 0) || used.focus > 0 || used.font > 0;

  return (
    <div className="casting">
      <div className="casting-head">
        <h3>Spells <small className="row-sub">{!caster ? (s.casting[0]?.apprentice ? 'From your apprenticeship' : 'From your feats') : caster.focusOnly ? 'Focus spells only' : caster.spontaneous ? 'Spontaneous: any spell you know can use a slot of its rank' : 'Prepared: each slot holds the spell you prepared'}</small></h3>
        <span className="rest-buttons">
          {focusMax > 0 && (
            <button className="reset" disabled={!canRefocus(c, focusMax)} onClick={() => set(refocus(c, focusMax))}
              title={`Refocus: spend 10 minutes to get back ${c.classId === 'psychic' ? '2 Focus Points' : '1 Focus Point'}`}>⧗ 10-minute Refocus</button>
          )}
          <button className="reset" disabled={!anyUsed && !classNeedsRest(c)} onClick={() => set(fullRest(c))} title="Full rest and daily preparations: refill all spell slots and Focus Points">☾ Full rest</button>
        </span>
      </div>
      {nothingPicked && <p className="small">No spells picked yet. Pick them on the Spells step.</p>}
      {!nothingPicked && <ColHead first="Spell" last />}
      {cantrips.length > 0 && (
        <div className="cast-rank">
          <h4>Cantrips <small className="row-sub">at will, no slot used</small></h4>
          {cantrips.map(({ spell, why }) => <CastRow c={c} open={open} onToggle={setOpen} dc={statsOf()!.dc} attack={statsOf()!.attack} attackParts={statsOf()!.parts} rank={Math.max(1, Math.ceil(s.level / 2))} key={`c-${spell.id}`} id={`c-${spell.id}`} spell={spell} sub={why} action={<span className="flag warn-flag">At will</span>} />)}
        </div>
      )}
      {focusMax > 0 && (
        <div className="cast-rank">
          <h4>{focusSpells.length ? 'Focus spells' : 'Focus Points'} <Pips total={focusMax} used={Math.min(used.focus, focusMax)} onTap={(i) => setUsed({ focus: focusMax - i - 1 < 0 ? 0 : Math.max(0, focusMax - (i + 1)) })} /></h4>
          {[...grantedSpells(c), ...archetypeFocusSpells(c)].some((x) => /psi cantrip/i.test(x.why)) && <p className="small amp-row">Spend one to amp a psi cantrip. <button className="use" disabled={used.focus >= focusMax} onClick={() => setUsed({ focus: used.focus + 1 })}>Use</button></p>}
          {focusSpells.map((g) => <CastRow c={c} open={open} onToggle={setOpen} dc={statsOf(g.casting)!.dc} attack={statsOf(g.casting)!.attack} attackParts={statsOf(g.casting)!.parts} rank={Math.max(1, Math.ceil(s.level / 2))} key={g.name} id={`f-${g.name}`} spell={g.spell!} sub={g.why}
            action={<button className="use" disabled={used.focus >= focusMax} onClick={() => setUsed({ focus: used.focus + 1 })}>Use</button>} />)}
        </div>
      )}
      {font && fontSpell && (
        <div className="cast-rank">
          <h4>Divine font: {fontSpell.name} at {RANK_LABEL(font.rank).toLowerCase()} <Pips total={font.total} used={Math.min(used.font, font.total)} onTap={(i) => setUsed({ font: Math.max(0, font.total - (i + 1)) })} /></h4>
          <CastRow c={c} open={open} onToggle={setOpen} dc={s.spell!.dc} attack={s.spell!.attack} attackParts={s.spell!.parts} rank={font.rank} fromSlot id="font" spell={fontSpell} sub="Font slot" action={<button className="use" disabled={used.font >= font.total} onClick={() => setUsed({ font: used.font + 1 })}>Use</button>} />
        </div>
      )}
      {ranks.map((r) => {
        const left = r.total - r.used;
        const known = caster?.spontaneous ? r.spells.filter((x) => x.spell) : r.spells;
        return (
          <div key={r.rank} className="cast-rank">
            <h4>{RANK_LABEL(r.rank)} <Pips total={r.total} used={r.used}
              onTap={caster?.spontaneous ? (i) => setUsed({ ranks: { ...used.ranks, [r.rank]: Math.max(0, r.total - (i + 1)) } }) : undefined} />
              <small className="row-sub">{left} of {r.total} left</small></h4>
            {known.map((x) => x.spell ? (
              <CastRow c={c} open={open} onToggle={setOpen} dc={s.spell!.dc} attack={s.spell!.attack} attackParts={s.spell!.parts} rank={r.rank} fromSlot key={x.key} id={x.key} spell={x.spell} sub={x.why ? `${x.why}, always prepared` : x.curriculum ? 'Curriculum slot' : x.spell.rank < r.rank ? `heightened to ${RANK_LABEL(r.rank).toLowerCase()}` : undefined}
                action={caster?.spontaneous
                  ? <button className="use" disabled={left <= 0} onClick={() => setUsed({ ranks: { ...used.ranks, [r.rank]: (used.ranks[r.rank] ?? 0) + 1 } })}>Use</button>
                  : <button className={`use ${x.used ? 'spent' : ''}`} onClick={() => setUsed({ slots: { ...used.slots, [x.key]: !x.used } })} title={x.used ? 'Tap to undo' : 'Cast this spell'}>{x.used ? 'Used' : 'Use'}</button>} />
            ) : <p key={x.key} className="small empty-slot">Empty slot. Pick a spell on the Spells step.</p>)}
          </div>
        );
      })}
      {s.casting.filter((x) => x.cantrips > 0 || Object.keys(x.slots).length > 0 || archetypeGiven.some((g) => g.casting === x.id && g.spell?.type === 'Cantrip')).map((x) => {
        const at = { c, open, onToggle: setOpen, dc: x.dc, attack: x.attack, attackParts: x.parts };
        const known = [
          ...archetypeSpellSlots(c).filter((y) => y.casting === x.id && y.rank === 0).map((y) => getSpell(c.spells[y.key])).filter((y): y is SpellDef => Boolean(y)).map((spell) => ({ spell, why: undefined as string | undefined })),
          ...extraSpells(c).filter((e) => e.casting === x.id && e.spell.type === 'Cantrip').map((e) => ({ spell: e.spell, why: e.why })),
          ...archetypeGiven.filter((g) => g.casting === x.id && g.spell?.type === 'Cantrip').map((g) => ({ spell: g.spell!, why: g.why })),
        ];
        return (
          <div key={x.id} className="cast-rank">
            <h4>{castingTitle(x)}: cantrips <small className="row-sub">{x.tradition ?? ''} · spell DC {x.dc} · attack {fmt(x.attack)}</small></h4>
            {known.length === 0 && x.cantrips > 0 && <p className="small empty-slot">No cantrips picked yet. Pick them on the Spells step.</p>}
            {known.map(({ spell, why }) => <CastRow {...at} key={spell.id} id={`${x.id}-${spell.id}`} spell={spell} sub={why} rank={Math.max(1, Math.ceil(s.level / 2))} action={<span className="flag warn-flag">At will</span>} />)}
            {archetypeCastingRanks(c, x.id).map((r) => {
              const key = `${x.id}/${r.rank}`;
              const left = r.total - r.used;
              return (
                <div key={r.rank}>
                  <h4>{x.name}: {RANK_LABEL(r.rank)} <Pips total={r.total} used={r.used} onTap={x.spontaneous ? (i) => setUsed({ ranks: { ...used.ranks, [key]: Math.max(0, r.total - (i + 1)) } }) : undefined} /> <small className="row-sub">{left} of {r.total} left</small></h4>
                  {r.spells.map((y) => y.spell ? (
                    <CastRow {...at} fromSlot key={y.key} id={y.key} spell={y.spell} rank={r.rank} sub={y.spell.rank < r.rank ? `heightened to ${RANK_LABEL(r.rank).toLowerCase()}` : undefined}
                      action={x.spontaneous
                        ? <button className="use" disabled={left <= 0} onClick={() => setUsed({ ranks: { ...used.ranks, [key]: r.used + 1 } })}>Use</button>
                        : <button className={`use ${y.used ? 'spent' : ''}`} onClick={() => setUsed({ slots: { ...used.slots, [y.key]: !y.used } })} title={y.used ? 'Tap to undo' : 'Cast this spell'}>{y.used ? 'Used' : 'Use'}</button>} />
                  ) : <p key={y.key} className="small empty-slot">Empty slot. Pick a spell on the Spells step.</p>)}
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

function FeatsTab({ c, s }: { c: Choices; s: SheetData }) {
  const [open, setOpen] = useState<string | null>(null);
  const [showUpcoming, setShowUpcoming] = useRemembered('upcoming-features', false);
  const h = getHeritage(c);
  const order: FeatSlot['type'][] = ['ancestry', 'class', 'skill', 'general'];
  // What was picked inside each feat or ability, e.g. "Assurance (Athletics)".
  const summary = new Map(pickSummary(c).map((x) => [x.owner, x.text]));
  const withPick = (name: string, owner: string) => (summary.get(owner) ? `${name} (${summary.get(owner)})` : name);
  const classPick = (feature: string) => activePicks(c).filter((p) => p.owner === 'class' && (p.def.label === feature || p.def.label.startsWith(`${feature}:`))).map((p) => pickLabel(c, p)).join(', ');
  const Item = ({ id, name, sub, cost, text, children }: { id: string; name: string; sub?: string; cost?: string; /** Rules text, to find areas in. */ text?: string; children: ReactNode }) => (
    <div className={`feat ${open === id ? 'open' : ''}`}>
      <button className="feat-row" onClick={() => setOpen(open === id ? null : id)}>
        <AreaZone className="feat-name" areas={areasIn(text)}>{name}{cost && <> <span className="act" title={cost}>{actionGlyph(cost)}</span></>}<AreaMark areas={areasIn(text)} /></AreaZone>{sub && <span className="row-sub">{sub}</span>}
      </button>
      {open === id && <div className="feat-detail">{children}</div>}
    </div>
  );
  return (
    <>
      {order.map((type) => {
        const list = s.chosenFeats.filter((x) => x.slot.type === type);
        return (
          <div key={type}>
            <h3>{SLOT_NAMES[type]}s</h3>
            {list.length === 0 && <p className="small">None picked yet. Pick them in the Feats step.</p>}
            <div className="feat-list flat">
              {list.map(({ slot, feat }) => (
                <Item key={slot.key} id={slot.key} name={withPick(feat.name, slot.key)} cost={feat.actions} text={feat.text} sub={`Level ${slot.level}`}>
                  <FeatDetail f={feat} pre={prereqStatus(c, feat, slot.level, slot.key)} />
                </Item>
              ))}
            </div>
          </div>
        );
      })}
      <h3>Granted by ancestry, background and class</h3>
      <div className="feat-list flat">
        {h && <Item id="heritage" name={withPick(h.name, 'heritage')} sub="Heritage"><RulesText text={h.summary} /></Item>}
        {s.feats.filter((f) => !s.classFeatures.some((cf) => cf.name === f)).map((name) => {
          const f = getGrantedFeat(name, c.classId, c.sources);
          const from = s.subclasses.find((o) => o.feats?.includes(name));
          return (
            <Item key={name} id={`g-${name}`} name={name} cost={f?.actions} text={f?.text} sub={from ? `From ${from.name}` : 'Granted'}>
              {f ? <FeatDetail f={f} pre={{ status: 'met', unmet: [], unknown: [] }} /> : <p>You gain this automatically.</p>}
            </Item>
          );
        })}
      </div>
      {(s.level > 0 || s.classFeatures.length > 0) && <h3>{s.level > 0 ? `${s.cls.name} class features` : `${s.cls.name} training`}</h3>}
      <div className="feat-list flat">
        {subclassGroups(c.classId).map((g) => {
          const o = g.options.find((x) => x.id === c.subclass?.[g.id]);
          const text = o && annotateUpgrades(c.classId, o.text, c.level);
          const ups = text ? [...new Set([...text.matchAll(/\(level (\d+)/g)].map((m) => Number(m[1])))].sort((a, b) => a - b) : [];
          return o && (
            <Item key={g.id} id={`sc-${g.id}`} text={text} name={withPick(`${g.label}: ${o.name}`, `sub:${o.id}`)} sub={`Level 1${ups.length ? ` · upgrades at ${ups.join(', ')}` : ''}`}>
              <p className="small">{o.summary}</p>
              <RulesText text={text!} />
              <p className="small"><a href={aonUrl(o.url)} target="_blank" rel="noreferrer">Full rules on Archives of Nethys</a></p>
            </Item>
          );
        })}
        {s.classFeatures.map((f) => (
          <Item key={f.name} id={`cf-${f.name}`} text={f.text} name={classPick(f.name) ? `${f.name} (${classPick(f.name)})` : f.name} sub={`Level ${f.level}`}>
            {layOutTables(f.text).split('\n').map((line, i) => <p key={i}><AreaText text={line.replace(/\*\*/g, '')} /></p>)}
          </Item>
        ))}
      </div>
      {s.upcomingFeatures.length > 0 && <>
        <h3><button className={`section-toggle ${showUpcoming ? 'open' : ''}`} aria-expanded={showUpcoming} onClick={() => setShowUpcoming(!showUpcoming)}>
          {showUpcoming ? '▾' : '▸'} Coming at higher levels <small className="row-sub">{s.upcomingFeatures.length}</small></button></h3>
        {showUpcoming && <div className="feat-list flat upcoming">
          {s.upcomingFeatures.map((f) => (
            <Item key={f.name} id={`up-${f.name}`} text={f.text} name={f.name} sub={`Level ${f.level} · not yet`}>
              {layOutTables(f.text).split('\n').map((line, i) => <p key={i}><AreaText text={line.replace(/\*\*/g, '')} /></p>)}
            </Item>
          ))}
        </div>}
      </>}
    </>
  );
}


/** One action on the Actions or Combat tab: what to show, and the key it is pinned by. */
export interface ActionEntry { key: string; a: ActionDef; sub?: ReactNode; right?: ReactNode; dim?: boolean }
interface ActionSection { id: string; title: string; note?: string; rows: ActionEntry[] }

/** Class actions that are a skill check. */
const CLASS_CHECK: Record<string, string> = { Overdrive: 'Crafting' };

/** Basic, specialty, class, ancestry, feat, skill, exploration and downtime actions, grouped for the Actions tab. */
export function actionSections(c: Choices, s: SheetData): ActionSection[] {
  const { byName: ACTION_BY_NAME, basic: BASIC, specialty: SPECIALTY, exploration: EXPLORATION, downtime: DOWNTIME, skill: SKILL_ACTIONS } = actionLists(isSf(c.sources));
  const skill = (name: string) => s.skills.find((x) => x.name === name);
  const lore = s.skills.find((x) => x.name.includes('Lore'));
  const best = (names: string[]) => names.map((n) => (n === 'Lore' ? lore : skill(n))).filter(Boolean)
    .sort((a, b) => b!.total - a!.total)[0];
  const caster = Boolean(s.spell) || s.casting.length > 0;
  const focus = focusPool(c) > 0;
  // A thaumaturge's second and third implements bring their actions too.
  const subIds = [...s.subclasses.map((o) => o.id), ...activePicks(c).filter((p) => p.owner === 'class').map((p) => p.value)];
  const classActs = [
    ...(apprenticeKind(c) === 'solarian' && c.apprenticeSolar === 'nimbus' ? [{ name: 'Nimbus Surge', level: 0 }] : []),
    ...(CLASS_ACTIONS[c.classId ?? ''] ?? []).filter((x) => !x.subclass || subIds.includes(x.subclass)).map((x) => ({ name: x.name, level: x.level })),
    ...(c.classId === 'champion' ? subIds.map((id) => CHAMPION_REACTIONS[id]).filter(Boolean).map((name) => ({ name, level: 1 })) : []),
  ];
  const classCheck = (a: ActionDef) => { const use = skill(CLASS_CHECK[a.name] ?? ''); return use && <RollCheck className="pill" label={`${a.name} (${use.name})`} bonus={use.total} parts={toLines(use.parts)} />; };
  const classRows: ActionEntry[] = classActs.flatMap((x) => {
    const a = ACTION_BY_NAME.get(x.name);
    return a ? [{ key: a.name, a, dim: c.level < x.level, sub: c.level < x.level ? `Level ${x.level} · not yet` : CLASS_CHECK[a.name], right: c.level < x.level ? undefined : classCheck(a) }] : [];
  });
  // Tactics and ikons picked in the builder.
  for (const o of pickedActions(c)) if (!classRows.some((r) => r.key === o.name)) classRows.push({ key: o.name, sub: o.note,
    a: { name: o.name, actions: o.action!.cost, traits: o.action!.traits ?? [], url: o.url ?? '', text: o.text ?? '' } });
  // Class actions an archetype gives (Rage, Hunt Prey...), and actions written inside its feats (Mark for Death...).
  const given = archetypeActions(c);
  const givenRows: ActionEntry[] = [
    ...given.names.filter((x) => !classRows.some((r) => r.key === x.name)).flatMap((x) => { const a = ACTION_BY_NAME.get(x.name); return a ? [{ key: a.name, a, sub: `From ${x.from}` }] : []; }),
    ...given.inline.map((a) => ({ key: a.name, a, sub: `From ${a.from}` })),
  ].filter((r, i, all) => all.findIndex((y) => y.key === r.key) === i);
  const taken = new Set([...classRows, ...givenRows].map((r) => r.key));
  const fromFeats = featActions(c).filter((x) => !taken.has(x.feat.name));
  const featRows = (group: FeatActionGroup): ActionEntry[] => fromFeats.filter((x) => x.group === group)
    .map((x) => ({ key: x.feat.name, a: featAsAction(x.feat), sub: x.level > 1 ? `Feat, level ${x.level}` : 'Feat' }));
  // An action's roll. Ones with the attack trait also show the second and third attack in a turn.
  const attackRules = bonusContext(c);
  const checkFor = (a: ActionDef, use: SheetData['skills'][number]) => {
    const pill = <RollCheck className="pill" label={`${a.name} (${use.name})`} bonus={use.total} parts={toLines(use.parts)} />;
    if (!a.traits.includes('Attack')) return pill;
    const p = skillAttackPenalties(attackRules, a.name, use.rank);
    return <>{pill}<LaterAttacks name={`${a.name} (${use.name})`} attack={use.total} parts={use.parts} main={p.main} others={p.others} /></>;
  };
  const basicRows = (): ActionEntry[] => list(BASIC).map((e) => {
    const use = e.key === 'Escape' ? best(['Acrobatics', 'Athletics']) : undefined;
    return use ? { ...e, sub: `${use.name}, or your unarmed attack`, right: checkFor(e.a, use) } : e;
  });
  const list = (names: string[], filter: (n: string) => boolean = () => true): ActionEntry[] =>
    names.filter(filter).map((n) => ACTION_BY_NAME.get(n)).filter((a): a is ActionDef => Boolean(a)).map((a) => ({ key: a.name, a }));
  const skillRow = (x: (typeof SKILL_ACTIONS)[number]): ActionEntry[] => {
    const a = ACTION_BY_NAME.get(x.name);
    if (!a) return [];
    const use = best(x.skills);
    const ok = !x.trained || (use?.rank ?? 0) >= 1;
    const skills = x.skills.length > 3 ? `${use?.name ?? x.skills[0]} or another listed skill` : x.skills.join(' or ');
    return [{ key: a.name, a, dim: !ok, sub: `${skills}${x.trained ? ok ? ' · trained' : ' · needs trained' : ''}`,
      right: use && ok ? checkFor(a, use) : undefined }];
  };
  const ancestry = getAncestry(c);
  const heritage = getHeritage(c);
  const heritageRows: ActionEntry[] = heritageActions(heritage).map((a) => ({ key: a.name, a, sub: `From ${heritage!.name}` }));
  return [
    { id: 'class', title: `${s.cls.name} actions`, rows: [...classRows, ...featRows('class')] },
    { id: 'archetype', title: 'Archetype actions', note: archetypeNames(c).length ? `from ${archetypeNames(c).join(' and ')}` : undefined, rows: [...givenRows, ...featRows('archetype')] },
    { id: 'ancestry', title: `${ancestry?.name ?? 'Ancestry'} actions`, note: 'from your heritage and ancestry feats', rows: [...heritageRows, ...featRows('ancestry')] },
    { id: 'feat', title: 'Skill and general feat actions', rows: featRows('other') },
    { id: 'basic', title: 'Basic actions', note: 'anyone can use these', rows: basicRows() },
    { id: 'specialty', title: 'Specialty basic actions', note: 'for special situations', rows: list(SPECIALTY, (n) => caster || !['Cast a Spell', 'Sustain', 'Dismiss'].includes(n)) },
    { id: 'skill-u', title: 'Skill actions: untrained', note: 'anyone can try these', rows: SKILL_ACTIONS.filter((x) => !x.trained).flatMap(skillRow) },
    { id: 'skill-t', title: 'Skill actions: trained only', note: 'you must be trained in the skill', rows: SKILL_ACTIONS.filter((x) => x.trained).flatMap(skillRow) },
    { id: 'explore', title: 'Exploration activities', note: 'while travelling and exploring',
      rows: list(EXPLORATION, (n) => (n !== 'Refocus' || focus) && (caster || !['Detect Magic', 'Repeat a Spell'].includes(n))) },
    { id: 'downtime', title: 'Downtime activities', note: 'days of rest between adventures; Craft, Earn Income and more are under skill actions', rows: list(DOWNTIME) },
  ].filter((x) => x.rows.length > 0);
}

/** An action's cost, traits and rules. */
export function ActionRules({ a, c }: { a: ActionDef; /** Whose sheet it is on: shows the DC to roll against. */ c?: Choices }) {
  return (
    <div className="feat-detail">
      {c && <DcHelp a={a} c={c} />}
      {a.actions && <p className="small"><b>Cost</b> {costLabel(a.actions)}</p>}
      {a.traits.length > 0 && <p className="traits">{a.traits.map((t) => <TraitTag key={t} name={t} />)}</p>}
      <ActionText text={a.text} name={a.name} actions={a.actions} render={(t) => <RulesText text={t} />} />
      <p className="small"><a href={aonUrl(a.url)} target="_blank" rel="noreferrer">More on Archives of Nethys</a></p>
    </div>
  );
}

/** One action: name, cost and a short note; tap for the rules. The star adds it to (or takes it off) the Combat tab. */
export function ActionRow({ c, e, open, onToggle, pinned, onPin }: { c: Choices; e: ActionEntry; open: boolean; onToggle: () => void; pinned: boolean; onPin?: () => void }) {
  const { a, sub, right, dim } = e;
  const hasDc = Boolean(checkDc(a, c));
  return (
    <div className={`feat action-row ${open ? 'open' : ''} ${dim ? 'dim' : ''}`}>
      <div className="cast-line">
        <button className="feat-row" onClick={onToggle}>
          <AreaZone className="feat-name" areas={areasIn(a.text)}>{a.name} {a.actions && <span className="act" title={a.actions}>{actionGlyph(a.actions)}</span>}<AreaMark areas={areasIn(a.text)} />
            {(sub || hasDc) && <small className="row-sub">{sub}{sub && hasDc && ' · '}{hasDc && <DcTag a={a} c={c} />}</small>}</AreaZone>
        </button>
        {right && <span className="c-hit">{right}</span>}
        {onPin && <button className={`pin-btn ${pinned ? 'on' : ''}`} onClick={onPin} aria-pressed={pinned}
          aria-label={pinned ? `Take ${a.name} off the Combat tab` : `Add ${a.name} to the Combat tab`}
          title={pinned ? 'On your Combat tab. Tap to remove it.' : 'Add to your Combat tab'}>{pinned ? '★' : '☆'}</button>}
      </div>
      {open && <ActionRules a={a} c={c} />}
    </div>
  );
}

/** Adds or removes an action from the Combat tab. */
export function togglePin(c: Choices, set: StepProps['set'], key: string) {
  const pins = c.pinnedActions ?? [];
  set({ pinnedActions: pins.includes(key) ? pins.filter((k) => k !== key) : [...pins, key] });
}

/** Basic, specialty, class, skill, exploration and downtime actions, each with its rules text. */
function ActionsTab({ c, set, s }: StepProps & { s: SheetData }) {
  const ro = useReadOnly();
  const [open, setOpen] = useState<string | null>(null);
  const [shut, setShut] = useRemembered<Record<string, boolean>>('actions-closed', {});
  const pins = c.pinnedActions ?? [];
  return (
    <>
      <p className="small">Tap an action for its rules. Skill actions show your best modifier; tap it to roll.{!ro && ' Tap ☆ to add an action to your Combat tab.'}</p>
      {actionSections(c, s).map((sec) => (
        <div key={sec.id}>
          <h3><button className={`section-toggle ${shut[sec.id] ? '' : 'open'}`} aria-expanded={!shut[sec.id]} onClick={() => setShut({ ...shut, [sec.id]: !shut[sec.id] })}>
            {shut[sec.id] ? '▸' : '▾'} {sec.title}</button>{sec.note && <small className="row-sub"> {sec.note}</small>}</h3>
          {!shut[sec.id] && <div className="feat-list flat">{sec.rows.map((e) => (
            <ActionRow key={e.key} c={c} e={e} open={open === `${sec.id}/${e.key}`} onToggle={() => setOpen(open === `${sec.id}/${e.key}` ? null : `${sec.id}/${e.key}`)}
              pinned={pins.includes(e.key)} onPin={ro ? undefined : () => togglePin(c, set, e.key)} />
          ))}</div>}
        </div>
      ))}
    </>
  );
}

/** The actions the player added from the Actions tab, on the Combat tab. */
function PinnedActions({ c, set, s }: StepProps & { s: SheetData }) {
  const ro = useReadOnly();
  const [open, setOpen] = useState<string | null>(null);
  const pins = c.pinnedActions ?? [];
  const all = new Map<string, ActionEntry>();
  for (const sec of actionSections(c, s)) for (const e of sec.rows) if (!all.has(e.key)) all.set(e.key, e);
  const rows = pins.map((k) => all.get(k)).filter((e): e is ActionEntry => Boolean(e));
  return (
    <>
      <h3>Actions</h3>
      {rows.length === 0 ? <p className="small">{ro ? 'No actions added here.' : 'Add your favorite actions here: tap ☆ next to any action on the Actions tab.'}</p> : (
        <div className="feat-list flat">{rows.map((e) => (
          <ActionRow key={e.key} c={c} e={e} open={open === e.key} onToggle={() => setOpen(open === e.key ? null : e.key)}
            pinned onPin={ro ? undefined : () => togglePin(c, set, e.key)} />
        ))}</div>
      )}
    </>
  );
}

function CharacterTab({ c, s }: { c: Choices; s: SheetData }) {
  const picked = subclassGroups(c.classId).map((g) => [g.label, g.options.find((x) => x.id === c.subclass?.[g.id])?.name ?? 'Not picked yet'] as [string, string]);
  const deity = getDeity(c);
  const sanct = sanctificationOf(c);
  const [deityOpen, setDeityOpen] = useRemembered('deity-open', false);
  return (
    <>
      <h3>Attributes</h3>
      <div className="attrbar big">{ATTRIBUTES.map((k) => <div key={k}><small><span className="attr-full">{ATTRIBUTE_NAMES[k]}</span><span className="attr-short">{k}</span></small><strong>{fmt(s.attrs[k])}</strong></div>)}</div>
      <h3>About</h3>
      <div className="rows">
        {[
          ['Ancestry', s.ancestry.name], ['Heritage', s.heritage || '—'], ['Background', s.background.name], ['Class', s.cls.name], ...picked,
          ...(deity ? [['Deity', `${deity.name}${sanct ? ` (${sanct})` : ''}`] as [string, string]] : []),
          ['Size', s.size], ['Senses', <span className="traits">{[...s.senseList, ...s.movement].map((m) => <SenseTag key={m} name={m} />)}</span>], ['Languages', s.languages.join(', ')],
        ].map(([k, v]) => <div key={k as string} className="row"><span className="row-name">{k}</span><span className="row-text">{v}</span></div>)}
      </div>
      {deity && (
        <details className="fold deity-fold" open={deityOpen} onToggle={(e) => { const o = e.currentTarget.open; if (o !== deityOpen) setDeityOpen(o); }}>
          <summary><h3>{deity.name}: edicts, anathema and gifts</h3></summary>
          <DeityCard c={c} d={deity} />
        </details>
      )}
    </>
  );
}

export function Stat({ label, value, note }: { label: ReactNode; value: ReactNode; note?: ReactNode }) {
  return <div className="stat">{typeof label === 'string' ? <small>{label}</small> : <div className="stat-label">{label}</div>}<strong>{value}</strong>{note && <em>{note}</em>}</div>;
}

// ---------- Alchemist ----------

function FormulasStep({ c, set }: StepProps) {
  const [picking, setPicking] = useState<FormulaSlot | null>(null);
  const slots = formulaSlots(c);
  const levels = [...new Set(slots.map((x) => x.level))];
  return (
    <section>
      {isApprenticeAlchemist(c) ? <p className="hint">An apprentice alchemist keeps a small formula book. Each morning you make {dailyItems(c)} items from it for free. You keep these formulas when you reach level 1.</p>
        : !isAlchemist(c) ? <p className="hint">Your alchemist archetype gives you a formula book. You make {vialMax(c)} versatile vials a day{dailyItems(c) ? ` and ${dailyItems(c)} free items` : ''}. One formula covers every version of an item.</p>
        : <p className="hint">Alchemists don't cast spells. They keep a formula book of alchemical items they know how to make. Each morning they make {dailyItems(c)} items for free (4 + Intelligence) and {vialMax(c)} versatile vials (2 + Intelligence). One formula covers every version of an item, so a lesser alchemist's fire formula also makes the moderate one once you're high enough level.</p>}
      <LevelControl c={c} set={set} />
      {isAlchemist(c) && !getSubclasses(c).length && <p className="small warn-text">Pick your research field on the Subclass step to get its two extra formulas.</p>}
      {levels.map((L) => (
        <div key={L} className="level-block">
          <h3 className="level-title">{L === 1 ? 'Starting formula book' : `Level ${L}`}</h3>
          {slots.filter((x) => x.level === L).map((slot) => {
            const f = getFormula(c.formulas?.[slot.key]);
            return (
              <button key={slot.key} className={`slot ${f ? 'filled' : ''}`} onClick={() => setPicking(slot)}>
                <span className="ring small"><Icon name="flask" size={18} /></span>
                <span className="slot-label"><small>{slot.label} · {slot.why}</small>{f ? f.base : 'Choose a formula'}</span>
                <span className="chev">›</span>
              </button>
            );
          })}
        </div>
      ))}
      {picking && <FormulaPicker c={c} slot={picking} onClose={() => setPicking(null)}
        onPick={(base) => { set({ formulas: { ...c.formulas, [picking.key]: base } }); setPicking(null); }}
        onClear={() => { const next = { ...c.formulas }; delete next[picking.key]; set({ formulas: next }); setPicking(null); }} />}
    </section>
  );
}

function FormulaDetail({ f, c }: { f: Formula; c: Choices }) {
  return (
    <>
      <div className="traits">{f.traits.map((t) => <TraitTag key={t} name={t} />)}</div>
      <p>{f.variants[0].text.split('\n')[0]}</p>
      <ul className="pack-contents one">
        {f.variants.map((v) => <li key={v.id}><ItemName item={v} /> <small className="row-sub">level {v.level}{v.level > c.level ? ' (higher than you can make yet)' : ''}: {v.summary}</small></li>)}
      </ul>
    </>
  );
}

function FormulaPicker({ c, slot, onPick, onClose, onClear }: { c: Choices; slot: FormulaSlot; onPick: (base: string) => void; onClose: () => void; onClear: () => void }) {
  const [q, setQ] = useState('');
  const cur = c.formulas?.[slot.key];
  const [open, setOpen] = useState<string | null>(cur ?? null);
  const shown = formulasForSlot(c, slot).filter((f) => !q || `${f.base} ${f.traits.join(' ')} ${f.summary}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal" role="dialog" aria-label={`Choose a ${slot.label}`} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>{slot.label} <small>{slot.why}</small></h2>
          <button className="x" aria-label="Close" onClick={onClose}>×</button>
        </div>
        <div className="modal-tools"><input className="text" placeholder="Search formulas" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <div className="feat-list">
          {shown.length === 0 && <p className="empty">No formulas match.</p>}
          {shown.map((f) => (
            <div key={f.base} className={`feat ${open === f.base ? 'open' : ''} ${cur === f.base ? 'current' : ''}`}>
              <button className="feat-row" onClick={() => setOpen(open === f.base ? null : f.base)}>
                <span className="feat-lvl" title={`Level ${f.level}`}>{f.level}</span>
                <span className="feat-name">{f.base}<small className="row-sub"> {f.traits.filter((t) => !['Alchemical', 'Consumable'].includes(t)).join(', ')} · {f.summary}</small></span>
              </button>
              {open === f.base && (
                <div className="feat-detail">
                  <FormulaDetail f={f} c={c} />
                  <div className="feat-actions">
                    {cur === f.base ? <button onClick={onClear}>Remove this formula</button> : <button className="primary" onClick={() => onPick(f.base)}>Take {f.base}</button>}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const fieldText = (c: Choices, label: string) => getSubclasses(c).map((o) => o.text.split(label)[1]?.split('\n').map((x) => x.trim()).find(Boolean)).find(Boolean);

/** Alchemical items use the alchemist class DC: from the archetype when that's where the alchemy comes from. */
function alchemyDC(c: Choices, s: SheetData): { dc: number; rank: Rank } {
  return (!isAlchemist(c) && s.otherDCs.find((x) => x.name === 'Alchemist')) || { dc: s.classDC, rank: s.classDCRank };
}

/** Vials, today's infused items and bombs: used on the Combat page and the Alchemy tab. */
function AlchemyCombat({ c, set, s }: StepProps & { s: SheetData }) {
  const used: SpellUse = { ...freshUse(), ...c.used };
  const setUsed = (patch: Partial<SpellUse>) => set({ used: { ...used, ...patch } });
  const max = vialMax(c);
  const vialsUsed = Math.min(used.vials ?? 0, max);
  const items = preparedItems(c);
  const itemUsed = (id: string) => used.items?.[id] ?? 0;
  const anyUsed = vialsUsed > 0 || Object.values(used.items ?? {}).some((n) => n > 0);
  return (
    <div className="casting">
      <div className="casting-head">
        <h3>Alchemy <small className="row-sub">Infused items last until your next daily preparations</small></h3>
        <span className="rest-buttons">
          {isAlchemist(c) && <button className="reset" disabled={vialsUsed === 0} onClick={() => setUsed({ vials: Math.max(0, vialsUsed - 2) })} title="10 minutes of exploration: get back 2 versatile vials">⧗ 10 minutes: +2 vials</button>}
          <button className="reset" disabled={!anyUsed} onClick={() => setUsed({ vials: 0, items: {} })} title="Daily preparations: make your vials and infused items again">☾ Daily preparations</button>
        </span>
      </div>
      <ColHead first="Item" last />
      {max > 0 && <div className="cast-rank">
        <h4>Versatile vials <Pips total={max} used={vialsUsed} onTap={(i) => setUsed({ vials: Math.max(0, max - (i + 1)) })} /></h4>
        <div className="row gear-row">
          <span className="row-name">Versatile vial ({VIAL_NAME[vialTier(c.level)].toLowerCase()} bomb)<small className="row-sub">Strike with a vial, or spend it on Quick Alchemy to make any item in your formula book until the start of your next turn.</small></span>
          <span className="c-hit"><RollCheck label="Versatile vial: to hit" bonus={bombAttack(c, { name: `Vial (${VIAL_NAME[vialTier(c.level)]})` })} parts={toLines(bombAttackParts(c, { name: `Vial (${VIAL_NAME[vialTier(c.level)]})` }))} /></span>
          <span className="c-dmg"><RollDamage label="Versatile vial: damage" text={VIAL_DAMAGE(c.level)} /></span>
          <span className="g-ctrl"><button className="use" disabled={vialsUsed >= max} onClick={() => setUsed({ vials: vialsUsed + 1 })}>Use</button></span>
        </div>
      </div>}
      {dailyItems(c) > 0 && <div className="cast-rank">
        <h4>Made today <small className="row-sub">{preparedCount(c)}/{dailyItems(c)} from advanced alchemy</small></h4>
        {items.length === 0 && <p className="small">Nothing made yet. Pick today's items on the Alchemy tab.</p>}
        {items.map(({ item, qty }) => {
          const left = qty - itemUsed(item.id);
          const bomb = item.traits.includes('Bomb');
          const heal = itemHealing(item);
          return (
            <div key={item.id} className="row gear-row">
              <span className="row-name"><ItemName item={item} /> <small className="row-sub">{left} of {qty} left</small>{bomb && <DamageNotes name={item.name} b={itemDamageFor(c, item)} parts={itemDamageParts(c, item)} />}</span>
              <span className="c-hit">{bomb ? <RollCheck label={`${item.name}: to hit`} bonus={bombAttack(c, item)} parts={toLines(bombAttackParts(c, item))} /> : ''}</span>
              <span className="c-dmg">{bomb ? <RollDamage label={`${item.name}: damage`} text={itemDamageFor(c, item).damage} parts={itemDamageParts(c, item)} /> : heal ? <RollDamage label={`${item.name}: healing`} text={`${heal} healing`} /> : ''}</span>
              <span className="g-ctrl"><button className="use" disabled={left <= 0} onClick={() => setUsed({ items: { ...used.items, [item.id]: itemUsed(item.id) + 1 } })}>Use</button></span>
            </div>
          );
        })}
      </div>}
      <p className="small">Bombs use Dexterity and your alchemical bomb proficiency{s.level > 0 && alchemyDC(c, s).dc ? `. Class DC ${alchemyDC(c, s).dc}` : ''}.</p>
    </div>
  );
}

/** A vial is always the strongest type you can make (Player Core 2): lesser 1, moderate 4, greater 12, major 18. */
const vialTier = (level: number) => (level >= 18 ? 4 : level >= 12 ? 3 : level >= 4 ? 2 : 1);
const VIAL_DAMAGE = (level: number) => `${vialTier(level)}d6 acid + ${vialTier(level)} acid splash`;
const VIAL_NAME = ['', 'Lesser', 'Moderate', 'Greater', 'Major'];

function AlchemyTab({ c, set, s }: StepProps & { s: SheetData }) {
  const book = formulaBook(c);
  const ro = useReadOnly();
  const today = dailyFormulas(c);
  const alchemist = isAlchemist(c);
  const { kinds } = archetypeAlchemy(c);
  const kindText = kinds.map((k) => (k === 'Healing' ? 'healing items' : 'poisons')).join(' and ');
  const from = [book.length && today.some((f) => book.includes(f)) ? 'from your formula book' : '', kinds.length ? `${kindText} (no formula needed)` : ''].filter(Boolean).join(', or ');
  const left = dailyItems(c) - preparedCount(c);
  const prep = (id: string, n: number) => {
    const next = { ...c.prepared, [id]: Math.max(0, n) };
    if (!next[id]) delete next[id];
    set({ prepared: next });
  };
  const rules = (alchemist ? [
    ['Advanced alchemy', `During daily preparations you make ${dailyItems(c)} alchemical items (4 + Intelligence) from your formula book for free. They must be your level or lower and have the consumable trait.`],
    ...(kinds.length ? [['From your archetype', `You can also spend those items on ${kindText} without needing the formula.`]] : []),
    ['Versatile vials', `You also make ${vialMax(c)} versatile vials (2 + Intelligence), which is also the most you can carry. Every 10 minutes of exploration gets you 2 back.`],
    ['Quick Alchemy ◆', 'Spend a vial to make any consumable in your formula book of your level or lower. It lasts until the start of your next turn. Or make a quick vial that can only be thrown as a bomb this turn.'],
    ['Research field', s.subclasses[0] ? `${s.subclasses[0].name}. ${s.subclasses[0].summary}` : 'Not picked yet. Pick one on the Subclass step.'],
    ['Field benefit', fieldText(c, 'Field Benefit')], ['Field vials', fieldText(c, 'Field Vials')],
    ...([['Field discovery', 5, 'Field Discovery'], ['Advanced vials', 11, 'Advanced Vials'], ['Greater field discovery', 13, 'Greater Field Discovery']] as const)
      .map(([k, lv, key]) => [`${k} (level ${lv}${c.level >= lv ? '' : ', not yet'})`, fieldText(c, key)]),
  ] : [
    ['Advanced alchemy', dailyItems(c) ? `During daily preparations you make ${dailyItems(c)} alchemical items for free: ${from || 'pick your formulas first'}. They must be ${isApprenticeAlchemist(c) ? 'level 1' : 'your level'} or lower and have the consumable trait.` : ''],
    ['Versatile vials', vialMax(c) ? `You make ${vialMax(c)} versatile vials during daily preparations. From an archetype, they don't come back until the next day.` : ''],
  ]).filter(([, v]) => v) as [string, string][];
  return (
    <>
      <div className="stats">
        {dailyItems(c) > 0 && <Stat label="Daily items" value={`${preparedCount(c)}/${dailyItems(c)}`} note="advanced alchemy" />}
        {vialMax(c) > 0 && <Stat label="Vials" value={vialMax(c)} note="per day" />}
        {s.level > 0 && <Stat label="Class DC" value={alchemyDC(c, s).dc} note={RANK_NAMES[alchemyDC(c, s).rank]} />}
      </div>
      <h3>How your alchemy works</h3>
      <div className="rows">{rules.map(([k, v]) => <div key={k} className="row col"><span className="row-name">{k}</span><span className="row-text">{v}</span></div>)}</div>
      {dailyItems(c) > 0 && <><h3>Today's items <small className="row-sub">{left > 0 ? `${left} left to make` : 'all made'}</small></h3>
      {today.length === 0 && <p className="small">Your formula book is empty. Pick formulas on the Formulas step.</p>}
      <div className="rows">
        {today.map((f) => {
          const v = bestVariant(c, f);
          if (!v) return null;
          const n = c.prepared?.[v.id] ?? 0;
          return (
            <div key={f.base} className="row gear-row">
              <span className="row-name"><ItemName item={v} /><small className="row-sub">{v.summary}</small></span>
              <span className="g-ctrl qty">
                {ro ? (n > 0 && <b>{n} made</b>) : <>{n > 0 && <button aria-label={`Make one fewer ${v.name}`} onClick={() => prep(v.id, n - 1)}>−</button>}
                {n > 0 && <b>{n}</b>}
                <button aria-label={`Make one more ${v.name}`} disabled={left <= 0} onClick={() => prep(v.id, n + 1)}>+</button></>}
              </span>
            </div>
          );
        })}
      </div></>}
      <AlchemyCombat c={c} set={set} s={s} />
      {formulaSlots(c).length > 0 && <><h3>Formula book</h3>
      <FormulaBookList c={c} book={book} /></>}
    </>
  );
}

function FormulaBookList({ c, book }: { c: Choices; book: Formula[] }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <div className="feat-list flat">
      {book.map((f) => (
        <div key={f.base} className={`feat ${open === f.base ? 'open' : ''}`}>
          <button className="feat-row" onClick={() => setOpen(open === f.base ? null : f.base)}>
            <span className="feat-name">{f.base}</span>
            <span className="row-sub">{f.traits.filter((t) => !['Alchemical', 'Consumable'].includes(t)).join(', ')}</span>
          </button>
          {open === f.base && <div className="feat-detail"><FormulaDetail f={f} c={c} /></div>}
        </div>
      ))}
    </div>
  );
}
