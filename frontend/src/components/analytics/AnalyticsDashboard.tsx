import type { ReactNode } from "react";
import PageCard from "../ui/PageCard";

export interface AnalyticsDashboardCard {
  label: string;
  value: string;
}

export default function AnalyticsDashboard({
  cards,
  children,
}: {
  cards: AnalyticsDashboardCard[];
  children: ReactNode;
}) {
  return (
    <>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {cards.map((card) => (
          <PageCard key={card.label} className="p-6">
            <p className="text-sm uppercase tracking-[0.18em] text-slate-500">{card.label}</p>
            <p className="mt-4 text-3xl font-semibold text-slate-950">{card.value}</p>
          </PageCard>
        ))}
      </div>
      {children}
    </>
  );
}
