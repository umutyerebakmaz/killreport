import EveImage from '@/components/ui/EveImage';

export interface UnitImageUnit {
  alliance?: { id: number } | null;
  corporation?: { id: number } | null;
  character?: { id: number } | null;
}

/** A team unit's logo: the alliance, corporation or pilot portrait it names. */
export default function UnitImage({
  unit,
  name,
  size = 32,
}: {
  unit: UnitImageUnit;
  name: string;
  size?: number;
}) {
  if (unit.alliance) {
    return (
      <EveImage kind="alliance" id={unit.alliance.id} name={name} size={size} />
    );
  }
  if (unit.corporation) {
    return (
      <EveImage
        kind="corporation"
        id={unit.corporation.id}
        name={name}
        size={size}
      />
    );
  }
  if (unit.character) {
    return (
      <EveImage
        kind="character"
        id={unit.character.id}
        name={name}
        size={size}
      />
    );
  }
  return (
    <div
      style={{ width: size, height: size }}
      className="shrink-0 bg-surface-inset"
    />
  );
}
