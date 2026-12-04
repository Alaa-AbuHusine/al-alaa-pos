import initSqlJs, { Database as SqlJsDatabase } from 'sql.js';
import fs from 'fs';
import path from 'path';
import { runMigrations } from './migrator';

export interface IDatabase {
  exec(sql: string): void;
  prepare(sql: string): {
    run(...params: any[]): { changes: number; lastInsertRowid: number };
    get(...params: any[]): any;
    all(...params: any[]): any[];
  };
  transaction<T>(fn: () => T): () => T;
  close(): void;
  exportDatabase(): Uint8Array;
  pragma(pragmaStr: string): void;
}

let activeDb: IDatabase | null = null;

class SqlJsDatabaseWrapper implements IDatabase {
  private db: SqlJsDatabase;
  private dbFilePath: string;
  private isMemory: boolean;
  private inTransaction: boolean = false;

  constructor(db: SqlJsDatabase, filePath: string) {
    this.db = db;
    this.dbFilePath = filePath;
    this.isMemory = filePath === ':memory:';
  }

  saveToDisk(): void {
    if (this.isMemory || this.inTransaction) return;
    try {
      const data = this.db.export();
      const buffer = Buffer.from(data);
      const dir = path.dirname(this.dbFilePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(this.dbFilePath, buffer);
    } catch (err) {
      console.error('[Database] Failed to save database to disk:', err);
    }
  }

  exec(sql: string): void {
    this.db.exec(sql);
    this.saveToDisk();
  }

  pragma(_pragmaStr: string): void {
    try {
      this.db.exec(`PRAGMA ${_pragmaStr};`);
    } catch {
      // Ignore unsupported pragmas
    }
  }

  prepare(sql: string) {
    const db = this.db;
    const save = () => this.saveToDisk();

    return {
      run: (...params: any[]): { changes: number; lastInsertRowid: number } => {
        const stmt = db.prepare(sql);
        try {
          const flatParams = params.length === 1 && Array.isArray(params[0]) ? params[0] : params;
          stmt.run(flatParams);
          
          let lastId = 0;
          try {
            const lastIdRes = db.exec('SELECT last_insert_rowid()');
            if (lastIdRes.length > 0 && lastIdRes[0].values.length > 0) {
              lastId = Number(lastIdRes[0].values[0][0]);
            }
          } catch {}

          const changes = typeof db.getRowsModified === 'function' ? db.getRowsModified() : 1;

          save();
          return { changes, lastInsertRowid: lastId };
        } finally {
          stmt.free();
        }
      },

      get: (...params: any[]): any => {
        const stmt = db.prepare(sql);
        try {
          const flatParams = params.length === 1 && Array.isArray(params[0]) ? params[0] : params;
          if (flatParams.length > 0) {
            stmt.bind(flatParams);
          }
          if (stmt.step()) {
            return stmt.getAsObject();
          }
          return undefined;
        } finally {
          stmt.free();
        }
      },

      all: (...params: any[]): any[] => {
        const stmt = db.prepare(sql);
        const results: any[] = [];
        try {
          const flatParams = params.length === 1 && Array.isArray(params[0]) ? params[0] : params;
          if (flatParams.length > 0) {
            stmt.bind(flatParams);
          }
          while (stmt.step()) {
            results.push(stmt.getAsObject());
          }
          return results;
        } finally {
          stmt.free();
        }
      },
    };
  }

  transaction<T>(fn: () => T): () => T {
    return () => {
      if (this.inTransaction) {
        return fn();
      }
      this.inTransaction = true;
      try {
        this.db.run('BEGIN TRANSACTION;');
        const result = fn();
        this.db.run('COMMIT;');
        this.inTransaction = false;
        this.saveToDisk();
        return result;
      } catch (error) {
        this.inTransaction = false;
        try {
          this.db.run('ROLLBACK;');
        } catch {
          // Ignore rollback failure
        }
        throw error;
      }
    };
  }

  close(): void {
    this.saveToDisk();
    this.db.close();
  }

  exportDatabase(): Uint8Array {
    return this.db.export();
  }
}

export function getDatabasePath(): string {
  if (process.env.DB_PATH) {
    return path.resolve(process.env.DB_PATH);
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { app } = require('electron');
    if (app && typeof app.getPath === 'function') {
      const userDataDir = app.getPath('userData');
      if (!fs.existsSync(userDataDir)) {
        fs.mkdirSync(userDataDir, { recursive: true });
      }
      return path.join(userDataDir, 'pos.db');
    }
  } catch {
    // Not running inside Electron
  }

  const defaultDir = path.resolve(process.cwd(), 'data');
  if (!fs.existsSync(defaultDir)) {
    fs.mkdirSync(defaultDir, { recursive: true });
  }
  return path.join(defaultDir, 'pos.db');
}

function findWasmBinary(): { path?: string; binary?: Buffer } {
  try {
    const directRequire = require.resolve('sql.js/dist/sql-wasm.wasm');
    if (fs.existsSync(directRequire)) {
      return { path: directRequire, binary: fs.readFileSync(directRequire) };
    }
  } catch {}

  const resourcesPath = (process as any).resourcesPath || '';
  const possiblePaths = [
    path.join(resourcesPath, 'sql-wasm.wasm'),
    path.join(resourcesPath, 'app.asar.unpacked/node_modules/sql.js/dist/sql-wasm.wasm'),
    path.join(resourcesPath, 'node_modules/sql.js/dist/sql-wasm.wasm'),
    path.join(__dirname, 'sql-wasm.wasm'),
    path.join(__dirname, '../../node_modules/sql.js/dist/sql-wasm.wasm'),
    path.join(__dirname, '../node_modules/sql.js/dist/sql-wasm.wasm'),
    path.join(process.cwd(), 'node_modules/sql.js/dist/sql-wasm.wasm'),
  ];

  for (const p of possiblePaths) {
    if (p && fs.existsSync(p)) {
      try {
        return { path: p, binary: fs.readFileSync(p) };
      } catch {}
    }
  }

  return {};
}

export async function createDatabase(customPath?: string): Promise<IDatabase> {
  const dbPath = customPath || getDatabasePath();
  const { path: wasmPath, binary: wasmBin } = findWasmBinary();

  console.log('[Database] Initializing SQL.js engine with WASM path:', wasmPath || 'default');

  const arrayBuffer = wasmBin
    ? (wasmBin.buffer.slice(wasmBin.byteOffset, wasmBin.byteOffset + wasmBin.byteLength) as ArrayBuffer)
    : undefined;

  const SQL = await initSqlJs({
    locateFile: (file) => (wasmPath ? wasmPath : file),
    wasmBinary: arrayBuffer,
  });

  let sqlJsDb: SqlJsDatabase;
  if (dbPath !== ':memory:' && fs.existsSync(dbPath)) {
    // If the file cannot be read or is not a valid SQLite database, fail loudly.
    // Creating an empty database here would overwrite the store's real data on the next save.
    const fileBuffer = fs.readFileSync(dbPath);
    sqlJsDb = new SQL.Database(fileBuffer);
    try {
      sqlJsDb.exec('SELECT count(*) FROM sqlite_master;');
    } catch (err) {
      sqlJsDb.close();
      throw new Error(`Database file is corrupted or not a SQLite database: ${dbPath} (${String(err)})`);
    }
    console.log('[Database] Loaded existing database from:', dbPath);
  } else {
    sqlJsDb = new SQL.Database();
    console.log('[Database] Created new SQLite database for:', dbPath);
  }

  sqlJsDb.exec('PRAGMA foreign_keys = ON;');

  const wrapper = new SqlJsDatabaseWrapper(sqlJsDb, dbPath);
  if (!customPath) {
    activeDb = wrapper;
  }

  try {
    runMigrations(wrapper);
  } catch (migErr) {
    console.warn('[Database] Auto-migration warning:', migErr);
  }

  return wrapper;
}

export function getDatabase(): IDatabase {
  if (!activeDb) {
    throw new Error('Database has not been initialized. Call createDatabase() first.');
  }
  return activeDb;
}

export function closeDatabase(): void {
  if (activeDb) {
    activeDb.close();
    activeDb = null;
  }
}
