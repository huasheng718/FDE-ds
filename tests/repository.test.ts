import { describe, expect, it } from 'vitest';
import { parseGitHubRepositoryUrl } from '@/src/server/integrations/github/repository';

describe('parseGitHubRepositoryUrl', () => {
  it('parses HTTPS and SSH URLs', () => { expect(parseGitHubRepositoryUrl('https://github.com/acme/app.git')).toEqual({ owner: 'acme', repo: 'app' }); expect(parseGitHubRepositoryUrl('git@github.com:acme/app.git')).toEqual({ owner: 'acme', repo: 'app' }); });
  it('rejects non-GitHub URLs', () => { expect(parseGitHubRepositoryUrl('https://gitlab.com/acme/app')).toBeNull(); });
});
