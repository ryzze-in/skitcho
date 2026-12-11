import { useAppStore } from "../store/useAppStore";
import { AlertIcon, CheckIcon, CloseIcon, SparkleIcon } from "./Icons";

export function Toast() {
  const toast = useAppStore((state) => state.toast);
  const dismiss = useAppStore((state) => state.dismissToast);
  if (!toast) return null;

  const Icon =
    toast.kind === "error" ? AlertIcon : toast.kind === "success" ? CheckIcon : SparkleIcon;

  return (
    <div className={`toast toast-${toast.kind}`} role="status">
      <span className="toast-icon">
        <Icon size={18} />
      </span>
      <span className="toast-message">{toast.message}</span>
      <button type="button" className="toast-close" onClick={dismiss} aria-label="Hinweis schließen">
        <CloseIcon size={16} />
      </button>
    </div>
  );
}
