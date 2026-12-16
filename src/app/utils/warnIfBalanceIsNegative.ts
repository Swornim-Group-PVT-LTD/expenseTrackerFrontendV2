import type { TFunction } from "i18next";
import Swal from "sweetalert2";

export function warnIfBalanceIsNegative(
  closingBalance: number | undefined,
  t: TFunction,
) {
  if (closingBalance === undefined || closingBalance >= 0) return;

  void Swal.fire({
    icon: "warning",
    title: t("Negative balance"),
    text: t("The balance for this entry’s date is below zero."),
  });
}
