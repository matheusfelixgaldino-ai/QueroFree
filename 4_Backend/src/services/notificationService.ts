import { db } from './db';
import type { AppNotification, NotificationType } from '../types';

export const notificationService = {
  notify(userId: string, type: NotificationType, title: string, message: string, link?: string): void {
    db.notifications.create({ userId, type, title, message, link, read: false });
  },
  notifyAdmins(type: NotificationType, title: string, message: string, link?: string): void {
    db.users.filter((u) => u.kind === 'admin').forEach((a) => this.notify(a.id, type, title, message, link));
  },
  listForUser(userId: string): AppNotification[] {
    return db.notifications.filter((n) => n.userId === userId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },
  unreadCount(userId: string): number {
    return db.notifications.filter((n) => n.userId === userId && !n.read).length;
  },
  markRead(id: string): void {
    const n = db.notifications.get(id);
    if (n && !n.read) db.notifications.update(id, { read: true });
  },
  markAllRead(userId: string): void {
    const all = db.notifications.all();
    if (!all.some((n) => n.userId === userId && !n.read)) return;
    db.notifications.replaceAll(all.map((n) => (n.userId === userId && !n.read ? { ...n, read: true } : n)));
  },
  remove(id: string): void {
    db.notifications.remove(id);
  },
};
