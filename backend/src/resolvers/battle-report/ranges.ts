/** A GraphQL range input as the services take it. */
export const toRangeInput = (r: {
  solarSystemId: number;
  start: string;
  end: string;
}) => ({ systemId: r.solarSystemId, start: r.start, end: r.end });
