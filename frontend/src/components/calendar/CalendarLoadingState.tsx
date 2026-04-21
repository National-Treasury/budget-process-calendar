import LoadingState from "../ui/LoadingState";

export default function CalendarLoadingState({ message }: { message?: string }) {
  return <LoadingState message={message ?? "Loading calendar view..."} />;
}
