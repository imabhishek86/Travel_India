import { generateAssistantReply } from '../services/aiService.js';

export const postAssistantChat = async (req, res, next) => {
  try {
    const { message, memoryContext } = req.validatedChat;
    const result = await generateAssistantReply({ message, memoryContext });

    res.status(200).json({
      ok: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};
