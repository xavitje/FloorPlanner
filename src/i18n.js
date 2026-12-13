import { S } from './settings.js';
import { EN } from './lang-en.js';

// Dutch text is the key; English comes from the EN table. {name} placeholders are filled from vars.
export function t(s, vars) {
  let out = S.lang === 'en' ? (EN[s] ?? s) : s;
  if (vars) for (const [k, v] of Object.entries(vars)) out = out.replaceAll('{' + k + '}', v);
  return out;
}
export const locale = () => (S.lang === 'en' ? 'en-GB' : 'nl-NL');
