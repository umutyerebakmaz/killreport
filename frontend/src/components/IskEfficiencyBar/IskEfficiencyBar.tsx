import { formatISK } from '@/utils/formatISK';
import { formatPercent } from '@/utils/formatPercent';

interface IskEfficiencyBarProps {
  iskDestroyed: number;
  iskLost: number;
  /** Kills with the character as the only attacker, out of all kills. */
  solo?: { soloKills: number; kills: number };
}

/**
 * ISK efficiency, ISK destroyed as a share of all ISK destroyed and lost: the
 * headline percentage over a two-segment bar, then each side's ISK beside a
 * swatch. The loss side uses the darker destroyed-fill red, not the danger
 * red: next to the success green, danger is indistinguishable under
 * deuteranopia (ΔE 4.2), destroyed-fill is not (ΔE 19.7). Text stays in the
 * text inks; the swatches carry the colour. Given `solo`, a last line adds
 * the solo kills and their share of all kills.
 */
export default function IskEfficiencyBar({
  iskDestroyed,
  iskLost,
  solo,
}: IskEfficiencyBarProps) {
  const efficiency = formatPercent(iskDestroyed, iskDestroyed + iskLost);

  return (
    <div className="w-56 space-y-1.5">
      <div className="flex items-baseline justify-between">
        <span>ISK Efficiency</span>
        <span className="tabular-nums">{efficiency}</span>
      </div>
      <div
        role="img"
        aria-label={`ISK efficiency ${efficiency}`}
        className="flex h-2"
      >
        {iskDestroyed > 0 && (
          <div className="bg-success" style={{ flexGrow: iskDestroyed }} />
        )}
        {iskLost > 0 && (
          <div className="bg-destroyed-fill" style={{ flexGrow: iskLost }} />
        )}
      </div>
      <div className="flex justify-between text-xs text-ink-muted tabular-nums">
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="size-2 bg-success" />
          {`${formatISK(iskDestroyed)} destroyed`}
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="size-2 bg-destroyed-fill" />
          {`${formatISK(iskLost)} lost`}
        </span>
      </div>
      {solo && (
        <div className="flex items-baseline justify-between pt-1.5 border-t border-white/10">
          <span>Solo</span>
          <span className="tabular-nums">
            {`${solo.soloKills} · ${formatPercent(solo.soloKills, solo.kills)}`}
          </span>
        </div>
      )}
    </div>
  );
}
