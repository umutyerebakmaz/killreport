/** One of a report's totals: the figure, its label in small print below. */
export default function ReportTotal({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="text-right">
      <div className="text-sm font-medium text-white tabular-nums">{value}</div>
      <div className="text-[11px] text-ink-faint">{label}</div>
    </div>
  );
}
