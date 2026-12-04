import { Pencil, Trash2 } from "lucide-react";
import { toast } from "react-toastify";

export const actionToast = {
  edited: (message: string) =>
    toast.success(message, { icon: <Pencil className="text-blue-700" aria-hidden="true" /> }),
  deleted: (message: string) =>
    toast.success(message, { icon: <Trash2 className="text-red-700" aria-hidden="true" /> }),
};
