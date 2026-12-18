export const USER_MANAGEMENT_API = {
  list: "/api/admin/user-management",
  users: "/api/admin/users",
} as const;

export function userManagementDetailPath(id: number | string): string {
  return `${USER_MANAGEMENT_API.list}/${id}`;
}

export function adminUsersPath(): string {
  return USER_MANAGEMENT_API.users;
}

export function adminUserPath(id: number | string): string {
  return `${USER_MANAGEMENT_API.users}/${id}`;
}

export function adminUserOptionsPath(): string {
  return `${USER_MANAGEMENT_API.users}/options`;
}

export function adminUserDetailsPath(id: number | string): string {
  return `${USER_MANAGEMENT_API.users}/${id}/admin-details`;
}

export function adminUserDeactivatePath(id: number | string): string {
  return `${USER_MANAGEMENT_API.users}/${id}/deactivate`;
}

export function adminUserDeactivatePreviewPath(id: number | string): string {
  return `${USER_MANAGEMENT_API.users}/${id}/deactivate-preview`;
}

export function adminUserReactivatePath(id: number | string): string {
  return `${USER_MANAGEMENT_API.users}/${id}/reactivate`;
}

export function adminUserRestorePath(id: number | string): string {
  return `${USER_MANAGEMENT_API.users}/${id}/restore`;
}
