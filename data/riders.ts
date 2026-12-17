export const RIDERS_API = {
  list: "/api/admin/rider-management/riders",
  create: "/api/admin/rider-management/riders",
  onboarding: "/api/admin/rider-management/onboarding",
  assignments: "/api/admin/rider-management/order-assignments",
  vehicleTypes: "/api/admin/rider-management/vehicle-types",
} as const;

export function riderDetailPath(id: number | string): string {
  return `/api/admin/rider-management/riders/${id}`;
}

export function riderApplicationReviewPath(id: number | string): string {
  return `/api/admin/rider-management/riders/${id}/application-review`;
}

export function riderSuspendPath(id: number | string): string {
  return `/api/admin/rider-management/riders/${id}/suspend`;
}

export function riderApprovePath(id: number | string): string {
  return `/api/admin/rider-management/riders/${id}/approve`;
}

export function riderRejectPath(id: number | string): string {
  return `/api/admin/rider-management/riders/${id}/reject`;
}

export function riderUnsuspendPath(id: number | string): string {
  return `/api/admin/rider-management/riders/${id}/unsuspend`;
}

export function riderReassignOrderPath(id: number | string): string {
  return `/api/admin/rider-management/riders/${id}/reassign-order`;
}

export function riderDocumentsPath(id: number | string): string {
  return `/api/admin/rider-management/riders/${id}/documents`;
}

export function riderDocumentReviewPath(
  riderId: number | string,
  documentId: number | string,
): string {
  return `/api/admin/rider-management/riders/${riderId}/documents/${documentId}`;
}

export function riderOnboardingStagePath(id: number | string): string {
  return `/api/admin/rider-management/riders/${id}/onboarding-stage`;
}

export function riderRemindPath(id: number | string): string {
  return `/api/admin/rider-management/riders/${id}/remind`;
}

export function riderRequestDocumentsPath(id: number | string): string {
  return `/api/admin/rider-management/riders/${id}/request-documents`;
}

export function riderSendOnboardingSmsPath(id: number | string): string {
  return `/api/admin/rider-management/riders/${id}/send-onboarding-sms`;
}

export function orderAssignmentReassignPath(deliveryId: number | string): string {
  return `/api/admin/rider-management/order-assignments/${deliveryId}/reassign`;
}

export const RIDER_CHAT_API = {
  conversations: "/api/admin/rider-management/chat/conversations",
  staff: "/api/admin/rider-management/chat/staff",
} as const;

export function riderChatOpenPath(riderId: number | string): string {
  return `/api/admin/rider-management/riders/${riderId}/chat/open`;
}

export function riderChatMessagesPath(riderId: number | string): string {
  return `/api/admin/rider-management/chat/riders/${riderId}/messages`;
}

export function riderChatSearchPath(riderId: number | string): string {
  return `/api/admin/rider-management/chat/riders/${riderId}/search`;
}

export function riderChatMarkReadPath(riderId: number | string): string {
  return `/api/admin/rider-management/chat/riders/${riderId}/mark-read`;
}

export function riderChatStartCallPath(riderId: number | string): string {
  return `/api/admin/rider-management/chat/riders/${riderId}/calls`;
}

export function riderChatAcceptCallPath(
  riderId: number | string,
  callId: number | string,
): string {
  return `/api/admin/rider-management/chat/riders/${riderId}/calls/${callId}/accept`;
}

export function riderChatEndCallPath(
  riderId: number | string,
  callId: number | string,
): string {
  return `/api/admin/rider-management/chat/riders/${riderId}/calls/${callId}/end`;
}

export function riderChatCallSignalPath(
  riderId: number | string,
  callId: number | string,
): string {
  return `/api/admin/rider-management/chat/riders/${riderId}/calls/${callId}/signal`;
}
