import type { TicketCategory, TicketPriority, TicketStatus } from './types';

export const TICKET_STATUS_LABELS: Record<TicketStatus, string> = {
  OPEN: 'باز',
  PENDING: 'در انتظار پاسخ',
  RESOLVED: 'حل‌شده',
  CLOSED: 'بسته',
};

export const TICKET_STATUS_STYLES: Record<TicketStatus, string> = {
  OPEN: 'bg-success/10 text-success',
  PENDING: 'bg-warning/10 text-warning',
  RESOLVED: 'bg-brand/10 text-brand',
  CLOSED: 'bg-secondary text-muted-foreground',
};

export const TICKET_PRIORITY_LABELS: Record<TicketPriority, string> = {
  LOW: 'کم',
  NORMAL: 'معمولی',
  HIGH: 'بالا',
  URGENT: 'فوری',
};

export const TICKET_PRIORITY_STYLES: Record<TicketPriority, string> = {
  LOW: 'text-muted-foreground',
  NORMAL: 'text-foreground',
  HIGH: 'text-warning',
  URGENT: 'text-destructive',
};

export const TICKET_CATEGORY_LABELS: Record<TicketCategory, string> = {
  GENERAL: 'عمومی',
  ACCOUNT: 'حساب کاربری',
  BILLING: 'مالی و اشتراک',
  TECHNICAL: 'فنی',
  CONTENT: 'محتوا',
  OTHER: 'سایر',
};

export const TICKET_STATUSES: TicketStatus[] = ['OPEN', 'PENDING', 'RESOLVED', 'CLOSED'];

export function formatTicketDate(value: string): string {
  return new Date(value).toLocaleString('fa-IR', {
    dateStyle: 'short',
    timeStyle: 'short',
  });
}
