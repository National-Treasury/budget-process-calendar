export default function LoadingState({ message = "Loading data..." }: { message?: string }) {
  return (
    <div className="panel flex items-center gap-4 p-6 text-sm text-slate-600">
      <div className="h-4 w-4 animate-spin rounded-full border-2 border-treasury-200 border-t-treasury-700" />
      <span>{message}</span>
    </div>
  );
}
