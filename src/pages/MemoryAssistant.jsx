import React, { useState, useMemo, useEffect, useRef } from 'react';
import PageHeader from '../components/ui/PageHeader';
import StatusBanner from '../components/ui/StatusBanner';
import AddMemoryModal from '../components/AddMemoryModal';
import MemoryDetailsModal from '../components/MemoryDetailsModal';
import { processMemoryQuery } from '../utils/memoryAssistant';
import {
  useMemoriesWithPhotos,
  formatMemoryDate,
} from '../hooks/useMemoriesWithPhotos';
import {
  BADGE_ACCENT_CLASS,
  BADGE_NEUTRAL_CLASS,
  BTN_PRIMARY_CLASS,
  BTN_SECONDARY_CLASS,
  CARD_CLASS,
  CARD_INTERACTIVE_CLASS,
  CONTAINER_NARROW_CLASS,
  INPUT_CLASS,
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

  const totalPhotosCount = useMemo(() => {
    const uniqueIds = new Set();
    memories.forEach((memory) => {
      if (!Array.isArray(memory.photoIds)) return;
      memory.photoIds.forEach((pid) => {
        if (typeof pid === 'string' && photoUrls[pid]) {
          uniqueIds.add(pid);
        }
      });
    });
    return uniqueIds.size;
  }, [memories, photoUrls]);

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
          eyebrow="Journal Concierge"
          badge={<span className={BADGE_ACCENT_CLASS}>Demo Assistant</span>}
          title="Travel Memory Assistant"
          description="Query your personal travel journal, check photo counts, or surface trips from a specific city or year."
          rightLinks={[
            { to: '/memories', label: 'Memories Gallery' },
            { to: '/memory-insights', label: 'Memory Insights' },
          ]}
          actions={
            <button
              type="button"
              onClick={handleClearConversation}
              className={`${BTN_SECONDARY_CLASS} w-full sm:w-auto`}
            >
              Clear Conversation
            </button>
          }
        >
          <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-white border border-[#E9E3D9] rounded-2xl px-4 py-3 text-xs text-stone-600 shadow-2xs">
            <p className="leading-relaxed">
              Uses local rule-based matching on your saved browser memories and IndexedDB photos—no external AI API required.
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <span className={BADGE_NEUTRAL_CLASS}>
                {memories.length} {memories.length === 1 ? 'memory' : 'memories'}
              </span>
              <span className={BADGE_NEUTRAL_CLASS}>
                {totalPhotosCount} {totalPhotosCount === 1 ? 'photo' : 'photos'}
              </span>
            </div>
          </div>
        </PageHeader>

        <StatusBanner
          message={statusMessage}
          onDismiss={() => setStatusMessage('')}
        />

        {/* Suggested Questions */}
        <section aria-label="Suggested questions" className="space-y-2.5">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-stone-500">
            Suggested Questions
          </p>
          <div className="flex flex-wrap gap-2">
            {suggestedQuestions.map((question) => (
              <button
                key={question}
                type="button"
                disabled={isResponding}
                onClick={() => submitQuery(question)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-medium text-[#292521] bg-white border border-[#E9E3D9] hover:border-[#D93608] hover:bg-[#FFF5F0] hover:text-[#C92D00] disabled:opacity-50 transition-all cursor-pointer text-left shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608]"
              >
                <span className="text-[#D93608] text-xs" aria-hidden="true">✦</span>
                <span>{question}</span>
              </button>
            ))}
          </div>
        </section>

        {/* Chat Container */}
        <section
          aria-label="Assistant Conversation"
          className={`${CARD_CLASS} rounded-3xl flex flex-col flex-grow min-h-[400px] max-h-[620px] overflow-hidden shadow-[0_14px_36px_-18px_rgba(41,37,33,0.14)]`}
        >
          {/* Messages Scroll Area */}
          <div
            className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 bg-[#F8F6F1]/75"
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
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} space-y-3`}
                >
                  <div className={`flex items-end gap-2.5 max-w-[94%] sm:max-w-[82%] ${isUser ? 'flex-row-reverse' : 'flex-row'}`}>
                    {!isUser && (
                      <div
                        className="w-7 h-7 rounded-full bg-gradient-to-br from-[#E64A19] to-[#C92D00] text-white flex items-center justify-center shrink-0 text-xs font-serif font-bold shadow-2xs"
                        aria-hidden="true"
                      >
                        T
                      </div>
                    )}

                    <div
                      className={`rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-line ${
                        isUser
                          ? 'bg-gradient-to-r from-[#E64A19] to-[#C92D00] text-white rounded-br-xs shadow-[0_8px_20px_-8px_rgba(201,45,0,0.45)]'
                          : 'bg-white border border-[#E9E3D9] text-[#292521] rounded-bl-xs shadow-[0_2px_8px_-4px_rgba(41,37,33,0.06)]'
                      }`}
                    >
                      {msg.text}
                    </div>
                  </div>

                  {/* Memory Result Cards */}
                  {!isUser && liveResultMemories.length > 0 && (
                    <div className="w-full sm:pl-9 grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {liveResultMemories.map((memory) => {
                        const photoIds = Array.isArray(memory.photoIds) ? memory.photoIds : [];
                        const firstPhotoId = photoIds.find((pid) => Boolean(photoUrls[pid]));
                        const thumbnailUrl = firstPhotoId ? photoUrls[firstPhotoId] : null;

                        return (
                          <article
                            key={memory.id}
                            className={`${CARD_INTERACTIVE_CLASS} p-3 flex items-center gap-3`}
                          >
                            <div className="w-16 h-16 rounded-xl overflow-hidden bg-[#F3EFE6] border border-[#E9E3D9] shrink-0">
                              {thumbnailUrl ? (
                                <img
                                  src={thumbnailUrl}
                                  alt={memory.title}
                                  loading="lazy"
                                  decoding="async"
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-stone-400">
                                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.6}>
                                    <path
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                      d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5z"
                                    />
                                  </svg>
                                </div>
                              )}
                            </div>

                            <div className="flex-1 min-w-0 space-y-1">
                              <h3 className="text-sm font-bold font-serif text-[#292521] truncate">
                                {memory.title}
                              </h3>
                              <p className="text-xs font-medium text-[#C92D00] truncate">
                                {memory.locationName}
                              </p>
                              <div className="flex items-center justify-between gap-2 pt-0.5">
                                <span className="text-[11px] text-stone-500">
                                  {formatMemoryDate(memory.visitDate)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setSelectedMemory(memory)}
                                  className="text-xs font-semibold text-[#D93608] hover:text-[#B52800] cursor-pointer rounded px-1.5 py-0.5 hover:bg-orange-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608]"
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
              <div className="flex items-end gap-2.5">
                <div
                  className="w-7 h-7 rounded-full bg-gradient-to-br from-[#E64A19] to-[#C92D00] text-white flex items-center justify-center shrink-0 text-xs font-serif font-bold shadow-2xs"
                  aria-hidden="true"
                >
                  T
                </div>
                <div className="bg-white border border-[#E9E3D9] rounded-2xl rounded-bl-xs px-4 py-3 text-sm text-stone-600 shadow-2xs flex items-center gap-2.5">
                  <span className="inline-flex gap-1" aria-hidden="true">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#D93608] animate-bounce" />
                    <span className="w-1.5 h-1.5 rounded-full bg-[#D93608] animate-bounce [animation-delay:120ms]" />
                    <span className="w-1.5 h-1.5 rounded-full bg-[#D93608] animate-bounce [animation-delay:240ms]" />
                  </span>
                  <span>Searching your saved memories...</span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input Bar */}
          <form
            onSubmit={handleFormSubmit}
            className="p-3 sm:p-4 bg-white border-t border-[#E9E3D9] flex items-center gap-2.5"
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
              className={`${INPUT_CLASS} flex-1 min-w-0`}
            />
            <button
              type="submit"
              disabled={isResponding || !inputValue.trim()}
              className={`${BTN_PRIMARY_CLASS} shrink-0 h-11`}
            >
              <span>Send</span>
              <span aria-hidden="true">→</span>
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
