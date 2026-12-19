export const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
export const BASELINE_VERSION = 1;

const byKey = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

export function sortKeysDeep(value) {
  if (Array.isArray(value)) return value.map(sortKeysDeep);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort(byKey).map((k) => [k, sortKeysDeep(value[k])]));
  }
  return value;
}

export function stableStringify(value) {
  return `${JSON.stringify(sortKeysDeep(value), null, 2)}\n`;
}

// Pages that failed to load are left out so an outage cannot rewrite their debt to zero.
export function countsByPage(axeReport) {
  const pages = {};
  for (const [page, entry] of Object.entries(axeReport.pages ?? {})) {
    if (entry.error) continue;
    const rules = {};
    for (const v of entry.violations ?? []) rules[v.id] = (rules[v.id] ?? 0) + v.targets.length;
    pages[page] = rules;
  }
  return pages;
}

export function buildBaseline(axeReport, previous = null) {
  const pages = { ...(previous?.pages ?? {}), ...countsByPage(axeReport) };
  return sortKeysDeep({ version: BASELINE_VERSION, tags: [...AXE_TAGS], pages });
}

export function diffAgainstBaseline(axeReport, baseline) {
  const known = baseline?.pages ?? {};
  const added = [];
  const fixed = [];
  const errors = [];
  for (const [page, entry] of Object.entries(axeReport.pages ?? {})) {
    if (entry.error) {
      errors.push({ page, error: entry.error });
      continue;
    }
    const before = known[page] ?? {};
    const seen = new Set();
    for (const v of entry.violations ?? []) {
      seen.add(v.id);
      const was = before[v.id] ?? 0;
      const now = v.targets.length;
      if (now > was) {
        added.push({
          page, id: v.id, impact: v.impact, help: v.help, helpUrl: v.helpUrl,
          baseline: was, current: now, newPage: !(page in known), targets: v.targets,
        });
      } else if (now < was) {
        fixed.push({ page, id: v.id, baseline: was, current: now });
      }
    }
    for (const [id, was] of Object.entries(before)) {
      if (!seen.has(id) && was > 0) fixed.push({ page, id, baseline: was, current: 0 });
    }
  }
  const order = (a, b) => byKey(a.page, b.page) || byKey(a.id ?? '', b.id ?? '');
  return { added: added.sort(order), fixed: fixed.sort(order), errors: errors.sort(order) };
}

export function baselineRaises(oldBaseline, newBaseline) {
  const raises = [];
  const oldPages = oldBaseline?.pages ?? {};
  for (const [page, rules] of Object.entries(newBaseline?.pages ?? {})) {
    for (const [id, count] of Object.entries(rules)) {
      const was = oldPages[page]?.[id] ?? 0;
      if (count > was) raises.push({ page, id, from: was, to: count });
    }
  }
  return raises.sort((a, b) => byKey(a.page, b.page) || byKey(a.id, b.id));
}

export function totalsByRule(axeReport) {
  const totals = {};
  for (const rules of Object.values(countsByPage(axeReport))) {
    for (const [id, n] of Object.entries(rules)) {
      totals[id] ??= { nodes: 0, pages: 0 };
      totals[id].nodes += n;
      totals[id].pages += 1;
    }
  }
  return sortKeysDeep(totals);
}

// Points reviewers at the elements that are new compared with the base branch run, when there is one.
export function markNewTargets(added, baseReport) {
  return added.map((v) => {
    const before = baseReport?.pages?.[v.page]?.violations?.find((b) => b.id === v.id)?.targets;
    if (!before) return v;
    const fresh = v.targets.filter((t) => !before.includes(t));
    return fresh.length ? { ...v, newTargets: fresh } : v;
  });
}
