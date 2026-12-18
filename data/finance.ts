export const FINANCE_API = {
  overview: "/api/admin/finance/overview",
  refunds: "/api/admin/finance/refunds",
  refundsExport: "/api/admin/finance/refunds/export",
  refundsMetrics: "/api/admin/finance/refunds/metrics",
  refundsOrders: "/api/admin/finance/refunds/orders",
  transactions: "/api/admin/finance/transactions",
  transactionsExport: "/api/admin/finance/transactions/export",
  // Vendor settlement + pay later APIs are not ready. Dummy data is used in the UI.
  // payLaterAgreements: "/api/admin/finance/pay-later/agreements",
  // payLaterOverview: "/api/admin/finance/pay-later/overview",
  // vendorSettlements: "/api/admin/finance/vendor-settlements",
  // vendorSettlementMetrics: "/api/admin/finance/vendor-settlements/metrics",
  // vendors: "/api/admin/finance/vendors",
  // vendorBanks: "/api/admin/finance/vendors/banks",
} as const;

export function financeRefundPath(id: number | string): string {
  return `/api/admin/finance/refunds/${id}`;
}

export function financeRefundApprovePath(id: number | string): string {
  return `/api/admin/finance/refunds/${id}/approve`;
}

export function financeRefundProcessPath(id: number | string): string {
  return `/api/admin/finance/refunds/${id}/process`;
}

export function financeRefundRejectPath(id: number | string): string {
  return `/api/admin/finance/refunds/${id}/reject`;
}

export function financeRefundStatusPath(id: number | string): string {
  return `/api/admin/finance/refunds/${id}/status`;
}

export function financeRefundOrderPath(orderKey: string): string {
  return `/api/admin/finance/refunds/orders/${orderKey}`;
}

// export function financeSettlementPath(id: number | string): string {
//   return `/api/admin/finance/vendor-settlements/${id}`;
// }
//
// export function financeSettlementApprovePath(id: number | string): string {
//   return `/api/admin/finance/vendor-settlements/${id}/approve`;
// }
//
// export function financeSettlementAuthorizePath(id: number | string): string {
//   return `/api/admin/finance/vendor-settlements/${id}/authorize-transfer`;
// }
//
// export function financeSettlementProcessPath(id: number | string): string {
//   return `/api/admin/finance/vendor-settlements/${id}/process`;
// }
//
// export function financeSettlementReconcilePath(id: number | string): string {
//   return `/api/admin/finance/vendor-settlements/${id}/reconcile`;
// }
//
// export function financeSettlementRejectPath(id: number | string): string {
//   return `/api/admin/finance/vendor-settlements/${id}/reject`;
// }
//
// export function financeSettlementRetryPath(id: number | string): string {
//   return `/api/admin/finance/vendor-settlements/${id}/retry`;
// }
//
// export function financeVendorPath(vendorId: number | string): string {
//   return `/api/admin/finance/vendors/${vendorId}`;
// }
//
// export function financeVendorValidatePath(vendorId: number | string): string {
//   return `/api/admin/finance/vendors/${vendorId}/validate-account`;
// }
//
// export function financePayLaterAgreementPath(id: number | string): string {
//   return `/api/admin/finance/pay-later/agreements/${id}`;
// }
//
// export function financePayLaterApprovePath(id: number | string): string {
//   return `/api/admin/finance/pay-later/agreements/${id}/approve`;
// }
//
// export function financePayLaterAuthorizePath(id: number | string): string {
//   return `/api/admin/finance/pay-later/agreements/${id}/authorize-transfer`;
// }
//
// export function financePayLaterProcessPath(id: number | string): string {
//   return `/api/admin/finance/pay-later/agreements/${id}/process`;
// }
//
// export function financePayLaterReconcilePath(id: number | string): string {
//   return `/api/admin/finance/pay-later/agreements/${id}/reconcile`;
// }
//
// export function financePayLaterRejectPath(id: number | string): string {
//   return `/api/admin/finance/pay-later/agreements/${id}/reject`;
// }
//
// export function financePayLaterResolveInvoicePath(id: number | string): string {
//   return `/api/admin/finance/pay-later/agreements/${id}/resolve-invoice`;
// }
//
// export function financePayLaterPlanChangePath(id: number | string): string {
//   return `/api/admin/finance/pay-later/agreements/${id}/plan-changes`;
// }
//
// export function financePayLaterInstallmentReconcilePath(
//   agreementId: number | string,
//   installmentId: number | string,
// ): string {
//   return `/api/admin/finance/pay-later/agreements/${agreementId}/installments/${installmentId}/reconcile`;
// }
//
// export function financePayLaterPlanChangeReviewPath(changeId: number | string): string {
//   return `/api/admin/finance/pay-later/plan-changes/${changeId}/review`;
// }
