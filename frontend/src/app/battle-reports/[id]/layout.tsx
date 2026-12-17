import { battleReportShareText } from '@/lib/shareCard/battleReportShare';
import {
  loadBattleReportShare,
  SHARE_METADATA_REVALIDATE,
  shareMetadata,
} from '@/lib/shareCard/shareRoute';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  return shareMetadata(
    () => loadBattleReportShare(params, SHARE_METADATA_REVALIDATE),
    battleReportShareText,
  );
}

export default function BattleReportLayout({
  children,
}: {
  children: ReactNode;
}) {
  return children;
}
