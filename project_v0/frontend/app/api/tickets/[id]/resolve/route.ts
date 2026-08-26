import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: ticketId } = await params;
    const db = await getDb();

    // 1. Fetch ticket details
    const ticket: any = await new Promise((resolve, reject) => {
      db.get(`SELECT * FROM ticket_database WHERE ticket_id = ?`, [ticketId], (err, row) => {
        if (err) reject(err);
        else resolve(row);
      });
    });

    if (!ticket) {
      db.close();
      return NextResponse.json({ error: 'Ticket not found' }, { status: 404 });
    }

    let replies = [];
    try {
      replies = JSON.parse(ticket.agentic_replies || '[]');
    } catch {
      replies = [];
    }

    // 2. Call FastAPI for conversation summarization using Gemini
    let summaryText = ticket.summary_of_conversation;
    try {
      const summaryRes = await fetch('http://localhost:8000/llm/summarize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: replies }),
        signal: AbortSignal.timeout(5000)
      });
      if (summaryRes.ok) {
        const summaryData = await summaryRes.json();
        summaryText = summaryData.summary || summaryText;
      }
    } catch (e) {
      console.error('FastAPI summarize error:', e);
    }

    const resolvedDate = new Date().toISOString();

    // 3. Update ticket_database status
    await new Promise((resolve, reject) => {
      db.run(
        `UPDATE ticket_database SET resolved_yes_no = 1, resolved_date = ? WHERE ticket_id = ?`,
        [resolvedDate, ticketId],
        (err) => {
          db.close();
          if (err) reject(err);
          else resolve(true);
        }
      );
    });

    // 4. Archive into past_conversations and past_tickets for historical matching
    const db2 = await getDb();
    await new Promise((resolve) => {
      db2.serialize(() => {
        db2.run(
          `INSERT OR IGNORE INTO past_conversations (user_id, issue_reported, ticket_id, creation_date, resolved_date, resolution)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [ticket.user_id, ticket.issue_reported, ticketId, new Date().toISOString(), resolvedDate, summaryText]
        );
        db2.run(
          `INSERT OR IGNORE INTO past_tickets (ticket_id, resolutions, resolved_date, creation_date)
           VALUES (?, ?, ?, ?)`,
          [ticketId, summaryText, resolvedDate, new Date().toISOString()],
          () => {
            db2.close();
            resolve(true);
          }
        );
      });
    });

    return NextResponse.json({
      success: true,
      message: 'Ticket successfully marked as resolved and archived.',
      summary: summaryText
    });

  } catch (error: any) {
    console.error('Error in resolve API:', error);
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
