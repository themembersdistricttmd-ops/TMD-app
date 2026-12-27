"use client";

import { useRef } from "react";

export default function DeleteSubmissionButton({ id, action }: { id: string; action: (formData: FormData) => void }) {
  const formRef = useRef<HTMLFormElement>(null);
  return (
    <form ref={formRef} action={action}>
      <input type="hidden" name="id" value={id} />
      <button
        type="button"
        onClick={() => {
          if (window.confirm("Permanently delete this release and its uploaded audio and cover art? This also removes it from public TMD Music.")) {
            formRef.current?.requestSubmit();
          }
        }}
        className="rounded-xl border border-red-400/30 px-5 py-3 text-xs font-bold text-red-200 hover:border-red-300 hover:bg-red-300/10"
      >
        Delete release
      </button>
    </form>
  );
}
