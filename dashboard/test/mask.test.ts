import { describe, expect, it } from 'vitest';
import { maskSecrets } from '../src/shared/mask.js';

describe('maskSecrets', () => {
  it.each([
    ['env assignment', 'API_TOKEN=abc123 npm run deploy', 'API_TOKEN=*** npm run deploy'],
    ['secret', 'export CLIENT_SECRET="s3cr3t value"', 'export CLIENT_SECRET=***'],
    ['password colon', 'password: hunter2', 'password: ***'],
    ['passwd', 'mysql --passwd=hunter2 db', 'mysql --passwd=*** db'],
    ['key, any case', 'curl -d apiKey=xyz42 host', 'curl -d apiKey=*** host'],
    ['json key', '{"api_key": "xyz42"}', '{"api_key": ***}'],
    ['auth', 'git config http.auth=foo', 'git config http.auth=***'],
    ['cookie', 'curl -H "Cookie: sid=abc" host', 'curl -H "Cookie: ***" host'],
    ['authorization header', 'curl -H "Authorization: Bearer abc.def" https://x', 'curl -H "Authorization: ***" https://x'],
    ['bearer alone', 'use Bearer abc.def now', 'use Bearer *** now'],
    ['sk-', 'OPENAI sk-proj-abc123 run', 'OPENAI *** run'],
    ['ghp_', 'git clone https://ghp_abcDEF123@github.com/x', 'git clone https://***@github.com/x'],
    ['gho_', 'token gho_abc', 'token ***'],
    ['ghs_', 'ghs_abc123 used', '*** used'],
    ['github_pat_', 'github_pat_11ABC_def', '***'],
    ['xox', 'slack xoxb-123-456-abc', 'slack ***'],
    ['AIza', 'maps AIzaSyA1b2C3 key', 'maps *** key'],
    ['AKIA', 'aws AKIAIOSFODNN7EXAMPLE x', 'aws *** x'],
    ['long run', 'echo Zm9vYmFyYmF6cXV4cXV1eGZvb2JhcmJhego= done', 'echo *** done'],
    ['commit sha', 'git show 9a73c8a1b2c3d4e5f60718293a4b5c6d7e8f9012', 'git show ***'],
    ['aws secret with slashes', 'x wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY y', 'x *** y'],
  ])('%s', (_name, input, out) => expect(maskSecrets(input)).toBe(out));

  it.each([
    './gradlew :wear:testDebugUnitTest',
    'git push origin wear-app',
    'npm test',
    'Read ~/Projects/agent-team-dev/dashboard/src/shared/transcript.ts',
    'cd /Users/someone/Projects/agent-team-dev/dashboard && npm run typecheck',
    'Fixing the crash on the settings screen.',
  ])('leaves ordinary text alone: %s', (input) => expect(maskSecrets(input)).toBe(input));

  it('masks a long token segment inside a path', () => {
    expect(maskSecrets('/tmp/Zm9vYmFyYmF6cXV4cXV1eGZvb2JhcmJhego/x')).toBe('/tmp/***/x');
  });
});
