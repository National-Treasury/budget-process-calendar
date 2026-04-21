export interface BaseEntityFormProps<TValues> {
  initialValues?: Partial<TValues>;
  isSubmitting: boolean;
  submitError?: string;
  onCancel: () => void;
  onSubmit: (values: TValues) => Promise<void> | void;
}
