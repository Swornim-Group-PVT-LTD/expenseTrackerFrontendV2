"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { FileText, LoaderCircle, Send, X } from "lucide-react";
import { isAxiosError } from "axios";
import { toast } from "react-toastify";
import { useTranslation } from "react-i18next";
import type { InvoiceResponse } from "@/app/types/invoiceType";
import { prepareInvoiceEmail, sendInvoiceEmail } from "@/app/services/invoiceService";
import InvoiceTemplate, { type InvoicePdfHandle } from "./viewInvoiceTemplate";

const fieldClass = "w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 focus:border-[#056455] focus:outline-none focus:ring-2 focus:ring-[#056455]/20 disabled:opacity-60";

export default function SendInvoiceDialog({ sn, onClose }: { sn: string; onClose: () => void }) {
    const { t } = useTranslation();
    const dialogRef = useRef<HTMLDialogElement>(null);
    const pdfRef = useRef<InvoicePdfHandle>(null);
    const sendingRef = useRef(false);
    const [invoice, setInvoice] = useState<InvoiceResponse | null>(null);
    const [email, setEmail] = useState("");
    const [cc, setCc] = useState("");
    const [subject, setSubject] = useState("");
    const [loading, setLoading] = useState(true);
    const [sending, setSending] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        const dialog = dialogRef.current;
        dialog?.showModal();
        return () => { if (dialog?.open) dialog.close(); };
    }, []);

    useEffect(() => {
        const controller = new AbortController();
        prepareInvoiceEmail(sn, controller.signal)
            .then((result) => {
                if (!controller.signal.aborted) {
                    setInvoice(result.data);
                    setSubject(result.subject);
                }
            })
            .catch((err: unknown) => {
                if (!controller.signal.aborted) setError(isAxiosError(err)
                    ? err.response?.data?.message || t("Unable to load invoice email.")
                    : t("Unable to load invoice email."));
            })
            .finally(() => { if (!controller.signal.aborted) setLoading(false); });
        return () => controller.abort();
    }, [sn, t]);

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!invoice || !pdfRef.current || sendingRef.current) return;
        sendingRef.current = true;
        setSending(true);
        setError("");
        try {
            const pdf = await pdfRef.current.createPdf();
            if (pdf.size > 10 * 1024 * 1024) {
                throw new Error(t("Invoice PDF exceeds the 10 MB email attachment limit."));
            }
            await sendInvoiceEmail(sn, {
                email: email.trim(), cc: cc.trim(), subject: subject.trim(), pdf,
            });
            toast.success(t("Invoice sent successfully."));
            onClose();
        } catch (err: unknown) {
            setError(isAxiosError(err)
                ? err.response?.status === 429
                    ? t("Too many email requests. Please try again in a minute.")
                    : err.response?.data?.message || t("Unable to send invoice email.")
                : err instanceof Error ? err.message : t("Unable to generate invoice PDF."));
        } finally {
            sendingRef.current = false;
            setSending(false);
        }
    }

    return createPortal(
        <>
            <dialog
                ref={dialogRef}
                aria-labelledby="send-invoice-title"
                onCancel={(event) => { event.preventDefault(); if (!sendingRef.current) onClose(); }}
                className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl border-0 bg-white p-0 text-gray-900 shadow-2xl backdrop:bg-black/60"
            >
                <div className="flex items-center justify-between gap-3 border-b border-gray-200 px-6 py-4">
                    <div>
                        <h2 id="send-invoice-title" className="text-lg font-bold text-[#082c28]">{t("Send Invoice")}</h2>
                        <p className="mt-1 text-xs text-gray-500">{invoice?.invoice_number || sn}</p>
                    </div>
                    <button type="button" disabled={sending} onClick={onClose} aria-label={t("Close")} className="rounded-lg p-2 hover:bg-gray-100 disabled:opacity-50"><X size={20} /></button>
                </div>
                <form onSubmit={submit} className="space-y-4 p-6">
                    <label className="block space-y-1 text-sm font-medium">
                        <span>{t("Recipient email address")} *</span>
                        <input type="email" autoComplete="email" required maxLength={255} disabled={sending || loading} value={email} onChange={(event) => setEmail(event.target.value)} className={fieldClass} placeholder="name@example.com" />
                    </label>
                    <label className="block space-y-1 text-sm font-medium">
                        <span>{t("CC (optional)")}</span>
                        <input type="email" maxLength={255} disabled={sending || loading} value={cc} onChange={(event) => setCc(event.target.value)} className={fieldClass} placeholder="name@example.com" />
                    </label>
                    <label className="block space-y-1 text-sm font-medium">
                        <span>{t("Subject")}</span>
                        <input type="text" maxLength={250} disabled={sending || loading} value={subject} onChange={(event) => setSubject(event.target.value)} className={fieldClass} />
                    </label>
                    <div className="rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3">
                        <p className="text-sm font-semibold text-[#056455]">{t("Default Invoice Template")}</p>
                        <div className="mt-2 flex items-center gap-2 text-sm text-gray-700">
                            <FileText size={19} className="shrink-0 text-[#056455]" />
                            <span className="min-w-0 break-all">{invoice?.invoice_number || sn}.pdf</span>
                        </div>
                        <p className="mt-1 text-xs text-gray-600">{t("The invoice PDF will be attached automatically.")}</p>
                    </div>
                    {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
                    {loading && <p role="status" className="text-sm text-gray-600">{t("Loading invoice...")}</p>}
                    <div className="flex justify-end gap-2 border-t border-gray-100 pt-4">
                        <button type="button" onClick={onClose} disabled={sending} className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold disabled:opacity-50">{t("Cancel")}</button>
                        <button type="submit" disabled={sending || loading || !invoice} className="inline-flex items-center gap-2 rounded-lg bg-[#056455] px-4 py-2 text-sm font-semibold text-white hover:bg-[#034e43] disabled:opacity-50">
                            {sending ? <LoaderCircle className="animate-spin" size={16} /> : <Send size={16} />}
                            {sending ? t("Sending...") : t("Send Email")}
                        </button>
                    </div>
                </form>
            </dialog>
            {invoice && <InvoiceTemplate invoice={invoice} onClose={() => {}} attachmentOnly pdfRef={pdfRef} />}
        </>,
        document.body
    );
}
