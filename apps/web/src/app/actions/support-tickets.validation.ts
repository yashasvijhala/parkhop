import { z } from 'zod'
import { getPaginationSchema, getSortSchema } from '~/lib/actions'
import { MAX_FILTER_VALUES } from '~/lib/constants'
import {
  optionalStringValidation,
  requiredMessageValidation,
  stringValidation
} from '~/lib/validations'

export const supportTicketStatusSchema = z.enum([
  'open',
  'in_progress',
  'waiting_customer',
  'resolved',
  'closed'
])

export const supportTicketPrioritySchema = z.enum([
  'low',
  'medium',
  'high',
  'urgent'
])

/** A ticket is visible only to its author and platform admins. */
export const createSupportTicketSchema = z.object({
  subject: stringValidation,
  priority: supportTicketPrioritySchema.default('medium'),
  message: requiredMessageValidation
})

export const addSupportTicketMessageSchema = z.object({
  ticketId: stringValidation,
  message: requiredMessageValidation,
  /** Reply as the support team. Ignored unless the caller is a platform admin. */
  asSupport: z.boolean().default(false)
})

export const updateSupportTicketStatusSchema = z.object({
  ticketId: stringValidation,
  status: supportTicketStatusSchema
})

const listSortKeys = [
  'ticketNumber',
  'subject',
  'status',
  'priority',
  'createdAt',
  'resolvedAt'
] as const

/** Shared list shape for your tickets and the admin queue. */
const baseListSchema = {
  ...getPaginationSchema(),
  ...getSortSchema([...listSortKeys]),
  search: optionalStringValidation,
  filters: z
    .object({
      status: z
        .array(supportTicketStatusSchema)
        .max(MAX_FILTER_VALUES)
        .optional(),
      priority: z
        .array(supportTicketPrioritySchema)
        .max(MAX_FILTER_VALUES)
        .optional()
    })
    .optional()
}

export const listAccountSupportTicketsSchema = z.object(baseListSchema)

export const listAdminSupportTicketsSchema = z.object(baseListSchema)

export const supportTicketIdSchema = z.object({ ticketId: stringValidation })
