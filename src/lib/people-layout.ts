import {
  categoryOrder,
  peopleIn,
  type Person,
  type PersonCategory,
} from '../data/people';
import { researchMap } from '../data/people-research';
import semanticGraph from '../data/people-graph.json';

type SemanticNode = {
  source: string;
  wikiTitle: string | null;
  wikiUrl: string | null;
  summary: string;
  graphWeight: number;
};

const semanticNodes = semanticGraph.nodes as Record<
  string,
  SemanticNode | undefined
>;

export const grouped = Object.fromEntries(
  categoryOrder.map((category) => [category, peopleIn(category)]),
) as Record<PersonCategory, Person[]>;

export const graphColors: Record<PersonCategory, string> = {
  dev: '#e8702a',
  science: '#40b8ff',
  hardware: '#119b74',
  swimming: '#16b8d8',
  games: '#6f4bd6',
  creative: '#c88a13',
  chess: '#d84848',
  comedy: '#686874',
};

const categoryCenters: Record<PersonCategory, { x: number; y: number }> = {
  dev: { x: 210, y: 160 },
  science: { x: 500, y: 120 },
  hardware: { x: 790, y: 170 },
  swimming: { x: 160, y: 450 },
  games: { x: 425, y: 500 },
  creative: { x: 680, y: 450 },
  chess: { x: 905, y: 420 },
  comedy: { x: 560, y: 315 },
};

export const GRAPH_WIDTH = 1000;
export const GRAPH_HEIGHT = 620;
const GRAPH_PADDING = 24;
export const round1 = (value: number) => Math.round(value * 10) / 10;

export const graphNodes = categoryOrder.flatMap((category) => {
  const members = grouped[category];
  const center = categoryCenters[category];

  return members.map((person, index) => {
    const angle = (Math.PI * 2 * index) / Math.max(members.length, 1);
    const ring = 42 + Math.floor(index / 5) * 38 + (5 - person.weight) * 6;
    const driftX = Math.sin(index * 1.7) * 12;
    const driftY = Math.cos(index * 1.3) * 10;
    const x = center.x + Math.cos(angle) * ring + driftX;
    const y = center.y + Math.sin(angle) * ring + driftY;

    const semantic = semanticNodes[person.slug];
    const research = researchMap[person.slug];
    const graphWeight = semantic?.graphWeight || person.weight;

    return {
      slug: person.slug,
      name: person.name,
      category: person.category,
      weight: person.weight,
      graphWeight,
      visualWeight: Math.max(
        person.weight,
        Math.round((person.weight + graphWeight) / 2),
      ),
      color: graphColors[category],
      summary: research?.oneLine || person.summary,
      realName: research?.realName || null,
      tags: person.tags,
      links: person.links,
      connections: person.connections || [],
      x,
      y,
    };
  });
});

export const nodeBySlug = new Map(graphNodes.map((node) => [node.slug, node]));

const explicitEdges = new Set<string>();
export const graphEdges: Array<{
  source: string;
  target: string;
  inferred: boolean;
}> = [];

for (const person of graphNodes) {
  for (const target of person.connections) {
    if (!nodeBySlug.has(target)) continue;
    const [a, b] = [person.slug, target].sort();
    const key = `${a}:${b}`;
    if (explicitEdges.has(key)) continue;
    explicitEdges.add(key);
    graphEdges.push({ source: a, target: b, inferred: false });
  }
}

for (const edge of semanticGraph.semanticEdges) {
  const key = [edge.source, edge.target].sort().join(':');
  if (explicitEdges.has(key)) continue;
  if (!nodeBySlug.has(edge.source) || !nodeBySlug.has(edge.target)) continue;
  graphEdges.push({
    source: edge.source,
    target: edge.target,
    inferred: true,
  });
}

// a force-directed layout: nodes repel each other, edges pull like springs and each
// category has an anchor. it has no randomness, so it runs once at build time and
// every visitor gets the same positions without paying for it
{
  const positions = graphNodes.map((node) => ({
    node,
    x: node.x,
    y: node.y,
    vx: 0,
    vy: 0,
  }));
  const posBySlug = new Map(positions.map((entry) => [entry.node.slug, entry]));

  for (let iter = 0; iter < 180; iter++) {
    for (let i = 0; i < positions.length; i++) {
      for (let j = i + 1; j < positions.length; j++) {
        const a = positions[i];
        const b = positions[j];
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const distSq = dx * dx + dy * dy + 0.01;
        const dist = Math.sqrt(distSq);
        const force = 220 / distSq;
        const fx = (dx / dist) * force;
        const fy = (dy / dist) * force;
        a.vx += fx;
        a.vy += fy;
        b.vx -= fx;
        b.vy -= fy;
      }
    }

    for (const edge of graphEdges) {
      const source = posBySlug.get(edge.source);
      const target = posBySlug.get(edge.target);
      if (!source || !target) continue;
      const dx = target.x - source.x;
      const dy = target.y - source.y;
      const dist = Math.sqrt(dx * dx + dy * dy) || 1;
      const desired = edge.inferred ? 85 : 60;
      const strength = edge.inferred ? 0.0025 : 0.006;
      const force = (dist - desired) * strength;
      const fx = (dx / dist) * force;
      const fy = (dy / dist) * force;
      source.vx += fx;
      source.vy += fy;
      target.vx -= fx;
      target.vy -= fy;
    }

    for (const pos of positions) {
      const anchor = categoryCenters[pos.node.category];
      pos.vx += (anchor.x - pos.x) * 0.0005;
      pos.vy += (anchor.y - pos.y) * 0.0005;
      pos.vx += (GRAPH_WIDTH / 2 - pos.x) * 0.00005;
      pos.vy += (GRAPH_HEIGHT / 2 - pos.y) * 0.00005;
      pos.vx *= 0.88;
      pos.vy *= 0.88;
      pos.x = Math.max(
        GRAPH_PADDING,
        Math.min(GRAPH_WIDTH - GRAPH_PADDING, pos.x + pos.vx),
      );
      pos.y = Math.max(
        GRAPH_PADDING,
        Math.min(GRAPH_HEIGHT - GRAPH_PADDING, pos.y + pos.vy),
      );
    }
  }

  for (const pos of positions) {
    pos.node.x = round1(pos.x);
    pos.node.y = round1(pos.y);
  }
}
