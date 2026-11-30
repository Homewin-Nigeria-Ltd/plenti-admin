import CategoriesManagementContent from "@/components/product/CategoriesManagementContent";

export const metadata = {
  title: "Categories | Plenti Admin",
};

export default function ProductCategoriesPage() {
  return (
    <div className="min-w-0 space-y-6">
      <CategoriesManagementContent />
    </div>
  );
}
