import { GraphQLError } from 'graphql';

/** Creating, editing and previewing a report belong to a logged-in character. */
export function requireCharacterId(context: {
  user?: { characterId: number };
}): number {
  const characterId = context.user?.characterId;
  if (!characterId) {
    throw new GraphQLError('Not authenticated', {
      extensions: { code: 'UNAUTHENTICATED' },
    });
  }
  return characterId;
}

/** A GraphQL range input as the services take it. */
export const toRangeInput = (r: {
  solarSystemId: number;
  start: string;
  end: string;
}) => ({ systemId: r.solarSystemId, start: r.start, end: r.end });
