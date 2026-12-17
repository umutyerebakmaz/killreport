import { BattleReportShareCard } from '@/components/ShareCard';
import { battleReportShareProps } from '@/lib/shareCard/battleReportShare';
import { loadShareCardFonts } from '@/lib/shareCard/fonts';
import { SHARE_CARD_SIZE } from '@/lib/shareCard/palette';
import {
  loadBattleReportShare,
  SHARE_IMAGE_FETCH_REVALIDATE,
  shareNotFound,
} from '@/lib/shareCard/shareRoute';
import { ImageResponse } from 'next/og';

export const size = SHARE_CARD_SIZE;
export const contentType = 'image/png';
export const alt = 'Battle report share card';
/** ISR: each id is rendered on its first request, then served from the cache. */
export const dynamic = 'force-static';
/** Late killmails and team edits change a report, so the image is remade every 15 minutes. */
export const revalidate = 900;

export default async function Image({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const report = await loadBattleReportShare(
    params,
    SHARE_IMAGE_FETCH_REVALIDATE,
  );
  if (!report) return shareNotFound();

  const fonts = await loadShareCardFonts();
  return new ImageResponse(
    <BattleReportShareCard p={battleReportShareProps(report)} />,
    { ...size, fonts },
  );
}
