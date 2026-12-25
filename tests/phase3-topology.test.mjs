import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));

test('technology.html keeps focused engineering Tools framing while linking Redress, Sentinel, and roshi.thewizardnexus.com', async () => {
    const html = await readFile(path.join(root, 'technology.html'), 'utf8');
    const techModels = html.match(/<section class="tech-product-models"[\s\S]*?<\/section>/)?.[0] || '';
    assert.ok(techModels, 'tech-product-models section should exist in technology.html');

    assert.match(techModels, /https:\/\/precrisis\.ai\//);
    assert.match(techModels, /https:\/\/bosslibraries\.com\//);
    assert.match(techModels, /https:\/\/sentinel\.thewizardnexus\.com\//);
    assert.match(techModels, /https:\/\/redress\.thewizardnexus\.com\//);
    assert.match(techModels, /https:\/\/toshokann\.thewizardnexus\.com\//);
    assert.match(techModels, /Book Studio/);
    assert.match(techModels, /31\+ Roshi MCP servers/);
    assert.match(techModels, /https:\/\/roshi\.thewizardnexus\.com\//);
    assert.match(techModels, /Commercial Licenses &amp; Support via Polar/);
    assert.match(techModels, /AGPL-3\.0/);
    assert.doesNotMatch(techModels, /github\.io/);

    // Ensure technical Tools page does not embed individual MCP SKU storefront checkout cards.
    assert.doesNotMatch(techModels, /standalone-roshi-ftr-mcp|polar\.sh\/checkout/i);
    assert.doesNotMatch(techModels, /26 local MCP servers/);
});
