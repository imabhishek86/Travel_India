import Memory from '../models/Memory.js';
import { isDatabaseConnected } from '../config/db.js';
import { AppError } from '../utils/appError.js';

const ensureDatabaseReady = () => {
  if (!isDatabaseConnected()) {
    throw new AppError(
      'Database is not connected. Configure MONGODB_URI to use persistent memory APIs.',
      503,
      'DATABASE_UNAVAILABLE'
    );
  }
};

export const listMemories = async (req, res, next) => {
  try {
    ensureDatabaseReady();
    const memories = await Memory.find({ userId: req.userId })
      .sort({ visitDate: -1, updatedAt: -1 })
      .lean();
    res.status(200).json({
      ok: true,
      count: memories.length,
      data: memories,
    });
  } catch (error) {
    next(error);
  }
};

export const getMemoryById = async (req, res, next) => {
  try {
    ensureDatabaseReady();
    const memory = await Memory.findById(req.params.id).lean();
    if (!memory) {
      throw new AppError('Memory not found.', 404, 'MEMORY_NOT_FOUND');
    }
    if (String(memory.userId) !== req.userId) {
      throw new AppError('You do not have permission to access this memory.', 403, 'FORBIDDEN');
    }

    res.status(200).json({
      ok: true,
      data: memory,
    });
  } catch (error) {
    next(error);
  }
};

export const createMemoryRecord = async (req, res, next) => {
  try {
    ensureDatabaseReady();
    const created = await Memory.create({
      ...req.validatedMemory,
      userId: req.userId,
    });
    res.status(201).json({
      ok: true,
      data: created,
    });
  } catch (error) {
    next(error);
  }
};

export const updateMemoryRecord = async (req, res, next) => {
  try {
    ensureDatabaseReady();
    const existing = await Memory.findById(req.params.id).select('userId').lean();
    if (!existing) {
      throw new AppError('Memory not found.', 404, 'MEMORY_NOT_FOUND');
    }
    if (String(existing.userId) !== req.userId) {
      throw new AppError('You do not have permission to update this memory.', 403, 'FORBIDDEN');
    }

    const updated = await Memory.findOneAndUpdate(
      { _id: req.params.id, userId: req.userId },
      { $set: req.validatedMemory },
      { new: true, runValidators: true }
    ).lean();

    if (!updated) {
      throw new AppError('Memory not found.', 404, 'MEMORY_NOT_FOUND');
    }

    res.status(200).json({
      ok: true,
      data: updated,
    });
  } catch (error) {
    next(error);
  }
};

export const deleteMemoryRecord = async (req, res, next) => {
  try {
    ensureDatabaseReady();
    const existing = await Memory.findById(req.params.id).select('userId').lean();
    if (!existing) {
      throw new AppError('Memory not found.', 404, 'MEMORY_NOT_FOUND');
    }
    if (String(existing.userId) !== req.userId) {
      throw new AppError('You do not have permission to delete this memory.', 403, 'FORBIDDEN');
    }

    const deleted = await Memory.findOneAndDelete({
      _id: req.params.id,
      userId: req.userId,
    }).lean();
    if (!deleted) {
      throw new AppError('Memory not found.', 404, 'MEMORY_NOT_FOUND');
    }

    res.status(200).json({
      ok: true,
      data: deleted,
    });
  } catch (error) {
    next(error);
  }
};
