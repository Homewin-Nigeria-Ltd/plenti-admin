export type HomeSectionPagination = {
  current_page: number;
  per_page: number;
  total: number;
  last_page: number;
};

export type HomeSection = {
  id: number;
  name: string;
  slug: string;
  products_count: number;
};

export type HomeSectionProduct = {
  id: number;
  name: string;
  image_url?: string | null;
  price?: number | null;
  stock?: number | null;
  is_active?: boolean;
  added_at?: string | null;
};

export type HomeSectionDetail = HomeSection & {
  products: {
    items: HomeSectionProduct[];
    pagination: HomeSectionPagination;
  };
};

export type HomeSectionsListResponse = {
  status?: string;
  code?: number;
  message?: string;
  data: {
    items: HomeSection[];
    pagination: HomeSectionPagination;
  };
};

export type HomeSectionDetailResponse = {
  status?: string;
  code?: number;
  message?: string;
  data: HomeSectionDetail;
};

export type HomeSectionMutationResponse = {
  status?: string;
  code?: number;
  message?: string;
  data: HomeSection;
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
