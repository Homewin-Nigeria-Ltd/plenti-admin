export const HOME_SECTIONS_API = {
  list: "/api/admin/home-sections",
} as const;

export function homeSectionPath(id: string | number): string {
  return `/api/admin/home-sections/${id}`;
}

export function homeSectionProductsPath(id: string | number): string {
  return `/api/admin/home-sections/${id}/products`;
}

export function homeSectionProductPath(
  id: string | number,
  productId: string | number,
): string {
  return `/api/admin/home-sections/${id}/products/${productId}`;
}
