'use client';

import { useState, useRef, useEffect } from 'react';
import { MessageBubble } from '@/components/MessageBubble';

interface Message {
  role: 'user' | 'assistant';
  type: 'text' | 'html';
  content: string;
}

export default function Home() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [thinkingExplanation, setThinkingExplanation] = useState<string | null>(null);
  const [threadId, setThreadId] = useState<string | null>(null);

  // Explanation Queue Logic
  const explanationQueueRef = useRef<string[]>([]);
  const isProcessingQueueRef = useRef(false);
  const [isThinkingVisible, setIsThinkingVisible] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, thinkingExplanation]);

  // Process the queue
  const processQueue = async () => {
    if (isProcessingQueueRef.current) return;
    isProcessingQueueRef.current = true;

    while (explanationQueueRef.current.length > 0) {
      const nextExplanation = explanationQueueRef.current.shift();
      if (nextExplanation) {
        setThinkingExplanation(nextExplanation);
        // Wait for 5 seconds
        await new Promise(resolve => setTimeout(resolve, 5000));
      }
    }

    setThinkingExplanation(null);
    isProcessingQueueRef.current = false;

    // If loading is finished, hide the thinking bubble
    // (We check a ref or state wrapper if needed, but here we rely on the effect below or parent state)
  };

  // Trigger queue processing when item added (invoked manually)
  const addToQueue = (text: string) => {
    explanationQueueRef.current.push(text);
    processQueue();
  };

  useEffect(() => {
    // Keep thinking visible if loading OR queue has items OR currently showing explanation
    if (loading || explanationQueueRef.current.length > 0 || thinkingExplanation) {
      setIsThinkingVisible(true);
    } else {
      // Small delay before hiding to prevent flicker if mostly done
      setIsThinkingVisible(false);
    }
  }, [loading, thinkingExplanation]);


  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || loading) return;

    const userMessage: Message = { role: 'user', type: 'text', content: input };
    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setLoading(true);
    // Reset queue
    explanationQueueRef.current = [];
    setThinkingExplanation(null);
    setIsThinkingVisible(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userMessage.content,
          threadId: threadId
        }),
      });

      if (!res.ok) throw new Error('Failed to fetch');
      if (!res.body) throw new Error('No response body');

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (!line.trim()) continue;
          try {
            const data = JSON.parse(line);

            if (data.type === 'explanation') {
              addToQueue(data.content);
            } else if (data.type === 'final') {
              if (data.threadId) {
                setThreadId(data.threadId);
              }
              const newMessages: Message[] = data.content.responses.flatMap((r: any) => {
                const msgs: Message[] = [];
                if (r.text) msgs.push({ role: 'assistant', type: 'text', content: r.text });
                if (r.html) msgs.push({ role: 'assistant', type: 'html', content: r.html });
                return msgs;
              });
              setMessages(prev => [...prev, ...newMessages]);
            } else if (data.type === 'error') {
              setMessages(prev => [...prev, { role: 'assistant', type: 'text', content: data.content }]);
            }
          } catch (e) {
            console.error('Error parsing stream line:', e);
          }
        }
      }

    } catch (error) {
      console.error(error);
      setMessages(prev => [...prev, { role: 'assistant', type: 'text', content: 'Sorry, something went wrong. Please check your connection or API keys.' }]);
    } finally {
      setLoading(false);
      // We do NOT plain setThinkingExplanation(null) here, queue processor handles it.
    }
  };

  return (
    <main className="flex min-h-screen flex-col bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm p-4 sticky top-0 z-10">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-xl font-bold text-gray-800">Oblio</h1>
        </div>
      </header>

      {/* Chat Area */}
      <div className="flex-1 overflow-y-auto p-4 pb-24">
        <div className="max-w-4xl mx-auto space-y-4">
          {messages.length === 0 && (
            <div className="text-center text-gray-400 mt-20">
              <p>Start a conversation with Oblio.</p>
            </div>
          )}
          {messages.map((msg, idx) => (
            <MessageBubble key={idx} {...msg} />
          ))}
          {isThinkingVisible && (
            <div className="flex justify-start mb-4">
              <div className="bg-white text-gray-500 rounded-2xl p-4 shadow-sm rounded-bl-none border border-gray-200">
                <div className="flex items-center gap-3">
                  <span className="animate-pulse font-medium text-blue-600">
                    {thinkingExplanation ? thinkingExplanation : "Thinking..."}
                  </span>
                  {thinkingExplanation && (
                    <div className="flex space-x-1">
                      <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                      <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                      <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce"></div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Input Area */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 p-4">
        <div className="max-w-4xl mx-auto">
          <form onSubmit={handleSubmit} className="flex gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Type your message..."
              className="flex-1 p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-gray-900"
              disabled={loading}
            />
            <button
              type="submit"
              disabled={input.length === 0 || loading}
              className="px-6 py-3 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              Send
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
