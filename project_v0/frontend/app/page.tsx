'use client';

import React, { useState, useEffect } from 'react';

interface Message {
  sender: 'user' | 'agent';
  content: string;
  timestamp: string;
}

export default function SupportPortal() {
  const [userId, setUserId] = useState('user-123');
  const [issueReported, setIssueReported] = useState('');
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium');
  
  const [ticketId, setTicketId] = useState<string | null>(null);
  const [matchedResolution, setMatchedResolution] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [replyCount, setReplyCount] = useState(0);
  const [sentiment, setSentiment] = useState('calm');
  const [isEscalated, setIsEscalated] = useState(false);
  const [escalationReason, setEscalationReason] = useState<string | null>(null);
  const [isResolved, setIsResolved] = useState(false);
  const [resolutionSummary, setResolutionSummary] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [inputMessage, setInputMessage] = useState('');

  // Parallax scroll position
  const [scrollY, setScrollY] = useState(0);

  useEffect(() => {
    const handleScroll = () => {
      setScrollY(window.scrollY);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId || !issueReported) return;

    setLoading(true);
    setIsResolved(false);
    setResolutionSummary(null);
    try {
      const res = await fetch('/api/tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, issueReported, priority })
      });
      const data = await res.json();
      
      if (data.matched) {
        setMatchedResolution(data.resolution);
        setTicketId(data.ticketId);
      } else {
        setTicketId(data.ticketId);
        setMatchedResolution(null);
        setMessages(data.replies || [
          { sender: 'user', content: issueReported, timestamp: new Date().toISOString() },
          { sender: 'agent', content: `Hello! I'm your AI support assistant. I've logged your ${priority} priority ticket (${data.ticketId}). How can I help you further with this issue?`, timestamp: new Date().toISOString() }
        ]);
        setReplyCount(data.replyCount || 1);
        setSentiment(data.sentiment || 'calm');
        setIsEscalated(data.shouldEscalate || false);
        setEscalationReason(data.escalationReason || null);
      }
    } catch (err) {
      console.error(err);
      alert('Failed to create ticket.');
    } finally {
      setLoading(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputMessage.trim() || !ticketId) return;

    const userMsg = inputMessage;
    setInputMessage('');
    setLoading(true);

    const newMsgs = [...messages, { sender: 'user' as const, content: userMsg, timestamp: new Date().toISOString() }];
    setMessages(newMsgs);

    try {
      const res = await fetch(`/api/tickets/${ticketId}/message`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: userMsg, isHumanChat: isEscalated })
      });
      const data = await res.json();

      setMessages(data.replies || []);
      setReplyCount(data.replyCount || 0);
      setSentiment(data.sentiment || 'calm');
      if (data.shouldEscalate) {
        setIsEscalated(true);
        setEscalationReason(data.escalationReason);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleResolveTicket = async () => {
    if (!ticketId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/tickets/${ticketId}/resolve`, { method: 'POST' });
      const data = await res.json();
      setIsResolved(true);
      setResolutionSummary(data.summary || 'Ticket marked as resolved.');
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleConnectRepresentative = async () => {
    if (!ticketId) return;
    setLoading(true);
    try {
      await fetch(`/api/tickets/${ticketId}/escalate`, { method: 'POST' });
      setIsEscalated(true);
      setEscalationReason('User requested connection to customer representative.');
      setMessages(prev => [...prev, { sender: 'agent', content: 'You are now connected with a live customer representative. A representative will be with you shortly.', timestamp: new Date().toISOString() }]);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-gray-900 text-gray-100 flex flex-col items-center overflow-x-hidden">
      
      {/* Parallax Hero Section */}
      <div className="relative w-full h-[400px] flex items-center justify-center overflow-hidden bg-gradient-to-b from-gray-950 via-gray-900 to-gray-900 border-b border-gray-800">
        {/* Parallax Background Layer */}
        <div 
          className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-blue-900/30 via-transparent to-transparent pointer-events-none"
          style={{ transform: `translateY(${scrollY * 0.4}px)` }}
        />
        
        {/* Parallax Floating Particles / Decorative Layer */}
        <div 
          className="absolute inset-0 opacity-20 bg-[radial-gradient(#3b82f6_1px,transparent_1px)] [background-size:24px_24px] pointer-events-none"
          style={{ transform: `translateY(${scrollY * 0.2}px)` }}
        />

        {/* Parallax Foreground Content */}
        <div 
          className="relative z-10 text-center px-4 space-y-4 max-w-3xl"
          style={{ transform: `translateY(${scrollY * 0.15}px)` }}
        >
          <div className="flex items-center justify-center space-x-2 mb-2">
            <span className="text-xl font-bold tracking-wider text-blue-400 font-mono">customer.ai</span>
            <span className="text-xs uppercase tracking-widest px-3 py-1 bg-blue-900/60 text-blue-300 rounded-full border border-blue-700/50 shadow-inner">
              Enterprise Grade Support
            </span>
          </div>
          <h1 className="text-4xl md:text-6xl font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-blue-400 via-indigo-300 to-cyan-400 drop-shadow-lg">
            AI Assisted Customer Assistant
          </h1>
          <p className="text-sm md:text-base text-gray-400 max-w-xl mx-auto">
            Intelligent priority-based ticketing, hybrid historical matching, real-time sentiment analysis, and seamless human representative handoff.
          </p>
        </div>
      </div>

      {/* Main Portal Interface */}
      <div className="w-full max-w-5xl grid grid-cols-1 md:grid-cols-3 gap-8 p-6 -mt-12 relative z-20">
        {/* Ticket Creation / Info Panel */}
        <div className="bg-gray-800/90 backdrop-blur-md p-6 rounded-2xl border border-gray-700 shadow-2xl space-y-6">
          <h2 className="text-xl font-bold text-gray-200">Raise Support Ticket</h2>
          
          <form onSubmit={handleCreateTicket} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase text-gray-400 mb-1">User ID</label>
              <input
                type="text"
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                className="w-full bg-gray-900 border border-gray-700 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase text-gray-400 mb-1">Issue Description</label>
              <textarea
                value={issueReported}
                onChange={(e) => setIssueReported(e.target.value)}
                rows={3}
                placeholder="Describe your issue in detail..."
                className="w-full bg-gray-900 border border-gray-700 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase text-gray-400 mb-1">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as any)}
                className="w-full bg-gray-900 border border-gray-700 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
              >
                <option value="low">Low (Slow Triage, Calm Sentiment Check)</option>
                <option value="medium">Medium (48-72h SLA / 5 Replies Max)</option>
                <option value="high">High / Urgent (ASAP / 3 Replies Max)</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-600 hover:bg-blue-500 text-white font-medium py-2.5 rounded-lg transition duration-200 shadow-md disabled:opacity-50"
            >
              {loading ? 'Processing...' : 'Submit & Triage Ticket'}
            </button>
          </form>

          {ticketId && (
            <div className="bg-gray-900/80 p-4 rounded-xl border border-gray-700 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-gray-400">Ticket ID:</span>
                <span className="font-mono text-blue-300">{ticketId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Priority:</span>
                <span className="uppercase font-semibold text-yellow-400">{priority}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Sentiment:</span>
                <span className={`capitalize font-semibold ${sentiment === 'concerning' ? 'text-red-400 animate-pulse' : 'text-green-400'}`}>{sentiment}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Agentic Replies:</span>
                <span className="font-semibold text-gray-200">{replyCount}</span>
              </div>
            </div>
          )}

          {ticketId && !isEscalated && !isResolved && (
            <div className="space-y-2">
              <button
                onClick={handleResolveTicket}
                disabled={loading}
                className="w-full bg-green-600 hover:bg-green-500 text-white font-medium py-2.5 rounded-lg transition duration-200 shadow-md text-sm disabled:opacity-50"
              >
                ✅ Mark Issue as Resolved
              </button>
              <button
                onClick={handleConnectRepresentative}
                disabled={loading}
                className="w-full bg-emerald-700 hover:bg-emerald-600 text-white font-medium py-2 rounded-lg transition duration-200 shadow-md text-xs disabled:opacity-50"
              >
                Connect to Representative
              </button>
            </div>
          )}
        </div>

        {/* Chat / Resolution Panel */}
        <div className="md:col-span-2 bg-gray-800/90 backdrop-blur-md p-6 rounded-2xl border border-gray-700 shadow-2xl flex flex-col h-[600px]">
          <h2 className="text-xl font-bold text-gray-200 mb-4 pb-2 border-b border-gray-700 flex justify-between items-center">
            <span>Support Session</span>
            {isEscalated ? (
              <span className="text-xs bg-emerald-900/80 text-emerald-300 px-3 py-1 rounded-full border border-emerald-700">
                Connected to Live Representative
              </span>
            ) : isResolved ? (
              <span className="text-xs bg-green-900/80 text-green-300 px-3 py-1 rounded-full border border-green-700">
                Issue Resolved & Archived
              </span>
            ) : null}
          </h2>

          {isResolved ? (
            <div className="my-auto bg-green-900/30 border border-green-700 p-6 rounded-xl space-y-4">
              <div className="flex items-center space-x-2 text-green-400 font-bold text-lg">
                <span>🎉 Issue Successfully Resolved!</span>
              </div>
              <p className="text-sm text-gray-300">Your resolution summary has been archived to assist future tickets:</p>
              <div className="bg-gray-900 p-4 rounded-lg text-xs font-mono text-green-300 whitespace-pre-wrap">
                {resolutionSummary}
              </div>
              <button
                onClick={() => { setTicketId(null); setIsResolved(false); setMessages([]); }}
                className="bg-green-600 hover:bg-green-500 text-white text-xs font-semibold px-4 py-2 rounded-lg"
              >
                Submit Another Ticket
              </button>
            </div>
          ) : matchedResolution ? (
            <div className="my-auto bg-green-900/30 border border-green-700 p-6 rounded-xl space-y-4">
              <div className="flex items-center space-x-2 text-green-400 font-bold text-lg">
                <span>✨ Historical Match Found!</span>
              </div>
              <p className="text-sm text-gray-300">We found a past resolution for your similar issue:</p>
              <div className="bg-gray-900 p-4 rounded-lg text-xs font-mono text-green-300 whitespace-pre-wrap">
                {matchedResolution}
              </div>
              <button
                onClick={() => setMatchedResolution(null)}
                className="bg-green-600 hover:bg-green-500 text-white text-xs font-semibold px-4 py-2 rounded-lg"
              >
                Start New Interaction
              </button>
            </div>
          ) : !ticketId ? (
            <div className="my-auto text-center text-gray-500 space-y-2">
              <p className="text-lg">No active support ticket.</p>
              <p className="text-xs">Fill out the form on the left to ingest a ticket and begin intelligent triage.</p>
            </div>
          ) : (
            <>
              {escalationReason && (
                <div className="bg-amber-900/30 border border-amber-700 text-amber-300 p-3 rounded-lg text-xs mb-4">
                  ⚠️ {escalationReason}
                </div>
              )}

              <div className="flex-1 overflow-y-auto space-y-4 pr-2">
                {messages.map((msg, idx) => (
                  <div
                    key={idx}
                    className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[75%] p-3.5 rounded-2xl text-sm ${
                        msg.sender === 'user'
                          ? 'bg-blue-600 text-white rounded-br-none'
                          : 'bg-gray-700 text-gray-100 rounded-bl-none border border-gray-600'
                      }`}
                    >
                      <p className="whitespace-pre-wrap">{msg.content}</p>
                      <span className="block text-[10px] text-gray-400 mt-1 text-right">
                        {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <form onSubmit={handleSendMessage} className="mt-4 flex gap-2">
                <input
                  type="text"
                  value={inputMessage}
                  onChange={(e) => setInputMessage(e.target.value)}
                  placeholder={isEscalated ? "Type message to live representative..." : "Type your reply to the AI assistant..."}
                  disabled={loading}
                  className="flex-1 bg-gray-900 border border-gray-700 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none disabled:opacity-50"
                />
                <button
                  type="submit"
                  disabled={loading || !inputMessage.trim()}
                  className="bg-blue-600 hover:bg-blue-500 text-white px-6 py-3 rounded-xl font-medium transition duration-200 disabled:opacity-50 shadow-md"
                >
                  Send
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
