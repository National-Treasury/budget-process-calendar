import EmptyState from "../ui/EmptyState";

export default function CalendarEmptyState({ title, description }: { title: string; description: string }) {
  return <EmptyState title={title} description={description} />;
}
