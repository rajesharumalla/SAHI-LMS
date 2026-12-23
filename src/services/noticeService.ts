/**
 * Notices, events and activity feed.
 * Future Supabase replacement: tables `notices`, `events`, `activity_logs`, `notice_reads`.
 */
import type { ActivityLog, EventType, Notice, NoticeAudience, NoticeCategory, SchoolEvent } from '../types';
import { addActivity, getDb, persistDb } from './mockDb';
import { ServiceError, assert, simulate, uid } from './api';

export interface NoticeInput {
  title: string;
  content: string;
  category: NoticeCategory;
  audience: NoticeAudience;
  pinned: boolean;
}

export interface EventInput {
  title: string;
  date: string;
  endDate?: string;
  type: EventType;
  venue: string;
  description: string;
}

export async function listNotices(audience?: 'students' | 'teachers' | 'parents'): Promise<Notice[]> {
  return simulate(() => {
    return getDb().notices
      .filter((n) => !audience || n.audience === 'all' || n.audience === audience)
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || +new Date(b.date) - +new Date(a.date));
  });
}

export async function createNotice(input: NoticeInput, author = "Principal's Office"): Promise<Notice> {
  return simulate(() => {
    assert(input.title.trim().length >= 5, 'Notice title must be at least 5 characters.');
    assert(input.content.trim().length >= 15, 'Notice content must be at least 15 characters.');
    const db = getDb();
    const notice: Notice = {
      id: uid('n'), title: input.title.trim(), content: input.content.trim(), category: input.category,
      audience: input.audience, pinned: input.pinned, date: new Date().toISOString(), author,
    };
    db.notices.unshift(notice);
    addActivity(db, {
      type: 'announcement', title: 'Notice published',
      description: `${notice.title} was published to ${notice.audience}.`,
      timestamp: new Date().toISOString(), role: 'admin',
    });
    persistDb();
    return notice;
  });
}

export async function toggleNoticePin(id: string): Promise<Notice> {
  return simulate(() => {
    const notice = getDb().notices.find((n) => n.id === id);
    if (!notice) throw new ServiceError('Notice not found.');
    notice.pinned = !notice.pinned;
    persistDb();
    return notice;
  });
}

export async function deleteNotice(id: string): Promise<{ id: string }> {
  return simulate(() => {
    const db = getDb();
    const notice = db.notices.find((n) => n.id === id);
    if (!notice) throw new ServiceError('Notice not found. It may already have been deleted.');
    db.notices = db.notices.filter((n) => n.id !== id);
    Object.keys(db.readNotices).forEach((userId) => {
      db.readNotices[userId] = db.readNotices[userId].filter((nid) => nid !== id);
    });
    persistDb();
    return { id };
  });
}

export async function getReadNoticeIds(userId: string): Promise<string[]> {
  return simulate(() => getDb().readNotices[userId] ?? [], 100);
}

export async function markNoticeRead(userId: string, noticeId: string): Promise<string[]> {
  return simulate(() => {
    const db = getDb();
    const current = new Set(db.readNotices[userId] ?? []);
    current.add(noticeId);
    db.readNotices[userId] = Array.from(current);
    persistDb();
    return db.readNotices[userId];
  }, 100);
}

export async function markAllNoticesRead(userId: string, noticeIds: string[]): Promise<string[]> {
  return simulate(() => {
    const db = getDb();
    const current = new Set(db.readNotices[userId] ?? []);
    noticeIds.forEach((id) => current.add(id));
    db.readNotices[userId] = Array.from(current);
    persistDb();
    return db.readNotices[userId];
  }, 120);
}

/* --------------------------------- Events --------------------------------- */

export async function listEvents(): Promise<SchoolEvent[]> {
  return simulate(() => [...getDb().events].sort((a, b) => a.date.localeCompare(b.date)));
}

export async function createEvent(input: EventInput): Promise<SchoolEvent> {
  return simulate(() => {
    assert(input.title.trim().length >= 3, 'Event title must be at least 3 characters.');
    assert(Boolean(input.date), 'Event date is required.');
    if (input.endDate) assert(input.endDate >= input.date, 'End date cannot be before the start date.');
    assert(input.venue.trim().length >= 2, 'Venue is required.');
    const db = getDb();
    const event: SchoolEvent = {
      id: uid('ev'), title: input.title.trim(), date: input.date, endDate: input.endDate || undefined,
      type: input.type, venue: input.venue.trim(), description: input.description.trim(),
    };
    db.events.push(event);
    addActivity(db, {
      type: 'announcement', title: 'Event added to calendar',
      description: `${event.title} scheduled on ${event.date} at ${event.venue}.`,
      timestamp: new Date().toISOString(), role: 'admin',
    });
    persistDb();
    return event;
  });
}

export async function deleteEvent(id: string): Promise<{ id: string }> {
  return simulate(() => {
    const db = getDb();
    if (!db.events.some((e) => e.id === id)) throw new ServiceError('Event not found.');
    db.events = db.events.filter((e) => e.id !== id);
    persistDb();
    return { id };
  });
}

/* -------------------------------- Activities ------------------------------- */

export async function listActivities(options: { userId?: string; limit?: number } = {}): Promise<ActivityLog[]> {
  return simulate(() => {
    const { userId, limit } = options;
    let rows = getDb().activities;
    if (userId) {
      rows = rows.filter((a) => a.userId === userId || (a.type === 'announcement' && a.role === 'system'));
    }
    return [...rows]
      .sort((a, b) => +new Date(b.timestamp) - +new Date(a.timestamp))
      .slice(0, limit ?? 50);
  }, 260);
}
