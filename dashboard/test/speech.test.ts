import { describe, expect, it } from 'vitest';
import { MAX_SPEECH, toSpeech, truncate } from '../src/shared/speech.js';

describe('toSpeech: progress notes pass', () => {
  it.each([
    ['Reading the task and the plan steps.', 'Reading the task and the plan steps.'],
    ['Now running the build and the unit tests.', 'Now running the build and the unit tests.'],
    ['Görevi inceliyorum.', 'Görevi inceliyorum.'],
    ['Değişiklik tamamlandı; test için gönderiyorum.', 'Değişiklik tamamlandı; test için gönderiyorum.'],
    ['**All checks pass.** Writing the report.', 'All checks pass. Writing the report.'],
    ['- Fixing the login screen crash', 'Fixing the login screen crash'],
  ])('%s', (input, out) => expect(toSpeech(input)).toBe(out));

  it('keeps only the first line of a short note', () => {
    expect(toSpeech('Build is green.\nMoving on to the tests.')).toBe('Build is green.');
  });

  it('takes the first passing line of a longer text, any number of lines', () => {
    expect(toSpeech('Done.\nBuild: ok\nTests: ok\nLint: ok')).toBe('Build: ok');
    expect(toSpeech('`x`\n/etc/hosts\nsk-abcdef123456 here\nOne\nAll checks are green now.\nSecond plain line here.')).toBe('All checks are green now.');
    expect(toSpeech('All good.\nThe secret is in the vault')).toBe('All good.');
    expect(toSpeech('Line one is fine.\n'.repeat(12))).toBe('Line one is fine.');
  });

  it('rejects a longer text when no line passes', () => {
    expect(toSpeech('Done.\nThe token is here\n`npm test`\nOk')).toBeNull();
  });

  it('truncates long notes at a word boundary', () => {
    const long = 'Looking through the settings screen to understand how the toggles are wired together before changing anything else today';
    const out = toSpeech(long)!;
    expect(out.length).toBeLessThanOrEqual(MAX_SPEECH);
    expect(out.endsWith('…')).toBe(true);
    expect(long.startsWith(out.slice(0, -1))).toBe(true);
  });
});

describe('toSpeech: technical or sensitive text never passes', () => {
  it.each([
    ['inline code', 'Running `npm test` now.'],
    ['code fence', '```kotlin\nfun main() {}\n```'],
    ['unix path', 'Editing /Users/someone/project/app now'],
    ['relative path', 'Looking at src/main/App now'],
    ['home path', 'Reading ~/.claude settings here'],
    ['file name', 'Updated LoginScreen.kt for the fix'],
    ['report path', 'Report written to .ai/reports/0003-developer-1.md, PASS'],
    ['url', 'See https://example.com for details'],
    ['email', 'Mail someone@example.com about it'],
    ['assignment', 'Set API_URL=prod for the build'],
    ['password word', 'The password is hunter two here'],
    ['token word', 'Your token expired, please log in'],
    ['key prefix', 'Use sk-abcdef123456 for this'],
    ['github token', 'Pushed with ghp_abcdefghijklmnop now'],
    ['aws key', 'Found AKIAIOSFODNN7EXAMPLE in config'],
    ['long token', 'Value is Zm9vYmFyYmF6cXV4cXV1eGZvb2Jhcg in it'],
    ['commit hash', 'Pushed commit 9a73c8a to the branch'],
    ['exception', 'Got a NullPointerException in the adapter'],
    ['error type', 'TypeError thrown while loading'],
    ['stack frame', 'at com.example.Foo(Foo.java:12) crashed'],
    ['traceback', 'Traceback (most recent call last) here'],
    ['diff', '+ added a line to the file'],
    ['shell prompt', '$ ls -la in the folder'],
    ['command', 'Running git push on the branch'],
    ['json', '{"type":"tool_use"}'],
    ['markup', '<task-notification> done'],
    ['shell pipe', 'cat things | grep stuff now'],
    ['mostly digits', '12 34 56 78 90 12 34'],
    ['single word', 'Done'],
  ])('%s', (_name, input) => expect(toSpeech(input)).toBeNull());

  it('rejects non-strings and blanks', () => {
    expect(toSpeech(undefined)).toBeNull();
    expect(toSpeech(42)).toBeNull();
    expect(toSpeech('   \n  ')).toBeNull();
  });
});

describe('truncate', () => {
  it('leaves short text alone', () => expect(truncate('Hello there', 20)).toBe('Hello there'));
  it('never exceeds the limit', () => {
    for (let n = 10; n < 60; n++) expect(truncate('word '.repeat(40), n).length).toBeLessThanOrEqual(n);
  });
});
