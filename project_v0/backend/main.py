import os
import json
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from typing import List, Optional
from dotenv import load_dotenv
import google.generativeai as genai
from gatekeeper import gatekeeper_sanitize

load_dotenv()

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
if GEMINI_API_KEY and GEMINI_API_KEY != "your_gemini_api_key_here":
    genai.configure(api_key=GEMINI_API_KEY)

app = FastAPI(title="Customer Support Portal LLM Service (Gemini Powered)", version="1.0.0")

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
    return {"status": "healthy", "gemini_configured": bool(GEMINI_API_KEY and GEMINI_API_KEY != "your_gemini_api_key_here")}

@app.post("/llm/hybrid-match")
def hybrid_match(req: HybridMatchRequest):
    """
    Performs hybrid matching (Direct match + Gemini Semantic Contextual match).
    """
    current_lower = req.current_issue.lower()
    
    # 1. Direct / Keyword Match Check
    for past in req.past_conversations:
        past_lower = past.issue_reported.lower()
        overlap = len(set(current_lower.split()).intersection(set(past_lower.split())))
        if overlap >= 2 or current_lower == past_lower:
            return {
                "matched": True,
                "match_type": "direct",
                "ticket_id": past.ticket_id,
                "resolution": past.resolution
            }

    # 2. Gemini Semantic Match Check
    if not req.past_conversations:
        return {"matched": False}

    if not GEMINI_API_KEY or GEMINI_API_KEY == "your_gemini_api_key_here":
        return {"matched": False}

    try:
        model = genai.GenerativeModel('gemini-1.5-flash')
        prompt = f"""
You are an AI support routing assistant. Compare the current customer issue against the list of past conversations and determine if there is a strong semantic/contextual match.

Current Issue: "{req.current_issue}"

Past Conversations:
{json.dumps([{"ticket_id": p.ticket_id, "issue": p.issue_reported, "resolution": p.resolution} for p in req.past_conversations], indent=2)}

Respond ONLY with a JSON object in this exact format:
{{"matched": true/false, "ticket_id": "matching_ticket_id or null", "resolution": "resolution text or null"}}
"""
        response = model.generate_content(prompt)
        text = response.text.strip()
        # Clean markdown code blocks if present
        if text.startswith("```json"):
            text = text[7:]
        if text.endswith("```"):
            text = text[:-3]
        result = json.loads(text.strip())
        return result
    except Exception as e:
        print("Gemini hybrid match error:", e)
        return {"matched": False}

@app.post("/llm/triage")
def agentic_triage(req: TriageRequest):
    """
    Uses Gemini to analyze customer sentiment, generate agentic responses, and decide escalation.
    """
    # Sanitize user message via gatekeeper
    gk = gatekeeper_sanitize(req.user_message)
    safe_message = gk["safe_text"]

    # Escalation threshold rules
    should_escalate = False
    escalation_reason = None

    if req.priority == "medium" and req.reply_count >= 5:
        should_escalate = True
        escalation_reason = "Medium priority SLA threshold (5 agentic replies) reached. Connecting to representative."
    elif req.priority == "high" and req.reply_count >= 3:
        should_escalate = True
        escalation_reason = "High/Urgent priority SLA threshold (3 agentic replies) reached. Connecting to representative urgently."

    if should_escalate:
        return {
            "agentic_reply": f"I understand your urgency. {escalation_reason} Connecting you with a human customer representative now...",
            "sentiment": "neutral",
            "should_escalate": True,
            "escalation_reason": escalation_reason
        }

    # Use Gemini for Agentic Triage & Sentiment Analysis
    if not GEMINI_API_KEY or GEMINI_API_KEY == "your_gemini_api_key_here":
        # Fallback rule-based triage if API key is not configured
        is_concerning = any(w in safe_message.lower() for w in ["angry", "upset", "terrible", "horrible", "worst", "furious"])
        sentiment = "concerning" if is_concerning else "calm"
        if req.priority == "low" and sentiment == "concerning":
            return {
                "agentic_reply": "I notice you are concerned. Escalating this low priority ticket to a human representative.",
                "sentiment": "concerning",
                "should_escalate": True,
                "escalation_reason": "Low priority ticket escalated due to concerning customer sentiment."
            }
        return {
            "agentic_reply": f"Hello! I am your AI support assistant. Regarding your {req.priority} priority issue ('{req.issue}'): I suggest checking your recent configuration and restarting the service. How else can I help?",
            "sentiment": sentiment,
            "should_escalate": False,
            "escalation_reason": None
        }

    try:
        model = genai.GenerativeModel('gemini-1.5-flash')
        prompt = f"""
You are an expert enterprise customer support AI agent.
Ticket Issue: "{req.issue}"
Ticket Priority: "{req.priority}"
Conversation Summary: "{req.conversation_summary}"
Customer Message: "{safe_message}"
Current Reply Count: {req.reply_count}

Tasks:
1. Analyze the customer sentiment. Must be either "calm" or "concerning" (if angry, frustrated, or threatening).
2. Determine if a low priority ticket should escalate due to concerning sentiment (Low priority escalates ONLY if sentiment is concerning).
3. Generate a professional, highly detailed agentic support reply attempting to resolve the issue. Synthesize relevant technical documentation, standard online troubleshooting resources, and best practices. Provide clear step-by-step guidance and ask the user to verify if this resolves their issue or if they need to continue triage.

Respond ONLY with a JSON object in this exact format:
{{"sentiment": "calm/concerning", "should_escalate": true/false, "escalation_reason": "reason or null", "agentic_reply": "response text"}}
"""
        response = model.generate_content(prompt)
        text = response.text.strip()
        if text.startswith("```json"):
            text = text[7:]
        if text.endswith("```"):
            text = text[:-3]
        data = json.loads(text.strip())
        return data
    except Exception as e:
        print("Gemini triage error:", e)
        return {
            "agentic_reply": "Thank you for your message. Our support system is processing your request.",
            "sentiment": "calm",
            "should_escalate": False,
            "escalation_reason": None
        }

@app.post("/llm/summarize")
def summarize_conversation(req: SummarizeRequest):
    """
    Uses Gemini to summarize resolved conversations.
    """
    transcript = "\n".join([f"{m.get('sender', 'user')}: {m.get('content', '')}" for m in req.messages])
    
    if not GEMINI_API_KEY or GEMINI_API_KEY == "your_gemini_api_key_here":
        return {"summary": f"Conversation successfully resolved. Summary: {transcript[:300]}..."}

    try:
        model = genai.GenerativeModel('gemini-1.5-flash')
        prompt = f"Summarize the following customer support conversation concisely, preserving all technical resolution details:\n\n{transcript}"
        response = model.generate_content(prompt)
        return {"summary": response.text.strip()}
    except Exception as e:
        print("Gemini summarization error:", e)
        return {"summary": f"Resolved conversation summary: {transcript[:300]}"}
