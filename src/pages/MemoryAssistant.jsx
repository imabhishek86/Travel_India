import React, { useState, useMemo, useEffect, useRef } from 'react';
import PageHeader from '../components/ui/PageHeader';
import AddMemoryModal from '../components/AddMemoryModal';
import MemoryDetailsModal from '../components/MemoryDetailsModal';
import { processMemoryQuery } from '../utils/memoryAssistant';
import {
  useMemoriesWithPhotos,
  formatMemoryDate,
} from '../hooks/useMemoriesWithPhotos';
import {
  BADGE_ACCENT_CLASS,
  BTN_SECONDARY_CLASS,
  CONTAINER_NARROW_CLASS,
} from '../styles/designTokens';

const WELCOME_MESSAGE = {
  id: 'welcome-msg',
  sender: 'assistant',
  text: 'Namaste! I am your TravelMap India Demo Assistant. Ask me about your saved travel memories, photo counts, recent trips, or destinations across India.',
  memoryIds: [],
};

const MemoryAssistant = () => {
  const { memories, photoUrls, refreshMemories, deleteMemoryWithImages } =
    useMemoriesWithPhotos();

  const [messages, setMessages] = useState([WELCOME_MESSAGE]);
  const [inputValue, setInputValue] = useState('');
  const [isResponding, setIsResponding] = useState(false);
  const [selectedMemory, setSelectedMemory] = useState(null);
  const [editingMemory, setEditingMemory] = useState(null);
  const [statusMessage, setStatusMessage] = useState('');

  const responseTimerRef = useRef(null);
  const messagesEndRef = useRef(null);
  const msgCounterRef = useRef(1);

  const memoriesById = useMemo(() => {
    const map = new Map();
    memories.forEach((memory) => {
      map.set(memory.id, memory);
    });
    return map;
  }, [memories]);

  const suggestedQuestions = useMemo(() => {
    const firstLocation =
      memories.length > 0 && memories[0].locationName
        ? memories[0].locationName.split(',')[0].trim()
        : 'Mumbai';

    return [
      'Where did I travel most frequently?',
      'Show my latest travel memories.',
      'How many memories did I save?',
      'Which places did I visit in 2026?',
      `Show memories from ${firstLocation}`,
      'How many photos have I uploaded?',
    ];
  }, [memories]);

  useEffect(() => {
    return () => {
      if (responseTimerRef.current) {
        clearTimeout(responseTimerRef.current);
        responseTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (messagesEndRef.current && typeof messagesEndRef.current.scrollIntoView === 'function') {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [messages, isResponding]);

  const submitQuery = (rawText) => {
    const trimmed = typeof rawText === 'string' ? rawText.trim() : '';
    if (!trimmed || isResponding) {
      return;
    }

    const userMsgId = `user-${msgCounterRef.current}`;
    msgCounterRef.current += 1;

    setMessages((prev) => [
      ...prev,
      {
        id: userMsgId,
        sender: 'user',
        text: trimmed,
        memoryIds: [],
      },
    ]);
    setInputValue('');
    setIsResponding(true);

    if (responseTimerRef.current) {
      clearTimeout(responseTimerRef.current);
    }

    responseTimerRef.current = setTimeout(() => {
      responseTimerRef.current = null;
      const result = processMemoryQuery(trimmed, memories, photoUrls);
      const assistantMsgId = `assistant-${msgCounterRef.current}`;
      msgCounterRef.current += 1;

      setMessages((prev) => [
        ...prev,
        {
          id: assistantMsgId,
          sender: 'assistant',
          text: result.reply,
          memoryIds: Array.isArray(result.memories)
            ? result.memories.map((m) => m.id)
            : [],
        },
      ]);
      setIsResponding(false);
    }, 320);
  };

  const handleFormSubmit = (event) => {
    event.preventDefault();
    submitQuery(inputValue);
  };

  const handleClearConversation = () => {
    if (responseTimerRef.current) {
      clearTimeout(responseTimerRef.current);
      responseTimerRef.current = null;
    }
    setIsResponding(false);
    setMessages([WELCOME_MESSAGE]);
    setInputValue('');
  };

  const handleMemorySaved = (savedMemory) => {
    refreshMemories();
    setEditingMemory(null);
    setSelectedMemory(savedMemory || null);
    setStatusMessage('Memory updated successfully!');
  };

  const handleDeleteMemory = async (memory) => {
    await deleteMemoryWithImages(memory);
    setSelectedMemory(null);
    setStatusMessage('Memory deleted.');
  };

  return (
    <>
      <main className={`${CONTAINER_NARROW_CLASS} flex flex-col gap-5`}>
        <PageHeader
          eyebrow="Rule-Based Helper"
          badge={<span className={BADGE_ACCENT_CLASS}>Demo Assistant</span>}
          title="Travel Memory Assistant"
          rightLinks={[
            { to: '/memories', label: 'Memories Gallery' },
            { to: '/memory-insights', label: 'Memory Insights' },
          ]}
          actions={
            <button
              type="button"
              onClick={handleClearConversation}
              className={BTN_SECONDARY_CLASS}
            >
              Clear Conversation
            </button>
          }
        >
          <p className="mt-4 text-xs sm:text-sm text-stone-600 bg-stone-100/80 border border-stone-200/90 rounded-xl px-3.5 py-2.5 leading-relaxed">
            Demo Assistant: Uses local rule-based matching on your saved browser memories and IndexedDB photos—not a real LLM or external AI API.
          </p>
        </PageHeader>

        {statusMessage && (
          <div
            role="status"
            aria-live="polite"
            className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-2.5 text-sm text-emerald-900 flex items-center justify-between gap-3"
          >
            <span>{statusMessage}</span>
            <button
              type="button"
              onClick={() => setStatusMessage('')}
              aria-label="Dismiss notification"
              className="text-emerald-700 hover:text-emerald-900 text-xs font-semibold px-1.5 py-0.5 rounded cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
            >
              ✕
            </button>
          </div>
        )}

        {/* Suggested Questions */}
        <section aria-label="Suggested questions" className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-wider text-stone-500">
            Suggested Questions
          </p>
          <div className="flex flex-wrap gap-2">
            {suggestedQuestions.map((question) => (
              <button
                key={question}
                type="button"
                disabled={isResponding}
                onClick={() => submitQuery(question)}
                className="px-3 py-1.5 rounded-full text-xs sm:text-sm font-medium text-stone-700 bg-white border border-stone-200 hover:border-orange-400 hover:bg-orange-50/70 hover:text-orange-900 disabled:opacity-50 transition-colors cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600"
              >
                {question}
              </button>
            ))}
          </div>
        </section>

        {/* Chat Container */}
        <section
          aria-label="Assistant Conversation"
          className="bg-white border border-stone-200 rounded-2xl shadow-2xs flex flex-col flex-grow min-h-[380px] max-h-[600px] overflow-hidden"
        >
          {/* Messages Scroll Area */}
          <div
            className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 bg-[#faf9f6]/60"
            role="log"
            aria-live="polite"
            aria-label="Chat messages"
          >
            {messages.map((msg) => {
              const isUser = msg.sender === 'user';
              const liveResultMemories = (msg.memoryIds || [])
                .map((id) => memoriesById.get(id))
                .filter(Boolean);

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} space-y-2.5`}
                >
                  <div
                    className={`max-w-[90%] sm:max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-line ${
                      isUser
                        ? 'bg-orange-700 text-white rounded-br-xs shadow-2xs'
                        : 'bg-white border border-stone-200 text-stone-800 rounded-bl-xs shadow-2xs'
                    }`}
                  >
                    {msg.text}
                  </div>

                  {/* Memory Result Cards */}
                  {!isUser && liveResultMemories.length > 0 && (
                    <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      {liveResultMemories.map((memory) => {
                        const photoIds = Array.isArray(memory.photoIds) ? memory.photoIds : [];
                        const firstPhotoId = photoIds.find((pid) => Boolean(photoUrls[pid]));
                        const thumbnailUrl = firstPhotoId ? photoUrls[firstPhotoId] : null;

                        return (
                          <article
                            key={memory.id}
                            className="bg-white border border-stone-200 hover:border-orange-300 rounded-xl p-3 shadow-2xs flex items-center gap-3 transition-colors"
                          >
                            <div className="w-16 h-16 rounded-lg overflow-hidden bg-[#f4f1ea] border border-stone-200 shrink-0">
                              {thumbnailUrl ? (
                                <img
                                  src={thumbnailUrl}
                                  alt={memory.title}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-stone-300 text-sm">
                                  📷
                                </div>
                              )}
                            </div>

                            <div className="flex-1 min-w-0 space-y-1">
                              <h3 className="text-sm font-bold font-serif text-stone-800 truncate">
                                {memory.title}
                              </h3>
                              <p className="text-xs text-stone-600 truncate">
                                📍 {memory.locationName}
                              </p>
                              <div className="flex items-center justify-between gap-2 pt-0.5">
                                <span className="text-[11px] text-stone-400">
                                  {formatMemoryDate(memory.visitDate)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setSelectedMemory(memory)}
                                  className="text-xs font-semibold text-orange-700 hover:text-orange-800 cursor-pointer rounded px-1.5 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600"
                                >
                                  View Details →
                                </button>
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}

            {isResponding && (
              <div className="flex items-start">
                <div className="bg-white border border-stone-200 rounded-2xl rounded-bl-xs px-4 py-3 text-sm text-stone-500 shadow-2xs flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-orange-600 animate-bounce" aria-hidden="true" />
                  <span>Searching your saved memories...</span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input Bar */}
          <form
            onSubmit={handleFormSubmit}
            className="p-3 sm:p-4 bg-white border-t border-stone-200 flex items-center gap-2.5"
          >
            <label htmlFor="memory-assistant-input" className="sr-only">
              Ask a question about your travel memories
            </label>
            <input
              id="memory-assistant-input"
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Ask about your travel memories, places, years, or photos..."
              disabled={isResponding}
              className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl border border-stone-300 bg-[#faf9f6] focus:bg-white text-sm text-stone-800 placeholder:text-stone-400 focus:outline-none focus:border-orange-600 focus:ring-2 focus:ring-orange-600/20 disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={isResponding || !inputValue.trim()}
              className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-orange-700 hover:bg-orange-800 active:bg-orange-900 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-xs cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600 focus-visible:ring-offset-2"
            >
              Send
            </button>
          </form>
        </section>
      </main>

      {/* Shared Memory Details Modal */}
      {selectedMemory && !editingMemory && (
        <MemoryDetailsModal
          memory={selectedMemory}
          photoUrls={photoUrls}
          onClose={() => setSelectedMemory(null)}
          onEdit={(memory) => setEditingMemory(memory)}
          onDelete={handleDeleteMemory}
        />
      )}

      {/* Shared Add/Edit Memory Modal */}
      {editingMemory && (
        <AddMemoryModal
          location={{
            id: editingMemory.locationId,
            name: editingMemory.locationName,
            lat: editingMemory.lat,
            lng: editingMemory.lng,
          }}
          initialMemory={editingMemory}
          existingPhotoUrls={photoUrls}
          onClose={() => setEditingMemory(null)}
          onMemorySaved={handleMemorySaved}
        />
      )}
    </>
  );
};

export default MemoryAssistant;
