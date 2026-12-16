"use client";

import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui";

export function ConfirmDeleteButton({ action, label = "Delete", message = "Delete this record? This cannot be undone." }: { action: () => Promise<void>; label?: string; message?: string }) {
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!confirm(message)) e.preventDefault();
      }}
    >
      <Button type="submit" variant="danger">
        <Trash2 size={15} /> {label}
      </Button>
    </form>
  );
}
