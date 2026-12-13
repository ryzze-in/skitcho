import { useRef, type ReactNode } from "react";
import { useAppStore } from "../store/useAppStore";
import { FolderOpenIcon } from "./Icons";
import { useI18n } from "../i18n/useI18n";

interface Props {
  className?: string;
  children?: ReactNode;
  icon?: boolean;
  multiple?: boolean;
}

export function OpenFileButton({
  className = "btn btn-ghost",
  children,
  icon = true,
  multiple = true,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const addDesignFiles = useAppStore((state) => state.addDesignFiles);
  const { t } = useI18n();

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        hidden
        multiple={multiple}
        accept=".pes,.pec,.dst,.exp,.jef,.phx,.phc"
        onChange={async (event) => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = "";
          if (files.length === 0) return;
          const payload = await Promise.all(
            files.map(async (file) => ({
              bytes: new Uint8Array(await file.arrayBuffer()),
              fileName: file.name,
            })),
          );
          addDesignFiles(payload);
        }}
      />
      <button type="button" className={className} onClick={() => inputRef.current?.click()}>
        {icon ? <FolderOpenIcon size={18} /> : null}
        {children ?? t(multiple ? "Add designs" : "Open stitch file")}
      </button>
    </>
  );
}
