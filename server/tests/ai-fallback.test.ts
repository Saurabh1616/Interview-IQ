import { afterEach, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { AIError, generateStructured, setProviders } from '../src/services/ai/index.js';
import type { AIProvider } from '../src/services/ai/types.js';

const schema = z.object({ from: z.string() });
const prompt = { name: 'test', system: '', user: '', maxTokens: 10 };
const ask = async () => (await generateStructured(prompt, schema)).data.from;
const model = (name: string, generate: () => Promise<string>) => ({ id: 'gemini', model: name, generate: vi.fn(generate) }) satisfies AIProvider;
const answers = (name: string) => () => Promise.resolve(JSON.stringify({ from: name }));

afterEach(() => vi.useRealTimers());

it('tries a failing model last for a while, then gives it another chance', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  let healthy = false;
  const main = model('main', () => (healthy ? answers('main')() : Promise.reject(new AIError('provider', 'down'))));
  const backup = model('backup', answers('backup'));
  setProviders([main, backup]);

  expect(await ask()).toBe('backup');
  expect(await ask()).toBe('backup');
  expect(main.generate).toHaveBeenCalledTimes(1);

  healthy = true;
  vi.setSystemTime(Date.now() + 11 * 60_000);
  expect(await ask()).toBe('main');
});

it('still uses a cooling model when the others fail', async () => {
  let mainUp = false;
  let backupUp = true;
  const down = () => Promise.reject(new AIError('timeout', 'slow'));
  setProviders([
    model('main', () => (mainUp ? answers('main')() : down())),
    model('backup', () => (backupUp ? answers('backup')() : down())),
  ]);
  expect(await ask()).toBe('backup');
  mainUp = true;
  backupUp = false;
  expect(await ask()).toBe('main');
});
