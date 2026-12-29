import { create } from 'zustand';

export type ConfirmDialogVariant = 'danger' | 'primary';

export interface ConfirmOptions {
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: ConfirmDialogVariant;
}

export interface PromptOptions {
  title: string;
  description?: string;
  label?: string;
  placeholder?: string;
  defaultValue?: string;
  confirmLabel?: string;
  cancelLabel?: string;
}

type ActiveDialog =
  | ({ kind: 'confirm'; resolve: (ok: boolean) => void } & ConfirmOptions)
  | ({ kind: 'prompt'; resolve: (value: string | null) => void } & PromptOptions);

interface ConfirmStore {
  dialog: ActiveDialog | null;
  openConfirm: (options: ConfirmOptions) => Promise<boolean>;
  openPrompt: (options: PromptOptions) => Promise<string | null>;
  closeDialog: () => void;
}

export const useConfirmStore = create<ConfirmStore>((set, get) => ({
  dialog: null,

  openConfirm: (options) =>
    new Promise<boolean>((resolve) => {
      const prev = get().dialog;
      if (prev) {
        if (prev.kind === 'confirm') prev.resolve(false);
        else prev.resolve(null);
      }
      set({
        dialog: {
          kind: 'confirm',
          variant: 'primary',
          confirmLabel: 'Xác nhận',
          cancelLabel: 'Hủy',
          ...options,
          resolve,
        },
      });
    }),

  openPrompt: (options) =>
    new Promise<string | null>((resolve) => {
      const prev = get().dialog;
      if (prev) {
        if (prev.kind === 'confirm') prev.resolve(false);
        else prev.resolve(null);
      }
      set({
        dialog: {
          kind: 'prompt',
          confirmLabel: 'Xác nhận',
          cancelLabel: 'Hủy',
          ...options,
          resolve,
        },
      });
    }),

  closeDialog: () => set({ dialog: null }),
}));

/** Drop-in Promise replacement for browser window.confirm() */
export const confirmAction = (options: ConfirmOptions): Promise<boolean> =>
  useConfirmStore.getState().openConfirm(options);

/** Drop-in Promise replacement for browser window.prompt() */
export const promptAction = (options: PromptOptions): Promise<string | null> =>
  useConfirmStore.getState().openPrompt(options);

if (import.meta.hot) {
  import.meta.hot.accept(() => import.meta.hot?.invalidate());
}
