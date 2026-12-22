export interface Research {
  slug: string;
  name: string;
  realName: string | null;
  oneLine?: string;
  bio?: string;
  topics?: string[];
  style?: string;
  notable?: string[];
  associatedWith?: string[];
  sources?: string[];
}

const modules = import.meta.glob<Research>(
  '../../data/people-research/*.json',
  { eager: true, import: 'default' },
);

export const researchMap: Record<string, Research | undefined> = {};
for (const research of Object.values(modules)) {
  researchMap[research.slug] = research;
}
