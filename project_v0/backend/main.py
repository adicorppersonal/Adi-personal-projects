from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from typing import List, Optional
import os

app = FastAPI(title="Customer Support Portal LLM Service", version="1.0.0")

class PastConversation(BaseModel.model_config = {"arbitrary_types_allowed": True} if hasattr(BaseModel, "model_config") else {}) else {} # type: ignore
class PastConversation(BaseModel):
    user_id: str
    issue_reported: str
    ticket_id: str
    resolution: str

class HybridMatchRequest(BaseModel):
    current_issue: str
    past_conversations: List[PastConversation]

class TriageRequest(BaseModel):
    issue: str
    conversation_summary: Optional[str] = ""
    priority: str # 'low', 'medium', 'high'
    user_message: str
    reply_count: int

class SummarizeRequest(BaseModel):
    messages: List[dict]

@app.get("/health")
def health_check():
    return {"status": "healthy"}

@app.post("/llm/hybrid-match")
def hybrid_match(req: HybridMatchRequest):
    """
    Performs hybrid matching (Direct match + Contextual/Semantic match simulation)
    against past conversations for the user.
    """
    current_lower = req.current_issue.lower()
    
    # 1. Direct Match Check
    for past in req.past_conversations:
        past_lower = past.issue_reported.lower()
        if current_lower in past_lower or past_lower in current_lower or set(current_lower.split()).intersection(set(past_lower.split())):
            # Simple keyword/direct overlap check
            overlap = len(set(current_lower.split()).intersection(set(past_lower.split())))
            if overlap >= 2 or current_lower == past_lower:
                return {
                    "matched": True,
                    "match_type": "direct",
                    "ticket_id": past.ticket_id,
                    "resolution": past.resolution
                }

    # 2. Contextual / Semantic Match Simulation
    # In production, this would use vector embeddings (e.g. OpenAI/Vertex AI embeddings).
    for past in req.past_conversations:
        # Simulate semantic matching based on shared semantic tokens
        past_words = set(past.issue_reported.lower().split())
        curr_words = set(current_lower.split())
        common = past_words.intersection(curr_words)
        if len(common) >= 1 and len(curr_words) > 0 and (len(common) / len(curr_words) > 0.4):
            return {
                "matched": True,
                "match_type": "contextual",
                "ticket_id": past.ticket_id,
                "resolution": past.resolution
            }

    return {"matched": False}

@app.post("/llm/triage")
def agentic_triage(req: TriageRequest):
    """
    Evaluates customer sentiment, generates agentic answer, and determines if escalation is needed.
    """
    msg_lower = req.user_message.lower()
    
    # Sentiment Analysis (calm vs angry/concerning)
    angry_keywords = ["angry", "upset", "terrible", "horrible", "frustrated", "worst", "unacceptable", "furious", "sucks", "disaster"]
    is_angry = any(kw in msg_lower for kw in angry_keywords)
    
    sentiment = "concerning" if is_angry else "calm"
    
    # Escalation Logic based on priority and thresholds
    # - Low priority: escalate ONLY if sentiment is concerning/angry
    # - Medium priority: max 5 replies before forced human escalation
    # - High priority: max 3 replies before forced human escalation
    should_escalate = False
    escalation_reason = None
    
    if req.priority == "low" and sentiment == "concerning":
        should_escalate = True
        escalation_reason = "Low priority ticket escalated due to concerning/angry customer sentiment."
    elif req.priority == "medium" and req.reply_count >= 5:
        should_escalate = True
        escalation_reason = "Medium priority SLA threshold (5 replies) reached. Connecting to customer representative."
    elif req.priority == "high" and req.reply_count >= 3:
        should_escalate = True
        escalation_reason = "High/Urgent priority SLA threshold (3 replies) reached. Connecting to customer representative urgently."

    # Generate Agentic Answer
    if should_escalate:
        agentic_reply = f"I understand your frustration and urgency. {escalation_reason} Connecting you with a human customer representative now..."
    else:
        agentic_reply = f"I'm here to help with your {req.priority} priority issue regarding '{req.issue}'. Based on your message ('{req.user_message}'), here is the recommended troubleshooting step: Please verify your account settings and check if the latest patch is applied. Let me know if this resolves your issue!"

    return {
        "agentic_reply": agentic_reply,
        "sentiment": sentiment,
        "should_escalate": should_escalate,
        "escalation_reason": escalation_reason
    }

@app.post("/llm/summarize")
def summarize_conversation(req: SummarizeRequest):
    """
    Summarizes resolved conversation for past_conversations and past_tickets.
    """
    text_corpus = " ".join([m.get("content", "") for m in req.messages])
    summary = f"Issue successfully resolved. Key resolution details: {text_corpus[:300]}..."
    return {"summary": summary}
