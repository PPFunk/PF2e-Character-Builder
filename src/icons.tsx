// Original line-art icons, drawn for this app. They use currentColor so CSS sets the gold tone.
// GLYPHS holds the drawings; ICON_FOR maps each option's id to a drawing.
import type { ReactNode } from 'react';
import { allSubclassOptions } from './rules/subclasses';
import goblinGif from './assets/goblin.gif';

const head = 'M32 14c-8 0-13 6-13 14 0 9 6 17 13 17s13-8 13-17c0-8-5-14-13-14z';
const shoulders = 'M12 60c2-9 10-13 20-13s18 4 20 13';
const smallHead = <><circle cx="32" cy="32" r="11" /><path d="M12 60c2-7 9-11 20-11s18 4 20 11" /></>;
const star = 'M32 8l6 16h17l-14 10 5 17-14-10-14 10 5-17L9 24h17z';
const shield = 'M32 6 52 14v16c0 14-9 22-20 28-11-6-20-14-20-28V14z';
const eye = <><path d="M6 32c8-12 18-16 26-16s18 4 26 16c-8 12-18 16-26 16S14 44 6 32z" /><circle cx="32" cy="32" r="7" /></>;
const flame = 'M32 6c4 10 14 14 14 28a14 14 0 0 1-28 0c0-8 6-10 6-18 4 4 4 8 4 8s4-8 4-18z';
const drop = 'M32 6C24 20 16 30 16 40a16 16 0 0 0 32 0c0-10-8-20-16-34z';
const leaf = 'M32 6c14 10 18 26 0 44C14 32 18 16 32 6z';
const snowflake = <><path d="M32 6v52M9 19l46 26M9 45l46-26" /><path d="M26 10l6 6 6-6M26 54l6-6 6 6M10 27l8-2-2-8M54 37l-8 2 2 8M10 37l8 2-2 8M54 27l-8-2 2-8" /></>;
const moon = 'M40 8a22 22 0 1 0 16 30A18 18 0 0 1 40 8z';
const sun = <><circle cx="32" cy="32" r="10" /><path d="M32 6v10M32 48v10M6 32h10M48 32h10M14 14l7 7M43 43l7 7M50 14l-7 7M21 43l-7 7" /></>;
const book = <><path d="M32 16c-8-6-18-6-24-4v38c6-2 16-2 24 4 8-6 18-6 24-4V12c-6-2-16-2-24 4z" /><path d="M32 16v38" /></>;
const coins = <><ellipse cx="24" cy="44" rx="14" ry="5" /><path d="M10 44v6c0 3 6 5 14 5s14-2 14-5v-6" /><ellipse cx="40" cy="22" rx="14" ry="5" /><path d="M26 22v8c0 3 6 5 14 5s14-2 14-5v-8M26 30v0" /></>;
const mountain = <><path d="M4 54 22 22l8 12 8-16 22 36z" /><path d="M22 22l4 10M38 18l-3 12" /></>;
const skull = <><path d="M32 8c-12 0-20 8-20 20 0 7 4 11 8 13v9h24v-9c4-2 8-6 8-13 0-12-8-20-20-20z" /><circle cx="24" cy="30" r="5" /><circle cx="40" cy="30" r="5" /><path d="M32 36l-3 6h6zM26 50v6M32 50v6M38 50v6" /></>;

const GLYPHS: Record<string, ReactNode> = {
  // People
  human: <><path d={head} /><path d={shoulders} /><path d="M19 26c4-7 22-7 26 0" /></>,
  elf: <><path d={head} /><path d={shoulders} /><path d="M19.5 26 9 17l11 13M44.5 26 55 17 44 30" /><path d="M20 22c6-6 18-6 24 0" /></>,
  dwarf: <><path d="M32 12c-8 0-12 6-12 12v4h24v-4c0-6-4-12-12-12z" /><path d="M20 28c-1 12 4 24 12 28 8-4 13-16 12-28" /><path d="M26 36c3 2 9 2 12 0M32 40v14M27 44l5 6 5-6" /><path d="M22 20h20" /></>,
  halfling: <>{smallHead}<circle cx="24" cy="20" r="4" /><circle cx="32" cy="17" r="4" /><circle cx="40" cy="20" r="4" /></>,
  gnome: <>{smallHead}<path d="M21 30 8 22l14 4M43 30l13-8-14 4" /><path d="M24 22c0-8 6-14 16-16-4 4-4 10-6 16" /></>,
  goblin: <><circle cx="32" cy="34" r="11" /><path d="M12 60c2-7 9-11 20-11s18 4 20 11" /><path d="M21 32 2 22l20 6M43 32l19-10-20 6" /><path d="M27 40l2 3 2-3M33 40l2 3 2-3" /></>,
  leshy: <>{smallHead}<path d="M32 21c-2-8-8-12-14-12 0 6 6 12 14 12zM32 21c2-8 8-12 14-12 0 6-6 12-14 12z" /><circle cx="28" cy="33" r="1.5" /><circle cx="36" cy="33" r="1.5" /></>,
  orc: <><path d="M32 13c-9 0-14 6-14 15 0 9 6 17 14 17s14-8 14-17c0-9-5-15-14-15z" /><path d={shoulders} /><path d="M25 38l-1-6M39 38l1-6" /><path d="M22 25l6 2M42 25l-6 2" /></>,
  // Heritage themes
  star: <path d={star} />,
  compass: <><circle cx="32" cy="32" r="22" /><path d="M32 12v40M12 32h40M38 26l-12 12M26 26l12 12" /></>,
  hourglass: <path d="M18 8h28M18 56h28M20 8c0 14 24 14 24 24S20 42 20 56M44 8c0 14-24 14-24 24s24 10 24 24" />,
  snowflake,
  eyeDark: <>{eye}<path d="M8 56l12-10M56 56 44 46" /></>,
  eye,
  seer: <>{eye}<path d="M32 4v6M14 8l4 5M50 8l-4 5" /></>,
  woodland: <><path d={leaf} /><path d="M32 18v40M32 30l-7-6M32 38l8-7" /></>,
  flame: <><path d={flame} /><path d="M14 58h36" /></>,
  rock: mountain,
  drop: <><path d={drop} /><path d="M24 40a8 8 0 0 0 8 8" /></>,
  heartShield: <><path d={shield} /><path d="M32 42c-8-5-12-10-8-15 3-3 6-1 8 2 2-3 5-5 8-2 4 5 0 10-8 15z" /></>,
  hillock: <><path d="M4 52c10-14 22-20 28-20s18 6 28 20z" /><path d="M24 52v-8a8 8 0 0 1 16 0v8" /><circle cx="48" cy="14" r="5" /></>,
  moon: <><path d={moon} /><path d="M20 14l2 4 4 2-4 2-2 4-2-4-4-2 4-2z" /></>,
  ear: <><path d="M38 8c-12 0-18 8-18 18 0 8 6 10 6 18 0 6-4 10-2 14 4 2 10-2 10-8 0-6 10-10 10-24 0-10-6-18-6-18z" /><path d="M30 24c0-4 4-6 6-4M48 22c4 2 6 6 6 10M52 16c6 4 8 10 8 16" /></>,
  ancientRune: <><circle cx="32" cy="32" r="24" /><path d="M32 14v36M22 22l20 20M42 22 32 32" /><circle cx="32" cy="32" r="16" strokeDasharray="3 5" /></>,
  sun,
  shield: <><path d={shield} /><path d="M24 22l16 16M40 22 24 38" /></>,
  cactus: <><path d="M26 58V16a6 6 0 0 1 12 0v42" /><path d="M26 36h-6a4 4 0 0 1-4-4v-8M38 30h6a4 4 0 0 0 4-4v-6" /><path d="M22 18l-4-2M42 18l4-2M22 46l-4 1M42 42l4 1M30 10l-1-4M34 10l1-4" /></>,
  palette: <><path d="M32 8C18 8 8 18 8 30c0 10 8 16 14 16 4 0 6-2 6-5s3-5 6-5h8c8 0 14-6 14-12C56 15 46 8 32 8z" /><circle cx="20" cy="26" r="3" /><circle cx="28" cy="17" r="3" /><circle cx="40" cy="17" r="3" /><circle cx="47" cy="26" r="3" /></>,
  twoEyes: <><circle cx="20" cy="32" r="10" /><circle cx="44" cy="32" r="10" /><circle cx="20" cy="32" r="3" /><path d="M40 28l8 8M48 28l-8 8" /></>,
  skull,
  pick: <><path d="M10 18c12-10 32-10 44 0" /><path d="M32 12v46" /><path d="M10 18l6 6M54 18l-6 6" /></>,
  tusk: <><path d="M14 54c0-20 8-34 20-42-4 14-6 28 0 42z" /><path d="M50 54c0-20-8-34-20-42 4 14 6 28 0 42z" /></>,
  sparkle: <><path d="M32 6l5 15 15 5-15 5-5 15-5-15-15-5 15-5z" /><path d="M50 42l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" /></>,
  fruit: <><circle cx="32" cy="38" r="18" /><path d="M32 20c0-6 2-10 6-12M32 20c-6-6-12-6-16-4 4 4 10 6 16 4z" /></>,
  mushroom: <><path d="M8 32C8 18 18 8 32 8s24 10 24 24z" /><path d="M24 32v18a8 8 0 0 0 16 0V32" /><circle cx="22" cy="22" r="3" /><circle cx="40" cy="18" r="3" /></>,
  gourd: <><path d="M32 14c-6 0-10 4-10 10 0 4 2 6 2 8-6 4-10 10-10 16 0 8 8 12 18 12s18-4 18-12c0-6-4-12-10-16 0-2 2-4 2-8 0-6-4-10-10-10z" /><path d="M32 14V6M32 8c4-2 8-2 10 0" /></>,
  claws: <><path d={head} /><path d="M24 22l-4 14M32 20l-2 16M40 22l-2 14" /></>,
  jaw: <><path d="M10 26c0-10 10-16 22-16s22 6 22 16v8c0 10-10 18-22 18S10 44 10 34z" /><path d="M10 30h44" /><path d="M16 30l3 6 3-6 3 6 3-6 3 6 3-6 3 6 3-6 3 6 3-6 3 6" /></>,
  drumstick: <><path d="M40 8c10 0 16 6 16 16 0 8-6 14-14 14-4 0-8-2-10-4L20 46" /><circle cx="15" cy="51" r="5" /><circle cx="22" cy="56" r="3" /></>,
  brokenClover: <><circle cx="24" cy="22" r="8" /><circle cx="40" cy="22" r="8" /><circle cx="24" cy="38" r="8" /><circle cx="40" cy="38" r="8" /><path d="M32 46v12M12 12l40 40" /></>,
  fallingLeaf: <><path d="M28 10c12 8 14 22 0 34C14 30 16 18 28 10z" /><path d="M28 20v30M44 46c4 4 8 6 12 6M40 54c4 2 8 2 10 0" /></>,
  lotus: <><path d="M32 14c-6 8-6 18 0 26 6-8 6-18 0-26z" /><path d="M32 40c-8-2-16-10-18-20 8 2 14 8 18 20zM32 40c8-2 16-10 18-20-8 2-14 8-18 20z" /><path d="M6 48c6-4 10-4 16 0s10 4 16 0 10-4 20 0M6 56c6-4 10-4 16 0s10 4 16 0 10-4 20 0" /></>,
  halo: <><ellipse cx="32" cy="10" rx="14" ry="4" /><circle cx="32" cy="32" r="12" /><path d={shoulders} /></>,
  rain: <><path d="M16 30a10 10 0 0 1 4-19 14 14 0 0 1 26 4 8 8 0 0 1 2 15z" /><path d="M20 40l-4 8M32 40l-4 8M44 40l-4 8M26 52l-3 6M38 52l-3 6" /></>,
  roots: <><path d="M32 6v24" /><path d="M32 30c-4 8-12 12-20 14M32 30c4 8 12 12 20 14M32 30v28M32 44c-4 4-8 6-12 12M32 44c4 4 8 6 12 12" /><path d="M24 14c4 0 8 4 8 8M40 14c-4 0-8 4-8 8" /></>,
  wave: <><path d="M6 24c6-6 12-6 18 0s12 6 18 0 12-6 18 0M6 36c6-6 12-6 18 0s12 6 18 0 12-6 18 0M6 48c6-6 12-6 18 0s12 6 18 0 12-6 18 0" /></>,
  scent: <><path d="M14 54c10-4 10-14 2-20s-6-16 4-20" /><path d="M30 54c10-4 10-14 2-20s-6-16 4-20" /><path d="M46 54c10-4 10-14 2-20s-6-16 4-20" /></>,
  bone: <><path d="M20 44 44 20" strokeWidth="6" /><circle cx="16" cy="42" r="5" /><circle cx="22" cy="48" r="5" /><circle cx="42" cy="16" r="5" /><circle cx="48" cy="22" r="5" /><path d="M30 26l4 4-2 4" /></>,
  vine: <><path d="M32 58c-10-8 10-16 0-24s10-16 0-26" /><path d="M30 46c-6 0-10-4-10-8 6 0 10 4 10 8zM34 30c6 0 10-4 10-8-6 0-10 4-10 8zM30 14c-6 0-8-4-8-8 6 0 8 4 8 8z" /></>,
  spring: <><path d="M32 58v-14" /><path d="M32 44c-12 0-18-8-18-16M32 44c12 0 18-8 18-16M32 44c-4-8-4-16 0-24 4 8 4 16 0 24z" /><path d="M24 10c2 4 6 4 8 0s6-4 8 0" /></>,
  trees: <><path d="M20 8 8 32h8L6 48h28L24 32h8z" /><path d="M20 48v8" /><path d="M44 16l-10 18h6l-8 14h24l-8-14h6z" /><path d="M44 48v8" /></>,
  // Backgrounds
  candle: <><path d="M26 58V28h12v30" /><path d="M32 28v-6" /><path d="M32 22c-4-4-2-10 0-14 2 4 4 10 0 14z" /><path d="M20 58h24" /></>,
  hoop: <><circle cx="32" cy="32" r="24" strokeDasharray="4 4" /><circle cx="32" cy="14" r="4" /><path d="M32 18v16M22 24l10 4 10-4M32 34l-8 12M32 34l8 12" /></>,
  paw: <><ellipse cx="32" cy="42" rx="12" ry="10" /><circle cx="16" cy="28" r="5" /><circle cx="26" cy="16" r="5" /><circle cx="38" cy="16" r="5" /><circle cx="48" cy="28" r="5" /></>,
  hammer: <><path d="M14 12h24v12H14z" /><path d="M38 14l10-2v12l-10-2" /><path d="M26 24v34" /></>,
  brush: <><path d="M50 8 30 34" /><path d="M30 34c-6-2-12 2-14 8-2 6-6 8-10 10 10 4 22 2 26-6 2-4 0-8-2-12z" /></>,
  bandana: <><path d="M10 26c8-6 36-6 44 0v8c-8 6-36 6-44 0z" /><path d="M20 30h6M38 30h6" /><path d="M10 30l-4 12 10-6M54 30l4 12-10-6" /></>,
  mug: <><path d="M14 16h28v38H14z" /><path d="M42 24h6a6 6 0 0 1 6 6v8a6 6 0 0 1-6 6h-6" /><path d="M14 16c0-6 6-8 10-6 2-4 10-4 12 0 4-2 8 0 6 6" /><path d="M22 26v20M30 26v20" /></>,
  scales: <><path d="M32 8v48M14 14h36M20 56h24" /><path d="M14 14 6 34h16zM50 14l-8 20h16z" /><path d="M6 34a8 4 0 0 0 16 0M42 34a8 4 0 0 0 16 0" /></>,
  target: <><circle cx="32" cy="32" r="24" /><circle cx="32" cy="32" r="15" /><circle cx="32" cy="32" r="6" /><path d="M32 2v12M32 50v12M2 32h12M50 32h12" /></>,
  mask: <><path d="M6 24c8-4 18-4 26 2 8-6 18-6 26-2-2 12-8 18-14 18-6 0-8-6-12-6s-6 6-12 6c-6 0-12-6-14-18z" /><path d="M16 30c3-2 7-2 9 1M48 30c-3-2-7-2-9 1" /></>,
  pot: <><path d="M10 26h44v6c0 14-10 22-22 22S10 46 10 32z" /><path d="M6 26h52M24 18c0-4 4-4 4-8M36 18c0-4 4-4 4-8" /></>,
  key: <><circle cx="20" cy="22" r="12" /><circle cx="20" cy="22" r="4" /><path d="M28 30l24 24M44 46l-6 6M50 52l-4 4" /></>,
  eyeTriangle: <><path d="M32 6 58 54H6z" /><path d="M18 38c4-6 9-8 14-8s10 2 14 8c-4 6-9 8-14 8s-10-2-14-8z" /><circle cx="32" cy="38" r="3" /></>,
  magnifier: <><circle cx="26" cy="26" r="16" /><path d="M38 38l18 18" strokeWidth="5" /><path d="M18 22a8 8 0 0 1 8-6" /></>,
  scroll: <><path d="M16 10h32a6 6 0 0 1 0 12H16" /><path d="M16 10a6 6 0 0 0 0 12v28a6 6 0 0 0 6 6h28a6 6 0 0 0 0-12H22" /><circle cx="44" cy="38" r="6" /><path d="M24 30h12M24 38h10" /></>,
  masks: <><path d="M6 12h24v14c0 8-6 14-12 14S6 34 6 26z" /><path d="M12 20h2M22 20h2M12 30c3 3 9 3 12 0" /><path d="M34 24h24v14c0 8-6 14-12 14s-12-6-12-14z" /><path d="M40 32h2M50 32h2M40 44c3-3 9-3 12 0" /></>,
  wheat: <><path d="M32 60V10" /><path d="M32 18c-6-2-8-6-8-10 6 0 8 6 8 10zM32 18c6-2 8-6 8-10-6 0-8 6-8 10zM32 30c-6-2-8-6-8-10 6 0 8 6 8 10zM32 30c6-2 8-6 8-10-6 0-8 6-8 10zM32 42c-6-2-8-6-8-10 6 0 8 6 8 10zM32 42c6-2 8-6 8-10-6 0-8 6-8 10z" /></>,
  medic: <><rect x="8" y="16" width="48" height="38" rx="4" /><path d="M24 16v-6h16v6M32 26v18M23 35h18" /></>,
  crystalBall: <><circle cx="32" cy="28" r="18" /><path d="M18 50h28l-4-8H22zM14 56h36" /><path d="M24 22a10 10 0 0 1 8-6" /></>,
  dice: <><rect x="8" y="20" width="28" height="28" rx="4" /><path d="M36 26l12-8 10 10-10 22-12-4" /><circle cx="16" cy="28" r="2" /><circle cx="28" cy="40" r="2" /><circle cx="22" cy="34" r="2" /></>,
  helmet: <><path d="M12 36c0-16 8-26 20-26s20 10 20 26v12H38V36H26v12H12z" /><path d="M32 10v26M20 22h24" /></>,
  spear: <><path d="M10 58 50 10" /><path d="M50 10l-2 12-8-7z" /><circle cx="40" cy="44" r="12" /><circle cx="40" cy="44" r="3" /></>,
  mortar: <><path d="M10 30h44c0 14-10 24-22 24S10 44 10 30z" /><path d="M36 30 52 8" strokeWidth="4" /><path d="M18 22c2-4 6-4 8 0M40 18c2-4 4-6 8-6" /></>,
  lantern: <><path d="M24 14h16v6H24zM20 20h24v28H20zM24 48h16v6H24z" /><path d="M32 6v8M28 8h8" /><path d="M32 28c-4 4-4 8 0 12 4-4 4-8 0-12z" /></>,
  bow: <><path d="M16 6c22 8 22 44 0 52" /><path d="M16 6v52" /><path d="M10 32h46M50 26l6 6-6 6M14 28l-4 4 4 4" /></>,
  crate: <><path d="M8 20 32 8l24 12v26L32 58 8 46z" /><path d="M8 20l24 12 24-12M32 32v26" /></>,
  fist: <><path d="M16 30v-8a4 4 0 0 1 8 0v-4a4 4 0 0 1 8 0v2a4 4 0 0 1 8 0v4a4 4 0 0 1 8 0v14c0 10-8 18-18 18h-2c-8 0-12-6-12-12z" /><path d="M16 30c4 0 10 2 12 6" /></>,
  coins,
  crown: <><path d="M8 48 4 18l16 12 12-18 12 18 16-12-4 30z" /><path d="M8 56h48" /></>,
  tent: <><path d="M4 54 32 10l28 44z" /><path d="M32 10v44M24 54l8-14 8 14" /></>,
  chain: <><rect x="6" y="20" width="22" height="14" rx="7" /><rect x="22" y="30" width="22" height="14" rx="7" /><rect x="38" y="20" width="20" height="14" rx="7" /></>,
  prayer: <><path d="M32 10c-4 4-6 14-6 22v14l-8 8M32 10c4 4 6 14 6 22v14l8 8" /><path d="M32 10v36" /><path d="M14 18l4 4M50 18l-4 4M32 2v4" /></>,
  anchor: <><circle cx="32" cy="12" r="5" /><path d="M32 17v39M22 26h20" /><path d="M10 38c0 10 10 18 22 18s22-8 22-18M10 38l-4 4M10 38l4 4M54 38l-4 4M54 38l4 4" /></>,
  book: <>{book}<path d="M14 22h10M14 30h10M40 22h10M40 30h10" /></>,
  spyglass: <><path d="M8 42 46 14l6 8-38 28z" /><path d="M16 36l6 8M30 26l6 8" /><path d="M22 48l-6 10M28 44l6 14" /></>,
  pouch: <><path d="M20 16c-8 8-12 18-12 26 0 10 10 14 24 14s24-4 24-14c0-8-4-18-12-26z" /><path d="M20 16h24M24 10l8 6 8-6" /></>,
  apple: <><path d="M32 22c-10-6-22 0-22 14s10 22 16 22c3 0 4-2 6-2s3 2 6 2c6 0 16-8 16-22s-12-20-22-14z" /><path d="M32 22c0-6 2-10 6-14" /><path d="M32 18c-4-6-10-6-12-4 2 4 8 6 12 4z" /></>,
  gear: <><circle cx="32" cy="32" r="10" /><path d="M32 6v8M32 50v8M6 32h8M50 32h8M13.6 13.6l5.6 5.6M44.8 44.8l5.6 5.6M50.4 13.6l-5.6 5.6M19.2 44.8l-5.6 5.6" /><circle cx="32" cy="32" r="18" /></>,
  // Classes
  sword: <><path d="M32 4v38M26 10l6-6 6 6" /><path d="M20 42h24M32 42v10" /><circle cx="32" cy="56" r="4" /></>,
  dagger: <><path d="M40 6 26 38l6 4L44 8z" /><path d="M18 36l18 10M27 41l-9 15" /><circle cx="17" cy="57" r="3" /></>,
  wizardHat: <><path d="M32 4 16 46h32z" /><path d="M10 46c8 6 36 6 44 0" /><path d="M30 20l2-4 2 4 4 2-4 2-2 4-2-4-4-2z" /><path d="M28 34h8" /></>,
  lute: <><circle cx="24" cy="42" r="14" /><circle cx="24" cy="42" r="4" /><path d="M33 33 54 12M50 8l8 8M20 46l8-8" /></>,
  oak: <><path d="M32 58V34" /><path d="M32 34c-14 0-22-8-20-18 2-8 10-10 14-6 2-6 10-6 12 0 4-4 12-2 14 6 2 10-6 18-20 18z" /><path d="M26 58h12" /></>,
  cauldron: <><path d="M10 26h44v8c0 12-10 20-22 20S10 46 10 34z" /><path d="M6 26h52M16 54l-4 6M48 54l4 6" /><circle cx="26" cy="16" r="4" /><circle cx="38" cy="12" r="3" /><circle cx="33" cy="20" r="2" /></>,
  // Subclass themes
  lightning: <path d="M36 4 14 36h14l-6 24 26-34H34z" />,
  portal: <><ellipse cx="32" cy="32" rx="16" ry="24" /><ellipse cx="32" cy="32" rx="8" ry="14" /><path d="M8 58h48" /></>,
  staff: <><path d="M22 60 40 18" /><circle cx="43" cy="12" r="7" /><path d="M36 6l-4-3M50 6l4-3M43 2V0" /></>,
  subclass: <><path d="M32 6v20M32 26 14 44M32 26l18 18" /><circle cx="32" cy="6" r="3" /><circle cx="14" cy="48" r="5" /><circle cx="50" cy="48" r="5" /><circle cx="32" cy="26" r="4" /></>,
  spells: <><path d="M14 50 40 24" /><path d="M40 24l6-6M44 14l2-6M50 20l6-2M48 10l4-4" /><circle cx="44" cy="20" r="3" /><path d="M10 54l4-4" /></>,
  cog: <><circle cx="32" cy="32" r="8" /><path d="M28 6h8l1.5 7a19 19 0 0 1 5.5 3.2l6.8-2.3 4 6.9-5.4 4.8a19 19 0 0 1 0 6.4l5.4 4.8-4 6.9-6.8-2.3a19 19 0 0 1-5.5 3.2L36 58h-8l-1.5-7a19 19 0 0 1-5.5-3.2l-6.8 2.3-4-6.9 5.4-4.8a19 19 0 0 1 0-6.4l-5.4-4.8 4-6.9 6.8 2.3a19 19 0 0 1 5.5-3.2z" /></>,
  // Player Core 2 ancestries and classes (original line art)
  catfolk: <><path d="M14 10l8 14M50 10l-8 14" /><path d="M14 10c-2 14 0 28 6 36 4 6 8 10 12 10s8-4 12-10c6-8 8-22 6-36" /><circle cx="24" cy="32" r="3" /><circle cx="40" cy="32" r="3" /><path d="M32 40v4M26 46l6-2 6 2M8 40l12 2M8 46l12-2M56 40l-12 2M56 46l-12-2" /></>,
  hobgoblin: <><path d="M6 20l14 8M58 20l-14 8" /><path d="M20 16h24l4 20c0 12-8 20-16 20s-16-8-16-20z" /><path d="M24 32h6M34 32h6M26 46h12" /><path d="M20 16l12-8 12 8" /></>,
  kholo: <><path d="M14 12l6 12M50 12l-6 12" /><path d="M20 24c-6 8-6 20 0 26l12 8 12-8c6-6 6-18 0-26z" /><circle cx="26" cy="34" r="2.5" /><circle cx="38" cy="34" r="2.5" /><path d="M24 46l8 4 8-4M28 46v3M36 46v3" /><path d="M22 18c4-2 16-2 20 0" /></>,
  kobold: <><path d="M10 34c0-12 10-22 24-22 8 0 16 4 20 12l-10 6 10 4c-4 10-12 14-20 14-14 0-24-6-24-14z" /><circle cx="30" cy="26" r="3" /><path d="M20 14l-6-8M28 12l-2-8" /></>,
  lizardfolk: <><path d="M8 30c4-10 16-16 30-14 10 2 18 8 18 14s-8 10-18 10H22" /><circle cx="40" cy="24" r="3" /><path d="M22 40c-6 4-10 10-10 16M30 40l-4 10M50 34l-12 2" /></>,
  ratfolk: <><circle cx="16" cy="18" r="8" /><circle cx="48" cy="18" r="8" /><path d="M20 26c-4 10 0 22 12 30 12-8 16-20 12-30-6-4-18-4-24 0z" /><circle cx="27" cy="34" r="2.5" /><circle cx="37" cy="34" r="2.5" /><path d="M32 52v-4M18 46l10-2M46 46l-10-2" /></>,
  tengu: <><path d="M14 22c4-10 14-14 22-12 8 2 12 8 12 14l10 8-12 2c-2 10-10 18-20 18S12 46 12 36c0-6 0-10 2-14z" /><circle cx="34" cy="24" r="3" /><path d="M14 22c6 2 10 0 14-6" /></>,
  tripkee: <><circle cx="20" cy="18" r="7" /><circle cx="44" cy="18" r="7" /><path d="M10 34c0-8 8-12 22-12s22 4 22 12c0 12-10 20-22 20S10 46 10 34z" /><path d="M20 38c6 4 18 4 24 0" /><circle cx="20" cy="18" r="2" /><circle cx="44" cy="18" r="2" /></>,
  flask: <><path d="M26 6h12M28 6v16L12 50c-2 4 0 8 4 8h32c4 0 6-4 4-8L36 22V6" /><path d="M18 40h28" /><circle cx="28" cy="48" r="2" /><circle cx="38" cy="46" r="3" /></>,
  axe: <><path d="M36 6 18 58" /><path d="M32 14c10-6 22-4 26 4-6 2-10 8-12 16-8-4-14-10-14-20z" /></>,
  sunShield: <><path d="M32 6 54 14v18c0 14-10 22-22 26C20 54 10 46 10 32V14z" /><circle cx="32" cy="30" r="7" /><path d="M32 16v5M32 39v5M18 30h5M41 30h5" /></>,
  monocle: <><circle cx="26" cy="28" r="14" /><circle cx="26" cy="28" r="9" /><path d="M36 38l18 18M40 14c4 2 6 6 6 10" /></>,
  palm: <><path d="M20 58V32l-4-12a4 4 0 0 1 8-2l4 10V10a4 4 0 0 1 8 0v18-14a4 4 0 0 1 8 0v16-10a4 4 0 0 1 8 0v20c0 12-8 20-18 20z" /></>,
  eyeFlame: <><path d="M6 34c8-10 16-14 26-14s18 4 26 14c-8 10-16 14-26 14S14 44 6 34z" /><circle cx="32" cy="34" r="7" /><path d="M32 4c4 6 6 10 0 14-6-4-4-8 0-14z" /></>,
  dragonClaw: <><path d="M14 58c0-14 6-24 18-30" /><path d="M32 28c-2-8 0-16 6-22 0 8 2 12 6 16-2-6 0-12 6-14-2 8 0 14 4 18-6 4-14 4-22 2z" /><path d="M24 40l-10-4M28 34l-8-10" /></>,
  rapier: <><path d="M8 56 46 18" /><path d="M42 14l8 8" /><path d="M46 18c4-2 8 0 10 4M50 22l6-6M52 12l4-4" /><circle cx="54" cy="10" r="2" /></>,
  // Game systems: a twenty-sided die.
  // Starfinder ancestries, classes and emblem (original drawings)
  android: <><rect x="20" y="12" width="24" height="28" rx="6" /><path d={shoulders} /><path d="M26 24h4M34 24h4M26 32h12M32 12V6M28 6h8" /></>,
  barathu: <><ellipse cx="32" cy="24" rx="18" ry="14" /><path d="M20 36c-2 8 2 14-2 22M28 38c0 8-2 12 0 20M36 38c0 8 2 12 0 20M44 36c2 8-2 14 2 22" /><circle cx="26" cy="22" r="2" /><circle cx="38" cy="22" r="2" /></>,
  kasatha: <><path d={head} /><path d={shoulders} /><path d="M14 40l-8-10M50 40l8-10M16 48l-10-4M48 48l10-4" /><path d="M24 34h16" /></>,
  lashunta: <><path d={head} /><path d={shoulders} /><path d="M26 15c-2-5-6-8-10-9M38 15c2-5 6-8 10-9" /><circle cx="16" cy="6" r="2" /><circle cx="48" cy="6" r="2" /></>,
  pahtra: <><path d={head} /><path d={shoulders} /><path d="M20 22 16 8l10 8M44 22l4-14-10 8" /><path d="M24 34l-10-2M24 37l-10 2M40 34l10-2M40 37l10 2" /></>,
  shirren: <><ellipse cx="32" cy="28" rx="11" ry="14" /><path d={shoulders} /><path d="M27 15c-3-6-8-9-12-9M37 15c3-6 8-9 12-9" /><path d="M24 26l6 2M40 26l-6 2M28 38h8" /></>,
  skittermander: <><circle cx="32" cy="28" r="12" /><path d="M20 26l-10-8M44 26l10-8M20 32H6M44 32h14M20 38l-10 8M44 38l10 8" /><path d="M24 54c2-6 14-6 16 0" /><circle cx="27" cy="26" r="2" /><circle cx="37" cy="26" r="2" /></>,
  vesk: <><path d="M20 20c4-8 20-8 24 0l4 10c0 10-8 16-16 16s-16-6-16-16z" /><path d={shoulders} /><path d="M22 14l-4-8M42 14l4-8M32 12V5" /><path d="M24 34l4 2 4-2 4 2 4-2" /></>,
  ysoki: <><circle cx="32" cy="34" r="11" /><path d="M12 60c2-7 9-11 20-11s18 4 20 11" /><circle cx="18" cy="18" r="8" /><circle cx="46" cy="18" r="8" /><path d="M30 40h4M32 40v3" /></>,
  borai: <><path d={head} /><path d={shoulders} /><path d="M25 26l4 4M29 26l-4 4M35 26l4 4M39 26l-4 4M26 38h12M28 38v-3M32 38v-3M36 38v-3" /></>,
  prismeni: <path d="M32 4 50 24 32 60 14 24zM14 24h36M32 4v56M23 14l9 10 9-10" />,
  envoy: <><path d="M8 26 40 14v36L8 38z" /><path d="M40 22h8a6 6 0 0 1 0 12h-8M14 38l4 16h8l-2-14" /></>,
  mystic: <><circle cx="32" cy="32" r="8" /><circle cx="32" cy="32" r="18" /><path d="M32 4v8M32 52v8M4 32h8M52 32h8M12 12l6 6M46 46l6 6M52 12l-6 6M12 52l6-6" /></>,
  operative: <><path d="M8 26h34l6-6h8v10l-8 4v6H30l-4 12H16l4-12H8z" /><path d="M34 34l-2 6" /></>,
  solarian: <><circle cx="32" cy="32" r="10" /><path d="M32 4v12M32 48v12M4 32h12M48 32h12M12 12l8 8M44 44l8 8M52 12l-8 8M12 52l8-8" /></>,
  soldier: <><path d="M14 22h30l4 4h10v8H48l-4 4H26l-4 14h-8l2-14h-4z" /><path d="M20 22V14h12v8M30 30h12" /></>,
  witchwarper: <><path d="M32 8c13 0 22 10 22 22S44 52 32 52 12 42 12 30" /><path d="M32 18c7 0 12 5 12 12s-5 12-12 12-12-5-12-12" /><circle cx="32" cy="30" r="3" /><path d="M12 30l-4-6M12 30l6-4" /></>,
  planet: <><circle cx="32" cy="32" r="14" /><path d="M8 40c-6 6 4 8 24 2s30-14 24-20c-2-2-6-2-10-1" /></>,
  rocket: <><path d="M32 6c10 8 12 20 8 34H24c-4-14-2-26 8-34z" /><circle cx="32" cy="22" r="4" /><path d="M24 40l-8 8 2 8 8-6M40 40l8 8-2 8-8-6M28 46l4 12 4-12" /></>,
  chip: <><rect x="18" y="18" width="28" height="28" rx="3" /><rect x="26" y="26" width="12" height="12" /><path d="M24 18v-8M32 18v-8M40 18v-8M24 46v8M32 46v8M40 46v8M18 24h-8M18 32h-8M18 40h-8M46 24h8M46 32h8M46 40h8" /></>,
  emblemSf2e: <><circle cx="32" cy="32" r="26" /><path d="M32 10l5 15h16l-13 9 5 16-13-10-13 10 5-16-13-9h16z" /></>,
  emblemPf2e: <><path d="M32 4 56 18v28L32 60 8 46V18z" /><path d="M32 16l16 26H16z" /><path d="M32 4v12M56 18l-8 24M8 18l8 24M48 42l8 4M16 42l-8 4M32 60l-16-18M32 60l16-18M8 18l24-2M56 18l-24-2" /></>,
  // Interface
  portrait: <><circle cx="32" cy="24" r="11" /><path d="M10 60c2-12 11-18 22-18s20 6 22 18" /></>,
  shieldAc: <path d={shield} />,
  hp: <path d="M32 54C14 40 6 30 6 20a12 12 0 0 1 26-6 12 12 0 0 1 26 6c0 10-8 20-26 34z" />,
  speed: <><path d="M20 8v30c0 6 4 10 10 10h20c4 0 6-2 6-6s-4-6-8-6l-14-2V8z" /><path d="M8 54h48M6 22h8M4 32h10" /></>,
  size: <path d="M10 54 54 10M10 54v-14M10 54h14M54 10v14M54 10H40" />,
  language: <><path d="M8 12h40v28H28l-10 10V40H8z" /><path d="M16 22h24M16 30h16" /></>,
  skill: <path d="M14 50 50 14M42 14h8v8M10 46l8 8M22 30l12 12" />,
  boosts: <path d="M32 8 52 30H40v24H24V30H12z" />,
  sheet: <><path d="M14 6h28l10 10v42H14z" /><path d="M42 6v10h10M22 26h22M22 36h22M22 46h14" /></>,
  crossedSwords: <><path d="M10 10l36 36M54 10 18 46" /><path d="M40 50l10-10M14 40l10 10M46 46l8 8M18 46l-8 8" /></>,
  campfire: <><path d="M32 8c3 8 10 10 10 20a10 10 0 0 1-20 0c0-6 4-8 4-12 3 3 3 6 3 6s3-6 3-14z" /><path d="M10 56l44-12M54 56 10 44" /></>,
  speech: <><path d="M6 10h36v24H22l-8 8v-8H6z" /><path d="M46 22h12v22h-6v8l-8-8H28v-6" /></>,
};

const ICON_FOR: Record<string, string> = {
  // heritages
  'skilled-human': 'star', 'versatile-human': 'compass',
  'ancient-elf': 'hourglass', 'arctic-elf': 'snowflake', 'cavern-elf': 'eyeDark', 'seer-elf': 'seer', 'whisper-elf': 'ear', 'woodland-elf': 'woodland',
  'ancient-blooded-dwarf': 'ancientRune', 'death-warden-dwarf': 'skull', 'forge-dwarf': 'flame', 'rock-dwarf': 'rock', 'strong-blooded-dwarf': 'drop',
  'chameleon-gnome': 'palette', 'fey-touched-gnome': 'sparkle', 'sensate-gnome': 'scent', 'umbral-gnome': 'eyeDark', 'wellspring-gnome': 'spring',
  'charhide-goblin': 'flame', 'irongut-goblin': 'drumstick', 'razortooth-goblin': 'jaw', 'snow-goblin': 'snowflake', 'unbreakable-goblin': 'bone',
  'gutsy-halfling': 'heartShield', 'hillock-halfling': 'hillock', 'jinxed-halfling': 'brokenClover', 'nomadic-halfling': 'compass', 'twilight-halfling': 'moon', 'wildwood-halfling': 'trees',
  'cactus-leshy': 'cactus', 'fruit-leshy': 'fruit', 'fungus-leshy': 'mushroom', 'gourd-leshy': 'gourd', 'leaf-leshy': 'fallingLeaf', 'lotus-leshy': 'lotus', 'root-leshy': 'roots', 'seaweed-leshy': 'wave', 'vine-leshy': 'vine',
  'badlands-orc': 'sun', 'battle-ready-orc': 'shield', 'deep-orc': 'pick', 'grave-orc': 'skull', 'hold-scarred-orc': 'claws', 'rainfall-orc': 'rain', 'winter-orc': 'snowflake',
  aiuvarin: 'elf', dromaar: 'tusk', changeling: 'twoEyes', nephilim: 'halo',
  // backgrounds
  acolyte: 'candle', acrobat: 'hoop', 'animal-whisperer': 'paw', artisan: 'hammer', artist: 'brush', bandit: 'bandana', barkeep: 'mug', barrister: 'scales',
  'bounty-hunter': 'target', charlatan: 'mask', cook: 'pot', criminal: 'key', cultist: 'eyeTriangle', detective: 'magnifier', emissary: 'scroll', entertainer: 'masks',
  farmhand: 'wheat', 'field-medic': 'medic', 'fortune-teller': 'crystalBall', gambler: 'dice', gladiator: 'helmet', guard: 'spear', herbalist: 'mortar', hermit: 'lantern',
  hunter: 'bow', laborer: 'crate', 'martial-disciple': 'fist', merchant: 'coins', miner: 'pick', noble: 'crown', nomad: 'tent', prisoner: 'chain',
  'raised-by-belief': 'prayer', sailor: 'anchor', scholar: 'book', scout: 'spyglass', 'street-urchin': 'pouch', teacher: 'apple', tinker: 'gear', warrior: 'shield',
  // classes
  alchemist: 'flask', barbarian: 'axe', champion: 'sunShield', investigator: 'monocle', monk: 'palm', oracle: 'eyeFlame', sorcerer: 'dragonClaw', swashbuckler: 'rapier',
  // Player Core 2 heritages and backgrounds
  dhampir: 'jaw', dragonblood: 'claws', duskwalker: 'skull',
  astrologer: 'moon', barber: 'medic', bookkeeper: 'scroll', courier: 'pouch', driver: 'speed', insurgent: 'flame', outrider: 'compass', pilgrim: 'prayer',
  refugee: 'tent', 'root-worker': 'roots', saboteur: 'gear', scavenger: 'crate', servant: 'mug', squire: 'helmet', 'tax-collector': 'coins', ward: 'crown',
  bard: 'lute', cleric: 'sun', druid: 'oak', fighter: 'sword', ranger: 'bow', rogue: 'dagger', witch: 'cauldron', wizard: 'wizardHat',
  // Starfinder heritages, backgrounds and classes without a glyph of their own (ancestry ones use the ancestry's)
  'sf-sand-roamer': 'sun', 'sf-tempering': 'compass', 'sf-kasath-survivalist': 'kasatha', 'sf-skitter-raised': 'skittermander',
  'sf-artist': 'brush', 'sf-athlete': 'hoop', 'sf-bounty-hunter': 'target', 'sf-brutaris-player': 'fist', 'sf-city-slicker': 'coins', 'sf-cleaner': 'mask',
  'sf-comedian': 'masks', 'sf-cook': 'pot', 'sf-corporate-agent': 'scroll', 'sf-cyberborn': 'chip', 'sf-detective': 'magnifier', 'sf-diplomat': 'speech',
  'sf-doctor': 'medic', 'sf-dream-prophet': 'crystalBall', 'sf-electrician': 'lightning', 'sf-emissary': 'planet', 'sf-gambler': 'dice', 'sf-gene-splicer': 'drop',
  'sf-grifter': 'mask', 'sf-hacker': 'chip', 'sf-icon': 'star', 'sf-laborer': 'crate', 'sf-miner': 'pick', 'sf-outlaw': 'bandana', 'sf-prisoner': 'chain',
  'sf-recluse': 'lantern', 'sf-scientist': 'flask', 'sf-smuggler': 'pouch', 'sf-socialite': 'crown', 'sf-space-pirate': 'anchor', 'sf-spacefarer': 'rocket',
  'sf-disciple': 'halo', 'sf-raised-by-belief': 'prayer', 'sf-timelost': 'hourglass',
  'sf-street-rat': 'pouch', 'sf-teacher': 'apple', 'sf-tech-support': 'gear', 'sf-trooper': 'helmet', 'sf-vidgamer': 'dice',
  // interface
  senses: 'eye', 'shield-ac': 'shieldAc', feat: 'star', combat: 'crossedSwords', exploring: 'campfire', social: 'speech',
};

for (const o of allSubclassOptions()) ICON_FOR[o.id] = o.icon;

/** Heritages without their own glyph use their ancestry's ("deep-rat" uses ratfolk). */
const glyph = (name: string) => GLYPHS[ICON_FOR[name] ?? name] ?? GLYPHS[{ rat: 'ratfolk' }[name.split('-').pop()!] ?? name.split('-').pop()!];
export const hasIcon = (name: string) => Boolean(glyph(name));

/** Icons that are full-color pictures (Will's own art) instead of line drawings, by option id. */
const PICTURES: Record<string, string> = { goblin: goblinGif };

export function Icon({ name, size = 48 }: { name: string; size?: number }) {
  const picture = Object.hasOwn(PICTURES, name) ? PICTURES[name] : undefined;
  // Drawn a little larger than line icons, which fill their box edge to edge.
  if (picture) return <img className="picture-icon" src={picture} width={Math.round(size * 1.15)} height={Math.round(size * 1.15)} alt="" />;
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2.4}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {glyph(name) ?? <circle cx="32" cy="32" r="20" />}
    </svg>
  );
}
