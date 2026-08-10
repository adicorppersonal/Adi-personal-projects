import sqlite3 from 'sqlite3';
import path from 'path';

const dbPath = path.join(process.cwd(), '..', 'database', 'support.db');

export function getDb(): Promise<sqlite3.Database> {
  return new Promise((resolve, reject) => {
    const db = new sqlite3.Database(dbPath, (err) => {
      if (err) {
        reject(err);
      } else {
        resolve(db);
      }
    });
  });
}

export async function initDb(): Promise<void> {
  const db = await getDb();
  return new Promise((resolve, reject) => {
    db.serialize(() => {
      db.run(`
        CREATE TABLE IF NOT EXISTS past_conversations (
          user_id TEXT,
          issue_reported TEXT,
          ticket_id TEXT,
          creation_date TEXT,
          resolved_date TEXT,
          resolution TEXT
        )
      `);

      db.run(`
        CREATE TABLE IF NOT EXISTS past_tickets (
          ticket_id TEXT PRIMARY KEY,
          resolutions TEXT,
          resolved_date TEXT,
          creation_date TEXT
        )
      `);

      db.run(`
        CREATE TABLE IF NOT EXISTS ticket_database (
          user_id TEXT,
          issue_reported TEXT,
          ticket_id TEXT PRIMARY KEY,
          summary_of_conversation TEXT,
          resolved_yes_no INTEGER,
          resolved_date TEXT,
          priority TEXT,
          agentic_replies TEXT,
          count_of_replies INTEGER
        )
      `, (err) => {
        db.close();
        if (err) reject(err);
        else resolve();
      });
    });
  });
}
