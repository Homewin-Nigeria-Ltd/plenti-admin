"use client";

import * as React from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { X } from "lucide-react";
import { toast } from "sonner";
import { useMarketingStore } from "@/store/useMarketingStore";
import type { Faq } from "@/types/MarketingTypes";

type CreateFaqModalProps = {
  isOpen: boolean;
  onClose: () => void;
  faq?: Faq | null;
};

export function CreateFaqModal({ isOpen, onClose, faq = null }: CreateFaqModalProps) {
  const {
    createFaq,
    updateFaq,
    creatingFaq,
    updatingFaq,
    faqSections,
    fetchFaqSections,
  } = useMarketingStore();
  const isEdit = Boolean(faq);
  const [sectionId, setSectionId] = React.useState("");
  const [question, setQuestion] = React.useState("");
  const [answer, setAnswer] = React.useState("");
  const [published, setPublished] = React.useState(true);
  const [chatbot, setChatbot] = React.useState(true);

  React.useEffect(() => {
    if (!isOpen) return;
    void fetchFaqSections();
    if (faq) {
      setSectionId(faq.section_id ? String(faq.section_id) : "");
      setQuestion(faq.question ?? "");
      setAnswer(faq.answer ?? "");
      setPublished(faq.show_in_help_screen ?? faq.is_published ?? true);
      setChatbot(faq.used_by_chatbot ?? true);
      return;
    }
    reset();
  }, [isOpen, faq, fetchFaqSections]);

  React.useEffect(() => {
    if (isOpen && !faq && !sectionId && faqSections[0]) {
      setSectionId(String(faqSections[0].id));
    }
  }, [isOpen, faq, faqSections, sectionId]);

  const reset = () => {
    setQuestion("");
    setAnswer("");
    setPublished(true);
    setChatbot(true);
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const submit = async (asDraft: boolean) => {
    if (!sectionId) {
      toast.error("Choose a section");
      return;
    }
    if (!question.trim()) {
      toast.error("Enter a question");
      return;
    }
    if (!answer.trim()) {
      toast.error("Write the answer");
      return;
    }
    const payload = {
      section_id: Number(sectionId),
      question: question.trim(),
      answer: answer.trim(),
      category: faqSections.find((s) => s.id === Number(sectionId))?.title,
      is_published: asDraft ? false : published,
      show_in_help_screen: asDraft ? false : published,
      used_by_chatbot: chatbot,
    };
    const ok = faq
      ? await updateFaq(faq.id, payload)
      : await createFaq(payload);
    if (!ok) {
      toast.error("Failed to save question");
      return;
    }
    toast.success(
      faq
        ? "Question updated"
        : asDraft
          ? "Saved as draft"
          : "Answer published",
    );
    handleClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent
        showCloseButton={false}
        className="max-h-[92vh] w-[95vw] max-w-[920px] sm:max-w-[920px] overflow-y-auto p-0"
      >
        <DialogHeader className="relative border-b border-[#EAECF0] px-6 py-5">
            <DialogTitle className="text-[18px] font-semibold text-[#101828]">
            {isEdit ? "Edit question" : "Add question"}
          </DialogTitle>
          <DialogDescription className="text-[13px] text-[#667085]">
            Write it the way a customer would ask it
          </DialogDescription>
          <button
            type="button"
            onClick={handleClose}
            className="absolute top-5 right-5 size-8 rounded-full bg-primary/10 flex items-center justify-center"
            aria-label="Close"
          >
            <X className="size-4 text-primary" />
          </button>
        </DialogHeader>

        <div className="space-y-4 px-6 py-5">
          <div>
            <Label className="text-[13px]">
              Section <span className="text-[#D92D20]">*</span>
            </Label>
            <select
              value={sectionId}
              onChange={(e) => setSectionId(e.target.value)}
              className="mt-1.5 h-11 w-full rounded-lg border border-[#D0D5DD] bg-white px-3 text-[13px]"
            >
              <option value="">Choose section</option>
              {faqSections.map((section) => (
                <option key={section.id} value={section.id}>
                  {section.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label className="text-[13px]">
              Question <span className="text-[#D92D20]">*</span>
            </Label>
            <Input
              className="mt-1.5 h-11 rounded-lg"
              placeholder="Enter question"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
            />
          </div>
          <div>
            <Label className="text-[13px]">
              Answer <span className="text-[#D92D20]">*</span>
            </Label>
            <Textarea
              className="mt-1.5 min-h-[140px] resize-none rounded-xl"
              placeholder="Write the answer"
              maxLength={600}
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
            />
            <p className="mt-1 text-right text-[12px] text-[#98A2B3]">
              {answer.length} / 600
            </p>
          </div>
          <label className="flex items-center justify-between gap-3 text-[13px] text-[#344054]">
            Show in the app&apos;s Help screen
            <Switch checked={published} onCheckedChange={setPublished} />
          </label>
          <label className="flex items-center justify-between gap-3 text-[13px] text-[#344054]">
            <span>
              Let the chatbot use this answer
              <span className="mt-0.5 block text-[12px] text-[#98A2B3]">
                It may reword it to fit the conversation
              </span>
            </span>
            <Switch checked={chatbot} onCheckedChange={setChatbot} />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EAECF0] px-6 py-4">
          <Button
            type="button"
            variant="ghost"
            className="h-10"
            disabled={creatingFaq || updatingFaq}
            onClick={() => submit(true)}
          >
            Save as draft
          </Button>
          <div className="flex gap-2">
            <Button type="button" variant="outline" className="h-10 rounded-lg" onClick={handleClose}>
              Cancel
            </Button>
            <Button
              type="button"
              className="h-10 rounded-lg btn-primary"
              disabled={creatingFaq || updatingFaq}
              onClick={() => submit(false)}
            >
              {creatingFaq || updatingFaq
                ? "Saving…"
                : isEdit
                  ? "Save answer"
                  : "Publish answer"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
