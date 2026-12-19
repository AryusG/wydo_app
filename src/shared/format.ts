import type {AppData} from '../data/types';
import {welcome} from '../content/welcome';

export function authorName(data: AppData, authorId: string): string {
  if (authorId === 'teacher') return welcome.teacherName || 'Teacher';
  if (authorId === data.exampleStudent?.id) return data.exampleStudent.name;
  return data.students.find(student => student.id === authorId)?.name ?? data.transformations.find(t => t.id === authorId)?.name ?? 'Former student';
}

export function timeAgo(time: number): string {
  const minutes = Math.round((Date.now() - time) / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}
