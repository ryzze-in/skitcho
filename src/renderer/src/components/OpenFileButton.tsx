import { useRef, type ReactNode } from "react";
import { useAppStore } from "../store/useAppStore";
import { FolderOpenIcon } from "./Icons";

interface Props {
  className?: string;
  children?: ReactNode;
  icon?: boolean;
}

export function OpenFileButton({ className = "btn btn-ghost", children, icon = true }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const loadDesignBytes = useAppStore((state) => state.loadDesignBytes);

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        hidden
        accept=".pes,.pec,.dst,.exp,.jef,.phx,.phc"
        onChange={async (event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (!file) return;
          const bytes = new Uint8Array(await file.arrayBuffer());
          loadDesignBytes(bytes, file.name);
        }}
      />
      <button type="button" className={className} onClick={() => inputRef.current?.click()}>
        {icon ? <FolderOpenIcon size={18} /> : null}
        {children ?? "Datei öffnen"}
      </button>
    </>
  );
}
