'use server'

import { and, asc, count, desc, eq, ilike, inArray, or } from 'drizzle-orm'
import { SortOrderEnum } from '~/components/data-table/enum'
import { db } from '~/db'
import {
  supportTicketMessagesTable,
  supportTicketsTable,
  usersTable
} from '~/db/schema'
import { AppError, AppErrorCode } from '~/lib/errors'
import {
  adminActionClient,
  authActionClient,
  withWideEvent
} from '~/lib/safe-action'
import { likeContains } from '~/lib/search'
import {
  addSupportTicketMessageSchema,
  createSupportTicketSchema,
  listAccountSupportTicketsSchema,
  listAdminSupportTicketsSchema,
  supportTicketIdSchema,
  updateSupportTicketStatusSchema
} from './support-tickets.validation'

/** A ticket belongs to the person who raised it. Platform admins see every ticket. */
const ticketSelect = {
  id: supportTicketsTable.id,
  ticketNumber: supportTicketsTable.ticketNumber,
  subject: supportTicketsTable.subject,
  status: supportTicketsTable.status,
  priority: supportTicketsTable.priority,
  createdAt: supportTicketsTable.createdAt,
  resolvedAt: supportTicketsTable.resolvedAt,
  userId: supportTicketsTable.userId,
  userEmail: usersTable.email,
  userName: usersTable.name
}

const orderBy = (sortBy: string | undefined, sortOrder: string | undefined) => {
  const column = supportTicketsTable[(sortBy || 'createdAt') as 'createdAt']
  return sortOrder === SortOrderEnum.ASC ? asc(column) : desc(column)
}

/**
 * Load a ticket and assert the caller may read it: a platform admin or its author.
 */
async function assertTicketAccess(
  ticketId: string,
  ctx: { user: { id: string }; isAdmin?: boolean }
) {
  const ticket = await db.query.supportTicketsTable.findFirst({
    where: eq(supportTicketsTable.id, ticketId),
    columns: { id: true, userId: true, status: true }
  })

  if (!ticket)
    throw new AppError(AppErrorCode.NOT_FOUND, 'Support ticket not found.')

  if (!ctx.isAdmin && ticket.userId !== ctx.user.id) {
    throw new AppError(
      AppErrorCode.FORBIDDEN,
      'You do not have permission to do this.'
    )
  }

  return ticket
}

/** The caller's own tickets. */
export const getMyAccountSupportTicketsAction = authActionClient
  .inputSchema(listAccountSupportTicketsSchema)
  .action(
    withWideEvent(
      'getMyAccountSupportTicketsAction',
      async ({
        parsedInput: { page, limit, sortBy, sortOrder, search, filters },
        ctx
      }) => {
        const where = and(
          eq(supportTicketsTable.userId, ctx.user.id),
          search
            ? or(
                ilike(supportTicketsTable.ticketNumber, likeContains(search)),
                ilike(supportTicketsTable.subject, likeContains(search))
              )
            : undefined,
          filters?.status?.length
            ? inArray(supportTicketsTable.status, filters.status)
            : undefined,
          filters?.priority?.length
            ? inArray(supportTicketsTable.priority, filters.priority)
            : undefined
        )

        const [results, total] = await Promise.all([
          db
            .select(ticketSelect)
            .from(supportTicketsTable)
            .leftJoin(usersTable, eq(supportTicketsTable.userId, usersTable.id))
            .where(where)
            .limit(limit)
            .offset((page - 1) * limit)
            .orderBy(orderBy(sortBy, sortOrder)),
          db.select({ count: count() }).from(supportTicketsTable).where(where)
        ])

        return [results, total[0]?.count || 0] as const
      }
    )
  )

export const getAdminSupportTicketsAction = adminActionClient
  .inputSchema(listAdminSupportTicketsSchema)
  .action(
    withWideEvent(
      'getAdminSupportTicketsAction',
      async ({
        parsedInput: { page, limit, sortBy, sortOrder, search, filters }
      }) => {
        const where = and(
          search
            ? or(
                ilike(supportTicketsTable.ticketNumber, likeContains(search)),
                ilike(supportTicketsTable.subject, likeContains(search)),
                ilike(usersTable.email, likeContains(search)),
                ilike(usersTable.name, likeContains(search))
              )
            : undefined,
          filters?.status?.length
            ? inArray(supportTicketsTable.status, filters.status)
            : undefined,
          filters?.priority?.length
            ? inArray(supportTicketsTable.priority, filters.priority)
            : undefined
        )

        const [results, total] = await Promise.all([
          db
            .select(ticketSelect)
            .from(supportTicketsTable)
            .leftJoin(usersTable, eq(supportTicketsTable.userId, usersTable.id))
            .where(where)
            .limit(limit)
            .offset((page - 1) * limit)
            .orderBy(orderBy(sortBy, sortOrder)),
          db
            .select({ count: count() })
            .from(supportTicketsTable)
            .leftJoin(usersTable, eq(supportTicketsTable.userId, usersTable.id))
            .where(where)
        ])

        return [results, total[0]?.count || 0] as const
      }
    )
  )

export const getSupportTicketDetailsAction = authActionClient
  .inputSchema(supportTicketIdSchema)
  .action(
    withWideEvent(
      'getSupportTicketDetailsAction',
      async ({ parsedInput: { ticketId }, ctx }) => {
        await assertTicketAccess(ticketId, ctx)

        const [ticket] = await db
          .select(ticketSelect)
          .from(supportTicketsTable)
          .leftJoin(usersTable, eq(supportTicketsTable.userId, usersTable.id))
          .where(eq(supportTicketsTable.id, ticketId))

        if (!ticket)
          throw new AppError(
            AppErrorCode.NOT_FOUND,
            'Support ticket not found.'
          )

        const messages = await db
          .select({
            id: supportTicketMessagesTable.id,
            ticketId: supportTicketMessagesTable.ticketId,
            userId: supportTicketMessagesTable.userId,
            message: supportTicketMessagesTable.message,
            isAdmin: supportTicketMessagesTable.isAdmin,
            createdAt: supportTicketMessagesTable.createdAt,
            userName: usersTable.name,
            userEmail: usersTable.email
          })
          .from(supportTicketMessagesTable)
          .leftJoin(
            usersTable,
            eq(supportTicketMessagesTable.userId, usersTable.id)
          )
          .where(eq(supportTicketMessagesTable.ticketId, ticketId))
          .orderBy(asc(supportTicketMessagesTable.createdAt))

        return { ticket, messages }
      }
    )
  )

export const createSupportTicketAction = authActionClient
  .inputSchema(createSupportTicketSchema)
  .action(
    withWideEvent('createSupportTicketAction', async ({ parsedInput, ctx }) => {
      const [ticket] = await db
        .insert(supportTicketsTable)
        .values({
          userId: ctx.user.id,
          subject: parsedInput.subject,
          priority: parsedInput.priority,
          status: 'open'
        })
        .returning()

      if (!ticket)
        throw new AppError(
          AppErrorCode.INTERNAL,
          'The support ticket was not created. Try again.'
        )

      await db.insert(supportTicketMessagesTable).values({
        ticketId: ticket.id,
        userId: ctx.user.id,
        message: parsedInput.message,
        isAdmin: false
      })

      return ticket
    })
  )

export const addSupportTicketMessageAction = authActionClient
  .inputSchema(addSupportTicketMessageSchema)
  .action(
    withWideEvent(
      'addSupportTicketMessageAction',
      async ({ parsedInput, ctx }) => {
        const ticket = await assertTicketAccess(parsedInput.ticketId, ctx)
        // A platform admin replying from the admin panel is the support team.
        // The same person replying from their own ticket page is the customer.
        const asSupport = Boolean(ctx.isAdmin) && parsedInput.asSupport

        if (!asSupport && ['closed', 'resolved'].includes(ticket.status)) {
          throw new AppError(
            AppErrorCode.BAD_REQUEST,
            'Resolved or closed support tickets cannot receive customer messages.'
          )
        }

        const [message] = await db
          .insert(supportTicketMessagesTable)
          .values({
            ticketId: ticket.id,
            userId: ctx.user.id,
            message: parsedInput.message,
            isAdmin: asSupport
          })
          .returning()

        if (asSupport) {
          await db
            .update(supportTicketsTable)
            .set({
              status: 'waiting_customer',
              resolvedAt: null,
              updatedAt: new Date()
            })
            .where(eq(supportTicketsTable.id, ticket.id))
        } else if (ticket.status === 'waiting_customer') {
          await db
            .update(supportTicketsTable)
            .set({
              status: 'in_progress',
              updatedAt: new Date()
            })
            .where(eq(supportTicketsTable.id, ticket.id))
        }

        return message
      }
    )
  )

export const updateSupportTicketStatusAction = adminActionClient
  .inputSchema(updateSupportTicketStatusSchema)
  .action(
    withWideEvent(
      'updateSupportTicketStatusAction',
      async ({ parsedInput }) => {
        const [ticket] = await db
          .update(supportTicketsTable)
          .set({
            status: parsedInput.status,
            resolvedAt: ['resolved', 'closed'].includes(parsedInput.status)
              ? new Date()
              : null,
            updatedAt: new Date()
          })
          .where(eq(supportTicketsTable.id, parsedInput.ticketId))
          .returning()

        if (!ticket)
          throw new AppError(
            AppErrorCode.NOT_FOUND,
            'Support ticket not found.'
          )

        return ticket
      }
    )
  )
