import { randomUUID } from 'node:crypto';
import { MAX_DEPTH, PALETTE_SIZE, nameKey } from '../../shared/rules.js';
import { lockUser } from '../db.js';
import { ApiError, notFound } from '../lib/errors.js';

const MAX_CATEGORIES = 500;
const toClient = c => ({ id: c.id, name: c.name, parentId: c.parent_id, color: c.color });

const allOf = (db, userId) => db.all('SELECT * FROM categories WHERE user_id = $1 ORDER BY created_at, seq', userId);
const sibling = (db, userId, parentId, key) =>
  db.get('SELECT * FROM categories WHERE user_id = $1 AND parent_id IS NOT DISTINCT FROM $2 AND name_key = $3', userId, parentId, key);

const subtree = (rows, id) => [id, ...rows.filter(r => r.parent_id === id).flatMap(r => subtree(rows, r.id))];
const height = (rows, id) => 1 + Math.max(0, ...rows.filter(r => r.parent_id === id).map(r => height(rows, r.id)));
const depth = (rows, id) => (id ? 1 + depth(rows, rows.find(r => r.id === id).parent_id) : 0);

/** Every query is scoped by user id, so one person can never reach another's categories. */
export function categoriesRepository(db) {
  return {
    list: async userId => (await allOf(db, userId)).map(toClient),
    owns: async (userId, id) => !!(await db.get('SELECT 1 FROM categories WHERE id = $1 AND user_id = $2', id, userId)),

    /** Walks a path like ["Personal", "Trip"], creating the levels that are missing. */
    ensurePath: (userId, names) => db.transaction(async tx => {
      await lockUser(tx, userId);
      const rows = await allOf(tx, userId);
      const created = [];
      let parent = null;
      for (const name of names) {
        let category = await sibling(tx, userId, parent?.id ?? null, nameKey(name));
        if (!category) {
          if (rows.length + created.length >= MAX_CATEGORIES) throw new ApiError(409, 'too_many', 'You have reached the limit of 500 categories.');
          const color = parent ? parent.color : rows.filter(r => !r.parent_id).length % PALETTE_SIZE;
          category = await tx.get('INSERT INTO categories (id, user_id, parent_id, name, name_key, color, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *',
            randomUUID(), userId, parent?.id ?? null, name, nameKey(name), color, new Date());
          created.push(category);
        }
        parent = category;
      }
      return { id: parent.id, created: created.map(toClient) };
    }),

    /** parentId null makes it a main category. */
    move: (userId, id, parentId) => db.transaction(async tx => {
      await lockUser(tx, userId);
      const rows = await allOf(tx, userId);
      const category = rows.find(r => r.id === id);
      const parent = parentId && rows.find(r => r.id === parentId);
      if (!category || (parentId && !parent)) throw notFound('category');
      const branch = subtree(rows, id);
      if (branch.includes(parentId)) throw new ApiError(409, 'inside_itself', 'A category cannot go inside itself');
      if (depth(rows, parentId) + height(rows, id) > MAX_DEPTH) throw new ApiError(409, 'too_deep', 'That would go deeper than 3 levels');
      const clash = await sibling(tx, userId, parentId, category.name_key);
      if (clash && clash.id !== id) throw new ApiError(409, 'exists', `${category.name} already exists there`);
      await tx.run('UPDATE categories SET parent_id = $1 WHERE id = $2 AND user_id = $3', parentId, id, userId);
      if (parent) await tx.run('UPDATE categories SET color = $1 WHERE id = ANY($2::uuid[]) AND user_id = $3', parent.color, branch, userId);
      return (await allOf(tx, userId)).map(toClient);
    }),
  };
}
