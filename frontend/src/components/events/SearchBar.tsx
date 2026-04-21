import Button from "../ui/Button";
import Input from "../ui/Input";

export default function SearchBar({
  value,
  onChange,
  onClear,
  label = "Search",
  placeholder = "Search events",
}: {
  value: string;
  onChange: (value: string) => void;
  onClear?: () => void;
  label?: string;
  placeholder?: string;
}) {
  return (
    <div className="flex w-full items-end gap-2">
      <div className="min-w-0 flex-1">
        <Input label={label} placeholder={placeholder} value={value} onChange={(event) => onChange(event.target.value)} />
      </div>
      {value ? (
        <Button variant="ghost" className="mb-0.5 shrink-0" onClick={() => onClear?.()}>
          Clear
        </Button>
      ) : null}
    </div>
  );
}
