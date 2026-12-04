
"use client";

import { actionToast } from "@/app/utils/actionToast";
import { useTranslation } from "react-i18next";
import { calculateInvoiceTotals } from "@/app/utils/invoiceTotals";
import React, { useCallback, useEffect, useState } from "react";
import { ChevronDown, Info, Plus, Trash2 } from "lucide-react";
import Swal from "sweetalert2";
import { toast } from "react-toastify";

import { getCurrencyService } from "@/app/services/catalogueServices/currencyCatalogueService";
import {
    addInvoiceService,
    getInvoiceService,
    updateInvoiceService,
} from "@/app/services/invoiceService";

import type { CurrencyResponse } from "@/app/types/currencyType";
import type {
    AddInvoicePayload,
    InvoiceResponse,
} from "@/app/types/invoiceType";

interface InvoiceItem {
    item_description: string;
    unit_cost: number | "";
    quantity: number | "";
}

interface InvoiceFormProps {
    onSuccess: () => void;
    edit?: { sn: string; invoice: InvoiceResponse };
}

interface CurrencyOption {
    id: number;
    currency: string;
    symbol: string;
    country_name?: string;
}

const GREEN = "#64a11f";

const createEmptyItem = (): InvoiceItem => ({
    item_description: "",
    unit_cost: "",
    quantity: 1,
});

function getRegisteredFirstName(): string {
    if (typeof window === "undefined") return "";

    const keys = ["user", "authUser", "userData", "auth_user"];

    for (const key of keys) {
        try {
            const stored = localStorage.getItem(key);

            if (!stored) continue;

            const parsed = JSON.parse(stored);

            const firstName =
                parsed?.first_name ??
                parsed?.firstName ??
                parsed?.user?.first_name ??
                parsed?.data?.first_name ??
                parsed?.data?.user?.first_name;

            if (typeof firstName === "string" && firstName.trim()) {
                return firstName.trim();
            }
        } catch {
            // Ignore values that are not JSON.
        }
    }

    const directName =
        localStorage.getItem("first_name") ??
        sessionStorage.getItem("first_name");

    if (directName?.trim()) return directName.trim();

    const cookie = document.cookie
        .split("; ")
        .find((value) => value.startsWith("first_name="));

    if (cookie) {
        return decodeURIComponent(cookie.split("=").slice(1).join("="));
    }

    return "";
}

function getNamePrefix(firstName: string): string {
    const cleaned = firstName
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-zA-Z]/g, "")
        .toUpperCase();

    return cleaned.slice(0, 4) || "USER";
}

function normalizeInvoices(response: unknown): InvoiceResponse[] {
    if (Array.isArray(response)) {
        return response as InvoiceResponse[];
    }

    const result = response as {
        data?: unknown;
        invoices?: unknown;
    } | null;

    if (Array.isArray(result?.data)) {
        return result.data as InvoiceResponse[];
    }

    if (Array.isArray(result?.invoices)) {
        return result.invoices as InvoiceResponse[];
    }

    return [];
}

function normalizeCurrencies(response: unknown): CurrencyOption[] {
    let records: unknown = response;

    if (!Array.isArray(records)) {
        const result = response as {
            data?: unknown;
            currencies?: unknown;
        } | null;

        records = Array.isArray(result?.data)
            ? result.data
            : result?.currencies;
    }

    if (!Array.isArray(records)) return [];

    return (
        records as (CurrencyResponse & Record<string, unknown>)[]
    )
        .map((currency) => ({
            id: Number(
                currency.id ??
                currency.sn ??
                currency.currency_id ??
                0,
            ),
            currency: String(
                currency.currency ??
                currency.currency_code ??
                currency.code ??
                "",
            ),
            symbol: String(currency.symbol ?? ""),
            country_name: String(currency.country_name ?? ""),
        }))
        .filter((currency) => currency.id > 0 && currency.currency);
}

function getNextNumber(
    invoices: InvoiceResponse[],
    prefix: string,
    type: "INV" | "PUR",
): string {
    const escapedPrefix = prefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    const pattern = new RegExp(
        `^${escapedPrefix}-${type}-(\\d+)$`,
        "i",
    );

    let highest = 0;

    for (const invoice of invoices) {
        const value =
            type === "INV"
                ? invoice.invoice_number
                : invoice.purchase_order;

        if (!value) continue;

        const match = String(value).trim().match(pattern);

        if (match) {
            highest = Math.max(highest, Number(match[1]));
        }
    }

    return `${prefix}-${type}-${highest + 1}`;
}

const InvoiceForm: React.FC<InvoiceFormProps> = ({ onSuccess, edit }) => {
    const { t } = useTranslation();
    const invoice = edit?.invoice;
    const [invoiceNumber, setInvoiceNumber] = useState(invoice?.invoice_number ?? "");
    const [purchaseOrder, setPurchaseOrder] = useState(invoice?.purchase_order ?? "");

    const [companyDetails, setCompanyDetails] = useState(invoice?.company_details ?? "");
    const [billTo, setBillTo] = useState(invoice?.bill_to ?? "");
    const [invoiceDate, setInvoiceDate] = useState(invoice?.invoice_date?.slice(0, 10) ?? "");
    const [dueDate, setDueDate] = useState(invoice?.due_date?.slice(0, 10) ?? "");
    const [notesPaymentTerms, setNotesPaymentTerms] = useState(invoice?.notes_payment_terms ?? "");
    const [bankAccountDetails, setBankAccountDetails] = useState(invoice?.bank_account_details ?? "");

    const [currencies, setCurrencies] = useState<CurrencyOption[]>([]);
    const [currencyId, setCurrencyId] = useState<number | null>(() => {
        const currency = invoice?.currency;
        return Number(invoice?.currency_id ?? (typeof currency === "object" ? currency?.id : null)) || null;
    });
    const [currencyLoading, setCurrencyLoading] = useState(true);
    const [currencyError, setCurrencyError] = useState("");

    const [taxPercentage, setTaxPercentage] = useState<number | "">(Number(invoice?.tax_percentage ?? (edit ? 0 : 13)));
    const [discountAmount, setDiscountAmount] = useState<number | "">(Number(invoice?.discount_amount ?? 0));
    const [discountType, setDiscountType] = useState<"percent" | "flat">(
        invoice?.discount_type ?? (edit ? "flat" : "percent"),
    );
    const [shippingFee, setShippingFee] = useState<number | "">(Number(invoice?.shipping_fee ?? 0));

    const [items, setItems] = useState<InvoiceItem[]>(() => {
        const savedItems = invoice?.items ?? invoice?.invoice_items ?? invoice?.invoiceItems ?? invoice?.details;
        return savedItems?.length
            ? savedItems.map((item) => ({
                item_description: item.item_description ?? item.description ?? item.item_name ?? "",
                unit_cost: Number(item.unit_cost ?? item.unit_price ?? item.rate ?? 0),
                quantity: Number(item.quantity ?? item.qty ?? 0),
            }))
            : [createEmptyItem()];
    });

    const [loadingNumbers, setLoadingNumbers] = useState(!edit);
    const [saving, setSaving] = useState(false);
    const [numberingError, setNumberingError] = useState("");

    const selectedCurrency = currencies.find(
        (currency) => currency.id === currencyId,
    );

    // Load available currencies dynamically.
    // The user must choose a currency for each new invoice.
    const loadSavedCurrency = useCallback(async () => {
        setCurrencyLoading(true);
        setCurrencyError("");

        try {
            const response = await getCurrencyService();
            const availableCurrencies = normalizeCurrencies(response);

            setCurrencies(availableCurrencies);

            if (availableCurrencies.length === 0) {
                setCurrencyError(
                    "No currencies are available. Please check your currency service.",
                );
            }
        } catch (error) {
            console.error("Unable to load currencies:", error);

            setCurrencies([]);

            setCurrencyError(
                "Unable to load currencies. Please try again.",
            );
        } finally {
            setCurrencyLoading(false);
        }
    }, []);

    const loadInvoiceNumbers = useCallback(async () => {
        setLoadingNumbers(true);
        setNumberingError("");

        try {
            const firstName = getRegisteredFirstName();

            if (!firstName) {
                throw new Error(
                    "Registered first name was not found. Check your login profile storage.",
                );
            }

            const prefix = getNamePrefix(firstName);
            const response = await getInvoiceService();
            const invoices = normalizeInvoices(response);

            setInvoiceNumber(getNextNumber(invoices, prefix, "INV"));
            setPurchaseOrder(getNextNumber(invoices, prefix, "PUR"));
        } catch (error) {
            console.error("Unable to load invoice numbers:", error);

            setNumberingError(
                error instanceof Error
                    ? error.message
                    : "Unable to load invoice numbers.",
            );
        } finally {
            setLoadingNumbers(false);
        }
    }, []);

    useEffect(() => {
        void loadSavedCurrency();
        if (!edit) void loadInvoiceNumbers();
    }, [edit, loadSavedCurrency, loadInvoiceNumbers]);

    const rawSubtotal = items.reduce(
        (total, item) => total + (Number(item.unit_cost) || 0) * (Number(item.quantity) || 0),
        0,
    );
    const { subtotal, discount: calculatedDiscount, tax: calculatedTax, total: grandTotal } =
        calculateInvoiceTotals(
            rawSubtotal,
            Number(discountAmount) || 0,
            discountType,
            Number(taxPercentage) || 0,
            Number(shippingFee) || 0,
        );

    const formatAmount = (amount: number) =>
        new Intl.NumberFormat("en-US", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        }).format(amount);

    const updateItem = (
        index: number,
        field: keyof InvoiceItem,
        value: string,
    ) => {
        setItems((previous) =>
            previous.map((item, itemIndex) =>
                itemIndex === index
                    ? {
                        ...item,
                        [field]:
                            field === "item_description"
                                ? value
                                : value === ""
                                    ? ""
                                    : Number(value),
                    }
                    : item,
            ),
        );
    };

    const addItem = () => {
        setItems((previous) => [...previous, createEmptyItem()]);
    };

    const removeItem = (index: number) => {
        setItems((previous) =>
            previous.length === 1
                ? previous
                : previous.filter((_, itemIndex) => itemIndex !== index),
        );
    };

    const resetForm = () => {
        setCompanyDetails("");
        setBillTo("");
        setInvoiceDate("");
        setDueDate("");
        setNotesPaymentTerms("");
        setBankAccountDetails("");
        setTaxPercentage(13);
        setDiscountAmount(0);
        setDiscountType("percent");
        setShippingFee(0);
        setItems([createEmptyItem()]);

        // Clear the currency selection so the next invoice
        // requires the user to choose its currency again.
        setCurrencyId(null);
    };

    const handleSubmit = async (
        event: React.FormEvent<HTMLFormElement>,
    ) => {
        event.preventDefault();

        if (saving || loadingNumbers || currencyLoading) return;

        if (!edit && (numberingError || !invoiceNumber || !purchaseOrder)) {
            await Swal.fire({
                icon: "warning",
                title: t("Invoice Numbers Not Ready"),
                text: t("Please reload the invoice numbers before saving."),
                confirmButtonColor: GREEN,
            });
            return;
        }

        if (currencyError || currencyId === null || currencyId <= 0) {
            await Swal.fire({
                icon: "warning",
                title: t("Invoice Currency Required"),
                text:
                    currencyError ||
                    "Please choose a currency for this invoice.",
                confirmButtonColor: GREEN,
            });
            return;
        }

        if (!edit && (!companyDetails.trim() || !billTo.trim())) {
            await Swal.fire({
                icon: "warning",
                title: t("Required Fields"),
                text: t("Please enter company details and bill-to information."),
                confirmButtonColor: GREEN,
            });
            return;
        }

        if (!invoiceDate || (!edit && !dueDate)) {
            await Swal.fire({
                icon: "warning",
                title: t("Date Required"),
                text: t("Please select both invoice date and due date."),
                confirmButtonColor: GREEN,
            });
            return;
        }

        if (dueDate && dueDate < invoiceDate) {
            await Swal.fire({
                icon: "warning",
                title: t("Invalid Due Date"),
                text: t("The due date cannot be earlier than the invoice date."),
                confirmButtonColor: GREEN,
            });
            return;
        }

        if (
            taxPercentage === "" ||
            Number(taxPercentage) < 0 ||
            discountAmount === "" ||
            Number(discountAmount) < 0 ||
            shippingFee === "" ||
            Number(shippingFee) < 0
        ) {
            await Swal.fire({
                icon: "warning",
                title: t("Invalid Amount"),
                text: t("Tax, discount, and shipping must be zero or greater."),
                confirmButtonColor: GREEN,
            });
            return;
        }

        if (discountType === "percent" && Number(discountAmount) > 100) {
            await Swal.fire({
                icon: "warning",
                title: t("Invalid Discount"),
                text: t("Percentage discount cannot exceed 100%."),
                confirmButtonColor: GREEN,
            });
            return;
        }

        if (discountType === "flat" && Number(discountAmount) > subtotal) {
            await Swal.fire({
                icon: "warning",
                title: t("Invalid Discount"),
                text: t("Flat discount cannot exceed the subtotal."),
                confirmButtonColor: GREEN,
            });
            return;
        }

        const invalidItem = items.some(
            (item) =>
                !item.item_description.trim() ||
                item.unit_cost === "" ||
                Number(item.unit_cost) < (edit ? 0 : 0.01) ||
                item.quantity === "" ||
                Number(item.quantity) <= 0,
        );

        if (invalidItem) {
            await Swal.fire({
                icon: "warning",
                title: t("Invalid Invoice Items"),
                text: t("Every item needs a description, a valid unit cost, and positive quantity."),
                confirmButtonColor: GREEN,
            });
            return;
        }

        setSaving(true);

        try {
            let nextInvoiceNumber = invoiceNumber;
            let nextPurchaseOrder = purchaseOrder;

            if (!edit) {
                const firstName = getRegisteredFirstName();

                if (!firstName) {
                    throw new Error("Unable to identify the registered user.");
                }

                const prefix = getNamePrefix(firstName);
                const invoices = normalizeInvoices(await getInvoiceService());
                nextInvoiceNumber = getNextNumber(invoices, prefix, "INV");
                nextPurchaseOrder = getNextNumber(invoices, prefix, "PUR");
            }

            const payload: AddInvoicePayload = {
                invoice_number: nextInvoiceNumber,
                purchase_order: nextPurchaseOrder,
                company_details: companyDetails.trim(),
                bill_to: billTo.trim(),
                currency_id: currencyId,
                invoice_date: invoiceDate,
                due_date: dueDate,
                notes_payment_terms: notesPaymentTerms.trim(),
                bank_account_details: bankAccountDetails.trim(),
                tax_percentage: Number(taxPercentage),
                discount_amount: Number(discountAmount),
                discount_type: discountType,
                shipping_fee: Number(shippingFee),
                items: items.map((item) => ({
                    item_description: item.item_description.trim(),
                    unit_cost: Number(item.unit_cost),
                    quantity: Number(item.quantity),
                })),
            };

            if (edit) {
                await updateInvoiceService(edit.sn, payload);
                actionToast.edited(t("Invoice updated successfully."));
            } else {
                await addInvoiceService(payload);
                toast.success(t("Invoice {{number}} created successfully.", { number: nextInvoiceNumber }));
            }
            onSuccess();
        } catch (error: unknown) {
            console.error("Invoice save failed:", error);

            const apiError = error as {
                response?: {
                    data?: {
                        message?: string;
                        errors?: Record<string, string[]>;
                    };
                };
                message?: string;
            };

            const validationMessages = Object.values(
                apiError.response?.data?.errors ?? {},
            )
                .flat()
                .join("\n");

            await Swal.fire({
                icon: "error",
                title: t("Unable to Save Invoice"),
                text:
                    validationMessages ||
                    apiError.response?.data?.message ||
                    apiError.message ||
                    "Unable to save the invoice. Please try again.",
                confirmButtonColor: GREEN,
            });

            if (!edit) await loadInvoiceNumbers();
        } finally {
            setSaving(false);
        }
    };

    const inputClass =
        "w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-800 outline-none transition focus:border-[#056455] focus:ring-2 focus:ring-[#056455]/20";

    const labelClass = "mb-1.5 block text-sm font-medium text-gray-700";

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
                <div className="mb-5">
                    <h2 className="text-lg font-bold tracking-tight text-[#082c28]">
                        {t("Invoice Information")}
                    </h2>
                    <p className="mt-1 text-sm text-gray-500">
                        {t("Invoice and purchase order numbers are generated from your registered first name.")}
                    </p>
                </div>

                {numberingError && (
                    <div className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                        <Info size={18} className="mt-0.5 shrink-0" />
                        <div>
                            <p>{t(numberingError)}</p>
                            <button
                                type="button"
                                onClick={() => void loadInvoiceNumbers()}
                                className="mt-2 font-semibold underline"
                            >
                                {t("Retry loading numbers")}
                            </button>
                        </div>
                    </div>
                )}

                {currencyError && (
                    <div className="mb-4 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                        <Info size={18} className="mt-0.5 shrink-0" />
                        <div className="flex-1">
                            <p>{t(currencyError)}</p>
                            <button
                                type="button"
                                onClick={() => void loadSavedCurrency()}
                                className="mt-2 font-semibold underline"
                            >
                                {t("Retry loading currencies")}
                            </button>
                        </div>
                    </div>
                )}

                <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                    <div>
                        <label className={labelClass}>{t("Invoice Number")}</label>
                        <input
                            value={loadingNumbers ? t("Loading...") : invoiceNumber}
                            readOnly
                            className={`${inputClass} bg-gray-50 font-semibold`}
                        />
                    </div>

                    <div>
                        <label className={labelClass}>{t("Purchase Order")}</label>
                        <input
                            value={loadingNumbers ? t("Loading...") : purchaseOrder}
                            readOnly
                            className={`${inputClass} bg-gray-50 font-semibold`}
                        />
                    </div>

                    <div>
                        <label className={labelClass}>
                            {t("Company Details")}{" "} {!edit && <span className="text-red-500">*</span>}
                        </label>
                        <textarea
                            value={companyDetails}
                            onChange={(event) =>
                                setCompanyDetails(event.target.value)
                            }
                            placeholder={t("Enter company name, address, and contact details")}
                            rows={4}
                            required={!edit}
                            className={inputClass}
                        />
                    </div>

                    <div>
                        <label className={labelClass}>
                            {t("Bill To")}{" "} {!edit && <span className="text-red-500">*</span>}
                        </label>
                        <textarea
                            value={billTo}
                            onChange={(event) => setBillTo(event.target.value)}
                            placeholder={t("Enter customer name, address, and contact details")}
                            rows={4}
                            required={!edit}
                            className={inputClass}
                        />
                    </div>

                    {/* Dynamically select the currency for this invoice */}
                    <div>
                        <label className={labelClass}>
                            {t("Invoice Currency")}{" "}
                            <span className="text-red-500">*</span>
                        </label>

                        <div className="relative">
                            <select
                                value={currencyId ?? ""}
                                onChange={(event) =>
                                    setCurrencyId(
                                        event.target.value
                                            ? Number(event.target.value)
                                            : null,
                                    )
                                }
                                required
                                disabled={
                                    currencyLoading || currencies.length === 0
                                }
                                className={`${inputClass} appearance-none pr-10 disabled:cursor-not-allowed disabled:bg-gray-100`}
                            >
                                <option value="">
                                    {currencyLoading
                                        ? t("Loading currencies...")
                                        : currencies.length === 0
                                            ? t("No currencies available")
                                            : t("Choose invoice currency")}
                                </option>

                                {currencies.map((currency) => (
                                    <option
                                        key={currency.id}
                                        value={currency.id}
                                    >
                                        {currency.currency}
                                        {currency.symbol
                                            ? ` (${currency.symbol})`
                                            : ""}
                                        {currency.country_name
                                            ? ` - ${currency.country_name}`
                                            : ""}
                                    </option>
                                ))}
                            </select>

                            <ChevronDown
                                size={17}
                                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gray-500"
                            />
                        </div>
                    </div>

                    <div>
                        <label className={labelClass}>{t("Invoice Date")}</label>
                        <input
                            type="date"
                            value={invoiceDate}
                            onChange={(event) =>
                                setInvoiceDate(event.target.value)
                            }
                            required
                            className={inputClass}
                        />
                    </div>

                    <div>
                        <label className={labelClass}>{t("Due Date")}</label>
                        <input
                            type="date"
                            value={dueDate}
                            min={invoiceDate || undefined}
                            onChange={(event) => setDueDate(event.target.value)}
                            required={!edit}
                            className={inputClass}
                        />
                    </div>
                </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
                <div className="mb-5 flex items-center justify-between gap-3">
                    <div>
                        <h2 className="text-lg font-bold tracking-tight text-[#082c28]">
                            {t("Invoice Items")}
                        </h2>
                        <p className="mt-1 text-sm text-gray-500">
                            {t("Add the products or services included in this invoice.")}
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={addItem}
                        className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-white hover:opacity-90"
                        style={{ backgroundColor: GREEN }}
                    >
                        <Plus size={16} />
                        {t("Add Item")}
                    </button>
                </div>

                <div className="space-y-4">
                    {items.map((item, index) => (
                        <div
                            key={index}
                            className="rounded-lg border border-gray-200 p-4"
                        >
                            <div className="mb-3 flex items-center justify-between">
                                <p className="text-sm font-semibold text-gray-800">
                                    {t("Item")}{" "} {index + 1}
                                </p>

                                <button
                                    type="button"
                                    onClick={() => removeItem(index)}
                                    disabled={items.length === 1}
                                    title={t("Remove item")}
                                    className="rounded-lg p-2 text-red-500 hover:bg-red-50 disabled:opacity-30"
                                >
                                    <Trash2 size={17} />
                                </button>
                            </div>

                            <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
                                <div className="md:col-span-6">
                                    <label className={labelClass}>
                                        {t("Description")}
                                    </label>
                                    <input
                                        value={item.item_description}
                                        onChange={(event) =>
                                            updateItem(
                                                index,
                                                "item_description",
                                                event.target.value,
                                            )
                                        }
                                        placeholder={t("Product or service description")}
                                        required
                                        className={inputClass}
                                    />
                                </div>

                                <div className="md:col-span-3">
                                    <label className={labelClass}>
                                        {t("Unit Cost")}
                                    </label>
                                    <input
                                        type="number"
                                        min={edit ? "0" : "0.01"}
                                        step="0.01"
                                        value={item.unit_cost}
                                        onChange={(event) =>
                                            updateItem(
                                                index,
                                                "unit_cost",
                                                event.target.value,
                                            )
                                        }
                                        placeholder="0.00"
                                        required
                                        className={inputClass}
                                    />
                                </div>

                                <div className="md:col-span-3">
                                    <label className={labelClass}>
                                        {t("Quantity")}
                                    </label>
                                    <input
                                        type="number"
                                        min={edit ? "0.01" : "1"}
                                        step={edit ? "0.01" : "1"}
                                        value={item.quantity}
                                        onChange={(event) =>
                                            updateItem(
                                                index,
                                                "quantity",
                                                event.target.value,
                                            )
                                        }
                                        required
                                        className={inputClass}
                                    />
                                </div>
                            </div>

                            <div className="mt-3 text-right text-sm text-gray-600">
                                {t("Item Total:")}{" "}
                                <span className="font-semibold text-gray-900">
                                    {selectedCurrency?.symbol ?? ""}
                                    {formatAmount(
                                        (Number(item.unit_cost) || 0) *
                                        (Number(item.quantity) || 0),
                                    )}
                                </span>
                            </div>
                        </div>
                    ))}
                </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
                <h2 className="mb-5 text-lg font-bold tracking-tight text-[#082c28]">
                    {t("Tax, Discount and Totals")}
                </h2>

                <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                    <div>
                        <label className={labelClass}>{t("Tax (%)")}</label>
                        <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={taxPercentage}
                            onChange={(event) =>
                                setTaxPercentage(
                                    event.target.value === ""
                                        ? ""
                                        : Number(event.target.value),
                                )
                            }
                            required
                            className={inputClass}
                        />
                    </div>

                    <div>
                        <label className={labelClass}>{t("Discount Type")}</label>
                        <select
                            value={discountType}
                            onChange={(event) =>
                                setDiscountType(
                                    event.target.value as "percent" | "flat",
                                )
                            }
                            className={inputClass}
                        >
                            <option value="percent">{t("Percentage (%)")}</option>
                            <option value="flat">{t("Flat Amount")}</option>
                        </select>
                    </div>

                    <div>
                        <label className={labelClass}>
                            {t("Discount")}{" "}
                            {discountType === "percent" ? "(%)" : t("(Amount)")}
                        </label>
                        <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={discountAmount}
                            onChange={(event) =>
                                setDiscountAmount(
                                    event.target.value === ""
                                        ? ""
                                        : Number(event.target.value),
                                )
                            }
                            required
                            className={inputClass}
                        />
                    </div>

                    <div>
                        <label className={labelClass}>{t("Shipping Fee")}</label>
                        <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={shippingFee}
                            onChange={(event) =>
                                setShippingFee(
                                    event.target.value === ""
                                        ? ""
                                        : Number(event.target.value),
                                )
                            }
                            required
                            className={inputClass}
                        />
                    </div>
                </div>

                <div className="mt-6 rounded-xl border border-teal-100 bg-teal-50/60 p-4 tabular-nums">
                    <div className="ml-auto max-w-md space-y-3">
                        <div className="flex justify-between gap-4 text-sm text-gray-600">
                            <span>{t("Subtotal")}</span>
                            <span>
                                {selectedCurrency?.symbol ?? ""}
                                {formatAmount(subtotal)}
                            </span>
                        </div>

                        <div className="flex justify-between gap-4 text-sm text-gray-600">
                            <span>{t("Discount")}{discountType === "percent" ? ` (${Number(discountAmount) || 0}%)` : ""}</span>
                            <span>
                                -{selectedCurrency?.symbol ?? ""}
                                {formatAmount(calculatedDiscount)}
                            </span>
                        </div>

                        <div className="flex justify-between gap-4 text-sm text-gray-600">
                            <span>{t("Tax (")}{Number(taxPercentage) || 0}%)</span>
                            <span>
                                {selectedCurrency?.symbol ?? ""}
                                {formatAmount(calculatedTax)}
                            </span>
                        </div>

                        <div className="flex justify-between gap-4 text-sm text-gray-600">
                            <span>{t("Shipping Fee")}</span>
                            <span>
                                {selectedCurrency?.symbol ?? ""}
                                {formatAmount(Number(shippingFee) || 0)}
                            </span>
                        </div>

                        <div className="border-t border-gray-200 pt-3">
                            <div className="flex justify-between gap-4 text-base font-bold text-gray-900">
                                <span>{t("Grand Total")}</span>
                                <span style={{ color: GREEN }}>
                                    {selectedCurrency?.symbol ?? ""}
                                    {formatAmount(grandTotal)}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
                <h2 className="mb-5 text-lg font-bold tracking-tight text-[#082c28]">
                    {t("Payment Information")}
                </h2>

                <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                    <div>
                        <label className={labelClass}>
                            {t("Notes / Payment Terms")}
                        </label>
                        <textarea
                            value={notesPaymentTerms}
                            onChange={(event) =>
                                setNotesPaymentTerms(event.target.value)
                            }
                            placeholder={t("Enter payment terms or additional notes")}
                            rows={4}
                            className={inputClass}
                        />
                    </div>

                    <div>
                        <label className={labelClass}>
                            {t("Bank Account Details")}
                        </label>
                        <textarea
                            value={bankAccountDetails}
                            onChange={(event) =>
                                setBankAccountDetails(event.target.value)
                            }
                            placeholder={t("Enter bank name, account name, account number, SWIFT code")}
                            rows={4}
                            className={inputClass}
                        />
                    </div>
                </div>
            </section>

            <div className="flex flex-wrap justify-end gap-3">
                {!edit && <button
                    type="button"
                    onClick={resetForm}
                    disabled={saving}
                    className="rounded-lg border border-gray-300 px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                >
                    {t("Clear Form")}
                </button>}

                <button
                    type="submit"
                    disabled={
                        loadingNumbers ||
                        currencyLoading ||
                        saving ||
                        Boolean(numberingError) ||
                        Boolean(currencyError) ||
                        currencies.length === 0
                    }
                    className="inline-flex min-w-36 items-center justify-center gap-2 rounded-lg px-6 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                    style={{ backgroundColor: GREEN }}
                >
                    {saving
                        ? t("Saving Invoice...")
                        : loadingNumbers || currencyLoading
                            ? t("Loading...")
                            : edit ? t("Save Changes") : t("Save Invoice")}
                </button>
            </div>
        </form>
    );
};

export default InvoiceForm;
