import { AppError } from '../utils/appError.js';

const DEFAULT_BASE_URL = 'https://api.openai.com/v1';
const DEFAULT_MODEL = 'gpt-4o-mini';
const DEFAULT_TIMEOUT_MS = 15000;

const getAIConfig = () => {
  const apiKey = process.env.AI_API_KEY ? process.env.AI_API_KEY.trim() : '';
  const model = process.env.AI_MODEL && process.env.AI_MODEL.trim()
    ? process.env.AI_MODEL.trim()
    : DEFAULT_MODEL;
  const baseUrl = (
    process.env.AI_API_BASE_URL && process.env.AI_API_BASE_URL.trim()
      ? process.env.AI_API_BASE_URL.trim()
      : DEFAULT_BASE_URL
  ).replace(/\/+$/, '');
  const parsedTimeout = Number(process.env.AI_TIMEOUT_MS);
  const timeoutMs =
    Number.isFinite(parsedTimeout) && parsedTimeout >= 1000 && parsedTimeout <= 60000
      ? parsedTimeout
      : DEFAULT_TIMEOUT_MS;

  return { apiKey, model, baseUrl, timeoutMs };
};

export const getAIServiceStatus = () => {
  const { apiKey, model } = getAIConfig();
  return {
    configured: Boolean(apiKey),
    model: apiKey ? model : null,
  };
};

const buildSystemPrompt = (memoryContext) => {
  const serializedContext =
    memoryContext.length > 0 ? JSON.stringify(memoryContext) : '[]';

  return [
    'You are the TravelMap India Travel Memory Assistant.',
    'Answer strictly using ONLY the user-supplied memory context provided below.',
    'Do not invent trips, dates, locations, or photos that are not in the provided context.',
    'Do not claim direct access to browser LocalStorage or IndexedDB.',
    'Respond with a valid JSON object matching this exact schema:',
    '{"reply":"concise helpful answer string","referencedMemoryIds":["id1"]}',
    `USER_MEMORY_CONTEXT=${serializedContext}`,
  ].join('\n');
};

const parseStructuredAIResponse = (rawText, allowedIds) => {
  const allowedSet = new Set(allowedIds);
  if (typeof rawText !== 'string' || !rawText.trim()) {
    return {
      reply: 'No response text was returned by the AI provider.',
      referencedMemoryIds: [],
    };
  }

  try {
    const parsed = JSON.parse(rawText);
    if (parsed && typeof parsed === 'object' && typeof parsed.reply === 'string') {
      const refs = Array.isArray(parsed.referencedMemoryIds)
        ? parsed.referencedMemoryIds.filter((id) => typeof id === 'string' && allowedSet.has(id))
        : [];
      return {
        reply: parsed.reply.trim(),
        referencedMemoryIds: Array.from(new Set(refs)),
      };
    }
  } catch {
    // Provider returned plain text instead of JSON
  }

  return {
    reply: rawText.trim(),
    referencedMemoryIds: [],
  };
};

export const generateAssistantReply = async ({ message, memoryContext = [] }) => {
  const { apiKey, model, baseUrl, timeoutMs } = getAIConfig();

  if (!apiKey) {
    throw new AppError(
      'AI provider credentials are not configured on the server. Use the frontend demo assistant fallback.',
      503,
      'AI_NOT_CONFIGURED'
    );
  }

  const controller = new AbortController();
  const timeoutHandle = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        max_tokens: 500,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: buildSystemPrompt(memoryContext) },
          { role: 'user', content: message },
        ],
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new AppError(
        `AI provider request failed with status ${response.status}.`,
        response.status >= 500 ? 502 : 400,
        'AI_PROVIDER_ERROR'
      );
    }

    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content;
    const allowedIds = memoryContext.map((item) => item.id).filter(Boolean);
    const structured = parseStructuredAIResponse(content, allowedIds);

    return {
      reply: structured.reply,
      referencedMemoryIds: structured.referencedMemoryIds,
      model,
      providerConfigured: true,
    };
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }

    if (error && error.name === 'AbortError') {
      throw new AppError(
        'AI provider request timed out. Please try again.',
        504,
        'AI_TIMEOUT'
      );
    }

    throw new AppError(
      'Unable to reach the configured AI provider.',
      502,
      'AI_PROVIDER_UNAVAILABLE'
    );
  } finally {
    clearTimeout(timeoutHandle);
  }
};
