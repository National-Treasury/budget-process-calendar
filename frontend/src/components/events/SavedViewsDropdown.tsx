import { useState } from "react";
import type { SavedView } from "../../types";
import Button from "../ui/Button";
import Input from "../ui/Input";
import Select from "../ui/Select";

export default function SavedViewsDropdown({
  views,
  selectedViewId,
  onSelectView,
  onSaveView,
  onDeleteView,
  isSaving,
  isDeleting,
}: {
  views: SavedView[];
  selectedViewId: string;
  onSelectView: (value: string) => void;
  onSaveView: (name: string) => Promise<void>;
  onDeleteView: (id: number) => Promise<void>;
  isSaving?: boolean;
  isDeleting?: boolean;
}) {
  const [name, setName] = useState("");

  return (
    <div className="grid gap-3 rounded-3xl border border-slate-200 bg-white/85 p-4 md:grid-cols-[minmax(220px,1fr)_minmax(220px,1fr)_auto_auto] md:items-end">
      <Select
        label="Saved views"
        placeholder="Select a saved filter view"
        options={views.map((view) => ({ label: view.name, value: view.id }))}
        value={selectedViewId}
        onChange={(event) => onSelectView(event.target.value)}
      />
      <Input
        label="New view name"
        placeholder="e.g. Active July Reviews"
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      <Button
        variant="secondary"
        disabled={isSaving || !name.trim()}
        onClick={async () => {
          await onSaveView(name.trim());
          setName("");
        }}
      >
        {isSaving ? "Saving..." : "Save current view"}
      </Button>
      <Button
        variant="ghost"
        disabled={isDeleting || !selectedViewId}
        onClick={async () => {
          await onDeleteView(Number(selectedViewId));
          onSelectView("");
        }}
      >
        {isDeleting ? "Deleting..." : "Delete selected"}
      </Button>
    </div>
  );
}
