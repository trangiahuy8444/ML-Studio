import type { GradProductDemoId } from '../types';
import { ProductM11 } from './m11/ProductM11';

export function GradProductDemo({
  id,
  focus,
}: {
  id: GradProductDemoId;
  focus?: string;
}) {
  if (id === 'p-m11') return <ProductM11 focus={focus} />;
  return null;
}
