import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { gatekeeperSanitize } from '@/lib/gatekeeper';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: ticketId } = await params;
    const body = await request.json();
    const rawMessage = body.message;
    const forceEscalate = body.forceEscalate;
    const isHumanChat = body.isHumanChat || false; // True when talking to human rep

    const db = await getDb();

    // Fetch ticket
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

    // Gatekeeper enforcement: Redact PII and block injection UNLESS talking to a live human representative
    let processedMessage = rawMessage;
    let gatekeeperLog = { hasInjection: false, redactedPII: false };

    if (!isHumanChat) {
      const gk = gatekeeperSanitize(rawMessage);
      processedMessage = gk.safeText;
      gatekeeperLog = gk;
    }

    // Determine if agentic answer attempts are exhausted
    const isMaxRepliesReached = 
      (ticket.priority === 'high' && ticket.count_of_replies >= 3) ||
      (ticket.priority === 'medium' && ticket.count_of_replies >= 5);
    const areAttemptsExhausted = isHumanChat || ticket.resolved_yes_no === 1 || forceEscalate || isMaxRepliesReached;

    // Do not increment agentic reply count if attempts are exhausted
    let replyCount = areAttemptsExhausted ? ticket.count_of_replies : ticket.count_of_replies + 1;

    // Store original or sanitized message in chat view
    replies.push({ sender: 'user', content: processedMessage, timestamp: new Date().toISOString() });

    let shouldEscalate = forceEscalate || isMaxRepliesReached || false;
    let escalationReason = forceEscalate ? 'Manually requested connection to representative.' : (isMaxRepliesReached ? `${ticket.priority.toUpperCase()} priority SLA threshold reached. Connecting to representative.` : null);
    let agenticReply = '';
    let sentiment = 'calm';

    if (shouldEscalate || isHumanChat) {
      if (isHumanChat) {
        agenticReply = 'Live Representative: Thank you for providing your details. I am reviewing your account and will assist you directly.';
        shouldEscalate = true;
      } else {
        agenticReply = 'Connecting you with a human customer representative now... Please hold.';
      }
    } else {
      // Call FastAPI LLM service for triage & sentiment analysis with sanitized text
      try {
        const fastapiRes = await fetch('http://localhost:8000/llm/triage', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            issue: ticket.issue_reported,
            conversation_summary: ticket.summary_of_conversation,
            priority: ticket.priority,
            user_message: processedMessage,
            reply_count: replyCount
          }),
          signal: AbortSignal.timeout(5000)
        });

        if (fastapiRes.ok) {
          const triageData = await fastapiRes.json();
          agenticReply = triageData.agentic_reply;
          sentiment = triageData.sentiment;
          shouldEscalate = triageData.should_escalate;
          escalationReason = triageData.escalation_reason;
        } else {
          agenticReply = 'Thank you for your message. Our support team is reviewing your inquiry.';
        }
      } catch (e) {
        console.error('FastAPI triage error:', e);
        agenticReply = 'Thank you for your message. We are processing your request.';
      }
    }

    replies.push({ sender: 'agent', content: agenticReply, timestamp: new Date().toISOString() });

    const newSummary = ticket.summary_of_conversation + `\nUser: ${processedMessage}\nAgent: ${agenticReply}`;
    const resolvedYesNo = shouldEscalate ? 1 : ticket.resolved_yes_no;
    const resolvedDate = shouldEscalate ? new Date().toISOString() : ticket.resolved_date;

    // Update DB with sanitized content
    await new Promise((resolve, reject) => {
      db.run(
        `UPDATE ticket_database 
         SET agentic_replies = ?, count_of_replies = ?, summary_of_conversation = ?, resolved_yes_no = ?, resolved_date = ?
         WHERE ticket_id = ?`,
        [JSON.stringify(replies), replyCount, newSummary, resolvedYesNo, resolvedDate, ticketId],
        (err) => {
          db.close();
          if (err) reject(err);
          else resolve(true);
        }
      );
    });

    if (resolvedYesNo === 1 && !isHumanChat) {
      const db2 = await getDb();
      db2.serialize(() => {
        db2.run(
          `INSERT OR IGNORE INTO past_conversations (user_id, issue_reported, ticket_id, creation_date, resolved_date, resolution)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [ticket.user_id, ticket.issue_reported, ticketId, new Date().toISOString(), resolvedDate, newSummary]
        );
        db2.run(
          `INSERT OR IGNORE INTO past_tickets (ticket_id, resolutions, resolved_date, creation_date)
           VALUES (?, ?, ?, ?)`,
          [ticketId, newSummary, resolvedDate, new Date().toISOString()],
          () => { db2.close(); }
        );
      });
    }

    return NextResponse.json({
      replies,
      replyCount,
      sentiment,
      shouldEscalate,
      escalationReason,
      resolved: resolvedYesNo === 1,
      gatekeeperLog
    });

  } catch (error: any) {
    console.error('Error in message API:', error);
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
