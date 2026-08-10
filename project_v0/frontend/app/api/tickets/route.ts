import { NextResponse } from 'next/server';
import { getDb, initDb } from '@/lib/db';
import { gatekeeperSanitize } from '@/lib/gatekeeper';
import crypto from 'crypto';

export async function POST(request: Request) {
  try {
    await initDb();
    const body = await request.json();
    const userId = body.userId;
    const rawIssue = body.issueReported;
    const priority = body.priority;

    if (!userId || !rawIssue || !priority) {
      return NextResponse.json({ error: 'Missing required fields (userId, issueReported, priority)' }, { status: 400 });
    }

    // Gatekeeper sanitization & PII redaction for agentic storage / LLM calls
    const gatekeeperResult = gatekeeperSanitize(rawIssue);
    const issueReported = gatekeeperResult.safeText;

    const db = await getDb();

    // 1. Fetch user's past conversations for hybrid matching
    const pastConversations: any[] = await new Promise((resolve, reject) => {
      db.all(`SELECT user_id, issue_reported, ticket_id, resolution FROM past_conversations WHERE user_id = ?`, [userId], (err, rows) => {
        if (err) reject(err);
        else resolve(rows || []);
      });
    });

    // 2. Call FastAPI backend for hybrid match (Direct + Contextual)
    let matchResult = { matched: false };
    try {
      const fastapiRes = await fetch('http://localhost:8000/llm/hybrid-match', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          current_issue: issueReported,
          past_conversations: pastConversations
        })
      });
      if (fastapiRes.ok) {
        matchResult = await fastapiRes.json();
      }
    } catch (e) {
      console.error('FastAPI hybrid-match error:', e);
    }

    const ticketId = 'TICK-' + crypto.randomBytes(4).toString('hex').toUpperCase();

    if (matchResult && matchResult.matched) {
      db.close();
      return NextResponse.json({
        matched: true,
        ticketId,
        resolution: (matchResult as any).resolution,
        message: 'Found matching past resolution for this issue.'
      });
    }

    // 3. Create new ticket in ticket_database (with sanitized PII)
    await new Promise((resolve, reject) => {
      db.run(
        `INSERT INTO ticket_database (user_id, issue_reported, ticket_id, summary_of_conversation, resolved_yes_no, resolved_date, priority, agentic_replies, count_of_replies)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [userId, issueReported, ticketId, 'Ticket opened: ' + issueReported, 0, null, priority, JSON.stringify([]), 0],
        (err) => {
          db.close();
          if (err) reject(err);
          else resolve(true);
        }
      );
    });

    return NextResponse.json({
      matched: false,
      ticketId,
      message: 'New ticket created successfully. Starting agentic triage.'
    });

  } catch (error: any) {
    console.error('Error in ticket ingestion:', error);
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
