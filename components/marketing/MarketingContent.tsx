"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CreateBannerModal } from "./CreateBannerModal";
import { CreateFaqModal } from "./CreateFaqModal";
import { CreateFlashSaleModal } from "./CreateFlashSaleModal";
import { CreatePromoCodeModal } from "./CreatePromoCodeModal";
import { CreateCashbackModal } from "./CreateCashbackModal";
import BannersContent from "./BannersContent";
import FaqContent from "./FaqContent";
import FlashSalesContent from "./FlashSalesContent";
import PromoCodeContent from "./PromoCodeContent";
import CashbackContent from "./CashbackContent";
import { getMarketingPermissions } from "@/lib/modulePermissions";
import { cn } from "@/lib/utils";
import { useAccountStore } from "@/store/useAccountStore";
import { useMarketingStore } from "@/store/useMarketingStore";
import { Plus } from "lucide-react";

const TAB_TRIGGER =
  "h-auto flex-none rounded-none border-0 border-b-2 border-transparent bg-transparent px-3 py-2.5 text-[13px] font-medium text-[#667085] shadow-none data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-[#101828] data-[state=active]:shadow-none";

export default function MarketingContent() {
  const account = useAccountStore((state) => state.account);
  const { canCreateBanner, canCreatePromo, canManageFaq } =
    getMarketingPermissions(account);
  const bannerTabs = useMarketingStore((s) => s.bannerTabs);
  const promoKpis = useMarketingStore((s) => s.promoKpis);
  const cashbackRules = useMarketingStore((s) => s.cashbackRules);
  const faqSections = useMarketingStore((s) => s.faqSections);
  const tabCounts = useMarketingStore((s) => s.tabCounts);
  const [activeTab, setActiveTab] = React.useState("banners");
  const [isCreateBannerModalOpen, setIsCreateBannerModalOpen] =
    React.useState(false);
  const [isCreatePromoCodeModalOpen, setIsCreatePromoCodeModalOpen] =
    React.useState(false);
  const [isCreateFaqModalOpen, setIsCreateFaqModalOpen] = React.useState(false);
  const [isCreateFlashSaleOpen, setIsCreateFlashSaleOpen] = React.useState(false);
  const [isCreateCashbackOpen, setIsCreateCashbackOpen] = React.useState(false);

  const fetchMarketingBanners = useMarketingStore((s) => s.fetchMarketingBanners);
  const fetchMarketingPromoCodes = useMarketingStore((s) => s.fetchMarketingPromoCodes);
  const fetchCashbackRules = useMarketingStore((s) => s.fetchCashbackRules);
  const fetchFaqs = useMarketingStore((s) => s.fetchFaqs);

  React.useEffect(() => {
    void fetchMarketingBanners();
    void fetchMarketingPromoCodes();
    void fetchCashbackRules();
    void fetchFaqs();
  }, [
    fetchMarketingBanners,
    fetchMarketingPromoCodes,
    fetchCashbackRules,
    fetchFaqs,
  ]);

  const faqCount =
    tabCounts.faqs ||
    faqSections.reduce((sum, s) => sum + (s.questions_count || 0), 0);

  const cta =
    canCreateBanner && activeTab === "banners" ? (
      <Button
        onClick={() => setIsCreateBannerModalOpen(true)}
        className="btn-primary h-10 w-full rounded-lg sm:w-auto"
      >
        <Plus className="size-4" />
        New banner
      </Button>
    ) : canCreatePromo && activeTab === "promo-code" ? (
      <Button
        onClick={() => setIsCreatePromoCodeModalOpen(true)}
        className="btn-primary h-10 w-full rounded-lg sm:w-auto"
      >
        <Plus className="size-4" />
        New promo code
      </Button>
    ) : activeTab === "cashback" ? (
      <Button
        onClick={() => setIsCreateCashbackOpen(true)}
        className="btn-primary h-10 w-full rounded-lg sm:w-auto"
      >
        <Plus className="size-4" />
        New cashback rule
      </Button>
    ) : canManageFaq && activeTab === "faq" ? (
      <Button
        onClick={() => setIsCreateFaqModalOpen(true)}
        className="btn-primary h-10 w-full rounded-lg sm:w-auto"
      >
        <Plus className="size-4" />
        Add question
      </Button>
    ) : activeTab === "flash-sales" ? (
      <Button
        onClick={() => setIsCreateFlashSaleOpen(true)}
        className="btn-primary h-10 w-full rounded-lg sm:w-auto"
      >
        <Plus className="size-4" />
        New Flash Sale
      </Button>
    ) : null;

  return (
    <div className="min-w-0 space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-[22px] font-semibold text-[#101828]">
            Marketing & Engagement
          </h1>
          <p className="mt-0.5 text-[13px] text-[#667085]">
            What customers see in the Plenti app: banners, discounts, cashback and help answers
          </p>
        </div>
        {cta}
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full min-w-0 gap-5">
        <TabsList className="h-auto w-full justify-start gap-1 overflow-x-auto rounded-none border-b border-[#EAECF0] bg-transparent p-0">
          <TabsTrigger value="banners" className={TAB_TRIGGER}>
            Banners
            <TabCount
              value={tabCounts.banners || bannerTabs.all}
              active={activeTab === "banners"}
            />
          </TabsTrigger>
          <TabsTrigger value="promo-code" className={TAB_TRIGGER}>
            Promo Code
            <TabCount
              value={tabCounts.promo_codes || promoKpis.total_codes}
              active={activeTab === "promo-code"}
            />
          </TabsTrigger>
          <TabsTrigger value="cashback" className={TAB_TRIGGER}>
            Cashback
            <TabCount
              value={tabCounts.cashback || cashbackRules.length}
              active={activeTab === "cashback"}
            />
          </TabsTrigger>
          <TabsTrigger value="faq" className={TAB_TRIGGER}>
            FAQ
            <TabCount value={faqCount} active={activeTab === "faq"} />
          </TabsTrigger>
          <TabsTrigger value="flash-sales" className={TAB_TRIGGER}>
            Flash Sales
          </TabsTrigger>
        </TabsList>

        <TabsContent value="banners" className="mt-0">
          <BannersContent />
        </TabsContent>

        <TabsContent value="promo-code" className="mt-0">
          <PromoCodeContent />
        </TabsContent>

        <TabsContent value="cashback" className="mt-0">
          <CashbackContent />
        </TabsContent>

        <TabsContent value="faq" className="mt-0">
          <FaqContent />
        </TabsContent>

        <TabsContent value="flash-sales" className="mt-0">
          <FlashSalesContent />
        </TabsContent>
      </Tabs>

      <CreateBannerModal
        isOpen={isCreateBannerModalOpen}
        onClose={() => setIsCreateBannerModalOpen(false)}
      />

      <CreatePromoCodeModal
        isOpen={isCreatePromoCodeModalOpen}
        onClose={() => setIsCreatePromoCodeModalOpen(false)}
      />

      <CreateCashbackModal
        isOpen={isCreateCashbackOpen}
        onClose={() => setIsCreateCashbackOpen(false)}
      />

      <CreateFaqModal
        isOpen={isCreateFaqModalOpen}
        onClose={() => setIsCreateFaqModalOpen(false)}
      />

      <CreateFlashSaleModal
        isOpen={isCreateFlashSaleOpen}
        sale={null}
        onClose={() => setIsCreateFlashSaleOpen(false)}
      />
    </div>
  );
}

function TabCount({ value, active }: { value: number; active: boolean }) {
  if (!value) return null;
  return (
    <span className={cn("text-[13px] font-medium", active ? "text-[#98A2B3]" : "text-[#98A2B3]")}>
      {value}
    </span>
  );
}
