/**
 * One of a report's totals: the figure, its label in small print below. An
 * ISK figure takes text-isk, the token every ISK figure in the app is drawn
 * in, as the killmail row draws its value.
 */
export default function ReportTotal({
  label,
  value,
  isk = false,
}: {
  label: string;
  value: string;
  isk?: boolean;
}) {
  return (
    <div className="text-right">
      <div
        className={`text-sm font-medium tabular-nums ${isk ? 'text-isk' : 'text-white'}`}
      >
        {value}
      </div>
      <div className="text-[11px] text-ink-faint">{label}</div>
    </div>
  );
}
