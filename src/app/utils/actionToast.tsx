import { Pencil, Trash2 } from "lucide-react";
import { toast } from "react-toastify";

export const actionToast = {
  edited: (message: string) =>
    toast.success(message, { icon: <Pencil aria-hidden="true" /> }),
  deleted: (message: string) =>
    toast.success(message, { icon: <Trash2 aria-hidden="true" /> }),
};
