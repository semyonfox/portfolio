type GraphNode = {
  slug: string;
  name: string;
  category: string;
  weight: number;
  visualWeight: number;
  color: string;
  summary: string;
  tags: string[];
  links: Record<string, string | undefined> & { primary: string };
  realName?: string;
  graphWeight?: number;
};

type GraphPayload = {
  nodes: GraphNode[];
  categoryLabels: Record<string, string>;
};

const LINK_ORDER = [
  'youtube',
  'x',
  'github',
  'linkedin',
  'website',
  'primary',
] as const;

const LINK_LABELS: Record<(typeof LINK_ORDER)[number], string> = {
  youtube: 'youtube',
  x: 'x',
  github: 'github',
  linkedin: 'linkedin',
  website: 'site',
  primary: 'open',
};

function initPeopleGraph() {
  const svgEl = document.getElementById('people-graph');
  const dataEl = document.getElementById('people-graph-data');
  if (
    !(svgEl instanceof SVGSVGElement) ||
    !dataEl?.textContent ||
    svgEl.dataset.peopleInit === '1'
  ) {
    return;
  }
  // narrowing doesn't reach the hoisted helpers below, so bind the typed element
  const graphSvg = svgEl;
  graphSvg.dataset.peopleInit = '1';

  const { nodes, categoryLabels } = JSON.parse(
    dataEl.textContent,
  ) as GraphPayload;

  const nodeEls = Array.from(
    graphSvg.querySelectorAll<SVGGElement>('[data-node]'),
  );
  const labelEls = Array.from(
    graphSvg.querySelectorAll<SVGTextElement>('[data-label]'),
  );
  const edgeEls = Array.from(
    graphSvg.querySelectorAll<SVGLineElement>(
      '[data-edge-source][data-edge-target]',
    ),
  );

  const bySlug = (attribute: string) =>
    new Map(
      Array.from(
        graphSvg.querySelectorAll(`[${attribute}]`),
        (el): [string, Element] => [el.getAttribute(attribute) ?? '', el],
      ),
    );
  const nodeGlows = bySlug('data-node-glow');
  const nodeRings = bySlug('data-node-ring');
  const nodeFocuses = bySlug('data-node-focus');
  const nodeCores = bySlug('data-node-core');

  const neighborsBySlug = new Map<string, Set<string>>();
  for (const edge of edgeEls) {
    const source = edge.getAttribute('data-edge-source');
    const target = edge.getAttribute('data-edge-target');
    if (!source || !target) continue;
    if (!neighborsBySlug.has(source)) neighborsBySlug.set(source, new Set());
    if (!neighborsBySlug.has(target)) neighborsBySlug.set(target, new Set());
    neighborsBySlug.get(source)!.add(target);
    neighborsBySlug.get(target)!.add(source);
  }

  const detailName = document.getElementById('detail-name');
  const detailRealName = document.getElementById('detail-real-name');
  const detailCategory = document.getElementById('detail-category');
  const detailSummary = document.getElementById('detail-summary');
  const detailPrimary = document.getElementById(
    'detail-primary',
  ) as HTMLAnchorElement | null;
  const detailTags = document.getElementById('detail-tags');
  const detailLinks = document.getElementById('detail-links');
  const detailConnections = document.getElementById('detail-connections');
  const detailContent = document.getElementById('people-detail-content');
  const emptyState = document.getElementById('people-empty-state');
  const resetBtn = document.getElementById('graph-reset');
  const graphBackground = document.getElementById('people-graph-bg');

  const nodeMap = new Map(nodes.map((node) => [node.slug, node]));
  const width = 1000;
  const height = 620;
  const edgeBaseColor = '#8c93b0';
  const defaultView = { x: 0, y: 0, width, height };
  const currentView = { ...defaultView };
  let pointerState: {
    x: number;
    y: number;
    viewX: number;
    viewY: number;
  } | null = null;
  let dragMoved = false;

  function showEmpty() {
    detailContent?.classList.add('hidden');
    emptyState?.classList.remove('hidden');
  }

  function showDetail() {
    emptyState?.classList.add('hidden');
    detailContent?.classList.remove('hidden');
  }

  function applyViewBox() {
    graphSvg.setAttribute(
      'viewBox',
      `${currentView.x} ${currentView.y} ${currentView.width} ${currentView.height}`,
    );
  }

  function clampView() {
    if (currentView.width >= width) {
      currentView.x = 0;
      currentView.width = width;
    } else {
      currentView.x = Math.max(
        0,
        Math.min(width - currentView.width, currentView.x),
      );
    }

    if (currentView.height >= height) {
      currentView.y = 0;
      currentView.height = height;
    } else {
      currentView.y = Math.max(
        0,
        Math.min(height - currentView.height, currentView.y),
      );
    }
  }

  function resetViewBox() {
    currentView.x = defaultView.x;
    currentView.y = defaultView.y;
    currentView.width = defaultView.width;
    currentView.height = defaultView.height;
    applyViewBox();
  }

  function eventToSvgPoint(event: MouseEvent) {
    const rect = graphSvg.getBoundingClientRect();
    const relX = (event.clientX - rect.left) / rect.width;
    const relY = (event.clientY - rect.top) / rect.height;
    return {
      x: currentView.x + relX * currentView.width,
      y: currentView.y + relY * currentView.height,
    };
  }

  function renderLinks(person: GraphNode) {
    if (!detailLinks) return;
    detailLinks.innerHTML = '';
    const seen = new Set<string>();

    for (const key of LINK_ORDER) {
      const href = person.links?.[key];
      if (!href || seen.has(href)) continue;
      seen.add(href);

      const a = document.createElement('a');
      a.href = href;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.className =
        'border border-border text-muted text-[11px] px-2.5 py-1 rounded hover:text-heading hover:border-muted transition-colors';
      a.textContent = LINK_LABELS[key];
      detailLinks.appendChild(a);
    }
  }

  function renderConnections(person: GraphNode) {
    if (!detailConnections) return;
    detailConnections.innerHTML = '';

    const nearby = neighborsBySlug.get(person.slug);
    if (!nearby) return;

    for (const slug of nearby) {
      const target = nodeMap.get(slug);
      if (!target) continue;

      const button = document.createElement('button');
      button.type = 'button';
      button.className =
        'bg-border px-2 py-0.5 rounded text-[11px] text-muted hover:text-heading transition-colors';
      button.textContent = target.name;
      button.addEventListener('click', () => {
        selectNode(slug);
        // the clicked button was just rebuilt away, so land on the new person's name
        detailName?.focus();
      });
      detailConnections.appendChild(button);
    }
  }

  function renderTags(person: GraphNode) {
    if (!detailTags) return;
    detailTags.innerHTML = '';

    for (const tag of person.tags || []) {
      const span = document.createElement('span');
      span.className = 'bg-border px-2 py-0.5 rounded text-[11px] text-muted';
      span.textContent = tag;
      detailTags.appendChild(span);
    }
  }

  function resetGraph() {
    for (const el of nodeEls) {
      el.style.opacity = '1';
    }

    for (const el of edgeEls) {
      const inferred = el.hasAttribute('data-edge-inferred');
      el.style.opacity = inferred ? '0.08' : '0.18';
      el.removeAttribute('stroke');
      el.setAttribute('stroke-width', inferred ? '0.7' : '1');
    }

    for (const el of labelEls) {
      const slug = el.getAttribute('data-label');
      const person = slug ? nodeMap.get(slug) : null;
      if (!person) continue;
      el.style.opacity = person.weight >= 4 ? '0.45' : '0.25';
    }

    for (const node of nodes) {
      const glow = nodeGlows.get(node.slug);
      const ring = nodeRings.get(node.slug);
      const focus = nodeFocuses.get(node.slug);
      const core = nodeCores.get(node.slug);
      if (glow) {
        glow.setAttribute('r', String(4 + node.visualWeight * 1.6));
        glow.setAttribute('fill-opacity', '0.06');
      }
      if (ring) {
        ring.setAttribute('r', String(3 + node.visualWeight * 0.9));
        ring.setAttribute('stroke-opacity', '0');
      }
      if (focus) {
        focus.setAttribute('r', String(4.5 + node.visualWeight * 0.95));
        focus.setAttribute('stroke-opacity', '0');
      }
      if (core) {
        core.setAttribute('r', String(0.9 + node.visualWeight * 0.9));
      }
    }
  }

  function selectNode(slug: string) {
    const person = nodeMap.get(slug);
    if (!person) return;

    const connected = new Set<string>([
      slug,
      ...(neighborsBySlug.get(slug) ?? []),
    ]);

    for (const el of nodeEls) {
      const active = connected.has(el.getAttribute('data-node') || '');
      el.style.opacity = active ? '1' : '0.24';
    }

    for (const el of edgeEls) {
      const source = el.getAttribute('data-edge-source');
      const target = el.getAttribute('data-edge-target');
      const active = source === slug || target === slug;
      const inferred = el.hasAttribute('data-edge-inferred');
      el.style.opacity = active ? '0.72' : inferred ? '0.05' : '0.08';
      el.setAttribute('stroke', active ? person.color : edgeBaseColor);
      el.setAttribute('stroke-width', active ? '1.8' : inferred ? '0.7' : '1');
    }

    for (const el of labelEls) {
      const labelSlug = el.getAttribute('data-label') || '';
      const active = connected.has(labelSlug);
      el.style.opacity = active ? '0.92' : '0.02';
    }

    for (const node of nodes) {
      const glow = nodeGlows.get(node.slug);
      const ring = nodeRings.get(node.slug);
      const focus = nodeFocuses.get(node.slug);
      const core = nodeCores.get(node.slug);
      const isSelected = node.slug === slug;
      const isNeighbor = connected.has(node.slug) && !isSelected;
      const isActive = isSelected || isNeighbor;
      if (glow) {
        glow.setAttribute(
          'r',
          String(
            isActive
              ? 8 + node.visualWeight * 2.1
              : 4 + node.visualWeight * 1.6,
          ),
        );
        glow.setAttribute('fill-opacity', isActive ? '0.16' : '0.06');
      }
      if (ring) {
        ring.setAttribute('stroke-opacity', isActive ? '0.4' : '0');
      }
      if (focus) {
        focus.setAttribute('stroke-opacity', isSelected ? '0.7' : '0');
      }
      if (core) {
        core.setAttribute(
          'r',
          String(
            isActive
              ? 1.3 + node.visualWeight * 0.95
              : 0.9 + node.visualWeight * 0.9,
          ),
        );
      }
    }

    showDetail();

    if (detailName) detailName.textContent = person.name;
    if (detailRealName) {
      if (person.realName) {
        detailRealName.textContent = person.realName;
        detailRealName.classList.remove('hidden');
      } else {
        detailRealName.textContent = '';
        detailRealName.classList.add('hidden');
      }
    }
    if (detailCategory) {
      detailCategory.textContent = `${categoryLabels[person.category]} · signal ${person.weight}/5 · graph ${person.graphWeight ?? person.weight}/5`;
    }
    if (detailSummary) {
      detailSummary.textContent = person.summary;
    }
    if (detailPrimary) detailPrimary.href = person.links.primary;

    renderTags(person);
    renderLinks(person);
    renderConnections(person);
  }

  for (const el of nodeEls) {
    const slug = el.getAttribute('data-node');
    if (!slug) continue;

    el.addEventListener('click', (event) => {
      event.stopPropagation();
      selectNode(slug);
    });
    el.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        selectNode(slug);
      }
    });
  }

  resetBtn?.addEventListener('click', () => {
    resetViewBox();
    resetGraph();
    showEmpty();
  });

  graphSvg.addEventListener(
    'wheel',
    (event) => {
      const zoomFactor = event.deltaY < 0 ? 0.9 : 1.1;
      const nextWidth = Math.max(
        320,
        Math.min(width, currentView.width * zoomFactor),
      );
      // at a zoom limit let the wheel scroll the page instead of trapping it
      if (nextWidth === currentView.width) return;
      event.preventDefault();
      const point = eventToSvgPoint(event);
      const scale = nextWidth / currentView.width;
      const nextHeight = currentView.height * scale;
      const relX = (point.x - currentView.x) / currentView.width;
      const relY = (point.y - currentView.y) / currentView.height;

      currentView.x = point.x - relX * nextWidth;
      currentView.y = point.y - relY * nextHeight;
      currentView.width = nextWidth;
      currentView.height = nextHeight;
      clampView();
      applyViewBox();
    },
    { passive: false },
  );

  graphSvg.addEventListener('pointerdown', (event) => {
    const onNode =
      event.target instanceof Element && event.target.closest('[data-node]');
    if (onNode) return;
    pointerState = {
      x: event.clientX,
      y: event.clientY,
      viewX: currentView.x,
      viewY: currentView.y,
    };
    dragMoved = false;
    graphSvg.setPointerCapture?.(event.pointerId);
  });

  graphSvg.addEventListener('pointermove', (event) => {
    if (!pointerState) return;
    const rect = graphSvg.getBoundingClientRect();
    const dx =
      ((event.clientX - pointerState.x) / rect.width) * currentView.width;
    const dy =
      ((event.clientY - pointerState.y) / rect.height) * currentView.height;
    if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
      dragMoved = true;
    }
    if (!dragMoved) return;
    currentView.x = pointerState.viewX - dx;
    currentView.y = pointerState.viewY - dy;
    clampView();
    applyViewBox();
  });

  graphSvg.addEventListener('pointerup', (event) => {
    if (pointerState) {
      try {
        graphSvg.releasePointerCapture?.(event.pointerId);
      } catch {
        // throws when the pointer was never captured
      }
    }
    setTimeout(() => {
      dragMoved = false;
    }, 0);
    pointerState = null;
  });

  graphSvg.addEventListener('pointerleave', () => {
    pointerState = null;
  });

  graphSvg.addEventListener('click', (event) => {
    if (
      !dragMoved &&
      (event.target === graphSvg || event.target === graphBackground)
    ) {
      resetGraph();
      showEmpty();
    }
  });
}

document.addEventListener('astro:page-load', initPeopleGraph);
initPeopleGraph();
