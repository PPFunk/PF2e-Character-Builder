// The numbers that decide how you use a weapon, besides to hit and damage: range, reload, magazine and hands, each with a plain explanation.
import type { ItemDef } from '../rules/types';
import { weaponAreas } from './areas';

export interface WeaponFact { key: 'range' | 'reload' | 'magazine' | 'hands'; label: string; title: string; lines: string[] }
export type WeaponNumbers = Partial<Pick<ItemDef, 'ranged' | 'range' | 'reload' | 'ammunition' | 'expend' | 'hands'>> & { traits: string[] };

const has = (w: WeaponNumbers, trait: string) => w.traits.some((t) => t.toLowerCase().startsWith(trait));
const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
const plural = (what: string, n: number) => what.replace(/s$/, '') + (n === 1 || what === 'chem' ? '' : 's');

/** Starfinder weapons hold several shots: "10 charges", 2 used by each. */
function magazineOf(w: WeaponNumbers): { size: number; what: string; each: number; shots: number } | undefined {
  const m = w.ammunition?.match(/^(\d+) (charges?|projectiles?|chem)$/i);
  if (!m) return undefined;
  const size = Number(m[1]), each = w.expend || 1;
  return { size, what: m[2], each, shots: Math.floor(size / each) };
}

/** What a Pathfinder weapon shoots ("bolts"), without the size of the pack it is sold in. */
export const ammoOf = (w: WeaponNumbers) => (w.ammunition && !magazineOf(w) ? w.ammunition.replace(/ \([^)]*\)$/, '').toLowerCase() : '');

/** When you have to reload and what it costs, as one sentence. Empty for weapons you don't reload. */
export function reloadHint(w: WeaponNumbers): string {
  if (!w.reload) return '';
  const cost = /^\d+$/.test(w.reload) ? count(Number(w.reload), 'action') : w.reload;
  const mag = magazineOf(w);
  if (mag && w.reload !== '0') return mag.shots > 1 ? `Holds enough for ${mag.shots} shots, then spend ${cost} to reload.` : `After each shot, spend ${cost} to reload before you can shoot again.`;
  const magazine = has(w, 'repeating') ? ' When the magazine is empty, a new one takes 3 actions.' : '';
  if (w.reload === '0') return `No action needed to reload: you load and shoot in the same action.${magazine}`;
  const chambers = Number(w.traits.find((t) => /^capacity \d/i.test(t))?.match(/\d+/)?.[0] ?? 0) || (has(w, 'double barrel') ? 2 : 0);
  if (chambers) return `Holds ${chambers} shots. Each one takes ${cost} to load${has(w, 'capacity') ? ', and switching to the next loaded one takes 1 action' : ''}.`;
  return `After each shot, spend ${cost} to reload before you can shoot again.${magazine}`;
}

/** The save against an area weapon or Auto-Fire (Starfinder): class DC plus the weapon's tracking. Undefined for weapons without one. */
export function areaSave(traits: string[], classDC: number): { dc: number; tracking: number; auto: boolean } | undefined {
  const auto = traits.includes('Automatic');
  if (!auto && !traits.some((t) => /^Area\b/.test(t))) return undefined;
  const tracking = Number(traits.find((t) => /^Tracking \d/.test(t))?.split(' ')[1] ?? 0);
  return { dc: classDC + tracking, tracking, auto: auto && !traits.some((t) => /^Area\b/.test(t)) };
}

/** Range, reload, magazine and hands of a weapon, in the order they are shown. */
export function weaponFacts(w: WeaponNumbers): WeaponFact[] {
  const out: WeaponFact[] = [];
  const area = weaponAreas(w).find((a) => !a.note && a.shape !== 'burst');
  if (area) out.push({ key: 'range', label: `${area.feet} ft. ${area.shape}`, title: 'Area', lines: [`Hits everything in a ${area.feet}-foot ${area.shape} starting from you.`] });
  else if (w.range) out.push({ key: 'range', label: `Range ${w.range} ft.`, title: `Range ${w.range} feet`, lines: has(w, 'area')
    ? [`The middle of the blast can be up to ${w.range} feet away.`]
    : [`No penalty up to ${w.range} feet. Beyond that, attacks take a -2 penalty for every further ${w.range} feet, up to ${w.range * 6} feet at most.`] });
  else out.push({ key: 'range', label: 'Melee', title: 'Melee', lines: [has(w, 'reach') ? 'Reaches farther than normal: see its Reach trait.' : 'Hits targets within your reach, which is 5 feet for most characters.',
    ...(has(w, 'thrown') ? ['You can also throw it: see its Thrown trait for how far.'] : [])] });
  if (w.reload) {
    out.push({ key: 'reload', label: `Reload ${w.reload}`, title: `Reload ${w.reload}`, lines: [reloadHint(w),
      ...(w.reload === '0' ? [] : ['Reloading is an Interact action and needs a free hand. Changing your grip to do it is included.'])] });
  }
  const mag = magazineOf(w);
  if (mag) {
    out.push({ key: 'magazine', label: `${mag.size} ${plural(mag.what, mag.size)}${mag.size > 1 ? `, ${mag.each} per shot` : ''}`, title: 'Magazine',
      lines: [`Holds ${mag.size} ${plural(mag.what, mag.size)}. Each shot uses ${mag.each}, so that's ${count(mag.shots, 'shot')} before you reload.`,
        ...(has(w, 'automatic') ? ['Auto-Fire uses more: see the Auto-Fire action.'] : [])] });
  }
  if (w.hands) {
    out.push({ key: 'hands', label: `${w.hands} hand${w.hands === '1' ? '' : 's'}`, title: 'Hands',
      lines: [w.hands === '1+' ? 'You can hold it in one hand, but you need your other hand free to shoot.' : w.hands === '1' ? 'You use it in one hand.' : w.hands === '2' ? 'You need both hands to use it.' : `You use it in ${w.hands} hands.`] });
  }
  return out;
}
