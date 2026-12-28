// Remembers the last few answers of a slow question about a character. The question is asked again as soon as
// anything on the character is replaced, so an answer is never out of date after a change.
import type { Choices } from './character';

const KEEP = 8;

const sameFields = (a: object, b: object) => {
  const ka = Object.keys(a), kb = Object.keys(b);
  return ka.length === kb.length && ka.every((k) => (a as Record<string, unknown>)[k] === (b as Record<string, unknown>)[k]);
};

/** The answer is shared between callers: don't change it. */
export function remembered<A extends (string | number | undefined)[], R>(ask: (c: Choices, ...args: A) => R): (c: Choices, ...args: A) => R {
  let kept: { c: Choices; args: A; answer: R }[] = [];
  return (c, ...args) => {
    const hit = kept.find((k) => k.args.length === args.length && k.args.every((x, i) => x === args[i]) && sameFields(k.c, c));
    if (hit) return hit.answer;
    const answer = ask(c, ...args);
    kept = [{ c: { ...c }, args, answer }, ...kept].slice(0, KEEP);
    return answer;
  };
}
