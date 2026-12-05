import { db } from '../db/db';
import type { SupplementNote } from '../types';

export function validateSupplementNote(n: Pick<SupplementNote, 'product' | 'note'>): string | null {
  if (!n.product.trim()) return 'Enter a product or topic name.';
  if (n.product.length > 80) return 'Name is limited to 80 characters.';
  if (n.note.length > 2000) return 'Note is limited to 2000 characters.';
  return null;
}
export async function addSupplementNote(n: Pick<SupplementNote, 'product' | 'note' | 'source'>) {
  const err = validateSupplementNote(n);
  if (err) throw new Error(err);
  return db.supplementNotes.add({ product: n.product.trim(), note: n.note.trim(), source: n.source, at: Date.now() });
}
export async function updateSupplementNote(id: number, n: Pick<SupplementNote, 'product' | 'note' | 'source'>) {
  const err = validateSupplementNote(n);
  if (err) throw new Error(err);
  await db.supplementNotes.update(id, { product: n.product.trim(), note: n.note.trim(), source: n.source, updatedAt: Date.now() });
}
export const deleteSupplementNote = (id: number) => db.supplementNotes.delete(id);
