export const HOME_SECTIONS_API = {
  list: "/api/admin/home-sections",
};

export function homeSectionPath(id: number) {
  return `${HOME_SECTIONS_API.list}/${id}`;
}

export function homeSectionProductsPath(id: number) {
  return `${homeSectionPath(id)}/products`;
}

export function homeSectionProductPath(id: number, productId: number) {
  return `${homeSectionProductsPath(id)}/${productId}`;
}
