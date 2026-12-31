export const COMMENT_MARKER = '<!-- chakra-visual-checks -->';

const MAX_ROWS = 50;

export function cell(text) {
  return String(text ?? '').replace(/[\r\n]+/g, ' ').replace(/\|/g, '\\|').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function code(text) {
  return `\`${String(text).replace(/[\r\n]+/g, ' ').replace(/`/g, "'").replace(/\|/g, '\\|')}\``;
}

export function formatPercent(result) {
  if (!result) return '–';
  switch (result.status) {
    case 'same': return '–';
    case 'added': return 'new';
    case 'removed': return 'removed';
    case 'missing': return '?';
    case 'error': return 'error';
    default: {
      const p = result.percent;
      const text = p < 0.01 ? '<0.01%' : `${p.toFixed(2)}%`;
      if (!result.sizeChanged) return text;
      return `${text} (height ${result.baseSize[1]}→${result.headSize[1]})`;
    }
  }
}

function visualTable(rows, widths) {
  const lines = [`| Page | ${widths.join(' | ')} |`, `|---|${widths.map(() => '---:').join('|')}|`];
  for (const row of rows) lines.push(`| ${cell(row.page)} | ${widths.map((w) => formatPercent(row.cells[w])).join(' | ')} |`);
  return lines.join('\n');
}

function isChanged(row) {
  return Object.values(row.cells).some((r) => r && r.status !== 'same');
}

function capped(rows, render, noun) {
  const shown = rows.slice(0, MAX_ROWS);
  const more = rows.length - shown.length;
  return render(shown) + (more > 0 ? `\n\n…and ${more} more ${noun} (see the run artifact).` : '');
}

function visualSection(visual) {
  const out = ['### Screenshots'];
  const columns = visual.variants ?? visual.widths;
  const changed = visual.rows.filter(isChanged);
  const scope = visual.darkWidths?.length
    ? `${visual.rows.length} pages × ${columns.length} variants (${visual.widths.join(', ')} px light; ${visual.darkWidths.join(', ')} px dark)`
    : `${visual.rows.length} pages × ${columns.length} widths (${columns.join(', ')} px)`;
  out.push('', `${scope} compared with the base branch.`);
  if (!changed.length) {
    out.push('', 'No visual differences.');
  } else {
    out.push('', `**${changed.length}** ${changed.length === 1 ? 'page looks' : 'pages look'} different. Values are the share of pixels that changed; this never fails the check.`);
    out.push('', capped(changed, (rows) => visualTable(rows, columns), 'pages'));
    out.push('', '<details><summary>All pages</summary>', '', visualTable(visual.rows, columns), '', '</details>');
  }
  return out.join('\n');
}

function axeSection(axe) {
  const { diff, raises = [], headTotal, baseTotal } = axe;
  const out = ['### Accessibility (axe-core, WCAG 2 A/AA, 1440 px, light and dark)'];
  if (typeof headTotal === 'number') {
    const delta = typeof baseTotal === 'number' ? ` (base branch: ${baseTotal})` : '';
    out.push('', `Violating elements on this branch: ${headTotal}${delta}.`);
  }
  if (!diff.added.length) {
    out.push('', 'No new violations compared with `tests/visual/axe-baseline.json`.');
  } else {
    out.push('', `**${diff.added.length} new violation${diff.added.length === 1 ? '' : 's'}** compared with \`tests/visual/axe-baseline.json\`. This fails the check.`);
    out.push('', capped(diff.added, (rows) => [
      '| Page | Rule | Impact | Baseline | Now | Example elements |',
      '|---|---|---|---:|---:|---|',
      ...rows.map((v) => `| ${cell(v.page)}${v.newPage ? ' (new page)' : ''} | [${cell(v.id)}](${encodeURI(v.helpUrl ?? '')}) | ${cell(v.impact ?? '')} | ${v.baseline} | ${v.current} | ${(v.newTargets ?? v.targets).slice(0, 3).map(code).join('<br>')} |`),
    ].join('\n'), 'violations'));
  }
  if (diff.fixed.length) {
    const n = diff.fixed.reduce((sum, f) => sum + (f.baseline - f.current), 0);
    out.push('', `${n} fewer violating element${n === 1 ? '' : 's'} than the baseline. Run \`npm run screenshots -- --update-baseline\` and commit \`tests/visual/axe-baseline.json\` so they cannot come back.`);
    out.push('', '<details><summary>Fixed</summary>', '', capped(diff.fixed, (rows) => [
      '| Page | Rule | Baseline | Now |', '|---|---|---:|---:|',
      ...rows.map((f) => `| ${cell(f.page)} | ${cell(f.id)} | ${f.baseline} | ${f.current} |`),
    ].join('\n'), 'rules'), '', '</details>');
  }
  if (raises.length) {
    out.push('', `**This PR raises the accessibility baseline** for ${raises.length} rule${raises.length === 1 ? '' : 's'}. Reviewers: check this is intended.`);
    out.push('', capped(raises, (rows) => [
      '| Page | Rule | Before | After |', '|---|---|---:|---:|',
      ...rows.map((r) => `| ${cell(r.page)} | ${cell(r.id)} | ${r.from} | ${r.to} |`),
    ].join('\n'), 'rules'));
  }
  if (diff.errors.length) {
    out.push('', `${diff.errors.length} page${diff.errors.length === 1 ? '' : 's'} could not be checked:`);
    out.push('', ...diff.errors.slice(0, MAX_ROWS).map((e) => `- ${cell(e.page)}: ${cell(e.error)}`));
  }
  return out.join('\n');
}

export function renderSummary({ visual = null, axe, blocked = {}, captureErrors = [] }) {
  const failing = axe.diff.added.length > 0;
  const out = [
    COMMENT_MARKER,
    '## Visual and accessibility checks',
    '',
    failing
      ? `**Result: failing**: ${axe.diff.added.length} new accessibility violation${axe.diff.added.length === 1 ? '' : 's'}.`
      : '**Result: passing**: no new accessibility violations.',
  ];
  if (visual) out.push('', visualSection(visual));
  out.push('', axeSection(axe));
  if (captureErrors.length) {
    out.push('', '### Screenshots that failed', '', ...captureErrors.slice(0, MAX_ROWS).map((e) => `- ${cell(e.page)} @ ${e.variant ?? e.width}: ${cell(e.error)}`));
  }
  const hosts = Object.entries(blocked);
  if (hosts.length) {
    const total = hosts.reduce((sum, [, n]) => sum + n, 0);
    out.push('', `<details><summary>${total} requests to ${hosts.length} third-party hosts were blocked so runs are repeatable</summary>`, '',
      ...hosts.map(([host, n]) => `- ${cell(host)}: ${n}`), '', '</details>');
  }
  out.push('', 'Screenshots, diff images and `axe.json` are in the `visual-checks` artifact of the workflow run.');
  return `${out.join('\n')}\n`;
}
