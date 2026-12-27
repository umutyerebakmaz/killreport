import { describe, expect, it } from 'vitest';
import { dogmaAttributeRow, dogmaEffectRow } from './dogma-rows';

describe('dogmaAttributeRow', () => {
  it('stores what ESI sends', () => {
    expect(
      dogmaAttributeRow({
        name: 'maxVelocity',
        display_name: 'Maximum Velocity',
        description: 'Maximum velocity of ship',
        unit_id: 11,
        icon_id: 1389,
        default_value: 0,
        published: true,
        high_is_good: true,
      }),
    ).toEqual({
      name: 'maxVelocity',
      display_name: 'Maximum Velocity',
      description: 'Maximum velocity of ship',
      unit_id: 11,
      icon_id: 1389,
      default_value: 0,
      published: true,
      stackable: false,
      high_is_good: true,
    });
  });

  it('reads an absent boolean as false and an empty text as null', () => {
    expect(dogmaAttributeRow({ name: 'x', display_name: '' })).toEqual({
      name: 'x',
      display_name: null,
      description: null,
      unit_id: null,
      icon_id: null,
      default_value: null,
      published: false,
      stackable: false,
      high_is_good: false,
    });
  });
});

describe('dogmaEffectRow', () => {
  it('keeps effect category 0', () => {
    expect(
      dogmaEffectRow({ name: 'loPower', effect_category: 0, published: true }),
    ).toMatchObject({ effect_category: 0, published: true });
  });

  it('reads an absent boolean as false and an empty text as null', () => {
    expect(dogmaEffectRow({ name: 'x', description: '' })).toEqual({
      name: 'x',
      display_name: null,
      description: null,
      effect_category: null,
      pre_expression: null,
      post_expression: null,
      icon_id: null,
      published: false,
      is_offensive: false,
      is_assistance: false,
      disallow_auto_repeat: false,
    });
  });
});
