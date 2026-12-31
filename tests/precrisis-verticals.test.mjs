import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (rel) => readFile(path.join(root, rel), 'utf8');

const EXPECTED_PRECRISIS_URLS = [
  'https://precrisis.ai/areas-we-serve.html',
  'https://wayfinder.precrisis.ai/',
  'https://psychedelic-concierge.precrisis.ai/',
  'https://pastoral-care.precrisis.ai/',
  'https://christian-therapy.precrisis.ai/',
  'https://biblical-therapy.precrisis.ai/',
  'https://military.precrisis.ai/',
  'https://veterans-va.precrisis.ai/',
  'https://schools.precrisis.ai/',
];

test('technology.html and service-precrisis.html showcase the 4-layer onion architecture and all 7 verticals + capstone', async () => {
  const [technologyHtml, serviceHtml, projectsText] = await Promise.all([
    read('technology.html'),
    read('service-precrisis.html'),
    read('data/projects.json'),
  ]);

  const precrisisBand = technologyHtml.match(/<section class="precrisis-verticals-band"[\s\S]*?<\/section>/)?.[0] || '';
  assert.ok(precrisisBand, 'technology.html must include precrisis-verticals-band');

  for (const label of ['technology.html showcase', 'service-precrisis.html']) {
    const target = label === 'technology.html showcase' ? precrisisBand : serviceHtml;
    assert.match(target, /TWiN Core Modelfile/i, `${label} must name Layer 1 TWiN Core Modelfile`);
    assert.match(target, /SHA-256/i, `${label} must explain SHA-256 sealing`);
    assert.match(target, /DBOPFS/i, `${label} must explain local DBOPFS Knowledge Packs`);
    assert.match(target, /Downstream Org White-Labels|Cascading Org White-Labels/i, `${label} must explain Layer 3 cascading org white-labels`);
    assert.match(target, /Individual User Preferences|On-Device User Preferences/i, `${label} must explain Layer 4 user preferences`);
    assert.match(target, /Powered by TWiN/i, `${label} must preserve Powered by TWiN attribution`);
    assert.match(target, /Psychedelic Concierge/i, `${label} must showcase the Psychedelic Concierge Capstone`);

    for (const url of EXPECTED_PRECRISIS_URLS) {
      assert.ok(target.includes(`href="${url}"`), `${label} must link to ${url}`);
    }

    assert.doesNotMatch(target, /github\.com|github\.io/i, `${label} must not substitute GitHub URLs`);
    assert.doesNotMatch(target, /polar\.sh|polar_cl_/i, `${label} must not include Polar links`);
    assert.doesNotMatch(target, /buy\.stripe\.com/i, `${label} must not include Stripe checkout links`);
    assert.doesNotMatch(target, /planning baseline|written agreement before work begins|per service hour/i, `${label} must avoid contracting framing`);
  }

  const noscript = technologyHtml.match(/<noscript>([\s\S]*?)<\/noscript>/)?.[1] || '';
  for (const url of EXPECTED_PRECRISIS_URLS) {
    assert.ok(noscript.includes(`href="${url}"`), `technology.html noscript fallback must expose ${url}`);
  }

  const projects = JSON.parse(projectsText);
  const precrisis = projects.published.find((p) => p.slug === 'precrisis');
  assert.ok(precrisis, 'data/projects.json must contain precrisis');
  assert.equal(precrisis.areasWeServeUrl, 'https://precrisis.ai/areas-we-serve.html');
  assert.equal(precrisis.verticals.length, 8);
  for (const v of precrisis.verticals) {
    assert.ok(EXPECTED_PRECRISIS_URLS.includes(v.url), `unexpected vertical url ${v.url}`);
  }
});
