import type { APIRoute } from 'astro';
import { markdownResponse } from '../lib/markdown';
import {
  cv,
  formatAwardDates,
  formatDate,
  formatStack,
  portfolioUrl,
  textFor,
  type CVAward,
  type CVProject,
  type CVRepairEntry,
} from '../data/cv';

const renderAward = (award: CVAward) => {
  const dates = formatAwardDates(award.dates, 'markdown');

  if (award.issuer) {
    return `- **${award.title}**: ${award.description} (${dates}), ${award.issuer}.`;
  }

  return `- **${award.title}** (${dates}). ${award.description}`;
};

const markdownUrl = (url: string) => `<${url}>`;

const renderProject = (project: CVProject) => {
  const links =
    project.links?.map((link) =>
      link.label
        ? `${link.label} ${markdownUrl(link.url)}`
        : markdownUrl(link.url),
    ) ?? [];
  const status = project.status ? `${project.status}. ` : '';
  const heading = `**${project.name}**: ${status}${formatStack(project.stack, 'markdown')}.`;

  return `- ${[
    heading,
    textFor(project.description, 'markdown'),
    ...links.map((link) => `${link}.`),
  ].join(' ')}`;
};

const markdownContact = (href: string) => href.replace(/^mailto:/, '');
const renderRepairEntry = (entry: CVRepairEntry) => {
  const workplace = [entry.organisation, entry.location]
    .filter(Boolean)
    .join(', ');
  return `**${entry.title}**, ${workplace} (${entry.context})\n\n${entry.description}`;
};
const roleHistory = cv.leadership.roleHistory
  .map((role) => `${role.role} (${role.period})`)
  .join(', ');

const md = `# ${cv.person.name}

${cv.person.location} · ${cv.person.contacts.map((contact) => markdownContact(contact.href)).join(' · ')}

${cv.downloads.map((download) => `${download.optionTitle}: <${portfolioUrl(download.href)}>`).join('\n')}

${cv.summary}

## ${textFor(cv.sections.skills, 'markdown')}

${cv.skills.map((skill) => `- ${skill.label}: ${skill.items.join(', ')}`).join('\n')}

## ${textFor(cv.sections.education, 'markdown')}

**${cv.education.institution}**: ${cv.education.degree} · Expected ${formatDate(cv.education.expected)}

${cv.education.year.replace('Year', 'year')} · ${cv.education.distinctionPeriod}: ${cv.education.distinction}

Modules: ${cv.education.modules.join(', ')}

## ${textFor(cv.sections.awards, 'markdown')}

${cv.awards.map(renderAward).join('\n')}

## ${textFor(cv.sections.projects, 'markdown')}

${cv.projects.map(renderProject).join('\n')}

See full list at <${portfolioUrl(cv.projectsIndex.href)}>.

## Open source and tools

${cv.openSource.map(renderProject).join('\n')}

## ${textFor(cv.sections.workExperience, 'markdown')}

${cv.repairExperience.entries.map(renderRepairEntry).join('\n\n')}

## ${textFor(cv.sections.leadership, 'markdown')}

**${cv.leadership.organisation} (${cv.leadership.shortOrganisation})**: ${cv.leadership.currentRole}, ${cv.leadership.capacity} (${cv.leadership.involvementPeriod})

${cv.leadership.description} Held three committee roles: ${roleHistory}.

## ${textFor(cv.sections.interests, 'markdown')}

${cv.interests.map((interest) => `- **${interest.label}:** ${textFor(interest.description, 'markdown')}`).join('\n')}
`;

export const GET: APIRoute = async () => markdownResponse(md);
