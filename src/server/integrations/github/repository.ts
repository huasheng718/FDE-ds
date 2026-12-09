export interface GitHubRepositoryRef { owner: string; repo: string; }

export function parseGitHubRepositoryUrl(value: string): GitHubRepositoryRef | null {
  const input = value.trim();
  const patterns = [/^https?:\/\/github\.com\/([^\/]+)\/([^\/#]+?)(?:\.git)?(?:#.*)?$/, /^git@github\.com:([^\/]+)\/([^\/#]+?)(?:\.git)?$/];
  for (const pattern of patterns) { const match = input.match(pattern); if (match) return { owner: match[1], repo: match[2] }; }
  return null;
}
