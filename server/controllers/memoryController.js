import mongoose from 'mongoose';
import Memory from '../models/Memory.js';
import Photo from '../models/Photo.js';
import { isDatabaseConnected } from '../config/db.js';
import { AppError } from '../utils/appError.js';
import { deleteCloudinaryAssets } from '../services/cloudinaryService.js';

const ensureDatabaseReady = () => {
  if (!isDatabaseConnected()) {
    throw new AppError(
      'Database is not connected. Configure MONGODB_URI to use persistent memory APIs.',
      503,
      'DATABASE_UNAVAILABLE'
    );
  }
};

const toSafePhoto = (photoDoc) => ({
  id: String(photoDoc._id),
  userId: String(photoDoc.userId),
  publicId: photoDoc.publicId,
  secureUrl: photoDoc.secureUrl,
  format: photoDoc.format,
  bytes: photoDoc.bytes,
  width: photoDoc.width || 0,
  height: photoDoc.height || 0,
  resourceType: photoDoc.resourceType || 'image',
  memoryId: photoDoc.memoryId ? String(photoDoc.memoryId) : null,
  createdAt: photoDoc.createdAt,
  updatedAt: photoDoc.updatedAt,
});

const toSafeMemory = (memoryDoc, photosById = new Map()) => {
  const photoIds = Array.isArray(memoryDoc.photoIds)
    ? memoryDoc.photoIds.map((pid) => String(pid))
    : [];
  const photos = photoIds.map((pid) => photosById.get(pid)).filter(Boolean);

  return {
    id: String(memoryDoc._id),
    userId: String(memoryDoc.userId),
    locationId: memoryDoc.locationId,
    locationName: memoryDoc.locationName,
    title: memoryDoc.title,
    description: memoryDoc.description,
    visitDate: memoryDoc.visitDate,
    ...(typeof memoryDoc.lat === 'number' ? { lat: memoryDoc.lat } : {}),
    ...(typeof memoryDoc.lng === 'number' ? { lng: memoryDoc.lng } : {}),
    stateName: memoryDoc.stateName || '',
    photoIds,
    photos,
    tags: Array.isArray(memoryDoc.tags) ? memoryDoc.tags : [],
    legacyLocalId: typeof memoryDoc.legacyLocalId === 'string' ? memoryDoc.legacyLocalId : '',
    clientRequestId: typeof memoryDoc.clientRequestId === 'string' ? memoryDoc.clientRequestId : '',
    createdAt: memoryDoc.createdAt,
    updatedAt: memoryDoc.updatedAt,
  };
};

const hydrateMemoriesWithPhotos = async (memoryDocs, userId) => {
  if (!Array.isArray(memoryDocs) || memoryDocs.length === 0) {
    return [];
  }

  const allPhotoIds = [];
  const seenPhotoIds = new Set();
  for (const memory of memoryDocs) {
    if (!Array.isArray(memory.photoIds)) continue;
    for (const pid of memory.photoIds) {
      const normalized = String(pid || '').trim();
      if (normalized && mongoose.Types.ObjectId.isValid(normalized) && !seenPhotoIds.has(normalized)) {
        seenPhotoIds.add(normalized);
        allPhotoIds.push(normalized);
      }
    }
  }

  const photosById = new Map();
  if (allPhotoIds.length > 0) {
    const ownedPhotos = await Photo.find({
      _id: { $in: allPhotoIds },
      userId,
    }).lean();

    for (const photo of ownedPhotos) {
      photosById.set(String(photo._id), toSafePhoto(photo));
    }
  }

  return memoryDocs.map((memory) => toSafeMemory(memory, photosById));
};

const assertOwnedPhotoIds = async (photoIds = [], userId) => {
  if (!Array.isArray(photoIds) || photoIds.length === 0) {
    return [];
  }

  const foundPhotos = await Photo.find({ _id: { $in: photoIds } })
    .select('_id userId')
    .lean();
  const foundById = new Map(foundPhotos.map((photo) => [String(photo._id), photo]));

  for (const photoId of photoIds) {
    const matched = foundById.get(photoId);
    if (!matched) {
      throw new AppError('One or more attached photos were not found.', 404, 'PHOTO_NOT_FOUND');
    }
    if (String(matched.userId) !== userId) {
      throw new AppError(
        'You do not have permission to attach one or more selected photos.',
        403,
        'FORBIDDEN'
      );
    }
  }

  return foundPhotos;
};

const syncPhotoMemoryAssociations = async ({
  memoryId,
  userId,
  nextPhotoIds = [],
  previousPhotoIds = [],
}) => {
  const nextSet = new Set(nextPhotoIds);
  const removedPhotoIds = previousPhotoIds.filter((pid) => !nextSet.has(pid));

  if (removedPhotoIds.length > 0) {
    await Photo.updateMany(
      { _id: { $in: removedPhotoIds }, userId, memoryId },
      { $set: { memoryId: null } }
    );
  }

  if (nextPhotoIds.length > 0) {
    await Photo.updateMany(
      { _id: { $in: nextPhotoIds }, userId },
      { $set: { memoryId } }
    );
  }
};

export const listMemories = async (req, res, next) => {
  try {
    ensureDatabaseReady();
    const memories = await Memory.find({ userId: req.userId })
      .sort({ visitDate: -1, updatedAt: -1 })
      .lean();
    const hydrated = await hydrateMemoriesWithPhotos(memories, req.userId);
    res.status(200).json({
      ok: true,
      count: hydrated.length,
      data: hydrated,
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

    const [hydrated] = await hydrateMemoriesWithPhotos([memory], req.userId);
    res.status(200).json({
      ok: true,
      data: hydrated,
    });
  } catch (error) {
    next(error);
  }
};

export const createMemoryRecord = async (req, res, next) => {
  try {
    ensureDatabaseReady();
    const photoIds = Array.isArray(req.validatedMemory.photoIds)
      ? req.validatedMemory.photoIds
      : [];
    const legacyLocalId = req.validatedMemory.legacyLocalId || '';
    const clientRequestId = req.validatedMemory.clientRequestId || '';

    const idempotencyConditions = [];
    if (legacyLocalId) idempotencyConditions.push({ legacyLocalId });
    if (clientRequestId) idempotencyConditions.push({ clientRequestId });

    if (idempotencyConditions.length > 0) {
      const existingMatch = await Memory.findOne({
        userId: req.userId,
        $or: idempotencyConditions,
      }).lean();
      if (existingMatch) {
        const [hydratedExisting] = await hydrateMemoriesWithPhotos([existingMatch], req.userId);
        res.status(200).json({
          ok: true,
          alreadyExisted: true,
          data: hydratedExisting,
        });
        return;
      }
    }

    await assertOwnedPhotoIds(photoIds, req.userId);

    let created;
    try {
      created = await Memory.create({
        ...req.validatedMemory,
        photoIds,
        userId: req.userId,
      });
    } catch (createError) {
      if (idempotencyConditions.length > 0 && createError && createError.code === 11000) {
        const existingRace = await Memory.findOne({
          userId: req.userId,
          $or: idempotencyConditions,
        }).lean();
        if (existingRace) {
          const [hydratedExisting] = await hydrateMemoriesWithPhotos([existingRace], req.userId);
          res.status(200).json({
            ok: true,
            alreadyExisted: true,
            data: hydratedExisting,
          });
          return;
        }
      }
      throw createError;
    }

    if (photoIds.length > 0) {
      await syncPhotoMemoryAssociations({
        memoryId: created._id,
        userId: req.userId,
        nextPhotoIds: photoIds,
      });
    }

    const [hydrated] = await hydrateMemoriesWithPhotos([created.toObject()], req.userId);
    res.status(201).json({
      ok: true,
      data: hydrated,
    });
  } catch (error) {
    next(error);
  }
};

export const updateMemoryRecord = async (req, res, next) => {
  try {
    ensureDatabaseReady();
    const existing = await Memory.findById(req.params.id).select('userId photoIds').lean();
    if (!existing) {
      throw new AppError('Memory not found.', 404, 'MEMORY_NOT_FOUND');
    }
    if (String(existing.userId) !== req.userId) {
      throw new AppError('You do not have permission to update this memory.', 403, 'FORBIDDEN');
    }

    const hasPhotoIdsUpdate = req.validatedMemory.photoIds !== undefined;
    const nextPhotoIds = hasPhotoIdsUpdate ? req.validatedMemory.photoIds : existing.photoIds || [];

    if (hasPhotoIdsUpdate) {
      await assertOwnedPhotoIds(nextPhotoIds, req.userId);
    }

    const updated = await Memory.findOneAndUpdate(
      { _id: req.params.id, userId: req.userId },
      { $set: req.validatedMemory },
      { new: true, runValidators: true }
    ).lean();

    if (!updated) {
      throw new AppError('Memory not found.', 404, 'MEMORY_NOT_FOUND');
    }

    if (hasPhotoIdsUpdate) {
      await syncPhotoMemoryAssociations({
        memoryId: updated._id,
        userId: req.userId,
        nextPhotoIds,
        previousPhotoIds: Array.isArray(existing.photoIds) ? existing.photoIds : [],
      });
    }

    const [hydrated] = await hydrateMemoriesWithPhotos([updated], req.userId);
    res.status(200).json({
      ok: true,
      data: hydrated,
    });
  } catch (error) {
    next(error);
  }
};

export const deleteMemoryRecord = async (req, res, next) => {
  try {
    ensureDatabaseReady();
    const existing = await Memory.findById(req.params.id).select('userId photoIds').lean();
    if (!existing) {
      throw new AppError('Memory not found.', 404, 'MEMORY_NOT_FOUND');
    }
    if (String(existing.userId) !== req.userId) {
      throw new AppError('You do not have permission to delete this memory.', 403, 'FORBIDDEN');
    }

    const validLinkedIds = Array.isArray(existing.photoIds)
      ? existing.photoIds.filter((pid) => mongoose.Types.ObjectId.isValid(String(pid)))
      : [];

    const linkedPhotos = await Photo.find({
      userId: req.userId,
      $or: [
        { memoryId: existing._id },
        ...(validLinkedIds.length > 0 ? [{ _id: { $in: validLinkedIds } }] : []),
      ],
    }).lean();

    const deleted = await Memory.findOneAndDelete({
      _id: req.params.id,
      userId: req.userId,
    }).lean();
    if (!deleted) {
      throw new AppError('Memory not found.', 404, 'MEMORY_NOT_FOUND');
    }

    if (linkedPhotos.length > 0) {
      await deleteCloudinaryAssets(linkedPhotos.map((photo) => photo.publicId));
      await Photo.deleteMany({
        _id: { $in: linkedPhotos.map((photo) => photo._id) },
        userId: req.userId,
      });
    }

    res.status(200).json({
      ok: true,
      data: toSafeMemory(deleted),
    });
  } catch (error) {
    next(error);
  }
};
