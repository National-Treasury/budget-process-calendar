import type { ReactNode } from "react";
import PageContainer from "../layout/PageContainer";

export default function CalendarToolbar({
  title,
  description,
  actions,
  children,
}: {
  title: string;
  description: string;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <PageContainer title={title} description={description} action={actions}>
      {children}
    </PageContainer>
  );
}
