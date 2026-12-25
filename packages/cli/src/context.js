/**
 * Shared CLI config loader and catalog filesystem helpers.
 */

import fsp from 'node:fs/promises';
import path from 'node:path';
import { DEFAULT_CONFIG, applyEnvOverrides, mergeConfig } from '../../shared/index.js';

export async function loadProjectConfig(cwd = process.cwd()) {
  const configPath = path.join(cwd, 'kardiv.config.json');
  try {
    const raw = await fsp.readFile(configPath, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      configPath,
      config: applyEnvOverrides(mergeConfig(DEFAULT_CONFIG, parsed), process.env),
    };
  } catch (err) {
    if (err.code === 'ENOENT') {
      return {
        configPath,
        config: applyEnvOverrides(DEFAULT_CONFIG, process.env),
      };
    }
    throw new Error(`Failed to parse kardiv.config.json: ${err.message}`);
  }
}

export async function loadTaxonomy(cwd = process.cwd()) {
  const taxPath = path.join(cwd, 'catalog', 'taxonomy.json');
  const raw = await fsp.readFile(taxPath, 'utf8');
  return JSON.parse(raw);
}

export async function listCatalogItemDirs(cwd = process.cwd()) {
  const itemsRoot = path.join(cwd, 'catalog', 'items');
  try {
    const entries = await fsp.readdir(itemsRoot, { withFileTypes: true });
    return entries
      .filter((e) => e.isDirectory())
      .map((e) => ({ id: e.name, dir: path.join(itemsRoot, e.name) }))
      .sort((a, b) => a.id.localeCompare(b.id));
  } catch (err) {
    if (err.code === 'ENOENT') return [];
    throw err;
  }
}

export function getGitHubToken(env = process.env) {
  return (env.KARDIV_GITHUB_TOKEN || env.GITHUB_TOKEN || '').trim();
}

export function parseFlags(args) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < args.length; i += 1) {
    const token = args[i];
    if (token.startsWith('--')) {
      const eqIdx = token.indexOf('=');
      if (eqIdx > 2) {
        flags[token.slice(2, eqIdx)] = token.slice(eqIdx + 1);
      } else {
        const key = token.slice(2);
        const next = args[i + 1];
        if (next && !next.startsWith('--')) {
          flags[key] = next;
          i += 1;
        } else {
          flags[key] = true;
        }
      }
    } else {
      positional.push(token);
    }
  }
  return { positional, flags };
}
