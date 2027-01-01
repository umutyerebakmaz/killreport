import { render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

type Options = { skip: boolean; variables: { scope?: object } };
const subscription = vi.fn<(options: Options) => unknown>(() => ({}));
const none = () => ({ data: undefined, loading: false });

vi.mock('@/generated/graphql', () => ({
  KillmailOrderBy: { TimeDesc: 'timeDesc' },
  useKillmailsQuery: () => none(),
  useKillmailsDateCountsQuery: () => none(),
  useNewKillmailSubscription: (options: Options) => subscription(options),
}));
vi.mock('@/components/KillmailsTable', () => ({ default: () => null }));
vi.mock('@/components/Paginator/Paginator', () => ({ default: () => null }));
vi.mock('@/components/TopEntitySidebar/TopEntitySidebar', () => ({
  default: () => null,
}));

import KillmailsTab from './KillmailsTab';

function open(currentPage: number) {
  render(
    <KillmailsTab
      scope={{ regionId: 41 }}
      currentPage={currentPage}
      pageSize={25}
      onPageChange={() => {}}
      onPageSizeChange={() => {}}
    />,
  );
  return subscription.mock.lastCall?.[0];
}

describe('KillmailsTab live feed', () => {
  beforeEach(() => subscription.mockClear());

  it('follows its own place on the first page', () => {
    expect(open(1)).toMatchObject({
      skip: false,
      variables: { scope: { regionId: 41 } },
    });
  });

  it('is off on later pages', () => {
    expect(open(2)?.skip).toBe(true);
  });
});
