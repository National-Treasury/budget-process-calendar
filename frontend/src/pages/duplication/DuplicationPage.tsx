import AppShell from "../../components/layout/AppShell";
import PageContainer from "../../components/layout/PageContainer";
import PageCard from "../../components/ui/PageCard";
import { DuplicationWizard } from "../../components/duplication/DuplicationWizard";

export default function DuplicationPage() {
  return (
    <AppShell>
      <PageContainer
        title="Financial Year Duplication"
        description=""
      >
        <DuplicationWizard />
      </PageContainer>
    </AppShell>
  );
}
