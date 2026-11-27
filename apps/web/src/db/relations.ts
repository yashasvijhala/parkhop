import { relations } from 'drizzle-orm'
import {
  accountsTable,
  feedbacksTable,
  sessionsTable,
  supportTicketMessagesTable,
  supportTicketsTable,
  usersTable
} from './schema'

export const userRelations = relations(usersTable, ({ many }) => ({
  sessions: many(sessionsTable),
  accounts: many(accountsTable)
}))

export const sessionRelations = relations(sessionsTable, ({ one }) => ({
  user: one(usersTable, {
    fields: [sessionsTable.userId],
    references: [usersTable.id]
  })
}))

export const accountRelations = relations(accountsTable, ({ one }) => ({
  user: one(usersTable, {
    fields: [accountsTable.userId],
    references: [usersTable.id]
  })
}))

export const supportTicketRelations = relations(
  supportTicketsTable,
  ({ one, many }) => ({
    user: one(usersTable, {
      fields: [supportTicketsTable.userId],
      references: [usersTable.id]
    }),
    messages: many(supportTicketMessagesTable)
  })
)

export const supportTicketMessageRelations = relations(
  supportTicketMessagesTable,
  ({ one }) => ({
    ticket: one(supportTicketsTable, {
      fields: [supportTicketMessagesTable.ticketId],
      references: [supportTicketsTable.id]
    })
  })
)

export const feedbackRelations = relations(feedbacksTable, ({ one }) => ({
  user: one(usersTable, {
    fields: [feedbacksTable.userId],
    references: [usersTable.id]
  })
}))
