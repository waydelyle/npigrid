"use client";

import { useEffect, useRef, useState } from "react";
import { MAX_EDI_BYTES } from "@/lib/edi/x12-core";

/** Clear, paste, and choosing another source must all supersede an in-flight file. */
export function useEdiFileReader(onRead: (content: string, name: string) => void) {
  const active = useRef<FileReader | null>(null);
  const [loading, setLoading] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);

  useEffect(() => () => {
    const previous = active.current;
    active.current = null;
    previous?.abort();
  }, []);

  function cancelRead() {
    const previous = active.current;
    active.current = null;
    previous?.abort();
    setLoading(false);
    setFileError(null);
  }

  function loadLocalFile(file: File) {
    cancelRead();
    if (file.size > MAX_EDI_BYTES) {
      setFileError(
        `File exceeds ${Math.round(MAX_EDI_BYTES / (1024 * 1024))} MB local browser safety limit.`
      );
      return;
    }
    const reader = new FileReader();
    active.current = reader;
    setLoading(true);
    reader.onload = () => {
      if (active.current !== reader) return;
      active.current = null;
      setLoading(false);
      onRead(typeof reader.result === "string" ? reader.result : "", file.name);
    };
    const fail = () => {
      if (active.current !== reader) return;
      active.current = null;
      setLoading(false);
      setFileError("Unable to read file locally in browser.");
    };
    reader.onerror = fail;
    try {
      reader.readAsText(file);
    } catch {
      fail();
    }
  }

  return { loading, fileError, loadLocalFile, cancelRead };
}
