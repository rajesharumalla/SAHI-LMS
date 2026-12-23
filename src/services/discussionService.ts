/**
 * Course discussion service (Q&A board per course).
 * Future Supabase replacement: tables `discussion_posts`, `discussion_replies`, `discussion_likes`.
 */
import type { DiscussionPost } from '../types';
import { addActivity, getDb, persistDb } from './mockDb';
import { ServiceError, assert, simulate, uid } from './api';
import { avatarColorFor } from '../lib/utils';

export interface Author {
  id: string;
  name: string;
  role: 'student' | 'teacher';
  avatarColor: string;
}

export async function listDiscussions(courseId: string): Promise<DiscussionPost[]> {
  return simulate(() => {
    return getDb().discussions
      .filter((d) => d.courseId === courseId)
      .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
  });
}

export async function addDiscussion(courseId: string, author: Author, content: string): Promise<DiscussionPost> {
  return simulate(() => {
    const text = content.trim();
    assert(text.length >= 5, 'Your question should be at least 5 characters long.');
    const db = getDb();
    const course = db.courses.find((c) => c.id === courseId);
    if (!course) throw new ServiceError('Course not found.');
    const post: DiscussionPost = {
      id: uid('disc'), courseId, authorId: author.id, authorName: author.name, authorRole: author.role,
      authorColor: author.avatarColor || avatarColorFor(author.name), content: text,
      createdAt: new Date().toISOString(), likes: [], replies: [],
    };
    db.discussions.unshift(post);
    addActivity(db, {
      type: 'discussion', title: 'New discussion post',
      description: `${author.name} asked a question in ${course.title}.`,
      timestamp: post.createdAt, userId: author.id, userName: author.name, role: author.role,
    });
    persistDb();
    return post;
  }, 420);
}

export async function addReply(courseId: string, postId: string, author: Author, content: string): Promise<DiscussionPost> {
  return simulate(() => {
    const text = content.trim();
    assert(text.length >= 2, 'Please write a short reply.');
    const db = getDb();
    const post = db.discussions.find((d) => d.id === postId && d.courseId === courseId);
    if (!post) throw new ServiceError('Discussion post not found.');
    post.replies.push({
      id: uid('rep'), authorId: author.id, authorName: author.name,
      authorColor: author.avatarColor || avatarColorFor(author.name), content: text, createdAt: new Date().toISOString(),
    });
    persistDb();
    return post;
  }, 380);
}

export async function toggleLike(courseId: string, postId: string, userId: string): Promise<DiscussionPost> {
  return simulate(() => {
    const db = getDb();
    const post = db.discussions.find((d) => d.id === postId && d.courseId === courseId);
    if (!post) throw new ServiceError('Discussion post not found.');
    if (post.likes.includes(userId)) post.likes = post.likes.filter((id) => id !== userId);
    else post.likes.push(userId);
    persistDb();
    return post;
  }, 180);
}
