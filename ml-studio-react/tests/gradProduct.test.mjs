import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GRAD_MODULES, getModule } from '../src/curriculum/index.ts';

test('Modules 1-8 and 11 have product in Batch 5 while Modules 9-10 remain without product', () => {
  const expected = new Map([
    [1, { demoId: 'p-m1', title: 'Ứng dụng định giá nhà có khoảng tin cậy' }],
    [2, { demoId: 'p-m2', title: 'Bảng dự báo bán hàng' }],
    [3, { demoId: 'p-m3', title: 'Máy huấn luyện mô hình' }],
    [4, { demoId: 'p-m4', title: 'Hệ thống sàng lọc khối u' }],
    [5, { demoId: 'p-m5', title: 'Hệ thống duyệt khoản vay' }],
    [6, { demoId: 'p-m6', title: 'Phân khúc khách hàng và phát hiện khách bất thường' }],
    [7, { demoId: 'p-m7', title: 'App đọc chữ số viết tay' }],
    [8, { demoId: 'p-m8', title: 'Trợ lý hỏi đáp tài liệu khóa học' }],
    [11, { demoId: 'p-m11', title: 'Trợ lý chăm sóc khách hàng' }],
  ]);

  for (const [id, info] of expected.entries()) {
    const mod = getModule(id);
    assert(mod?.product, `Module ${id} must define product`);
    assert.equal(mod.product.demoId, info.demoId);
    assert.equal(mod.product.title, info.title);
  }

  for (let id = 9; id <= 10; id++) {
    const mod = getModule(id);
    assert(mod, `Module ${id} should exist`);
    assert.equal(mod.product, undefined, `Module ${id} must not have product yet`);
  }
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
