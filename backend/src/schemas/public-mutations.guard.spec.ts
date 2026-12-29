import fs from 'fs';
import path from 'path';
import { buildSchema } from 'graphql';
import { describe, expect, it } from 'vitest';

/**
 * Anyone can call a mutation whose resolver does not check `context.user`.
 * Seventeen of them could fill the queues or empty the cache without a login
 * until they were removed. Add a new mutation to one of these lists; one that
 * works without login needs a reason.
 */
const REQUIRES_LOGIN = [
  'createBattleReport',
  'deleteBattleReport',
  'refreshSession',
  'removeDiscordWebhook',
  'revokeSession',
  'setDiscordWebhook',
  'syncMyKillmails',
  'track',
  'untrack',
  'updateBattleReport',
];

const WORKS_WITHOUT_LOGIN: Record<string, string> = {
  _empty: 'placeholder the schema files extend; it has no resolver',
  login: 'starts the login',
  logout: 'only ends the session the caller presents',
  recordBattleReportView: 'counts visitors, who are mostly not logged in',
  shareIntelReport: 'visitors share scans without an account',
};

describe('public mutations guard', () => {
  it('lists every mutation as requiring login or not', () => {
    const schema = buildSchema(
      fs.readFileSync(
        path.resolve(__dirname, '../generated-schema.graphql'),
        'utf8',
      ),
    );
    const mutations = Object.keys(schema.getMutationType()!.getFields());

    expect(mutations.sort()).toEqual(
      [...REQUIRES_LOGIN, ...Object.keys(WORKS_WITHOUT_LOGIN)].sort(),
    );
  });
});
