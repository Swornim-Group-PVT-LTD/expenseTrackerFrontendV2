"use client";

import { useTranslation } from "react-i18next";

export default function TransactionRemarksInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const { t } = useTranslation();

  return (
    <label className="mt-4 block text-sm font-semibold text-gray-700">
      {t("Remarks")} <span className="font-normal text-gray-500">({t("Optional")})</span>
      <textarea
        rows={2}
        maxLength={255}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1 block w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-normal text-gray-800 focus:border-teal-700 focus:ring-teal-700"
      />
    </label>
  );
}
