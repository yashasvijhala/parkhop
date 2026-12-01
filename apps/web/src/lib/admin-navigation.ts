/**
 * @fileoverview Admin panel navigation, shared by the sidebar and the
 * command search.
 *
 * @module lib/admin-navigation
 */

import {
  Banknote,
  CalendarClock,
  Home,
  MessageCircle,
  MessageSquare,
  Percent,
  ShieldCheck,
  SquareParking,
  Ticket,
  Users
} from 'lucide-react'
import { SidebarNavGroup } from '~/components/navigation-sidebar'

const adminNavigation: SidebarNavGroup[] = [
  {
    label: 'Overview',
    items: [
      {
        title: 'Dashboard',
        url: '/admin',
        exact: true,
        icon: Home
      }
    ]
  },
  {
    label: 'Marketplace',
    items: [
      { title: 'Spots', url: '/admin/spots', icon: SquareParking },
      {
        title: 'Verifications',
        url: '/admin/verifications',
        icon: ShieldCheck
      },
      { title: 'Bookings', url: '/admin/bookings', icon: CalendarClock },
      { title: 'Payouts Owed', url: '/admin/payouts', icon: Banknote }
    ]
  },
  {
    label: 'Customers',
    items: [
      {
        title: 'Support Tickets',
        url: '/admin/support-tickets',
        icon: Ticket
      },
      {
        title: 'Feedback',
        url: '/admin/feedbacks',
        icon: MessageCircle
      },
      {
        title: 'Contact Leads',
        url: '/admin/contact-leads',
        icon: MessageSquare
      }
    ]
  },
  {
    label: 'Settings',
    superadminOnly: true,
    items: [
      { title: 'Fees and Rules', url: '/admin/fees', icon: Percent },
      {
        title: 'Users & Roles',
        url: '/admin/settings/users',
        icon: Users
      }
    ]
  }
]

/**
 * The admin navigation visible to the current user. Superadmin-only groups
 * are hidden from `admin` users.
 */
export const getAdminNavigation = (isSuperAdmin: boolean): SidebarNavGroup[] =>
  isSuperAdmin
    ? adminNavigation
    : adminNavigation.filter(group => !group.superadminOnly)
