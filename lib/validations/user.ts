import { z } from 'zod'

/** Longest name an account can have. The contact form uses the same limit. */
export const FULL_NAME_MAX = 100

/**
 * An account's full name, shared by registration and profile updates.
 *
 * Length is the only limit: names have apostrophes, hyphens and any script, so
 * characters are not filtered here. Whatever prints a name has to escape it.
 */
export const fullNameSchema = z
  .string()
  .min(1, 'Full name is required')
  .max(FULL_NAME_MAX, `Full name must be ${FULL_NAME_MAX} characters or fewer`)
