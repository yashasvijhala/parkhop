import { z } from 'zod'
import { ratingValidation, requiredCommentValidation } from '~/lib/validations'

export const createFeedbackSchema = z.object({
  rating: ratingValidation,
  comment: requiredCommentValidation
})
