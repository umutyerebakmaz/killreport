/**
 * Character Resolvers Barrel Export
 *
 * This index file re-exports all character resolvers using the barrel pattern.
 * This allows clean imports in the parent index.ts:
 * `import { characterQueries, characterFields, characterStatsQueries } from './character'`
 */

export {
  characterCorporationHistoryFields,
  characterCorporationHistoryQueries,
} from './corporation-history';
export { characterFields } from './fields';
export { characterQueries } from './queries';
export { characterStatsQueries } from './stats-queries';
