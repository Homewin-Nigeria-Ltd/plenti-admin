export type HomeSection = {
  id: number;
  name: string;
  slug?: string | null;
  products_count: number;
  created_at: string | null;
  updated_at: string | null;
};

export type HomeSectionProduct = {
  id: number;
  name: string;
  sku: string | null;
  price: number | null;
  stock: number | null;
  image_url: string | null;
  is_active: boolean | null;
  added_at: string | null;
};

export type HomeSectionDetail = HomeSection & {
  products: HomeSectionProduct[];
  products_pagination: HomeSectionPagination;
};

export type HomeSectionPagination = {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
};

export type CreateHomeSectionBody = {
  name: string;
  product_ids?: number[];
};

export type UpdateHomeSectionBody = {
  name: string;
};

export type AddHomeSectionProductsBody = {
  product_ids: number[];
};
