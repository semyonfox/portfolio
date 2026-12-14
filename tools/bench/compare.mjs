#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const HIGHER_IS_BETTER_RE =
  /(ops_per_sec|rps|req_per_sec|throughput|fps|hit_rate|cache_hit|_score$|^score_)/i;
const INFO_METRICS = new Set(['status', 'n']);

function parseArgs(argv) {
  const positional = [];
  let threshold = 5;
  let failOnRegression = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--threshold' && argv[i + 1]) {
      threshold = Number.parseFloat(argv[++i]);
    } else if (arg === '--fail-on-regression') {
      failOnRegression = true;
    } else if (arg === '--help' || arg === '-h') {
      console.log(`Usage: tools/bench/compare.sh <baseline.json> <candidate.json> [options]

Options:
  --threshold <pct>       Regression threshold percentage (default: 5)
  --fail-on-regression    Exit with code 1 if any metric regresses past threshold
  -h, --help              Show this help
`);
      process.exit(0);
    } else {
      positional.push(arg);
    }
  }

  if (positional.length < 2) {
    console.error('Error: expected <baseline.json> <candidate.json>');
    process.exit(2);
  }

  return {
    baselinePath: path.resolve(positional[0]),
    candidatePath: path.resolve(positional[1]),
    threshold,
    failOnRegression,
  };
}

function formatValue(metric, value) {
  if (typeof value !== 'number') return String(value);
  if (metric.endsWith('_bytes')) {
    if (Math.abs(value) >= 1024 * 1024)
      return `${(value / (1024 * 1024)).toFixed(2)} MB`;
    if (Math.abs(value) >= 1024) return `${(value / 1024).toFixed(1)} KB`;
    return `${value} B`;
  }
  if (metric.endsWith('_mb')) return `${value.toFixed(2)} MB`;
  if (metric.endsWith('_ms')) return `${value.toFixed(2)} ms`;
  return Number.isInteger(value) ? String(value) : value.toFixed(4);
}

function formatHost(host) {
  if (!host || typeof host !== 'object') return 'unknown';
  const parts = [];
  if (typeof host.cores === 'number') parts.push(`${host.cores} cores`);
  if (
    typeof host.load1_start === 'number' ||
    typeof host.load1_end === 'number'
  ) {
    parts.push(`load1=${host.load1_start ?? '?'}→${host.load1_end ?? '?'}`);
  }
  if (host.runtime) parts.push(host.runtime);
  return parts.join(', ') || 'unknown';
}

function hostLoadInfo(host) {
  if (
    !host ||
    typeof host !== 'object' ||
    typeof host.cores !== 'number' ||
    host.cores <= 0
  ) {
    return { loaded: false, peakLoad: null, cores: null };
  }
  const loads = [host.load1_start, host.load1_end].filter(
    (v) => typeof v === 'number' && Number.isFinite(v),
  );
  if (loads.length === 0)
    return { loaded: false, peakLoad: null, cores: host.cores };
  const peakLoad = Math.max(...loads);
  return { loaded: peakLoad > host.cores, peakLoad, cores: host.cores };
}

function isMinTimingMetric(metric) {
  return metric === 'min_ms' || metric.endsWith('_min_ms');
}

function isTimingMetric(metric) {
  return metric.endsWith('_ms');
}

function isHigherBetter(metric) {
  return HIGHER_IS_BETTER_RE.test(metric);
}

function formatRunHeader(label, run) {
  const ref = run.commitShort || run.commit || 'unknown';
  const branch = run.branch ? ` @ ${run.branch}` : '';
  const dirty = run.dirty ? ' [dirty]' : '';
  const variant = run.variant || run.tag;
  const tagStr = variant ? ` (${variant})` : '';
  return `${label}: ${ref}${branch}${dirty}${tagStr} — ${run.timestamp || 'unknown'} | host: ${formatHost(run.host)}`;
}

function main() {
  const { baselinePath, candidatePath, threshold, failOnRegression } =
    parseArgs(process.argv.slice(2));
  const base = JSON.parse(fs.readFileSync(baselinePath, 'utf8'));
  const cand = JSON.parse(fs.readFileSync(candidatePath, 'utf8'));

  console.log(formatRunHeader('Baseline ', base));
  console.log(formatRunHeader('Candidate', cand));
  console.log(`Threshold: ±${threshold}%`);

  const baseLoad = hostLoadInfo(base.host);
  const candLoad = hostLoadInfo(cand.host);
  const eitherLoaded = baseLoad.loaded || candLoad.loaded;

  if (eitherLoaded) {
    const reasons = [];
    if (baseLoad.loaded)
      reasons.push(
        `baseline load1=${baseLoad.peakLoad} > ${baseLoad.cores} cores`,
      );
    if (candLoad.loaded)
      reasons.push(
        `candidate load1=${candLoad.peakLoad} > ${candLoad.cores} cores`,
      );
    console.log(
      `WARNING: Host load exceeded core count (${reasons.join('; ')}). Auto-comparing timing scenarios on min metrics; non-min timing deltas are marked LOADED (informational).`,
    );
  }
  console.log('');

  const scenarioNames = Array.from(
    new Set([
      ...Object.keys(base.scenarios || {}),
      ...Object.keys(cand.scenarios || {}),
    ]),
  );

  let regressions = 0;
  let improvements = 0;
  let loadedSkipped = 0;

  console.log('| Scenario | Metric | Baseline | Candidate | Delta | Status |');
  console.log('| --- | --- | ---: | ---: | ---: | --- |');

  for (const scenario of scenarioNames) {
    const bScen = base.scenarios?.[scenario] || {};
    const cScen = cand.scenarios?.[scenario] || {};
    const metrics = Array.from(
      new Set([...Object.keys(bScen), ...Object.keys(cScen)]),
    );

    for (const metric of metrics) {
      const bv = bScen[metric];
      const cv = cScen[metric];
      if (typeof bv !== 'number' || typeof cv !== 'number') continue;

      const diff = cv - bv;
      const pct = bv === 0 ? (cv === 0 ? 0 : 100) : (diff / bv) * 100;
      const sign = pct > 0 ? '+' : '';

      let status = 'SAME';
      if (INFO_METRICS.has(metric)) {
        status = bv === cv ? 'OK' : 'CHANGED';
      } else if (
        eitherLoaded &&
        isTimingMetric(metric) &&
        !isMinTimingMetric(metric)
      ) {
        status = 'LOADED';
        loadedSkipped++;
      } else if (isHigherBetter(metric)) {
        if (pct < -threshold) {
          status = 'REGRESSION';
          regressions++;
        } else if (pct > threshold) {
          status = 'IMPROVED';
          improvements++;
        } else if (diff !== 0) {
          status = 'OK';
        }
      } else {
        if (pct > threshold) {
          status = 'REGRESSION';
          regressions++;
        } else if (pct < -threshold) {
          status = 'IMPROVED';
          improvements++;
        } else if (diff !== 0) {
          status = 'OK';
        }
      }

      console.log(
        `| ${scenario} | ${metric} | ${formatValue(metric, bv)} | ${formatValue(metric, cv)} | ${sign}${pct.toFixed(1)}% | ${status} |`,
      );
    }
  }

  const loadedNote =
    loadedSkipped > 0
      ? `, ${loadedSkipped} non-min timing metric(s) marked LOADED`
      : '';
  console.log(
    `\nSummary: ${regressions} regression(s), ${improvements} improvement(s)${loadedNote}`,
  );
  if (failOnRegression && regressions > 0) {
    process.exit(1);
  }
}

main();
