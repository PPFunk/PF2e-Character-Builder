// Tables inside rules text come from Archives of Nethys as one run-on line ("0 14 1 cp 5 cp ..."). This turns the
// ones the app has into a heading and one bullet per row, which also reads well on a phone.

const PRICE = String.raw`(?:[\d,]+ (?:gp|sp|cp|credits?)(?:, \d+ [sc]p)?|—)`;
const row = (label: string, rest: string) => `- **${label}** ${rest}`;

/** Earn Income and Craft: a level, its DC (not in Starfinder's table), then the pay for each proficiency rank. */
function income(body: string): string[] {
  const line = new RegExp(String.raw`(?:^| )(\d+)( \(critical(?: success)?\))? (?:(\d+) |— )?(${PRICE}) (${PRICE}) (${PRICE}) (${PRICE}) (${PRICE})(?= |$)`, 'g');
  const out: string[] = [];
  // "20 (critical success) — —": no DC and nothing for failing. Starfinder leaves the DC column out altogether.
  for (const [, level, crit, dc, failed, ...pay] of body.replace(/\(critical success\) — —/, '(critical success) — — ').replace(/ {2,}/g, ' ').matchAll(line)) {
    const [trained, expert, master, legendary] = pay;
    out.push(row(`Level ${level}${crit ? ', critical success' : ''}`,
      `${dc ? `DC ${dc}. ` : ''}Trained ${trained}, expert ${expert}, master ${master}, legendary ${legendary}.${failed === '—' ? '' : ` Failed: ${failed}.`}`));
  }
  return out;
}

/** Rows that each start with one of these names. */
const named = (names: string[]) => (body: string): string[] => {
  const parts = body.split(new RegExp(`(?:^| )(${names.map((n) => n.replace(/[*]/g, '\\*')).join('|')}) (?=[A-Z])`));
  return parts.slice(1).flatMap((x, i) => (i % 2 ? [] : [row(x, parts[i + 2])]));
};

const each = (re: RegExp, make: (m: RegExpMatchArray) => string) => (body: string) => [...body.matchAll(re)].map(make);

const HEADS: [title: RegExp, heads: RegExp, rows: (body: string) => string[]][] = [
  [/Income Earned/, /^(?:\*\*)?Task Level.*?Legendary(?:\*\*)? /, income],
  [/Learning a Spell/, /^\*\*Spell Rank.*?Typical DC\*\* /, each(/(1st or cantrip|\d+(?:nd|rd|th)) ([\d,]+ gp) (\d+)/g, (m) => row(m[1], `${m[2]}, typically DC ${m[3]}`))],
  [/Treat Wounds/, /^\*\*Proficiency.*?Critical Healing\*\* /, (body) => [
    ...each(/(Trained|Expert|Master|Legendary)\*? (\d+) (\S+) (\S+)/g, (m) => row(m[1], `DC ${m[2]}: heals ${m[3]}, critical ${m[4]}`))(body), 'Rolling against a higher DC is optional.']],
  [/Specialty Crafting/, /^\*\*Specialty.*?Items\*\* /, (body) => {
    const [rows, note] = body.split(' * Requires ');
    return [...named(['Alchemy*', 'Artistry', 'Blacksmithing', 'Bookmaking', 'Glassmaking', 'Leatherworking', 'Pottery', 'Shipbuilding', 'Stonemasonry', 'Tailoring', 'Weaving', 'Woodworking'])(rows), ...(note ? [`* Requires ${note}`] : [])];
  }],
  [/Virtuosic Performer/, /^\*\*Specialty.*?Examples\*\* /, named(['Acting', 'Comedy', 'Dance', 'Keyboards', 'Oratory', 'Percussion', 'Singing', 'Strings', 'Winds'])],
  [/Hold Mark/, /^Hold Mark Emblem Skill Tradition /, each(/(Burning Sun|Death.s Head|Defiled Corpse|Empty Hand) (\w+) (\w+)/g, (m) => row(m[1], `${m[2]}, ${m[3].toLowerCase()} tradition`))],
  [/Creative Splash/, /^\*\*1d4.*?Critical Failure\*\* /, each(/(\d) (White|Red|Yellow|Blue) (.+?)(?= \d (?:White|Red|Yellow|Blue) |$)/g, (m) => {
    // Failure and critical failure name the same condition twice in a row.
    const half = m[3].indexOf(m[3].split(' ')[0], 1);
    return row(`${m[1]}: ${m[2]}`, `Failure: ${m[3].slice(0, half).trim()}. Critical failure: ${m[3].slice(half)}.`);
  })],
  [/Unfathomable Song/, /^\*\*Result.*?Effect\*\* /, each(/(\d) (The target .+?\.)(?= \d The|$)/g, (m) => row(m[1], m[2]))],
  [/^$/, /^\*\*D12\*\* \*\*Damage Type\*\* /, each(/(\d+(?:–\d+)?) ([a-z]+)/g, (m) => row(m[1], m[2]))],
  [/Warp World Effects/, /^D6 Effect /, each(/(\d) \*\*(.+?):\*\* (.+?)(?= \d \*\*|$)/g, (m) => row(`${m[1]}: ${m[2]}`, m[3]))],
];

const DRAGON = /^(\S+(?: \S+)?) (Arcane|Divine|Occult|Primal) (—|\S+) ((?:Cone|Line) of \w+) (Reflex|Fortitude|Will)$/;

/** Rules text with its run-on tables laid out, and headings in bold. */
export function layOutTables(text: string): string {
  if (!/(^|\n)#/.test(text)) return text;
  const lines = text.split('\n');
  const out: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const title = lines[i].match(/^#+ ?(.*)$/)?.[1];
    if (title === undefined) {
      const d = lines[i].match(DRAGON);
      out.push(d ? row(d[1], `${d[2]}. ${d[4]}, ${d[5]} save${d[3] === '—' ? '' : `. ${d[3]} Speed`}`) : lines[i]);
      continue;
    }
    // Barbarian instincts: one cell a line. The same options are offered as choices, so the list isn't repeated.
    if (/Animal Instinct|Dragon Instincts/.test(title)) {
      while (i + 1 < lines.length && !/^(#|\*|Instinct Ability)/.test(lines[i + 1])) i++;
      continue;
    }
    if (title) out.push(`**${title.replace(/^Table [\d–-]+: /, '')}:**`);
    const next = lines[i + 1] ?? '';
    if (/^Dragon Form$/.test(title)) { lines[i + 1] = next.replace(/^(\*\*[^*]+\*\* )+/, ''); continue; }
    const table = HEADS.find(([t, h]) => t.test(title) && h.test(next));
    const rows = table?.[2](next.replace(table[1], '')) ?? [];
    if (rows.length) { out.push(...rows); i++; }
  }
  return out.join('\n');
}
