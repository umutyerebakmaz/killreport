import { xPages } from '@helpers/x-pages';
import { esiClient } from '@services/esi-client';

export class ItemGroupService {
  /**
   * Every item group ID, all pages of the list. A page that cannot be read
   * throws, so a partial list is never returned.
   */
  static async getItemGroupIds(): Promise<number[]> {
    const path = `/latest/universe/groups/`;
    const first = await esiClient.get<number[]>(path);
    const ids = [...first.data];
    const pages = xPages(first.headers) ?? 1;
    for (let page = 2; page <= pages; page++) {
      const response = await esiClient.get<number[]>(path, {
        params: { page },
      });
      ids.push(...response.data);
    }
    return ids;
  }

  static async getItemGroupInfo(itemGroupId: number) {
    const response = await esiClient.get<any>(
      `/latest/universe/groups/${itemGroupId}/`,
    );
    return response.data;
  }
}
