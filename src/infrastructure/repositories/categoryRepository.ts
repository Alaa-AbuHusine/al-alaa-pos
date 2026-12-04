import { IDatabase } from '../../main/database/connection';
import { Category } from '../../shared/types/models.types';

export class CategoryRepository {
  constructor(private db: IDatabase) {}

  getAll(): Category[] {
    return this.db.prepare('SELECT * FROM categories ORDER BY name_ar ASC').all() as Category[];
  }

  getById(id: number): Category | null {
    const row = this.db.prepare('SELECT * FROM categories WHERE id = ?').get(id) as Category | undefined;
    return row || null;
  }

  create(data: { name_ar: string; name_en?: string; parent_id?: number }): Category {
    const insert = this.db.prepare(
      'INSERT INTO categories (name_ar, name_en, parent_id, active) VALUES (?, ?, ?, 1)'
    );
    const info = insert.run(data.name_ar.trim(), data.name_en?.trim() || null, data.parent_id || null);
    return this.getById(Number(info.lastInsertRowid))!;
  }

  update(data: { id: number; name_ar: string; name_en?: string; active: number }): Category {
    this.db
      .prepare(
        'UPDATE categories SET name_ar = ?, name_en = ?, active = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
      )
      .run(data.name_ar.trim(), data.name_en?.trim() || null, data.active, data.id);
    return this.getById(data.id)!;
  }

  delete(id: number): void {
    this.db.prepare('UPDATE categories SET active = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(id);
  }
}
