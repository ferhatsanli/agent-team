// Speech bubbles: which existing agent text may appear on screen.
//
// Input is the text of an assistant `text` block that an agent already wrote
// (a short progress note such as "Running the tests now."). The rules are
// deterministic and strict: anything that looks technical or sensitive is
// dropped, never rewritten. There is no model call here and no translation.
//
// A rejected text returns null, and the dashboard shows no bubble for it.
// Loosening these rules to get more bubbles is a privacy decision, not a tweak.

/** Longest bubble, in characters, after truncation (the "…" included). */
export const MAX_SPEECH = 90;
/** Text with more lines than this is a report or summary, not a progress note. */
const MAX_LINES = 3;

/** Each pattern marks text that must not reach a bubble. */
const REJECT: RegExp[] = [
  /`/, // inline code or a code fence
  /[{}[\]<>|\\$]/, // code, JSON, markup, shell, Windows paths, variables
  /(^|\s)[~.]?\/\S/, // a path: /etc, ./x, ~/x
  /\w\/\w/, // a path or ratio-like token: src/app, a/b
  /\b[\w-]+\.(?:[a-z]{1,4}x?|json|yaml|toml|gradle|swift|kotlin)\b/i, // a file name: App.kt, x.json
  /:\/\/|\bwww\./i, // a URL
  /@\w/, // an e-mail address or a handle
  /=/, // KEY=value, assignments, comparisons
  /\b(?:password|passwd|secret|token|api[ _-]?key|bearer|credential|private key|ssh-|BEGIN [A-Z ]+KEY)/i,
  /\b(?:sk|pk|ghp|gho|ghs|xox[abp]|AKIA)[-_]?[A-Za-z0-9]{6,}/, // well-known key prefixes
  /\b[A-Za-z0-9_+/-]{24,}\b/, // any long token-like run
  /\b[0-9a-f]{7,}\b/i, // hashes and hex ids
  /\b\w*(?:Error|Exception)\b|Traceback|\bat \w[\w.$]*\(/, // errors and stack frames
  /^\s*(?:\+{1,3}\s|-{2,3}\s|@@|diff |\$ |> |#!)/m, // diff, shell prompt, quote, shebang
  /\b(?:sudo|rm -|git |npm |npx |adb |gradle|curl |chmod )/i, // commands
];

/** Markdown decoration that may be stripped before checking. */
const strip = (s: string) =>
  s
    .replace(/^\s{0,3}(?:#{1,6}\s+|[-*•]\s+|\d+[.)]\s+)/, '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/(^|\s)_(.+?)_(?=\s|$)/g, '$1$2');

/**
 * The bubble text for an agent's own message, or null if it must not be shown.
 * Pure and deterministic: the same input always gives the same output.
 */
export function toSpeech(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  // A leading "- " is read as a list bullet and stripped; "+ ", "--- " and "@@" still mark a diff.
  const lines = raw.split(/\r?\n/).map((l) => strip(l.trim()).trim()).filter(Boolean);
  if (lines.length === 0 || lines.length > MAX_LINES) return null;
  // Every line is checked, even though only the first is shown, so a short
  // note cannot carry a secret on its second line.
  if (lines.some((l) => REJECT.some((re) => re.test(l)))) return null;
  const text = lines[0].replace(/\s+/g, ' ');
  // Must read as words: at least two of them and mostly letters.
  const letters = (text.match(/\p{L}/gu) ?? []).length;
  if (text.split(' ').length < 2 || letters < text.length * 0.6) return null;
  return truncate(text);
}

/** Cut at a word boundary so the result, with its "…", fits MAX_SPEECH. */
export function truncate(text: string, max = MAX_SPEECH): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  return (space > max / 2 ? cut.slice(0, space) : cut).replace(/[\s.,;:!?-]+$/, '') + '…';
}
