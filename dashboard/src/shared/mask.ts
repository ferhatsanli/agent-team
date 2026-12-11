// Secret mask: the last step before any text taken from a tool input or an
// agent note leaves the transcript adapter (log lines, agent names, bubbles).
//
// Deterministic and conservative: anything that looks like a credential is
// replaced with "***". It never tries to keep a secret "partly" visible.

const STARS = '***';

const RULES: [RegExp, string][] = [
  // Authorization: <scheme> <value>   (header in curl, HTTP, config)
  [/(authorization["']?\s*[:=]\s*)(?:(?:bearer|basic|token|digest)\s+)?[^\s"',;]+/gi, `$1${STARS}`],
  // Bearer <value> anywhere else
  [/(\bbearer\s+)(?!\*\*\*)[^\s"',;]+/gi, `$1${STARS}`],
  // KEY=value, "api_key": "value", --auth-token=value, cookie: value ...
  [
    /([A-Za-z0-9_.-]*(?:token|secret|passw(?:or)?d|key|auth|cookie)[A-Za-z0-9_.-]*["']?\s*[=:]\s*)("[^"]*"|'[^']*'|[^\s"'&;,]+)/gi,
    `$1${STARS}`,
  ],
  // Well-known key prefixes.
  [/(?<![A-Za-z0-9_-])(?:sk-|ghp_|gho_|ghs_|github_pat_|xox|AIza|AKIA)[A-Za-z0-9_\-]*/g, STARS],
];

/** A run of 32+ token characters. One starting with "/" is a path and is checked per segment. */
const LONG_RUN = /[A-Za-z0-9_\-+/=]{32,}/g;
const LONG_SEGMENT = /[A-Za-z0-9_\-+=]{32,}/g;

/** Replace every secret-looking part of `text` with "***". Pure. */
export function maskSecrets(text: string): string {
  let out = text;
  for (const [re, to] of RULES) out = out.replace(re, to);
  // Paths (~/a/b, /etc/x, ./gradlew) are long runs of the same characters as
  // base64 tokens; a run that starts with "/" is read as a path and only its
  // long segments are masked, so file names stay readable.
  return out.replace(LONG_RUN, (run) => (run.startsWith('/') ? run.replace(LONG_SEGMENT, STARS) : STARS));
}
