import type { GradProductDemoId } from '../types';
import { ProductM1 } from './m1/ProductM1';
import { ProductM2 } from './m2/ProductM2';
import { ProductM3 } from './m3/ProductM3';
import { ProductM4 } from './m4/ProductM4';
import { ProductM5 } from './m5/ProductM5';
import { ProductM6 } from './m6/ProductM6';
import { ProductM7 } from './m7/ProductM7';
import { ProductM8 } from './m8/ProductM8';
import { ProductM9 } from './m9/ProductM9';
import { ProductM10 } from './m10/ProductM10';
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
  if (id === 'p-m3') return <ProductM3 focus={focus} />;
  if (id === 'p-m4') return <ProductM4 focus={focus} />;
  if (id === 'p-m5') return <ProductM5 focus={focus} />;
  if (id === 'p-m6') return <ProductM6 focus={focus} />;
  if (id === 'p-m7') return <ProductM7 focus={focus} />;
  if (id === 'p-m8') return <ProductM8 focus={focus} />;
  if (id === 'p-m9') return <ProductM9 focus={focus} />;
  if (id === 'p-m10') return <ProductM10 focus={focus} />;
  if (id === 'p-m11') return <ProductM11 focus={focus} />;
  return null;
}
