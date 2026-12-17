import { Suspense } from "react";
import ProductManagementContent from "@/components/product/ProductManagementContent";

export const metadata = {
  title: "Product Management | Plenti Admin",
};

export default function ProductPage() {
  return (
    <div className="min-w-0 space-y-6">
      <Suspense fallback={null}>
        <ProductManagementContent />
      </Suspense>
    </div>
  );
}
