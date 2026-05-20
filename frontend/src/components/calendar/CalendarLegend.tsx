import PageCard from "../ui/PageCard";

interface CalendarLegendProps {
  processTypes?: { id: number; name: string; color: string }[];
}

export default function CalendarLegend({ processTypes = [] }: CalendarLegendProps) {
  return (
    <PageCard className="flex flex-col gap-3 bg-white/70">
      {/* Public holiday legend */}
      <div className="flex items-center gap-2 text-sm text-slate-700">
        <span className="inline-flex rounded-full border border-[#8C1603]/25 bg-white px-3 py-1 text-xs font-semibold text-[#8C1603]">Public Holiday</span>
        Public and observed public holidays
      </div>

      {/* Process type legend */}
      {processTypes.length > 0 && (
        <>
          <div className="border-t border-slate-100" />
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">
              Process Types
            </span>
            {processTypes.map((pt) => (
              <div key={pt.id} className="flex items-center gap-2">
                <span
                  className="inline-block h-3 w-3 rounded-full ring-1 ring-black/5"
                  style={{ backgroundColor: pt.color }}
                />
                <span className="text-xs font-semibold text-slate-600">{pt.name}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </PageCard>
  );
}
