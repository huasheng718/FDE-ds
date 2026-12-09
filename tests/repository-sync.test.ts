import { describe, expect, it } from 'vitest';
import { parseGitHubRepositoryUrl } from '@/src/server/integrations/github/repository';

describe('repository sync contract', () => {
  it('requires a canonical GitHub repository reference', () => { expect(parseGitHubRepositoryUrl('https://github.com/huasheng718/FDE-ds.git')).toEqual({ owner: 'huasheng718', repo: 'FDE-ds' }); });
});
