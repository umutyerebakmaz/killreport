import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { ALL_QUEUES } from '@services/queue-names';
import { QUEUE_WORKER_NAMES } from './queue-workers';

const scripts = Object.keys(
  JSON.parse(readFileSync(join(__dirname, '../../../package.json'), 'utf8'))
    .scripts,
);

describe('QUEUE_WORKER_NAMES', () => {
  it('names a worker for every queue', () => {
    const missing = ALL_QUEUES.filter((name) => !QUEUE_WORKER_NAMES[name]);
    expect(missing).toEqual([]);
  });

  it('names real yarn scripts', () => {
    for (const [queue, name] of Object.entries(QUEUE_WORKER_NAMES)) {
      expect(scripts, queue).toContain(name);
    }
  });
});
