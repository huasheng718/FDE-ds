import { describe, expect, it } from 'vitest';
import { ensurePromptArg, isOpenCodeConfigured, resolveOpenCodeBinary } from '../src/server/ai/opencodeClient';

describe('OpenCode prompt argument safety', () => {
  it('prefixes prompt text that looks like a CLI flag', () => { expect(ensurePromptArg('-help')).toBe('请回答：-help'); });
  it('leaves ordinary prompt text unchanged', () => { expect(ensurePromptArg('请分析需求')).toBe('请分析需求'); });
  it('exposes configuration status', () => { expect(typeof isOpenCodeConfigured()).toBe('boolean'); });
  it('resolves executable paths and rejects missing binaries', () => {
    expect(resolveOpenCodeBinary(process.execPath)).toBe(process.execPath);
    expect(resolveOpenCodeBinary('/definitely/missing/opencode')).toBeNull();
  });
});
