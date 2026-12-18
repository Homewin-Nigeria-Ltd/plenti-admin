/**
 * Values the design shows but the support endpoints do not return at all.
 * Hardcoded so the screens can be reviewed. Replace when the API provides them.
 */
export const SUPPORT_DESIGN_DEFAULTS = {
  channelLabel: "in app chat",
  autoCloseNote: "Auto close after 3 days",
  firstReplyTarget: "Target is 30 min",
  pastTickets: "2, both resolved",
  refunds: "1 in 12 months",
  order: {
    number: "ORD-2838",
    status: "Delivered",
    item: "Thermocool 150L Chest Freezer",
    meta: "₦389,000 · delivered 9:41 AM by Emeka Nwosu",
  },
  savedReplies: [
    {
      title: "Sorry for the trouble",
      body: "I'm sorry about that. Let me look into it right away and come back to you shortly.",
    },
    {
      title: "Replacement offer",
      body: "I understand. We can swap it for a new one tomorrow, or refund you if you'd like to keep it. Which works better for you?",
    },
    {
      title: "Need more details",
      body: "Could you share a photo or the order number so I can check this for you?",
    },
  ],
} as const;

export const CAME_IN_BY_OPTIONS = [
  "Phone call",
  "WhatsApp",
  "Walk-in",
  "In app chat",
] as const;
