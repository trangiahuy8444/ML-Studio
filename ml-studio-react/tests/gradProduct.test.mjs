import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GRAD_MODULES, getModule } from '../src/curriculum/index.ts';

test('only Module 11 has product in Batch 1 and Modules 1-10 remain without product', () => {
  for (let id = 1; id <= 10; id++) {
    const mod = getModule(id);
    assert(mod, `Module ${id} should exist`);
    assert.equal(mod.product, undefined, `Module ${id} must not have product yet`);
  }
  const m11 = getModule(11);
  assert(m11?.product, 'Module 11 must define product');
  assert.equal(m11.product.demoId, 'p-m11');
  assert.equal(m11.product.title, 'Trợ lý chăm sóc khách hàng');
});

test('every module with product maps each unit 1-to-1 in order with non-empty fields', () => {
  for (const mod of GRAD_MODULES) {
    if (!mod.product) continue;
    const { product, units } = mod;
    assert(product.title.trim().length > 0);
    assert(product.pitch.trim().length > 0);
    assert.equal(product.tryThis.length, 3, `Module ${mod.id} tryThis must have 3 items`);
    for (const item of product.tryThis) {
      assert(item.trim().length > 0, `Module ${mod.id} tryThis item non-empty`);
    }

    assert.equal(product.parts.length, units.length, `Module ${mod.id} parts.length === units.length`);
    for (let i = 0; i < units.length; i++) {
      const part = product.parts[i];
      const unit = units[i];
      assert.equal(part.unitId, unit.id, `Module ${mod.id} part[${i}].unitId === units[${i}].id`);
      assert(part.name.trim().length > 0, `${unit.id} part.name`);
      assert(part.role.trim().length > 0, `${unit.id} part.role`);
      assert(part.breakIt.trim().length > 0, `${unit.id} part.breakIt`);
      assert(part.rebuild.trim().length > 0, `${unit.id} part.rebuild`);
      for (const ex of unit.exercises) {
        assert(
          part.rebuild.includes(ex.title),
          `${unit.id} part.rebuild should reference exercise "${ex.title}"`,
        );
      }
    }
  }
});
