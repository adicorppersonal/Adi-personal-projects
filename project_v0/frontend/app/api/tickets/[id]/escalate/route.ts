import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: ticketId } = await params;
    const db = await getDb();

    await new Promise((resolve, reject) => {
      db.run(
        `UPDATE ticket_database SET resolved_yes_no = 1, resolved_date = ? WHERE ticket_id = ?`,
        [new Date().toISOString(), ticketId],
        (err) => {
          db.close();
          if (err) reject(err);
          else resolve(true);
        }
      );
    });

    return NextResponse.json({ success: true, message: 'Connected to customer representative successfully.' });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
