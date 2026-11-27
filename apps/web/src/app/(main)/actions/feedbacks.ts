'use server'

import { db } from '~/db'
import { feedbacksTable } from '~/db/schema'
import { authActionClient, withWideEvent } from '~/lib/safe-action'
import { createFeedbackSchema } from './feedbacks.validation'

/** Anyone signed in can rate the product. */
export const createFeedbackAction = authActionClient
  .inputSchema(createFeedbackSchema)
  .action(
    withWideEvent('createFeedbackAction', async ({ parsedInput, ctx }) => {
      const [feedback] = await db
        .insert(feedbacksTable)
        .values({
          userId: ctx.user.id,
          rating: parsedInput.rating,
          comment: parsedInput.comment
        })
        .returning()

      return feedback
    })
  )
