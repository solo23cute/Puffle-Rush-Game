import test from 'node:test';
import assert from 'node:assert/strict';
import { createEggGenome, eggGenomeSummary } from '../src/egg-genetics.js';

const egg = {
  biome: 'underwateratlantis',
  rarity: 'epic',
  pattern: 'waves',
  shell: '#4fd8f0',
  spot: '#ffd6f5',
};

test('egg genomes are deterministic and safe to reuse in previews and hatching', () => {
  const first = createEggGenome(egg);
  const second = createEggGenome(egg);
  assert.deepEqual(first, second);
  assert.equal(first.version, 1);
  assert.equal(first.genes.core, 'tidal');
  assert.equal(first.phenotype.roll, first.genes.locomotion);
  assert.equal(Object.isFrozen(first.genes), true);
});

test('realm science themes produce distinct elemental signatures', () => {
  assert.equal(createEggGenome({ biome: 'lavavolcano' }).genes.core, 'thermal');
  assert.equal(createEggGenome({ biome: 'crystalcavern' }).genes.shell, 'crystal-lattice');
  assert.equal(createEggGenome({ biome: 'mushroomforest' }).genes.core, 'verdant');
  assert.equal(createEggGenome({ biome: 'starlightcosmos' }).genes.core, 'starlight');
});

test('rarity changes phenotype expression, not gameplay power', () => {
  const common = createEggGenome({ ...egg, rarity: 'common' });
  const celestial = createEggGenome({ ...egg, rarity: 'celestial' });
  assert.ok(celestial.phenotype.expression > common.phenotype.expression);
  assert.deepEqual(celestial.genes, createEggGenome({ ...egg, rarity: 'celestial' }).genes);
  assert.equal('speed' in celestial.phenotype, false);
  assert.equal('damage' in celestial.phenotype, false);
});

test('genome summaries are readable and malformed inputs are safe', () => {
  assert.match(eggGenomeSummary(createEggGenome(egg)), /tidal/);
  assert.equal(eggGenomeSummary(null), '');
});
