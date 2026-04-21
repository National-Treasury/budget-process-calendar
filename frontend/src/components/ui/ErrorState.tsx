import Button from "./Button";

export default function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="panel flex flex-col gap-4 p-6">
      <div>
        <h3 className="text-lg font-semibold text-slate-900">Something needs attention</h3>
        <p className="mt-2 text-sm text-slate-600">{message}</p>
      </div>
      {onRetry ? (
        <div>
          <Button variant="ghost" onClick={onRetry}>
            Retry
          </Button>
        </div>
      ) : null}
    </div>
  );
}
