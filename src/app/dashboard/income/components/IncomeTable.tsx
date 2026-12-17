"use client";

import TransactionRemarksInput from "@/app/components/TransactionRemarksInput";
import { actionToast } from "@/app/utils/actionToast";
import { useTranslation } from "react-i18next";
import TableActionButton from "@/app/components/TableActionButton";
import { ClipLoader } from "react-spinners";
import { toast } from "react-toastify";
import { useEffect, useState } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeadCell,
  TableRow,
} from "flowbite-react";

import SearchInput from "@/app/components/SearchInput";
import {
  getIncomeService,
  deleteIncomeService,
  updateIncomeService,
} from "@/app/services/incomeService";
import { IncomeResponse } from "@/app/types/incomeType";
import { getIncomeCategoriesService } from "@/app/services/catalogueServices/incomeCatalogueService";
import { IncomeCategoryResponse } from "@/app/types/catalolgueType/incomeCatalogueType";
import { useBalanceVisibility } from "@/app/context/BalanceHideShowContext";
import { maskAmount } from "@/app/utils/maskAmount";

export default function IncomeTable({
  refreshTrigger,
  filteredData,
  onSuccess,
  onDataLoad,
  isFilterActive,
}: {
  refreshTrigger: number;
  filteredData?: IncomeResponse[] | null;
  onSuccess?: () => void;
  onDataLoad?: (data: IncomeResponse[]) => void;
  isFilterActive: boolean;
}) {
  const { t } = useTranslation();
  const [income, setIncome] = useState<IncomeResponse[]>([]);
  const [loading, setLoading] = useState(true);

  const [editingSn, setEditingSn] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({
    add_income: 0,
    income_category: "",
    remarks: "",
  });

  const [categories, setCategories] = useState<IncomeCategoryResponse[]>([]);

  const { isVisible } = useBalanceVisibility();

  const fetchIncome = async () => {
    setLoading(true);
    try {
      const data = await getIncomeService();
      setIncome(data);
      onDataLoad && onDataLoad(data);
    } catch (error) {
      console.error("Error fetching income:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const data = await getIncomeCategoriesService();
      setCategories(data);
    } catch (err) {
      console.error("Failed to fetch income categories:", err);
      toast.error(t("Failed to fetch income categories"));
    }
  };

  useEffect(() => {
    if (isFilterActive) {
      setIncome(filteredData || []);
      setLoading(false);
    } else {
      fetchIncome();
    }
    fetchCategories();
  }, [refreshTrigger, filteredData, isFilterActive]);

  const startEdit = (item: any) => {
    setEditingSn(item.sn);
    setEditForm({
      add_income: item.add_income,
      income_category: item.income_category,
      remarks: item.remarks ?? "",
    });
  };

  const cancelEdit = () => {
    setEditingSn(null);
    setEditForm({ add_income: 0, income_category: "", remarks: "" });
  };

  const renderRemarksInput = () => (
    <TransactionRemarksInput
      value={editForm.remarks}
      onChange={(remarks) => setEditForm((prev) => ({ ...prev, remarks }))}
    />
  );

  const saveEdit = async (sn: string) => {
    const categoryExists = categories.some(
      (cat) =>
        cat.income_category.toLowerCase() ===
        editForm.income_category.toLowerCase(),
    );

    if (!categoryExists) {
      toast.error(t("Please select a valid category from the list"));
      return;
    }

    try {
      await updateIncomeService(sn, {
        add_income: editForm.add_income,
        income_category: editForm.income_category,
        remarks: editForm.remarks.trim(),
      });
      actionToast.edited(t("Income updated successfully"));
      onSuccess && onSuccess();
      setIncome((prev) =>
        prev.map((item) =>
          item.sn === sn
            ? {
                ...item,
                add_income: editForm.add_income,
                income_category: editForm.income_category,
                remarks: editForm.remarks.trim() || null,
              }
            : item,
        ),
      );

      cancelEdit();
    } catch (err) {
      console.error(err);
      alert("Failed to update");
    }
  };

  const handleDelete = async (sn: string) => {
    try {
      await deleteIncomeService(sn);
      onSuccess && onSuccess();
      actionToast.deleted(t("income deleted successfully"));
      setIncome(income.filter((income) => income.sn !== sn));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("Failed to delete income."));
    }
  };

  return (
    <>
      {/* Desktop Table View */}
      <div className="table-surface hidden overflow-x-auto lg:block">
        <div className="inline-block min-w-full align-middle">
          <div className="overflow-hidden">
            <Table striped className="ledger-table min-w-[800px]">
              <TableHead className="text-lg">
                <TableRow>
                  <TableHeadCell>ID</TableHeadCell>
                  <TableHeadCell>{t("Income")}</TableHeadCell>
                  <TableHeadCell>{t("Income Category")}</TableHeadCell>
                  <TableHeadCell>{t("Remarks")}</TableHeadCell>
                  <TableHeadCell>{t("Total Income")}</TableHeadCell>
                  <TableHeadCell>{t("Created Date")}</TableHeadCell>
                  <TableHeadCell>{t("Action")}</TableHeadCell>
                </TableRow>
              </TableHead>

              <TableBody className="divide-y">
                {loading ? (
                  <TableRow>
                    <TableCell
                      colSpan={7}
                      className="text-center font-medium text-gray-500"
                    >
                      <ClipLoader size={22} color="#000000" />
                    </TableCell>
                  </TableRow>
                ) : income.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={7}
                      className="text-center font-medium text-gray-500"
                    >
                      {t("No income found")}
                    </TableCell>
                  </TableRow>
                ) : (
                  income.map((row) => (
                    <TableRow
                      key={row.id}
                      className="bg-white dark:border-gray-700 dark:bg-gray-800"
                    >
                      <TableCell className="whitespace-nowrap font-medium text-gray-900 dark:text-white">
                        {row.id}
                      </TableCell>
                      <TableCell>
                        {editingSn === row.sn ? (
                          <>
                            {row.symbol || "NPR"}{" "}
                            <input
                              className="p-2 border rounded-md border-gray-300"
                              value={editForm.add_income}
                              onChange={(e) =>
                                setEditForm((prev) => ({
                                  ...prev,
                                  add_income: Number(e.target.value),
                                }))
                              }
                            />
                          </>
                        ) : (
                          maskAmount(
                            row.add_income,
                            isVisible,
                            row.symbol || "NPR",
                          )
                        )}
                      </TableCell>
                      <TableCell>
                        {editingSn === row.sn ? (
                          <SearchInput
                            options={categories.map((cat) => ({
                              id: cat.id,
                              value: cat.income_category,
                            }))}
                            value={editForm.income_category}
                            onChange={(value) =>
                              setEditForm((prev) => ({
                                ...prev,
                                income_category: value,
                              }))
                            }
                            placeholder={t("Type income category...")}
                            className="w-full sm:w-80"
                          />
                        ) : (
                          row.income_category
                        )}
                      </TableCell>
                      <TableCell className="min-w-36 max-w-64 whitespace-pre-wrap break-words">
                        {editingSn === row.sn ? renderRemarksInput() : row.remarks || "—"}
                      </TableCell>
                      <TableCell>
                        {maskAmount(
                          row.total_income,
                          isVisible,
                          row.symbol || "NPR",
                        )}
                      </TableCell>
                      <TableCell>{row.created_date}</TableCell>
                      <TableCell>
                        {editingSn === row.sn ? (
                          <>
                            <button
                              className="text-[#056455] mr-2 cursor-pointer"
                              onClick={() => saveEdit(row.sn)}
                            >
                              {t("Save")}
                            </button>
                            <button
                              className="text-gray-600 cursor-pointer"
                              onClick={cancelEdit}
                            >
                              {t("Cancel")}
                            </button>
                          </>
                        ) : (
                          <TableActionButton action="edit" onClick={() => startEdit(row)} />
                        )}
                        <TableActionButton action="delete" onClick={() => handleDelete(row.sn)} />
                      </TableCell>
                    </TableRow>
                  ))
                )}

                {/* TOTAL INCOME BAR */}
                {income.length > 0 && (
                  <TableRow>
                    <TableCell colSpan={7}>
                      <div
                        className="flex justify-between items-center p-4 text-white font-semibold rounded-lg shadow mt-2"
                        style={{ backgroundColor: "#056455" }}
                      >
                        <span>{t("Total Income")}</span>
                        <span>
                          {maskAmount(
                            income[income.length - 1].total_income,
                            isVisible,
                            income[income.length - 1].symbol || "NPR",
                          )}
                        </span>
                      </div>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      </div>

      {/* Mobile Card View */}
      <div className="lg:hidden space-y-4">
        {loading ? (
          <div className="text-center font-medium text-gray-500">
            <ClipLoader size={22} color="#000000" />
          </div>
        ) : income.length === 0 ? (
          <div className="text-center font-medium text-gray-500">
            {t("No income found")}
          </div>
        ) : (
          income.map((row) => (
            <div
              key={row.id}
              className="bg-white rounded-lg shadow-sm p-4 border border-gray-100 flex flex-col gap-2"
            >
              {/* Row 1: ID and Actions */}
              <div className="flex justify-between items-center">
                <span className="text-sm font-bold text-gray-800">
                  ID {row.id}
                </span>
                <div className="flex gap-1 text-xs font-bold">
                  {editingSn === row.sn ? (
                    <>
                      <button
                        onClick={() => saveEdit(row.sn)}
                        className="text-[#056455] hover:underline"
                      >
                        {t("Save")}
                      </button>
                      <span className="text-gray-300">/</span>
                      <button
                        onClick={() => cancelEdit()}
                        className="text-gray-500 hover:underline"
                      >
                        {t("Cancel")}
                      </button>
                    </>
                  ) : (
                    <>
                      <TableActionButton action="edit" onClick={() => startEdit(row)} />
                      <TableActionButton action="delete" onClick={() => handleDelete(row.sn)} />
                    </>
                  )}
                </div>
              </div>

              {/* Row 2: Category and Amount */}
              <div className="flex justify-between items-start gap-2">
                <div className="flex-1">
                  {editingSn === row.sn ? (
                    <SearchInput
                      options={categories.map((cat) => ({
                        id: cat.id,
                        value: cat.income_category,
                      }))}
                      value={editForm.income_category}
                      onChange={(value) =>
                        setEditForm((prev) => ({
                          ...prev,
                          income_category: value,
                        }))
                      }
                      placeholder={t("Category...")}
                      className="w-full text-xs"
                    />
                  ) : (
                    <span className="text-sm text-gray-600">
                      {row.income_category}
                    </span>
                  )}
                  {editingSn === row.sn ? renderRemarksInput() : row.remarks && (
                    <p className="mt-1 whitespace-pre-wrap break-words text-xs text-gray-600">
                      <span className="font-semibold">{t("Remarks")}: </span>{row.remarks}
                    </p>
                  )}
                </div>
                <div className="flex flex-col items-end">
                  {editingSn === row.sn ? (
                    <div className="flex items-center gap-1">
                      <span className="text-xs text-gray-500">
                        {row.symbol || "NPR"}
                      </span>
                      <input
                        type="number"
                        className="w-24 p-1 text-sm border rounded focus:ring-1 focus:ring-[#FFAA00]"
                        value={editForm.add_income}
                        onChange={(e) =>
                          setEditForm((prev) => ({
                            ...prev,
                            add_income: Number(e.target.value),
                          }))
                        }
                      />
                    </div>
                  ) : (
                    <span className="text-sm font-bold text-gray-800">
                      {t("Income")}{" "}
                      {maskAmount(
                        row.add_income,
                        isVisible,
                        row.symbol || "NPR",
                      )}
                    </span>
                  )}
                </div>
              </div>

              {/* Row 3: Date and Total */}
              <div className="flex justify-between items-center">
                <span className="text-xs text-gray-500">
                  {row.created_date}
                </span>
                <span className="text-xs font-bold text-gray-700">
                  {t("Total Income")}{" "}
                  {maskAmount(row.total_income, isVisible, row.symbol || "NPR")}
                </span>
              </div>
            </div>
          ))
        )}

        {/* Total Income Card */}
        {income.length > 0 && (
          <div
            className="p-4 text-white font-semibold rounded-lg shadow"
            style={{ backgroundColor: "#056455" }}
          >
            <div className="flex justify-between items-center">
              <span>{t("Total Income")}</span>
              <span>
                {maskAmount(
                  income[income.length - 1].total_income,
                  isVisible,
                  income[income.length - 1].symbol || "NPR",
                )}
              </span>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
