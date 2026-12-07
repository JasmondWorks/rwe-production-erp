"use client";

import Modal from "../../modal";
import { Loader } from "../../loader";
import { P } from "../../typography";

/** Blocking progress indicator for a step the user must not interrupt. */
export function LoaderModal({
  isOpen,
  message = "Working…",
}: {
  isOpen: boolean;
  message?: string;
}) {
  return (
    <Modal isOpen={isOpen} onClose={() => undefined} className="sm:max-w-xs">
      <div className="flex flex-col items-center gap-3 py-4">
        <Loader className="size-7" />
        <P>{message}</P>
      </div>
    </Modal>
  );
}
