import { z } from 'zod'

export const variantSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1, 'Variant name is required'),
  sku: z.string().optional().nullable(),
  price: z.number().min(0, 'Price must be >= 0'),
  stock: z.number().int().min(0, 'Stock must be >= 0'),
  imageIndex: z.number().int().min(0).optional().nullable(),
  sortOrder: z.number().int().default(0),
})

// Every field, without defaults. The defaults live on the create schema only:
// since Zod 4, a `.default()` still fires when `.partial()` makes the field
// optional, so an update that sends one field would come back with price 0,
// stock 0, status 'draft' and no variants — and the route would save that.
const productFields = z.object({
  name: z.string().min(1, 'Product name is required').max(255),
  subtitle: z.string().optional().nullable(),
  slug: z.string().min(1).max(255),
  description: z.string().min(1, 'Description is required'),
  categoryId: z.string().min(1, 'Category is required'),
  categoryIds: z.array(z.string()),
  petType: z.enum(['Dog', 'Cat', 'Both']),
  brand: z.string().optional().nullable(),
  material: z.string().optional().nullable(),
  price: z.number().min(0),
  compareAtPrice: z.number().min(0).optional().nullable(),
  weight: z.number().min(0).optional().nullable(),
  // Packed box size in inches. Feeds carrier rate quotes and label purchase.
  length: z.number().positive().max(108).optional().nullable(),
  width: z.number().positive().max(108).optional().nullable(),
  height: z.number().positive().max(108).optional().nullable(),
  stock: z.number().int().min(0),
  status: z.enum(['draft', 'live', 'archived']),
  isNew: z.boolean(),
  isBestSeller: z.boolean(),
  isDrop: z.boolean(),
  isBundle: z.boolean(),
  imageUrls: z.array(z.string()),
  variants: z.array(variantSchema),
})

const fields = productFields.shape

export const productCreateSchema = productFields.extend({
  categoryIds: fields.categoryIds.default([]),
  price: fields.price.default(0),
  stock: fields.stock.default(0),
  status: fields.status.default('draft'),
  isNew: fields.isNew.default(false),
  isBestSeller: fields.isBestSeller.default(false),
  isDrop: fields.isDrop.default(false),
  isBundle: fields.isBundle.default(false),
  imageUrls: fields.imageUrls.default([]),
  variants: fields.variants.default([]),
})

export const productUpdateSchema = productFields.partial()

export type ProductCreateInput = z.infer<typeof productCreateSchema>
export type ProductUpdateInput = z.infer<typeof productUpdateSchema>
export type VariantInput = z.infer<typeof variantSchema>
