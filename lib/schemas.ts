// Form validation rules, written with zod.
// The messages here are the ones users see when a field is not filled in correctly.

import { z } from 'zod'

/** A short bio, up to 300 characters. */
export const bioSchema = z.string().trim().max(300, 'Keep your bio under 300 characters')
/** A chat message: not empty and at most 1000 characters. */
export const chatSchema = z
  .string()
  .trim()
  .min(1, 'Write a message first')
  .max(1000, 'Keep your message under 1000 characters')
/** Fields on the edit profile screen. */
export const profileSchema = z.object({
  name: z.string().trim().min(2, 'Tell us your name').max(80),
  bio: bioSchema,
  city: z.string().trim().min(2, 'Choose your city').max(80),
})
/** Email and password for signing in. */
export const loginSchema = z.object({ email: z.string().email(), password: z.string().min(8).max(100) })

/**
 * One schema per onboarding step, so we can check a step before the user moves to the next one.
 * The keys match the step names used by the onboarding flow.
 */
export const onboardingStepSchema = {
  mode: z.object({ mode: z.enum(['have-flat', 'need-flat'], { message: 'Pick the option that fits you' }) }),
  basics: z.object({
    name: z.string().trim().min(2, 'Add at least 2 characters'),
    gender: z.string().min(1, 'Choose an option'),
    dob: z.string().min(1, 'Add your date of birth'),
    city: z.string().min(1, 'Choose your city'),
    occupation: z.string().trim().min(2, 'Tell us what you do'),
  }),
  budget: z
    .object({
      minBudget: z.number().positive(),
      maxBudget: z.number().gt(0),
      moveInDate: z.string().min(1, 'Choose a move-in date'),
    })
    // The max budget must not be lower than the min budget.
    .refine((value) => value.maxBudget >= value.minBudget, {
      path: ['maxBudget'],
      message: 'Maximum must be higher than minimum',
    }),
  sleep: z.object({ sleepTime: z.number(), wakeTime: z.number() }),
  cleanliness: z.object({ cleanliness: z.number().min(1, 'Pick your broom level').max(5) }),
  habits: z.object({
    habits: z
      .record(z.string(), z.boolean())
      // At least one habit must be picked.
      .refine((value) => Object.keys(value).length > 0, 'Choose at least one habit'),
  }),
  dealBreakers: z.object({ dealBreakers: z.array(z.string()).min(1, 'Pick at least one deal-breaker') }),
  photos: z.object({
    photos: z.array(z.instanceof(File)).max(3, 'Add up to three photos'),
    uploadedPhotos: z.array(z.string().min(1)).max(3).default([]),
  }),
  bio: z.object({ bio: bioSchema.min(20, 'Give your bio a little more detail') }),
  done: z.object({}),
}

// The name of one onboarding step, like 'basics' or 'budget'.
export type OnboardingStep = keyof typeof onboardingStepSchema
// All answers collected across the onboarding steps.
export type OnboardingData = {
  mode: string
  name: string
  gender: string
  dob: string
  city: string
  occupation: string
  minBudget: number
  maxBudget: number
  moveInDate: string
  sleepTime: number
  wakeTime: number
  cleanliness: number
  habits: Record<string, boolean>
  dealBreakers: string[]
  photos: File[]
  uploadedPhotos: string[]
  bio: string
}
// The same step schemas with a looser type, so code can look one up by step name.
export const onboardingSchemas = onboardingStepSchema as { [key in OnboardingStep]: z.ZodTypeAny }
// Types that match the schemas above.
export type LoginInput = z.infer<typeof loginSchema>
export type ProfileInput = z.infer<typeof profileSchema>
