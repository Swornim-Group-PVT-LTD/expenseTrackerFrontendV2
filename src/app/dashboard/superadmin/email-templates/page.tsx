"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Eye, Mail, LoaderCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import { isAxiosError } from "axios";
import { toast } from "react-toastify";
import { useAuth } from "@/context/AuthContext";
import { listEmailTemplates, previewEmailTemplate, updateInvoiceEmailTemplate, type EmailTemplateSummary, type EmailTemplatePreview } from "@/app/services/emailTemplateService";

const fieldClass = "w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:border-[#056455] focus:outline-none focus:ring-2 focus:ring-[#056455]/20";

export default function EmailTemplatesPage() {
    const { user } = useAuth();
    const { t } = useTranslation();
    const allowed = user?.access_role === "sa";
    const [templates, setTemplates] = useState<EmailTemplateSummary[]>([]);
    const [selected, setSelected] = useState<string | null>(null);
    const [preview, setPreview] = useState<EmailTemplatePreview | null>(null);
    const [subject, setSubject] = useState("");
    const [intro, setIntro] = useState("");
    const [loading, setLoading] = useState(true);
    const [previewing, setPreviewing] = useState(false);
    const [saving, setSaving] = useState(false);
    const saveRef = useRef(false);
    const [error, setError] = useState("");

    useEffect(() => {
        if (!allowed) return;
        const controller = new AbortController();
        listEmailTemplates(controller.signal)
            .then((data) => {
                if (!controller.signal.aborted) {
                    setTemplates(data);
                    setSelected(data[0]?.key ?? null);
                }
            })
            .catch(() => { if (!controller.signal.aborted) setError(t("Unable to load email templates.")); })
            .finally(() => { if (!controller.signal.aborted) setLoading(false); });
        return () => controller.abort();
    }, [allowed, t]);

    useEffect(() => {
        if (!selected || !allowed) return;
        const controller = new AbortController();
        setPreviewing(true);
        setPreview(null);
        setError("");
        previewEmailTemplate(selected, controller.signal)
            .then((data) => {
                if (!controller.signal.aborted) {
                    setPreview(data);
                    setSubject(data.subject_template ?? "");
                    setIntro(data.intro ?? "");
                }
            })
            .catch(() => { if (!controller.signal.aborted) setError(t("Unable to load template preview.")); })
            .finally(() => { if (!controller.signal.aborted) setPreviewing(false); });
        return () => controller.abort();
    }, [selected, allowed, t]);

    async function save(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!allowed || preview?.key !== "invoice" || saveRef.current) return;
        saveRef.current = true;
        setSaving(true);
        setError("");
        try {
            const updated = await updateInvoiceEmailTemplate(subject, intro);
            setPreview(updated);
            setSubject(updated.subject_template ?? "");
            setIntro(updated.intro ?? "");
            toast.success(t("Email template updated."));
        } catch (err: unknown) {
            setError(isAxiosError(err) ? err.response?.data?.message || t("Unable to save email template.") : t("Unable to save email template."));
        } finally {
            saveRef.current = false;
            setSaving(false);
        }
    }

    if (!allowed) return <p role="alert" className="p-6">{t("Superadmin access is required.")}</p>;

    return (
        <main className="mt-4 space-y-5 text-gray-900">
            <div>
                <h1 className="text-2xl font-bold tracking-tight text-[#082c28] sm:text-3xl">{t("Email Templates")}</h1>
                <p className="mt-1 text-sm text-gray-600">{t("Review the email templates used by ExpenseTracker.")}</p>
            </div>
            {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
            <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
                <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
                    <div className="flex items-center gap-2 border-b border-gray-100 px-4 py-4">
                        <Mail className="text-[#056455]" size={20} />
                        <h2 className="font-semibold">{t("Available templates")}</h2>
                        <span className="ml-auto text-sm text-gray-500">{templates.length}</span>
                    </div>
                    {loading ? <p role="status" className="p-5 text-sm text-gray-600">{t("Loading...")}</p> : (
                        <div className="divide-y divide-gray-100">
                            {templates.map((item) => (
                                <button key={item.key} type="button" disabled={saving} onClick={() => setSelected(item.key)} aria-pressed={selected === item.key}
                                    className={`flex w-full items-center gap-3 px-4 py-4 text-left hover:bg-emerald-50 disabled:opacity-50 ${selected === item.key ? "bg-emerald-50" : ""}`}>
                                    <div className="min-w-0 flex-1">
                                        <p className="font-medium text-[#082c28]">{t(item.name)}</p>
                                        <p className="mt-1 text-xs text-gray-500">{t(item.description)}</p>
                                    </div>
                                    <span className="rounded-full bg-gray-100 px-2 py-1 text-xs text-gray-700">{item.editable ? t("Editable") : t("System")}</span>
                                    <Eye className="shrink-0 text-[#056455]" size={17} aria-hidden="true" />
                                </button>
                            ))}
                            {!templates.length && <p className="p-5 text-sm text-gray-600">{t("No email templates found.")}</p>}
                        </div>
                    )}
                </section>
                <section className="min-w-0 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
                    <div className="border-b border-gray-100 px-4 py-4">
                        <h2 className="font-semibold">{preview ? t(preview.name) : t("Template Preview")}</h2>
                        <p className="mt-1 text-xs text-gray-500">{t("Preview uses sample data, not a real customer's information.")}</p>
                    </div>
                    {previewing ? <div role="status" className="flex items-center gap-2 p-5 text-sm"><LoaderCircle className="animate-spin" size={18} />{t("Loading preview...")}</div> : preview && (
                        <>
                            {preview.editable && <form onSubmit={save} className="space-y-3 border-b border-gray-100 p-4">
                                <label className="block space-y-1 text-sm font-medium">
                                    <span>{t("Subject template")}</span>
                                    <input required value={subject} onChange={(event) => setSubject(event.target.value)} maxLength={150} disabled={saving} className={fieldClass} />
                                </label>
                                <p className="text-xs text-gray-500">{t("Use")} <code>{"{{number}}"}</code> {t("for the invoice number.")}</p>
                                <label className="block space-y-1 text-sm font-medium">
                                    <span>{t("Email message")}</span>
                                    <textarea required rows={3} value={intro} onChange={(event) => setIntro(event.target.value)} maxLength={1000} disabled={saving} className={fieldClass} />
                                </label>
                                <button type="submit" disabled={saving || (subject === preview.subject_template && intro === preview.intro)} className="rounded-lg bg-[#056455] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{saving ? t("Saving...") : t("Save Template")}</button>
                            </form>}
                            {!preview.editable && <p className="px-4 pt-3 text-xs text-gray-500">{t("System security templates are read-only.")}</p>}
                            <iframe title={t("Email template preview")} srcDoc={preview.html} sandbox="" className="h-[600px] w-full border-0" />
                        </>
                    )}
                </section>
            </div>
        </main>
    );
}
