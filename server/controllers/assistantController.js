import { isDatabaseConnected } from '../config/db.js';
import { AppError } from '../utils/appError.js';
import { generateAssistantReply, getAIServiceStatus } from '../services/aiService.js';
import { retrieveUserMemoryContext } from '../services/memoryContextService.js';

const ensureDatabaseReady = () => {
  if (!isDatabaseConnected()) {
    throw new AppError(
      'Database is not connected. Configure MONGODB_URI to query your saved memories.',
      503,
      'DATABASE_UNAVAILABLE'
    );
  }
};

export const getAssistantStatus = (_req, res) => {
  res.status(200).json({
    ok: true,
    data: getAIServiceStatus(),
  });
};

export const postAssistantChat = async (req, res, next) => {
  try {
    ensureDatabaseReady();
    const { message, memoryIds } = req.validatedChat;
    const { memoryContext, summary } = await retrieveUserMemoryContext({
      userId: req.userId,
      query: message,
      memoryIds,
    });

    const result = await generateAssistantReply({
      message,
      memoryContext,
      summary,
    });

    res.status(200).json({
      ok: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};
