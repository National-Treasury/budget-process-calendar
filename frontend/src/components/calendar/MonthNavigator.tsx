import Button from "../ui/Button";

export default function MonthNavigator({
  label,
  onPrevious,
  onNext,
  onToday,
  disablePrevious = false,
  disableNext = false,
}: {
  label: string;
  onPrevious: () => void;
  onNext: () => void;
  onToday: () => void;
  disablePrevious?: boolean;
  disableNext?: boolean;
}) {
  return (
    <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
      <div>
        <p className="text-sm uppercase tracking-[0.22em] text-slate-500">Month View</p>
        <h2 className="mt-2 text-3xl font-semibold text-slate-950">{label}</h2>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="ghost" onClick={onPrevious} disabled={disablePrevious}>
          Previous
        </Button>
        <Button variant="ghost" onClick={onToday}>
          Current month
        </Button>
        <Button onClick={onNext} disabled={disableNext}>
          Next
        </Button>
      </div>
    </div>
  );
}
