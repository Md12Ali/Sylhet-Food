import { z } from "zod";

export const itemSchema = z.object({
  name: z.string().trim().min(2).max(80),
  nameBn: z.string().trim().max(80).optional(),
  description: z.string().trim().max(400).optional(),
  imageUrl: z.string().trim().url().optional().or(z.literal("")),
  price: z.number().positive().max(100000),
  discountPrice: z.number().positive().max(100000).nullish(),
  sectionId: z.string().nullish(),
  categoryId: z.string().nullish(),
  prepTimeMins: z.number().int().min(1).max(180).default(15),
  isAvailable: z.boolean().default(true),
  variants: z.array(z.object({ name: z.string().trim().min(1).max(40), priceDelta: z.number().min(-100000).max(100000), isDefault: z.boolean().default(false) })).max(10).default([]),
  addons: z.array(z.object({ name: z.string().trim().min(1).max(40), price: z.number().min(0).max(100000) })).max(20).default([]),
});

