"use client";

import * as React from "react";
import { useMarketingStore } from "@/store/useMarketingStore";
import type { Faq } from "@/types/MarketingTypes";
import { cn } from "@/lib/utils";
import { Check, Info, Loader2, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { EditFaqModal } from "./EditFaqModal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { relativeUpdated } from "./marketingView";

export default function FaqContent({
  onAddSection,
}: {
  onAddSection?: () => void;
}) {
  const {
    faqs,
    faqSections,
    loadingFaqs,
    fetchFaqs,
    createFaqSection,
    deleteFaq,
    deletingFaq,
  } = useMarketingStore();
  const [sectionId, setSectionId] = React.useState<number | null>(null);
  const [openId, setOpenId] = React.useState<number | null>(null);
  const [editFaq, setEditFaq] = React.useState<Faq | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<Faq | null>(null);
  const [newSection, setNewSection] = React.useState("");
  const [addingSection, setAddingSection] = React.useState(false);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const ok = await deleteFaq(deleteTarget.id);
    if (ok) {
      toast.success("FAQ deleted");
      setDeleteTarget(null);
    }
  };

  React.useEffect(() => {
    void fetchFaqs();
  }, [fetchFaqs]);

  React.useEffect(() => {
    if (sectionId != null) return;
    const fromApi = useMarketingStore.getState().activeFaqSectionId;
    if (fromApi) {
      setSectionId(fromApi);
      return;
    }
    if (faqSections[0]) setSectionId(faqSections[0].id);
  }, [faqSections, sectionId]);

  React.useEffect(() => {
    if (sectionId != null) {
      setOpenId(null);
      void fetchFaqs(undefined, sectionId);
    }
  }, [sectionId, fetchFaqs]);

  const handleAddSection = async () => {
    const title = newSection.trim();
    if (!title) return;
    const ok = await createFaqSection(title);
    if (ok) {
      setNewSection("");
      setAddingSection(false);
      onAddSection?.();
    }
  };

  const visibleFaqs = faqs
    .filter((faq) => !sectionId || faq.section_id == null || faq.section_id === sectionId)
    .sort((a, b) => (a.sort_order ?? a.position ?? 0) - (b.sort_order ?? b.position ?? 0));

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2 rounded-xl border border-[#D6E3FF] bg-[#F5F8FF] px-4 py-3 text-[13px] text-[#344054]">
        <Info className="mt-0.5 size-4 shrink-0 text-primary" />
        <p>
          Answers show in the app&apos;s Help screen and the chatbot uses them to reply.{" "}
          <button type="button" className="font-medium text-primary">
            Chatbot settings
          </button>
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[220px_1fr]">
        <aside className="min-w-0">
          {faqSections.map((section) => (
            <button
              key={section.id}
              type="button"
              onClick={() => setSectionId(section.id)}
              className={cn(
                "flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-[13px]",
                sectionId === section.id
                  ? "font-semibold text-[#101828]"
                  : "text-[#667085] hover:text-[#101828]",
              )}
            >
              <span>{section.title}</span>
              <span className="text-[12px] font-medium text-[#98A2B3]">
                {section.questions_count}
              </span>
            </button>
          ))}
          {addingSection ? (
            <div className="mt-2 space-y-2 px-1">
              <Input
                className="h-9 bg-white"
                placeholder="Section title"
                value={newSection}
                onChange={(e) => setNewSection(e.target.value)}
              />
              <div className="flex gap-2">
                <Button
                  type="button"
                  className="h-8 rounded-lg btn-primary"
                  onClick={handleAddSection}
                >
                  Save
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="h-8"
                  onClick={() => setAddingSection(false)}
                >
                  Cancel
                </Button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setAddingSection(true)}
              className="mt-1 px-3 text-[13px] font-medium text-primary"
            >
              + New section
            </button>
          )}
        </aside>

        <div className="space-y-3">
          {loadingFaqs ? (
            <div className="rounded-xl border border-[#EAECF0] bg-white px-4 py-10 text-center text-sm text-[#667085]">
              Loading FAQs...
            </div>
          ) : visibleFaqs.length === 0 ? (
            <div className="rounded-xl border border-[#EAECF0] bg-white px-4 py-10 text-center text-sm text-[#667085]">
              No questions in this section.
            </div>
          ) : (
            visibleFaqs.map((faq, index) => {
              const open = openId === faq.id || (openId == null && index === 0);
              return (
                <article
                  key={faq.id}
                  className="rounded-xl border border-[#EAECF0] bg-white px-4 py-3"
                >
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      className="min-w-0 flex-1 text-left"
                      onClick={() => setOpenId(open ? -1 : faq.id)}
                    >
                      <p className="text-[14px] font-medium text-[#101828]">
                        {faq.question}
                      </p>
                      {open ? (
                        <p className="mt-2 text-[13px] leading-5 text-[#475467]">
                          {faq.answer}
                        </p>
                      ) : null}
                    </button>
                    <span className="shrink-0 text-[12px] text-[#98A2B3]">
                      {faq.views_label ||
                        `${(faq.views_count ?? 0).toLocaleString()} views`}
                    </span>
                    <button
                      type="button"
                      className="rounded-md p-1 text-[#98A2B3] hover:bg-[#F2F4F7]"
                      onClick={() => setEditFaq(faq)}
                      aria-label="Edit question"
                    >
                      <Pencil className="size-4" />
                    </button>
                    <button
                      type="button"
                      className="rounded-md p-1 text-[#98A2B3] hover:bg-[#FEF3F2] hover:text-[#D92D20]"
                      onClick={() => setDeleteTarget(faq)}
                      aria-label="Delete question"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                  {open ? (
                    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[#98A2B3]">
                      <span>
                        {faq.updated_label ||
                          relativeUpdated(faq.updated_at || faq.created_at)}
                      </span>
                      {faq.used_by_chatbot ? (
                        <span className="inline-flex items-center gap-1 text-[#027A48]">
                          <Check className="size-3.5" strokeWidth={2.5} />
                          Used by chatbot
                        </span>
                      ) : null}
                      {faq.helpful_label ||
                      faq.helpful_percentage != null ? (
                        <span>
                          {faq.helpful_label ||
                            `${faq.helpful_percentage}% found this helpful`}
                        </span>
                      ) : null}
                    </div>
                  ) : null}
                </article>
              );
            })
          )}
        </div>
      </div>

      <EditFaqModal
        isOpen={editFaq != null}
        faq={editFaq}
        onClose={() => setEditFaq(null)}
      />

      <AlertDialog
        open={deleteTarget != null}
        onOpenChange={(open) => {
          if (!open && !deletingFaq) setDeleteTarget(null);
        }}
      >
        <AlertDialogContent className="rounded-[12px] border-0 p-6 sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-center text-[18px] text-primary">
              Delete this FAQ?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-center text-sm text-[#667085]">
              {deleteTarget?.question
                ? `"${deleteTarget.question}" will be permanently removed.`
                : "This question will be permanently removed."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex flex-row gap-3 sm:justify-center">
            <AlertDialogCancel
              disabled={deletingFaq}
              className="h-11 rounded-[8px] border border-primary bg-transparent text-primary hover:bg-gray-50"
            >
              Cancel
            </AlertDialogCancel>
            <Button
              type="button"
              variant="destructive"
              disabled={deletingFaq}
              className="h-11 rounded-[8px]"
              onClick={handleConfirmDelete}
            >
              {deletingFaq ? (
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="size-4 animate-spin" />
                  Deleting…
                </span>
              ) : (
                "Delete FAQ"
              )}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
