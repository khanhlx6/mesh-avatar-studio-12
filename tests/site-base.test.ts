import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Plugin } from 'vite';

const previousOwner = process.env.GITHUB_REPOSITORY_OWNER;
const previousRepository = process.env.GITHUB_REPOSITORY;

async function loadSiteConfig() {
  vi.resetModules();
  return import('../site/vite.config.ts');
}

function restoreEnv(name: 'GITHUB_REPOSITORY_OWNER' | 'GITHUB_REPOSITORY', previous?: string) {
  if (previous === undefined) delete process.env[name];
  else process.env[name] = previous;
}

describe('GitHub Pages deployment paths', () => {
  afterEach(() => {
    restoreEnv('GITHUB_REPOSITORY_OWNER', previousOwner);
    restoreEnv('GITHUB_REPOSITORY', previousRepository);
  });

  it('derives the base path from the deploying repository, not the upstream name', async () => {
    process.env.GITHUB_REPOSITORY_OWNER = 'some-owner';
    process.env.GITHUB_REPOSITORY = 'some-owner/mesh-avatar-studio-12';
    const { default: config } = await loadSiteConfig();
    expect(config.base).toBe('/mesh-avatar-studio-12/');
    expect(config.plugins).toBeDefined();
  });

  it('falls back to the official site paths for local builds', async () => {
    delete process.env.GITHUB_REPOSITORY_OWNER;
    delete process.env.GITHUB_REPOSITORY;
    const { default: config } = await loadSiteConfig();
    expect(config.base).toBe('/mesh-avatar-studio/');
  });

  it('rewrites hardcoded site URLs to the published deployment while keeping the element default avatar official', async () => {
    process.env.GITHUB_REPOSITORY_OWNER = 'some-owner';
    process.env.GITHUB_REPOSITORY = 'some-owner/mesh-avatar-studio-12';
    const { default: config } = await loadSiteConfig();
    const plugins = (config.plugins ?? []).flatMap(plugin => (Array.isArray(plugin) ? plugin : [plugin]));
    const published = plugins.find(plugin => plugin && 'name' in plugin && plugin.name === 'site-published-links') as Plugin | undefined;
    const hook = published?.transformIndexHtml;
    const handler = typeof hook === 'object' && hook && 'handler' in hook ? hook.handler : hook;
    expect(typeof handler).toBe('function');
    const transform = handler as (html: string) => string;

    const landing = transform('<link rel="canonical" href="https://khanhlegood12.github.io/mesh-avatar-studio/en/" />');
    expect(landing).toContain('https://some-owner.github.io/mesh-avatar-studio-12/en/');
    expect(landing).not.toContain('khanhlegood12.github.io');

    // The published mesh-avatar-element always loads its default avatar from the official site.
    const embedText = transform('loads Miko from https://khanhlegood12.github.io/mesh-avatar-studio/miko.mavatar.');
    expect(embedText).toContain('https://khanhlegood12.github.io/mesh-avatar-studio/miko.mavatar.');
  });
});
