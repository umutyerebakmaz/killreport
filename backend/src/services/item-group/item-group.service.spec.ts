import { beforeEach, describe, expect, it, vi } from 'vitest';

const get = vi.hoisted(() => vi.fn());
vi.mock('@services/esi-client', () => ({ esiClient: { get } }));

import { ItemGroupService } from './item-group.service';

const page = (ids: number[]) => ({ data: ids, headers: { 'x-pages': '2' } });

describe('ItemGroupService.getItemGroupIds', () => {
  beforeEach(() => get.mockReset());

  it('reads every page of the group list', async () => {
    get.mockImplementation(async (_path, opts) =>
      opts?.params?.page === 2 ? page([3]) : page([1, 2]),
    );

    expect(await ItemGroupService.getItemGroupIds()).toEqual([1, 2, 3]);
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('fails when a page cannot be read, rather than return a partial list', async () => {
    get.mockImplementation(async (_path, opts) => {
      if (opts?.params?.page === 2) throw new Error('ESI 500');
      return page([1, 2]);
    });

    await expect(ItemGroupService.getItemGroupIds()).rejects.toThrow('ESI 500');
  });
});
