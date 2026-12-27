/**
 * The database row of an ESI dogma attribute or effect, without its id.
 *
 * ESI's dogma routes send a boolean only when it is `true`, so an absent one
 * is `false`. A number is stored as sent: 0 is a value, not a missing one. An
 * empty text becomes `null`. The Rust workers store the same.
 */

/** `GET /dogma/attributes/{id}/`, the fields the table stores. */
export interface EsiDogmaAttribute {
  name: string;
  display_name?: string;
  description?: string;
  unit_id?: number;
  icon_id?: number;
  default_value?: number;
  published?: boolean;
  stackable?: boolean;
  high_is_good?: boolean;
}

/** `GET /dogma/effects/{id}/`, the fields the table stores. */
export interface EsiDogmaEffect {
  name: string;
  display_name?: string;
  description?: string;
  effect_category?: number;
  pre_expression?: number;
  post_expression?: number;
  icon_id?: number;
  published?: boolean;
  is_offensive?: boolean;
  is_assistance?: boolean;
  disallow_auto_repeat?: boolean;
}

export function dogmaAttributeRow(info: EsiDogmaAttribute) {
  return {
    name: info.name,
    display_name: info.display_name || null,
    description: info.description || null,
    unit_id: info.unit_id ?? null,
    icon_id: info.icon_id ?? null,
    default_value: info.default_value ?? null,
    published: info.published ?? false,
    stackable: info.stackable ?? false,
    high_is_good: info.high_is_good ?? false,
  };
}

export function dogmaEffectRow(info: EsiDogmaEffect) {
  return {
    name: info.name,
    display_name: info.display_name || null,
    description: info.description || null,
    effect_category: info.effect_category ?? null,
    pre_expression: info.pre_expression ?? null,
    post_expression: info.post_expression ?? null,
    icon_id: info.icon_id ?? null,
    published: info.published ?? false,
    is_offensive: info.is_offensive ?? false,
    is_assistance: info.is_assistance ?? false,
    disallow_auto_repeat: info.disallow_auto_repeat ?? false,
  };
}
