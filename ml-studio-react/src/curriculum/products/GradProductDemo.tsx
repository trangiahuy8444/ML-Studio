import type { GradProductDemoId } from '../types';
import { ProductM1 } from './m1/ProductM1';
import { ProductM2 } from './m2/ProductM2';
import { ProductM11 } from './m11/ProductM11';

export function GradProductDemo({
  id,
  focus,
}: {
  id: GradProductDemoId;
  focus?: string;
}) {
  if (id === 'p-m1') return <ProductM1 focus={focus} />;
  if (id === 'p-m2') return <ProductM2 focus={focus} />;
  if (id === 'p-m11') return <ProductM11 focus={focus} />;
  return null;
}
