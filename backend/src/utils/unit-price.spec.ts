import { describe, expect, it } from 'vitest';
import {
  BPC_VALUE,
  CAPSULE_VALUE,
  hullUnitPrice,
  itemUnitPrice,
  type PriceInfo,
} from './unit-price';

const info = (over: Partial<PriceInfo> = {}): PriceInfo => ({
  price: 500,
  groupId: 25,
  isBlueprint: false,
  ...over,
});

describe('hullUnitPrice', () => {
  it('prices a capsule at the flat value by group 29', () => {
    expect(CAPSULE_VALUE).toBe(10000);
    expect(hullUnitPrice(info({ groupId: 29, price: 123 }))).toBe(10000);
  });

  it('prices any other hull, or one with no group, at its price', () => {
    expect(hullUnitPrice(info())).toBe(500);
    expect(hullUnitPrice(info({ groupId: null }))).toBe(500);
  });
});

describe('itemUnitPrice', () => {
  it('prices a blueprint copy at 0.01', () => {
    expect(BPC_VALUE).toBe(0.01);
    expect(itemUnitPrice(info({ isBlueprint: true }), 2)).toBe(0.01);
  });

  it('prices a blueprint original or a plain item at its price', () => {
    expect(itemUnitPrice(info({ isBlueprint: true }), 1)).toBe(500);
    expect(itemUnitPrice(info({ isBlueprint: true }), null)).toBe(500);
    expect(itemUnitPrice(info(), 2)).toBe(500);
  });
});
