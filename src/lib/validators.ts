import { z } from "zod";

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  email: z.string().trim().email("Please enter a valid email address").toLowerCase(),
  password: z.string().min(6, "Password must be at least 6 characters").max(128),
  phone: z.string().trim().max(30).optional().or(z.literal("")),
  role: z.enum(["USER", "OWNER"]).default("USER"),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address").toLowerCase(),
  password: z.string().min(1, "Password is required"),
});

export const googleAuthSchema = z.object({
  idToken: z.string().min(10, "Google token is required"),
  role: z.enum(["USER", "OWNER"]).default("USER"),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  phone: z.string().trim().max(30).optional().or(z.literal("")),
  language: z.enum(["en", "hi", "es"]).optional(),
  currency: z.enum(["INR", "USD", "EUR", "GBP", "AED"]).optional(),
  theme: z.enum(["light", "dark", "system"]).optional(),
});

export const additionalCostSchema = z.object({
  name: z.string().trim().min(1, "Cost name is required").max(80),
  billingMode: z.enum(["INCLUDED", "FIXED", "METERED", "ACTUAL"]).default("FIXED"),
  amount: z.coerce.number().min(0).max(10000000).nullable().optional(),
  currency: z.string().trim().min(3).max(5).default("INR"),
  unitLabel: z.string().trim().max(30).nullable().optional(),
  notes: z.string().trim().max(240).nullable().optional(),
});

export const propertyImageSchema = z.object({
  url: z.string().trim().min(1, "Image URL is required"),
  caption: z.string().trim().max(100).optional().default(""),
  isCover: z.boolean().optional().default(false),
});

export const propertySchema = z.object({
  title: z.string().trim().min(5, "Title must be at least 5 characters").max(120),
  description: z.string().trim().min(10, "Please add a short description").max(3000),
  propertyType: z.string().trim().min(1, "Select a property type"),
  areaSqft: z.coerce.number().positive("Area must be greater than 0").max(500000),
  furnishing: z.enum(["UNFURNISHED", "SEMI_FURNISHED", "FULLY_FURNISHED"]).default("SEMI_FURNISHED"),
  floorNumber: z.coerce.number().int().min(-2).max(200).nullable().optional(),
  totalFloors: z.coerce.number().int().min(1).max(200).nullable().optional(),
  hasLift: z.boolean().optional().default(false),
  maxOccupants: z.coerce.number().int().min(1).max(50).default(2),
  availableFrom: z.string().nullable().optional(),
  minStayMonths: z.coerce.number().int().min(1).max(60).nullable().optional(),
  noticePeriodDays: z.coerce.number().int().min(0).max(180).nullable().optional(),

  bathroomType: z.enum(["ATTACHED", "SHARED", "PRIVATE"]).default("ATTACHED"),
  kitchenType: z.enum(["PRIVATE", "SHARED", "NONE"]).default("NONE"),
  hasSharedArea: z.boolean().default(false),
  sharedAreaDetails: z.array(z.string().trim().max(60)).optional().default([]),

  hasParking: z.boolean().default(false),
  parkingType: z.enum(["BIKE", "CAR", "BOTH", "CYCLE", "EV"]).nullable().optional(),
  parkingCover: z.enum(["COVERED", "OPEN"]).nullable().optional(),
  parkingSpots: z.coerce.number().int().min(0).max(20).nullable().optional(),
  parkingPaid: z.boolean().optional().default(false),

  rentAmount: z.coerce.number().positive("Rent amount must be greater than 0").max(100000000),
  currency: z.string().trim().min(3).max(5).default("INR"),
  billingCycle: z.enum(["MONTHLY", "WEEKLY", "DAILY"]).default("MONTHLY"),
  securityDeposit: z.coerce.number().min(0).max(100000000).optional().default(0),
  oneTimeFee: z.coerce.number().min(0).max(100000000).optional().default(0),
  isNegotiable: z.boolean().optional().default(false),

  availableFor: z.array(z.string().trim().min(1)).default([]),
  amenities: z.array(z.string().trim().min(1)).default([]),
  restrictions: z.array(z.string().trim().min(1).max(120)).default([]),
  images: z.array(propertyImageSchema).default([]),
  videoUrl: z.string().trim().url().optional().or(z.literal("")),

  address: z.string().trim().min(3, "Address is required").max(300),
  locality: z.string().trim().min(2, "Locality / area is required").max(120),
  city: z.string().trim().min(2, "City is required").max(100),
  state: z.string().trim().max(100).optional().or(z.literal("")),
  country: z.string().trim().min(2).max(100).default("India"),
  postalCode: z.string().trim().max(20).optional().or(z.literal("")),
  latitude: z.coerce.number().min(-90).max(90).nullable().optional(),
  longitude: z.coerce.number().min(-180).max(180).nullable().optional(),
  hideExactAddress: z.boolean().optional().default(false),

  status: z.enum(["DRAFT", "PENDING", "ACTIVE", "PAUSED", "RENTED", "SOLD_OUT", "DISABLED"]).optional().default("ACTIVE"),
  additionalCosts: z.array(additionalCostSchema).optional().default([]),
});

export const propertyStatusSchema = z.object({
  status: z.enum(["ACTIVE", "PAUSED", "RENTED", "SOLD_OUT", "DISABLED", "DRAFT"]),
  disabledReason: z.string().trim().max(240).optional().or(z.literal("")),
});

export const inquirySchema = z.object({
  message: z.string().trim().min(5, "Please write a short message").max(1000),
  moveInDate: z.string().optional().or(z.literal("")),
  preferredVisitDate: z.string().optional().or(z.literal("")),
  occupants: z.coerce.number().int().min(1).max(20).default(1),
  contactPhone: z.string().trim().max(30).optional().or(z.literal("")),
});

export const inquiryReplySchema = z.object({
  status: z.enum(["NEW", "RESPONDED", "VISIT_SCHEDULED", "ACCEPTED", "DECLINED", "CLOSED"]),
  ownerReply: z.string().trim().max(1000).optional().or(z.literal("")),
});

export const reportSchema = z.object({
  reason: z.enum(["SCAM", "FAKE_PHOTOS", "WRONG_PRICE", "ALREADY_RENTED", "DUPLICATE", "OTHER"]),
  details: z.string().trim().max(1000).optional().or(z.literal("")),
});

export const adminReviewSchema = z.object({
  status: z.enum(["ACTIVE", "REJECTED", "DISABLED", "PENDING"]).optional(),
  rejectionReason: z.string().trim().max(300).optional().or(z.literal("")),
  isFeatured: z.boolean().optional(),
  featuredDays: z.coerce.number().int().min(0).max(365).optional(),
  featuredPlan: z.string().trim().max(50).optional().or(z.literal("")),
});

export const adminAccountUpdateSchema = z.object({
  status: z.enum(["ACTIVE", "SUSPENDED", "BANNED"]).optional(),
  isVerified: z.boolean().optional(),
});

export const adminOptionSchema = z.object({
  category: z.enum(["PROPERTY_TYPE", "AMENITY", "COST_TYPE", "RESTRICTION", "AVAILABLE_FOR", "CURRENCY"]),
  code: z.string().trim().min(2).max(60),
  label: z.string().trim().min(2).max(100),
  meta: z.string().optional(),
  isActive: z.boolean().optional().default(true),
});

export const adminCredentialsUpdateSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required"),
    newEmail: z.string().trim().email("Please enter a valid email address").toLowerCase().optional().or(z.literal("")),
    newPassword: z.string().min(8, "New password must be at least 8 characters").max(128).optional().or(z.literal("")),
  })
  .refine((d) => Boolean(d.newEmail) || Boolean(d.newPassword), {
    message: "Provide a new email or a new password to update.",
  });
