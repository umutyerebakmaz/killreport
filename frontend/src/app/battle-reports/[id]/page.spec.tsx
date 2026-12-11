import { render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { recordView } = vi.hoisted(() => ({
  recordView: vi.fn(async () => ({ data: { recordBattleReportView: true } })),
}));

vi.mock('@/components/Loader/Loader', () => ({ default: () => null }));

vi.mock('next/navigation', () => ({
  useParams: () => ({ id: 'abcDEF1234' }),
}));

vi.mock('@/generated/graphql', () => ({
  // Loading is enough: the count must not wait for the report.
  useBattleReportQuery: () => ({ data: undefined, loading: true, error: null }),
  useRecordBattleReportViewMutation: () => [recordView],
}));

import BattleReportPage from './page';

beforeEach(() => {
  recordView.mockClear();
  window.sessionStorage.clear();
});

describe('BattleReportPage views', () => {
  it('counts one view when the page opens', () => {
    render(<BattleReportPage />);
    expect(recordView).toHaveBeenCalledTimes(1);
    expect(recordView).toHaveBeenCalledWith({
      variables: { id: 'abcDEF1234' },
    });
  });

  it('does not count again in the same browser session', () => {
    render(<BattleReportPage />).unmount();
    render(<BattleReportPage />);
    expect(recordView).toHaveBeenCalledTimes(1);
  });
});
