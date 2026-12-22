export const sourceLine = (source: string) =>
  source === 'private' ? 'Source: private repository' : `GitHub: ${source}`;
