/* Numeric answers, tidied before they reach the engine.
   arc-core compares text, so against a key of "4.5" it would reject "4.50" and "4.5 V".
   A slot that declares a unit has its answer converted to that unit and written in one
   canonical form. The engine then does the comparison, unmodified. */

const PREFIX = { '': 1, p: 1e-12, n: 1e-9, u: 1e-6, 'µ': 1e-6, 'μ': 1e-6, m: 1e-3, k: 1e3, K: 1e3, M: 1e6 };
const FAMILY = {
  V: /^(?:v|volts?)$/i,
  A: /^(?:a|amps?|amperes?)$/i,
  W: /^(?:w|watts?)$/i,
  'Ω': /^(?:Ω|Ω|ohms?|r)$/i,
  h: /^(?:h|hrs?|hours?)$/i,
  s: /^(?:s|secs?|seconds?)$/i,
  Hz: /^(?:hz|hertz|cycles (?:per|a) second)$/i,
  VA: /^(?:va|volt[- ]?amps?)$/i,
  VAR: /^(?:vars?|volt[- ]?amps?[- ]reactive)$/i,
  '°': /^(?:°|deg|degrees?)$/i,
  '°F': /^(?:(?:°|deg(?:rees?)?)\.?\s*)?f(?:ahr(?:enheit)?)?\.?$/i,
  1: /^(?:1|x|×|times|v\/v|(?:to|:)\s*(?:1|one))$/i,   // a plain number: a gain, a power factor or a gear ratio
  turns: /^turns?$/i,
  '%': /^(?:%|percent)$/i,
  N: /^(?:n|newtons?)$/i,
  lb: /^(?:lbs?|lbf|pounds?)\.?$/i,                 // a force in this course
  'N·m': /^(?:n|newtons?)[\s·⋅.*-]*(?:m|met(?:er|re)s?)$/i,
  'ft·lb': /^(?:(?:ft|foot|feet)[\s·⋅.*-]*(?:lbs?|lbf|pounds?)|(?:lbs?|lbf|pounds?)[\s·⋅.*-]*(?:ft|foot|feet))$/i,
  g: /^(?:gs?|grams?)$/i,
  psi: /^(?:psi|(?:lbs?|pounds) per square inch)$/i,
  Pa: /^(?:pa|pascals?)$/i,
  mm: /^mm(?:et(?:er|re)s?)?$/i,                    // as WORDS leaves "millimeters"
  rpm: /^(?:rpm|rev(?:olution)?s?(?: per |\/)min(?:ute)?)$/i,
  ft: /^(?:ft\.?|foot|feet|['′])$/i,
  in: /^(?:in\.?|inch|inches|["″])$/i,
  'in²': /^(?:in\.?\s*(?:²|\^?2)|sq(?:uare|\.)?\s*in(?:\.|ch|ches)?)$/i,
  'in³': /^(?:in\.?\s*(?:³|\^?3)|cu(?:bic|\.)?\s*in(?:\.|ch|ches)?)$/i,
};
const WORDS = [[/^kilos$/i, 'kg'], [/^ksi$/i, 'kpsi'], [/^milli\s*/i, 'm'], [/^kilo\s*/i, 'k'], [/^mega\s*/i, 'M'], [/^meg\s*(?=o|Ω|Ω|$)/i, 'M'], [/^micro\s*/i, 'u']];

/** arc-core looks for exact keywords. A learner who writes "battery" where the key says
    "supply" is right, so each synonym found adds its keyword to the text being scored. */
export function withSynonyms(text, synonyms = {}) {
  const has = w => new RegExp(`(?<![\\p{L}\\p{N}])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'iu').test(text);
  return [text, ...Object.keys(synonyms).filter(k => synonyms[k].some(has))].join(' ');
}

export const canonical = n => String(Number(Number(n).toPrecision(6)));

/** "mA" -> {scale: 0.001, family: "A"}; null when it is not a unit we know. */
export function parseUnit(text) {
  let t = String(text || '').trim();
  for (const [re, sym] of WORDS) if (re.test(t)) { t = sym + t.replace(re, ''); break; }
  for (const [family, re] of Object.entries(FAMILY)) if (re.test(t)) return { scale: 1, family };
  const p = t[0], rest = t.slice(1).trim();
  if (p in PREFIX) {
    for (const [family, re] of Object.entries(FAMILY)) {
      if (['%', 'h', '°', '°F', '1', 'ft', 'in', 'in²', 'in³', 'lb', 'N·m', 'ft·lb', 'mm', 'rpm', 'turns'].includes(family) || !re.test(rest)) continue;
      // Phone keyboards capitalise. "MA" is milliamps in this course; "M" is mega only for ohms, hertz and pascals, and nobody means a millipascal.
      const sym = p === 'M' && !['Ω', 'Hz', 'Pa'].includes(family) ? 'm' : p === 'm' && family === 'Pa' ? 'M' : p;
      return { scale: PREFIX[sym], family };
    }
    // "4.7k" and "1M" with the ohms left off, as printed on parts and schematics
    if (!rest && /[kKM]/.test(p)) return { scale: PREFIX[p], family: 'Ω' };
  }
  return null;
}

/**
 * Returns {ok, text}. ok is false when the input holds no readable number, so the
 * screen can ask again instead of spending an attempt. A number in the wrong kind of
 * unit (volts for amps) is a real wrong answer and is passed through as typed.
 */
export function tidyNumber(input, unit) {
  const raw = String(input ?? '').trim().replace(/^[-−–]\s*/, '-');      // a typographic minus is a minus
  const m = raw.replace(/^[±+]\s*/, '').match(/^(-?(?:\d{1,3}(?:,\d{3})+|\d+)?(?:\.\d+)?)\s*(.*)$/);
  if (!m || !/\d/.test(m[1])) return { ok: false, text: raw };
  const value = Number(m[1].replace(/,/g, ''));
  const tail = m[2].trim();
  if (!tail) return { ok: true, text: canonical(value) };
  const got = parseUnit(tail), want = parseUnit(unit);
  if (!got) return { ok: false, text: raw };
  if (unit === '1' && got.family === '%') return { ok: true, text: canonical(value / 100) };      // 60% is 0.6
  if (unit === '°F' && got.family === '°') return { ok: true, text: canonical(value) };            // "254 degrees"
  if (!want || got.family !== want.family) return { ok: true, text: raw };
  return { ok: true, text: canonical(value * got.scale / want.scale) };
}
