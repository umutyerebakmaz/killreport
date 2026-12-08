import prisma from '@services/prisma';

/**
 * Finds local pilots by their exact name (case included: the game gives names
 * as they are spelled), on the `characters(name)` index. A name we do not
 * have is left out of the map.
 */
export async function findCharacterIds(
  names: string[],
): Promise<Map<string, number>> {
  if (names.length === 0) return new Map();
  const rows = await prisma.$queryRaw<{ id: number; name: string }[]>`
    SELECT id, name FROM characters WHERE name = ANY(${names}::text[])
  `;
  return new Map(rows.map((row) => [row.name, row.id]));
}
