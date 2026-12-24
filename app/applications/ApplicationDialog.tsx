"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getDemoHistoryForApp } from "@/lib/demo-data";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogClose,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { CompanyLogo } from "@/components/applications/CompanyLogo";
import ApplicationHistory, {
  HistoryItem,
} from "@/components/applications/ApplicationHistory";
import {
  Calendar,
  MapPin,
  Link as LinkIcon,
  FileText,
  X,
  Clock,
  Paperclip,
  Download,
  Trash2,
  Upload,
  Coins,
  Briefcase,
  ChevronDown,
  ChevronUp,
  Pencil,
  Check,
} from "lucide-react";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  app: any;
  isDemo?: boolean;
  onUpdate?: () => void;
};

const EMPLOYMENT_TYPE_FI: Record<string, string> = {
  FULL_TIME: "Kokoaikainen",
  PART_TIME: "Osa-aikainen",
  CONTRACTOR: "Toimeksiantaja",
  TEMPORARY: "Määräaikainen",
  INTERN: "Harjoittelija",
  VOLUNTEER: "Vapaaehtoinen",
  PER_DIEM: "Päivätyö",
  OTHER: "Muu",
};

const STATUS_OPTIONS = [
  "Tallennettu",
  "Haettu",
  "Haastattelu",
  "Hylätty",
  "Tarjous",
];

function getStatusStyles(status: string) {
  switch (status) {
    case "Tallennettu":
      return "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/40";
    case "Haettu":
      return "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/20 dark:text-blue-300 dark:border-blue-500/30";
    case "Haastattelu":
      return "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-500/20 dark:text-purple-300 dark:border-purple-500/30";
    case "Hylätty":
      return "bg-slate-100 text-slate-700 border-slate-300 dark:bg-red-500/15 dark:text-red-400 dark:border-red-500/30";
    case "Tarjous":
      return "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/40";
    default:
      return "bg-indigo-50 text-indigo-600 border-indigo-100 dark:bg-indigo-500/10 dark:text-indigo-400 dark:border-indigo-500/20";
  }
}

const formatDateShort = (dateVal?: string | Date) => {
  if (!dateVal) return "";
  try {
    const date = new Date(dateVal);
    if (isNaN(date.getTime())) return "";

    return date.toLocaleDateString("fi-FI", {
      day: "numeric",
      month: "numeric",
      year: "numeric",
    });
  } catch (e) {
    return "";
  }
};

function formatDialogSalary(
  min?: number | null,
  max?: number | null,
): string | null {
  if (!min && !max) return null;
  const fmt = (n: number) => n.toLocaleString("fi-FI") + " €";
  if (min && max) return `${fmt(min)} – ${fmt(max)}`;
  if (min) return `alkaen ${fmt(min)}`;
  if (max) return `enintään ${fmt(max)}`;
  return null;
}

function renderInline(text: string, keyPrefix: string) {
  const parts = text.split(/\*\*(.+?)\*\*/g);
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong
        key={`${keyPrefix}-${i}`}
        className="font-semibold text-slate-900 dark:text-slate-100"
      >
        {part}
      </strong>
    ) : (
      <span key={`${keyPrefix}-${i}`}>{part}</span>
    ),
  );
}

function FormattedDescription({ text }: { text: string }) {
  const lines = text.split("\n");

  return (
    <div className="space-y-1.5 break-words">
      {lines.map((line, i) => {
        const trimmed = line.trim();

        if (!trimmed) {
          return <div key={i} className="h-2.5" />;
        }

        const bulletMatch = trimmed.match(/^(?:•|-)\s+(.*)$/);
        if (bulletMatch) {
          return (
            <div key={i} className="flex gap-2 pl-1">
              <span className="shrink-0 text-slate-400">•</span>
              <span className="min-w-0">
                {renderInline(bulletMatch[1], `l${i}`)}
              </span>
            </div>
          );
        }

        return <p key={i}>{renderInline(trimmed, `l${i}`)}</p>;
      })}
    </div>
  );
}

function DialogMetaChip({
  icon,
  children,
  customStyle = "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 font-semibold",
}: {
  icon: React.ReactNode;
  children: React.ReactNode;
  customStyle?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-xl px-2 py-0.5 sm:px-2.5 sm:py-1 text-[13px] sm:text-sm font-semibold border shrink-0 whitespace-nowrap ${customStyle}`}
    >
      {icon}
      {children}
    </span>
  );
}

function isScrolledInside(target: EventTarget | null, boundary: HTMLElement) {
  let el = target as HTMLElement | null;
  while (el && el !== boundary) {
    if (el.scrollHeight > el.clientHeight && el.scrollTop > 0) return true;
    el = el.parentElement;
  }
  return false;
}

export default function ApplicationDialog({
  open,
  onOpenChange,
  app,
  onUpdate,
  isDemo = false,
}: Props) {
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [currentCvUrl, setCurrentCvUrl] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [companyName, setCompanyName] = useState<string>("");
  const [jobTitle, setJobTitle] = useState<string>("");
  const [locationName, setLocationName] = useState<string>("");
  const [editingField, setEditingField] = useState<
    "company" | "job_title" | "location" | null
  >(null);
  const [draftValue, setDraftValue] = useState<string>("");
  const [savingHeaderField, setSavingHeaderField] = useState(false);

  const [currentStatus, setCurrentStatus] = useState<string>("Haettu");
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [statusMenuOpen, setStatusMenuOpen] = useState(false);
  const statusMenuRef = useRef<HTMLDivElement>(null);

  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const [isAttachmentsOpen, setIsAttachmentsOpen] = useState(false);
  const [isNotesOpen, setIsNotesOpen] = useState(false);
  const [isEditingNotes, setIsEditingNotes] = useState(false);
  const [editedNotes, setEditedNotes] = useState("");
  const [savedNotes, setSavedNotes] = useState("");
  const [savingNotes, setSavingNotes] = useState(false);

  const touchStartY = useRef<number>(0);
  const touchCurrentY = useRef<number>(0);
  const swipeAllowed = useRef<boolean>(false);
  const [translateY, setTranslateY] = useState<number>(0);
  const [isSwiping, setIsSwiping] = useState<boolean>(false);

  const handleTouchStart = (e: React.TouchEvent) => {
    const target = e.target as HTMLElement | null;
    if (
      target?.closest("input, textarea, select, button, a, [role='menu']") ||
      isScrolledInside(target, e.currentTarget as HTMLElement)
    ) {
      swipeAllowed.current = false;
      return;
    }
    swipeAllowed.current = true;
    touchStartY.current = e.touches[0].clientY;
    touchCurrentY.current = e.touches[0].clientY;
    setIsSwiping(true);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!swipeAllowed.current || !isSwiping) return;
    const currentY = e.touches[0].clientY;
    touchCurrentY.current = currentY;
    const diffY = currentY - touchStartY.current;
    if (diffY > 0) {
      setTranslateY(diffY);
    }
  };

  const handleTouchEnd = () => {
    if (!isSwiping) return;
    const swipeDistance = touchCurrentY.current - touchStartY.current;
    setIsSwiping(false);
    swipeAllowed.current = false;
    setTranslateY(0);
    if (swipeDistance > 120) {
      onOpenChange(false);
    }
  };

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        statusMenuRef.current &&
        !statusMenuRef.current.contains(event.target as Node)
      ) {
        setStatusMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (!open) {
      setTranslateY(0);
      setIsSwiping(false);
      swipeAllowed.current = false;
      setStatusMenuOpen(false);
      setIsEditingNotes(false);
      setEditingField(null);
    }
  }, [open]);

  useEffect(() => {
    if (open && app) {
      setCompanyName(app.company || "");
      setJobTitle(app.job_title || "");
      setLocationName(app.location || "");
      setEditingField(null);

      const cvVal = app.cv_url || null;
      setCurrentCvUrl(cvVal);
      setCurrentStatus(app.status || "Haettu");
      const notesVal = app.notes || "";
      setEditedNotes(notesVal);
      setSavedNotes(notesVal);
      setIsEditingNotes(false);

      const hasContent = Boolean(cvVal) || Boolean(notesVal.trim()) || isDemo;
      setIsAttachmentsOpen(hasContent);
      setIsNotesOpen(hasContent);
    }
  }, [open, app, isDemo]);

  function startEditingField(field: "company" | "job_title" | "location") {
    if (savingHeaderField) return;
    if (isDemo) {
      toast.info("Tietojen muokkaus ei ole käytössä demotilassa.");
      return;
    }
    setEditingField(field);
    if (field === "company") setDraftValue(companyName);
    if (field === "job_title") setDraftValue(jobTitle);
    if (field === "location") setDraftValue(locationName);
  }

  function cancelEditingField() {
    setEditingField(null);
    setDraftValue("");
  }

  async function saveHeaderField(field: "company" | "job_title" | "location") {
    if (!app?.id || savingHeaderField) return;

    const trimmed = draftValue.trim();
    if ((field === "company" || field === "job_title") && !trimmed) {
      toast.error(
        field === "company"
          ? "Yrityksen nimi ei voi olla tyhjä."
          : "Tehtävänimike ei voi olla tyhjä.",
      );
      return;
    }

    const currentVal =
      field === "company"
        ? companyName
        : field === "job_title"
          ? jobTitle
          : locationName;

    const nextVal = field === "location" ? trimmed || null : trimmed;
    if ((currentVal || null) === nextVal) {
      cancelEditingField();
      return;
    }

    setSavingHeaderField(true);
    try {
      const { error } = await supabase
        .from("applications")
        .update({ [field]: nextVal })
        .eq("id", app.id);

      if (error) throw error;

      if (field === "company") setCompanyName(trimmed);
      if (field === "job_title") setJobTitle(trimmed);
      if (field === "location") setLocationName(trimmed);

      setEditingField(null);
      toast.success("Tiedot päivitetty!");
      if (onUpdate) onUpdate();
    } catch (error: any) {
      console.error("Virhe tietojen päivityksessä:", error);
      toast.error("Tietojen päivitys epäonnistui.");
    } finally {
      setSavingHeaderField(false);
    }
  }

  const fetchHistory = useCallback(async () => {
    if (!app?.id || isDemo) return;
    setLoadingHistory(true);
    try {
      const { data, error } = await supabase
        .from("application_history")
        .select(
          "id, event_type, old_status, new_status, description, created_at",
        )
        .eq("application_id", app.id)
        .order("created_at", { ascending: false });

      if (error) throw error;

      const mappedData: HistoryItem[] = (data || []).map((item) => ({
        ...item,
        description: item.description || "",
      }));

      setHistory(mappedData);
    } catch (err) {
      console.error("Virhe historian latauksessa:", err);
    } finally {
      setLoadingHistory(false);
    }
  }, [app?.id, isDemo]);

  useEffect(() => {
    if (open) {
      fetchHistory();
    }
  }, [open, fetchHistory]);

  async function handleStatusChange(newStatus: string) {
    if (newStatus === currentStatus || updatingStatus) return;

    if (isDemo) {
      toast.info("Tilan vaihtaminen ei ole käytössä demotilassa.");
      return;
    }

    setUpdatingStatus(true);
    const oldStatus = currentStatus;

    try {
      const { error: appError } = await supabase
        .from("applications")
        .update({ status: newStatus })
        .eq("id", app.id);

      if (appError) throw appError;

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        await supabase.from("application_history").insert({
          user_id: user.id,
          application_id: app.id,
          event_type: "status_changed",
          old_status: oldStatus,
          new_status: newStatus,
        });
      }

      setCurrentStatus(newStatus);
      toast.success(`Hakemuksen tila päivitetty: ${newStatus}`);

      await fetchHistory();
      if (onUpdate) onUpdate();
    } catch (error: any) {
      console.error("Virhe tilan päivityksessä:", error);
      toast.error("Tilan päivitys epäonnistui.");
    } finally {
      setUpdatingStatus(false);
    }
  }

  async function handleSaveNotes() {
    if (isDemo) {
      toast.info("Muistiinpanojen muokkaus ei ole käytössä demotilassa.");
      setIsEditingNotes(false);
      return;
    }

    setSavingNotes(true);
    try {
      const { error } = await supabase
        .from("applications")
        .update({ notes: editedNotes })
        .eq("id", app.id);

      if (error) throw error;

      setSavedNotes(editedNotes);

      toast.success("Muistiinpanot tallennettu!");
      setIsEditingNotes(false);
      if (onUpdate) onUpdate();
    } catch (error: any) {
      console.error(error);
      toast.error("Muistiinpanojen tallennus epäonnistui.");
    } finally {
      setSavingNotes(false);
    }
  }

  useEffect(() => {
    async function getSignedUrl() {
      if (!currentCvUrl) {
        setDownloadUrl(null);
        return;
      }

      try {
        const { data, error } = await supabase.storage
          .from("attachments")
          .createSignedUrl(currentCvUrl, 3600);

        if (error) {
          console.error("Virhe suojatun linkin luonnissa:", error);
          setDownloadUrl(null);
        } else if (data) {
          setDownloadUrl(data.signedUrl);
        }
      } catch (err) {
        console.error(err);
        setDownloadUrl(null);
      }
    }

    if (open) {
      if (currentCvUrl) {
        getSignedUrl();
      } else {
        setDownloadUrl(null);
      }
    }
  }, [currentCvUrl, open]);

  if (!app) return null;

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile || uploading) return;

    setUploading(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Et ole kirjautunut sisään.");

      const fileExt = selectedFile.name.split(".").pop();
      const fileName = `${user.id}/${Date.now()}.${fileExt}`;

      const { data: storageData, error: storageError } = await supabase.storage
        .from("attachments")
        .upload(fileName, selectedFile);

      if (storageError) throw storageError;

      const { error: dbError } = await supabase
        .from("applications")
        .update({ cv_url: storageData.path })
        .eq("id", app.id);

      if (dbError) throw dbError;

      toast.success("Liitetiedosto lisätty onnistuneesti!");
      setCurrentCvUrl(storageData.path);
      setIsAttachmentsOpen(true);

      if (onUpdate) onUpdate();
    } catch (error: any) {
      console.error(error);
      toast.error(
        "Lataus epäonnistui: " + (error.message || "Tuntematon virhe"),
      );
    } finally {
      setUploading(false);
    }
  }

  async function deleteAttachment() {
    if (!currentCvUrl || deleting) return;

    if (!confirm("Haluatko varmasti poistaa tämän liitetiedoston?")) return;

    setDeleting(true);
    try {
      const { error: storageError } = await supabase.storage
        .from("attachments")
        .remove([currentCvUrl]);

      if (storageError) throw storageError;

      const { error: dbError } = await supabase
        .from("applications")
        .update({ cv_url: null })
        .eq("id", app.id);

      if (dbError) throw dbError;

      toast.success("Liitetiedosto poistettu");
      setCurrentCvUrl(null);
      setDownloadUrl(null);

      if (onUpdate) onUpdate();
    } catch (error: any) {
      console.error(error);
      toast.error(
        "Poisto epäonnistui: " + (error.message || "Tuntematon virhe"),
      );
    } finally {
      setDeleting(false);
    }
  }

  const salary = formatDialogSalary(app.salary_min, app.salary_max);
  const employmentLabel = app.employment_type
    ? (EMPLOYMENT_TYPE_FI[app.employment_type] ?? app.employment_type)
    : null;

  const isSavedOnly = currentStatus === "Tallennettu";
  const appliedEvent = history.find((h) => h.new_status === "Haettu");
  const actualAppliedDate = appliedEvent?.created_at || app.applied_date;
  const createdDate = app.created_at;

  const deadlineDate = app.valid_through ? new Date(app.valid_through) : null;
  const isExpired =
    deadlineDate !== null && deadlineDate.getTime() < Date.now();
  const isUrgent =
    deadlineDate !== null &&
    !isExpired &&
    (deadlineDate.getTime() - Date.now()) / 86_400_000 <= 3;

  const historyCount = isDemo
    ? getDemoHistoryForApp(app.id).length
    : history.length;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        style={{
          transform:
            translateY > 0 ? `translate3d(0, ${translateY}px, 0)` : undefined,
          transition: isSwiping
            ? "none"
            : "transform 0.22s cubic-bezier(0.16, 1, 0.3, 1)",
        }}
        className="!fixed !left-0 !right-0 !bottom-0 !top-auto !translate-x-0 !translate-y-0 !w-full !max-w-none h-[96dvh] max-h-[96dvh] rounded-t-3xl rounded-b-none border-x-0 border-b-0 md:!left-1/2 md:!top-1/2 md:!bottom-auto md:!right-auto md:!-translate-x-1/2 md:!-translate-y-1/2 md:!max-w-4xl md:!w-[90vw] md:h-[85vh] md:max-h-[85vh] md:rounded-3xl md:border p-0 overflow-hidden flex flex-col bg-white dark:bg-[#111422] border-slate-200 dark:border-slate-800/80 shadow-2xl select-none"
      >
        {/* VEDÄ ALAS -KAHVA (MOBIILI) */}
        <div
          className="md:hidden pt-1.5 pb-0.5 flex items-center justify-center shrink-0 touch-none cursor-grab active:cursor-grabbing"
          aria-hidden="true"
        >
          <div className="w-11 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        {/* YLÄTUNNISTE */}
        <div className="relative px-4 pt-1.5 pb-2.5 md:px-8 md:pt-7 md:pb-6 border-b border-slate-100 dark:border-slate-800/80 bg-white/95 dark:bg-[#111422]/95 backdrop-blur-md z-20 shrink-0">
          <div className="absolute top-1.5 right-3 md:top-6 md:right-6">
            <DialogClose asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-9 w-9 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/80 rounded-full cursor-pointer"
                onClick={(e) => e.stopPropagation()}
              >
                <X size={20} />
              </Button>
            </DialogClose>
          </div>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 md:gap-3 pr-10">
            <div className="flex items-center gap-2.5 md:gap-3.5 min-w-0 flex-1">
              <div className="shrink-0 flex items-center justify-center scale-90 md:scale-100 origin-left">
                <CompanyLogo
                  logo={app.company_logo || app.logo}
                  company={companyName || "Yritys"}
                  size="lg"
                />
              </div>
              <div className="min-w-0 flex-1">
                {editingField === "company" ? (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={draftValue}
                      onChange={(e) => setDraftValue(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") saveHeaderField("company");
                        if (e.key === "Escape") cancelEditingField();
                      }}
                      disabled={savingHeaderField}
                      autoFocus
                      className="select-text w-full max-w-xs px-2.5 py-1 text-base md:text-xl font-bold bg-white dark:bg-[#181b2a] text-slate-900 dark:text-slate-50 border border-indigo-500 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <button
                      type="button"
                      onClick={() => saveHeaderField("company")}
                      disabled={savingHeaderField}
                      className="p-2 md:p-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer disabled:opacity-50"
                      title="Tallenna"
                    >
                      <Check size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={cancelEditingField}
                      disabled={savingHeaderField}
                      className="p-2 md:p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
                      title="Peruuta"
                    >
                      <X size={14} />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => startEditingField("company")}
                    className="group/edit flex items-center gap-1.5 text-left max-w-full min-h-[30px] md:min-h-0 cursor-pointer rounded-lg -mx-1 px-1 py-0.5 hover:bg-slate-100/80 dark:hover:bg-slate-800/60 active:bg-slate-100 dark:active:bg-slate-800/80 transition"
                    title="Klikkaa muokataksesi yritystä"
                  >
                    <DialogTitle className="text-[22px] sm:text-2xl md:text-[26px] font-bold text-slate-900 dark:text-slate-50 truncate leading-tight">
                      {companyName || "Yritys"}
                    </DialogTitle>
                    <Pencil
                      size={14}
                      className="text-slate-400 opacity-0 group-hover/edit:opacity-100 group-hover/edit:text-indigo-500 transition shrink-0"
                    />
                  </button>
                )}

                {editingField === "job_title" ? (
                  <div className="flex items-center gap-1.5 mt-1">
                    <input
                      type="text"
                      value={draftValue}
                      onChange={(e) => setDraftValue(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") saveHeaderField("job_title");
                        if (e.key === "Escape") cancelEditingField();
                      }}
                      disabled={savingHeaderField}
                      autoFocus
                      className="select-text w-full max-w-xs px-2.5 py-1 text-base md:text-lg font-medium bg-white dark:bg-[#181b2a] text-slate-900 dark:text-slate-100 border border-indigo-500 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <button
                      type="button"
                      onClick={() => saveHeaderField("job_title")}
                      disabled={savingHeaderField}
                      className="p-2 md:p-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer disabled:opacity-50"
                      title="Tallenna"
                    >
                      <Check size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={cancelEditingField}
                      disabled={savingHeaderField}
                      className="p-2 md:p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
                      title="Peruuta"
                    >
                      <X size={13} />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => startEditingField("job_title")}
                    className="group/edit flex items-center gap-1.5 text-left max-w-full min-h-[26px] md:min-h-0 mt-0.5 cursor-pointer rounded-lg -mx-1 px-1 py-0.5 hover:bg-slate-100/80 dark:hover:bg-slate-800/60 active:bg-slate-100 dark:active:bg-slate-800/80 transition"
                    title="Klikkaa muokataksesi tehtävänimikettä"
                  >
                    <h2 className="text-[15px] md:text-lg font-medium text-slate-500 dark:text-slate-400 truncate leading-tight">
                      {jobTitle || "Tehtävänimike"}
                    </h2>
                    <Pencil
                      size={13}
                      className="text-slate-400 opacity-0 group-hover/edit:opacity-100 group-hover/edit:text-indigo-500 transition shrink-0"
                    />
                  </button>
                )}

                {editingField === "location" ? (
                  <div className="flex items-center gap-1.5 mt-1">
                    <input
                      type="text"
                      value={draftValue}
                      onChange={(e) => setDraftValue(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") saveHeaderField("location");
                        if (e.key === "Escape") cancelEditingField();
                      }}
                      disabled={savingHeaderField}
                      autoFocus
                      placeholder="Sijainti..."
                      className="select-text w-full max-w-[200px] px-2 py-0.5 text-base md:text-xs bg-white dark:bg-[#181b2a] text-slate-900 dark:text-slate-100 border border-indigo-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <button
                      type="button"
                      onClick={() => saveHeaderField("location")}
                      disabled={savingHeaderField}
                      className="p-1.5 md:p-1 rounded-md bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer disabled:opacity-50"
                      title="Tallenna"
                    >
                      <Check size={12} />
                    </button>
                    <button
                      type="button"
                      onClick={cancelEditingField}
                      disabled={savingHeaderField}
                      className="p-1.5 md:p-1 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
                      title="Peruuta"
                    >
                      <X size={12} />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => startEditingField("location")}
                    className="group/edit flex items-center gap-1 text-[13px] sm:text-sm text-slate-500 dark:text-slate-400 min-h-[24px] md:min-h-0 mt-0.5 truncate cursor-pointer rounded-md -mx-1 px-1 py-0.5 hover:bg-slate-100/80 dark:hover:bg-slate-800/60 active:bg-slate-100 dark:active:bg-slate-800/80 transition"
                    title="Klikkaa muokataksesi sijaintia"
                  >
                    <MapPin size={13} className="text-indigo-500 shrink-0" />
                    <span className="truncate">
                      {locationName || "Sijainti ei tiedossa"}
                    </span>
                    <Pencil
                      size={11}
                      className="text-slate-400 opacity-0 group-hover/edit:opacity-100 group-hover/edit:text-indigo-500 transition shrink-0"
                    />
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 pt-2 md:pt-3 overflow-x-auto no-scrollbar scroll-smooth -mx-4 px-4 md:mx-0 md:px-0 md:flex-wrap">
            {isSavedOnly ? (
              <DialogMetaChip
                icon={<Calendar size={13} />}
                customStyle="bg-blue-100 text-blue-900 border border-blue-300 dark:bg-blue-500/20 dark:text-blue-300 dark:border-blue-500/40 font-semibold"
              >
                Tallennettu {formatDateShort(createdDate || actualAppliedDate)}
              </DialogMetaChip>
            ) : actualAppliedDate ? (
              <DialogMetaChip
                icon={<Calendar size={13} />}
                customStyle="bg-emerald-100 text-emerald-900 border border-emerald-300 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/40 font-semibold"
              >
                Haettu {formatDateShort(actualAppliedDate)}
              </DialogMetaChip>
            ) : null}

            {app.valid_through && (
              <DialogMetaChip
                icon={<Clock size={13} />}
                customStyle={
                  isExpired || isUrgent
                    ? "bg-rose-100 text-rose-900 border border-rose-300 dark:bg-rose-500/20 dark:text-rose-300 dark:border-rose-500/40 font-semibold"
                    : "bg-slate-100 text-slate-800 border border-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700 font-semibold"
                }
              >
                {isExpired ? (
                  <span className="font-bold">
                    Haku päättynyt {formatDateShort(app.valid_through)}
                  </span>
                ) : (
                  <span className={isUrgent ? "font-bold" : ""}>
                    Päättyy {formatDateShort(app.valid_through)}
                    {isUrgent && " ⚠️"}
                  </span>
                )}
              </DialogMetaChip>
            )}

            {employmentLabel && (
              <DialogMetaChip icon={<Briefcase size={13} />}>
                {employmentLabel}
              </DialogMetaChip>
            )}

            {salary && (
              <DialogMetaChip icon={<Coins size={13} />}>
                {salary}
              </DialogMetaChip>
            )}
          </div>
        </div>

        {/* VIERITETTÄVÄ SISÄLTÖ */}
        <div className="flex-1 overflow-y-auto px-3 py-3 sm:p-5 md:p-8 space-y-4 md:space-y-6 text-left">
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 md:gap-6 items-start">
            <div className="space-y-2 flex flex-col min-w-0">
              <div className="h-7 flex items-center justify-between">
                <button
                  onClick={() => {
                    const newState = !isAttachmentsOpen;
                    setIsAttachmentsOpen(newState);
                    setIsNotesOpen(newState);
                  }}
                  className="flex items-center gap-1.5 font-semibold text-sm sm:text-[15px] text-slate-900 dark:text-slate-50 cursor-pointer hover:text-indigo-600 dark:hover:text-indigo-400 transition truncate"
                >
                  <Paperclip size={16} className="text-slate-400 shrink-0" />
                  <span className="truncate">Liitetiedostot</span>
                  {(currentCvUrl || isDemo) && !isAttachmentsOpen && (
                    <span
                      className="w-2 h-2 rounded-full bg-indigo-500 shrink-0"
                      title="Sisältää liitteen"
                    />
                  )}
                  <ChevronDown
                    size={16}
                    className={`text-slate-400 transition-transform duration-200 shrink-0 ${
                      isAttachmentsOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
              </div>

              {isAttachmentsOpen && (
                <div className="h-24 sm:h-28 flex flex-col justify-center animate-in fade-in duration-200">
                  {currentCvUrl ? (
                    downloadUrl ? (
                      <div className="flex items-center justify-between p-2.5 sm:p-3 rounded-2xl border bg-slate-50/50 border-slate-200/80 dark:bg-slate-800/40 dark:border-slate-700/60 w-full">
                        <div className="flex items-center gap-2 text-sm sm:text-[15px] text-slate-600 dark:text-slate-300 truncate mr-2">
                          <FileText
                            size={16}
                            className="text-slate-400 shrink-0"
                          />
                          <span className="truncate">
                            {currentCvUrl.split("/").pop()}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <Button
                            asChild
                            size="sm"
                            variant="outline"
                            className="h-7 sm:h-8 gap-1 bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-xs px-2"
                          >
                            <a
                              href={downloadUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              <Download size={12} />{" "}
                              <span className="hidden sm:inline">Avaa</span>
                            </a>
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-rose-600 hover:text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 h-7 w-7 sm:h-8 sm:w-8 p-0"
                            onClick={deleteAttachment}
                            disabled={deleting || isDemo}
                          >
                            <Trash2 size={14} />
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-center h-full p-3 rounded-2xl border bg-slate-50/50 border-slate-200/80 dark:bg-slate-800/40 dark:border-slate-700/60">
                        <p className="text-sm text-slate-400 animate-pulse">
                          Luodaan linkkiä...
                        </p>
                      </div>
                    )
                  ) : isDemo ? (
                    <div className="w-full h-full p-3 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/20 flex items-center justify-center text-center">
                      <p className="text-sm sm:text-[15px] text-indigo-500 dark:text-indigo-400 font-medium truncate">
                        tyohakemus_yritys.pdf
                      </p>
                    </div>
                  ) : (
                    <div className="w-full h-full">
                      <label className="flex flex-col items-center justify-center w-full h-full border-2 border-dashed border-slate-200 dark:border-slate-700 hover:border-indigo-500 dark:hover:border-indigo-400 rounded-2xl cursor-pointer bg-slate-50/50 dark:bg-slate-800/20 transition-all">
                        <div className="flex flex-col items-center justify-center p-2 text-center">
                          <Upload size={16} className="text-slate-400 mb-1" />
                          <p className="text-sm text-slate-500 dark:text-slate-400 font-medium">
                            {uploading ? "Ladataan..." : "Lisää liite"}
                          </p>
                        </div>
                        <input
                          type="file"
                          className="hidden"
                          onChange={handleFileChange}
                          disabled={uploading}
                          accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
                          onClick={(e) => e.stopPropagation()}
                        />
                      </label>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="space-y-2 flex flex-col min-w-0">
              <div className="h-7 flex items-center justify-between">
                <button
                  onClick={() => {
                    const newState = !isNotesOpen;
                    setIsNotesOpen(newState);
                    setIsAttachmentsOpen(newState);
                  }}
                  className="flex items-center gap-1.5 font-semibold text-sm sm:text-[15px] text-slate-900 dark:text-slate-50 cursor-pointer hover:text-indigo-600 dark:hover:text-indigo-400 transition truncate"
                >
                  <FileText size={16} className="text-slate-400 shrink-0" />
                  <span className="truncate">Muistiinpanot</span>
                  {savedNotes.trim() && !isNotesOpen && (
                    <span
                      className="w-2 h-2 rounded-full bg-indigo-500 shrink-0"
                      title="Sisältää muistiinpanoja"
                    />
                  )}
                  <ChevronDown
                    size={16}
                    className={`text-slate-400 transition-transform duration-200 shrink-0 ${
                      isNotesOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {isNotesOpen && !isEditingNotes && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setIsEditingNotes(true)}
                    className="h-6 text-xs sm:text-sm text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 px-1.5 cursor-pointer shrink-0"
                  >
                    Muokkaa
                  </Button>
                )}
              </div>

              {isNotesOpen && (
                <div className="h-24 sm:h-28 flex flex-col justify-between animate-in fade-in duration-200">
                  {isEditingNotes ? (
                    <div className="h-full flex flex-col gap-2">
                      <textarea
                        value={editedNotes}
                        onChange={(e) => setEditedNotes(e.target.value)}
                        className="select-text w-full h-full p-2.5 text-base leading-relaxed bg-white dark:bg-[#181b2a] border border-indigo-500 dark:border-indigo-500 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                        placeholder="Kirjoita muistiinpanoja..."
                        autoFocus
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditedNotes(savedNotes);
                            setIsEditingNotes(false);
                          }}
                          className="w-1/2 py-1.5 px-3 text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition cursor-pointer"
                        >
                          Peruuta
                        </button>
                        <button
                          type="button"
                          onClick={handleSaveNotes}
                          disabled={savingNotes}
                          className="w-1/2 py-1.5 px-3 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl transition cursor-pointer disabled:opacity-50"
                        >
                          {savingNotes ? "Tallennetaan..." : "Tallenna"}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div
                      className="select-text p-3 bg-slate-50/50 dark:bg-slate-800/40 rounded-2xl text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700/60 text-sm sm:text-[15px] leading-relaxed h-full overflow-y-auto cursor-pointer hover:border-slate-300 dark:hover:border-slate-600 transition-colors"
                      onClick={() => {
                        if (window.getSelection()?.toString()) return;
                        setIsEditingNotes(true);
                      }}
                    >
                      {savedNotes ? (
                        <span className="whitespace-pre-wrap">
                          {savedNotes}
                        </span>
                      ) : (
                        <span className="italic text-slate-400">
                          Ei muistiinpanoja. Klikkaa tästä.
                        </span>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="border-t border-slate-100 dark:border-slate-800/80 pt-3 md:pt-6">
            <Tabs defaultValue="description" className="w-full">
              <TabsList className="grid w-full grid-cols-2 bg-slate-100 dark:bg-slate-800/60 p-1 rounded-2xl mb-3 md:mb-6">
                <TabsTrigger
                  value="description"
                  className="rounded-xl text-[13px] md:text-[15px] font-medium py-1.5 md:py-2 px-1 transition-all truncate data-[state=active]:bg-white dark:data-[state=active]:bg-slate-900 data-[state=active]:text-slate-900 dark:data-[state=active]:text-slate-100 data-[state=active]:shadow-sm cursor-pointer"
                >
                  Työpaikkakuvaus
                </TabsTrigger>
                <TabsTrigger
                  value="history"
                  className="rounded-xl text-[13px] md:text-[15px] font-medium py-1.5 md:py-2 px-1 transition-all truncate data-[state=active]:bg-white dark:data-[state=active]:bg-slate-900 data-[state=active]:text-slate-900 dark:data-[state=active]:text-slate-100 data-[state=active]:shadow-sm cursor-pointer"
                >
                  <span className="sm:hidden">Eteneminen ({historyCount})</span>
                  <span className="hidden sm:inline">
                    Rekrytoinnin eteneminen ({historyCount})
                  </span>
                </TabsTrigger>
              </TabsList>

              <TabsContent
                value="description"
                className="focus-visible:outline-none"
              >
                <div className="p-3.5 sm:p-5 md:p-6 rounded-2xl md:rounded-3xl bg-slate-100 dark:bg-[#0d0f1a] border border-slate-200 dark:border-slate-800 shadow-inner text-slate-800 dark:text-slate-300 select-text leading-relaxed text-[15px] sm:text-base md:text-[17px]">
                  {app.job_description ? (
                    <FormattedDescription text={app.job_description} />
                  ) : (
                    "Ei kuvausta saatavilla."
                  )}
                </div>
              </TabsContent>

              <TabsContent
                value="history"
                className="focus-visible:outline-none"
              >
                <div className="pt-1">
                  {isDemo ? (
                    <div>
                      <div className="mb-4 text-center text-xs sm:text-sm font-semibold text-amber-600 dark:text-amber-400/80 bg-amber-50 dark:bg-amber-500/10 py-2 px-3 rounded-xl border border-amber-200 dark:border-amber-500/20">
                        Katsot demotilaa. Historia on esimerkki yritykselle{" "}
                        {companyName || app.company}.
                      </div>
                      <ApplicationHistory
                        history={getDemoHistoryForApp(app.id) as any}
                      />
                    </div>
                  ) : loadingHistory ? (
                    <div className="text-center py-8 text-sm sm:text-base text-slate-400 animate-pulse">
                      Ladataan historiaa...
                    </div>
                  ) : (
                    <ApplicationHistory history={history} />
                  )}
                </div>
              </TabsContent>
            </Tabs>
          </div>
        </div>

        {/* KIINTEÄ ALAPALKKI */}
        <div
          onPointerDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          onTouchEnd={(e) => e.stopPropagation()}
          className="px-3.5 sm:px-6 pt-2.5 pb-[calc(env(safe-area-inset-bottom)+0.6rem)] md:py-4 border-t border-slate-200 dark:border-slate-800/80 bg-slate-50/90 dark:bg-[#0d101b]/95 backdrop-blur-md flex items-center justify-between gap-2.5 shrink-0 z-20"
        >
          <div className="flex items-center gap-2 min-w-0">
            <div className="relative" ref={statusMenuRef}>
              <button
                type="button"
                onClick={() => setStatusMenuOpen(!statusMenuOpen)}
                disabled={updatingStatus}
                className={`min-h-[44px] inline-flex items-center gap-1.5 cursor-pointer rounded-xl px-4 text-sm font-bold border outline-none transition-all hover:brightness-95 dark:hover:brightness-110 whitespace-nowrap ${getStatusStyles(currentStatus)}`}
              >
                {currentStatus === "Tarjous" ? "🎉 Tarjous" : currentStatus}
                <ChevronUp
                  size={14}
                  className={`transition-transform duration-200 ${statusMenuOpen ? "rotate-180" : ""}`}
                />
              </button>

              {statusMenuOpen && (
                <div className="absolute z-50 bottom-full left-0 mb-2 w-52 rounded-2xl bg-white dark:bg-[#181b2a] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden py-1.5">
                  {STATUS_OPTIONS.map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => {
                        handleStatusChange(st);
                        setStatusMenuOpen(false);
                      }}
                      className={`w-full text-left px-4 py-3 text-[15px] transition-colors cursor-pointer ${
                        currentStatus === st
                          ? "bg-slate-50 dark:bg-slate-800/60 text-slate-900 dark:text-slate-100 font-semibold"
                          : "text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/40 font-medium"
                      }`}
                    >
                      {st === "Tarjous" ? "🎉 Työtarjous saatu" : st}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {app.job_url && (
              <a
                href={app.job_url}
                target="_blank"
                rel="noreferrer"
                className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#141720] text-sm font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition whitespace-nowrap"
              >
                <LinkIcon size={14} />
                <span className="hidden xs:inline">Ilmoitus</span>
              </a>
            )}
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setStatusMenuOpen(false);
              onOpenChange(false);
            }}
            className="relative z-30 min-h-[44px] px-6 rounded-xl bg-slate-900 dark:bg-indigo-600 text-white text-[15px] font-bold hover:bg-slate-800 dark:hover:bg-indigo-700 active:scale-[0.98] transition cursor-pointer shrink-0 inline-flex items-center justify-center touch-manipulation"
          >
            Sulje
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}