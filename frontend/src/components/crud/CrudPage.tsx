import type { ReactNode } from "react";
import PageContainer from "../layout/PageContainer";
import EmptyState from "../ui/EmptyState";
import ErrorState from "../ui/ErrorState";
import LoadingState from "../ui/LoadingState";
import Modal from "../ui/Modal";
import PageCard from "../ui/PageCard";
import DataTable, { type DataTableColumn } from "../ui/DataTable";

interface CrudPageProps<T> {
  title: string;
  description: string;
  action?: ReactNode;
  filters?: ReactNode;
  tableToolbar?: ReactNode;
  permissionNote?: ReactNode;
  pagination?: ReactNode;
  isLoading: boolean;
  isError: boolean;
  onRetry?: () => void;
  data?: T[];
  rowKey: (row: T) => string | number;
  columns: DataTableColumn<T>[];
  rowClassName?: (row: T) => string | undefined;
  tableClassName?: string;
  tableCardClassName?: string;
  emptyTitle: string;
  emptyDescription: string;
  emptyAction?: ReactNode;
  modalOpen: boolean;
  modalTitle: string;
  modalDescription?: string;
  onCloseModal: () => void;
  modalContent: ReactNode;
}

export default function CrudPage<T>({
  title,
  description,
  action,
  filters,
  tableToolbar,
  permissionNote,
  pagination,
  isLoading,
  isError,
  onRetry,
  data,
  rowKey,
  columns,
  rowClassName,
  tableClassName,
  tableCardClassName,
  emptyTitle,
  emptyDescription,
  emptyAction,
  modalOpen,
  modalTitle,
  modalDescription,
  onCloseModal,
  modalContent,
}: CrudPageProps<T>) {
  return (
    <PageContainer title={title} description={description} action={action}>
      {filters}
      {tableToolbar}
      {permissionNote}
      {isLoading ? <LoadingState message={`Loading ${title.toLowerCase()}...`} /> : null}
      {isError ? <ErrorState message={`${title} could not be loaded.`} onRetry={onRetry} /> : null}
      {!isLoading && !isError && data ? (
        <PageCard className={tableCardClassName}>
          <DataTable
            data={data}
            rowKey={rowKey}
            columns={columns}
            rowClassName={rowClassName}
            tableClassName={tableClassName}
            emptyState={<EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} />}
          />
          {pagination}
        </PageCard>
      ) : null}

      <Modal open={modalOpen} title={modalTitle} description={modalDescription} onClose={onCloseModal}>
        {modalContent}
      </Modal>
    </PageContainer>
  );
}
