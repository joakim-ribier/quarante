// shadcn/ui's Sonner, on the notebook's card: its colours the page's, its
// words in the language shown.

import { useTranslation } from "react-i18next";
import { Toaster as Sonner, type ToasterProps } from "sonner";
import "./sonner.css";

export function Toaster(props: ToasterProps) {
  const { t } = useTranslation();
  return (
    <Sonner
      theme="light"
      richColors
      closeButton
      customAriaLabel={t("toasts")}
      toastOptions={{ closeButtonAriaLabel: t("closeToast") }}
      {...props}
    />
  );
}
