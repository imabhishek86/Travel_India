import mongoose from 'mongoose';
import Photo from '../models/Photo.js';
import Memory from '../models/Memory.js';
import { isDatabaseConnected } from '../config/db.js';
import { AppError } from '../utils/appError.js';
import {
  uploadMemoryImagesToCloudinary,
  deleteCloudinaryAssets,
  deleteCloudinaryAssetOrThrow,
} from '../services/cloudinaryService.js';

const ensureDatabaseReady = () => {
  if (!isDatabaseConnected()) {
    throw new AppError(
      'Database is not connected. Configure MONGODB_URI to store image metadata.',
      503,
      'DATABASE_UNAVAILABLE'
    );
  }
};

export const uploadImages = async (req, res, next) => {
  let uploadedAssets = [];
  try {
    ensureDatabaseReady();

    const files = Array.isArray(req.files) ? req.files : [];
    if (files.length === 0) {
      throw new AppError('Please provide at least one valid image file.', 400, 'NO_FILES_PROVIDED');
    }

    const optionalMemoryId =
      req.body &&
      typeof req.body.memoryId === 'string' &&
      mongoose.Types.ObjectId.isValid(req.body.memoryId.trim())
        ? req.body.memoryId.trim()
        : null;

    if (optionalMemoryId) {
      const targetMemory = await Memory.findById(optionalMemoryId).select('userId').lean();
      if (targetMemory && String(targetMemory.userId) !== req.userId) {
        throw new AppError(
          'You do not have permission to attach images to this memory.',
          403,
          'FORBIDDEN'
        );
      }
    }

    uploadedAssets = await uploadMemoryImagesToCloudinary({
      files,
      userId: req.userId,
    });

    const docsToInsert = uploadedAssets.map((asset) => ({
      userId: req.userId,
      publicId: asset.publicId,
      secureUrl: asset.secureUrl,
      format: asset.format,
      bytes: asset.bytes,
      width: asset.width,
      height: asset.height,
      resourceType: asset.resourceType,
      ...(optionalMemoryId ? { memoryId: optionalMemoryId } : {}),
    }));

    let createdPhotos;
    try {
      createdPhotos = await Photo.insertMany(docsToInsert, { ordered: true });
    } catch (dbError) {
      // Roll back Cloudinary assets if MongoDB persistence fails
      await deleteCloudinaryAssets(uploadedAssets.map((asset) => asset.publicId));
      throw dbError;
    }

    res.status(201).json({
      ok: true,
      count: createdPhotos.length,
      data: createdPhotos.map((photo) => photo.toSafeObject()),
    });
  } catch (error) {
    next(error);
  }
};

export const deleteImageById = async (req, res, next) => {
  try {
    ensureDatabaseReady();
    const { id } = req.params;

    const photo = await Photo.findById(id);
    if (!photo) {
      throw new AppError('Image record not found.', 404, 'PHOTO_NOT_FOUND');
    }

    if (String(photo.userId) !== req.userId) {
      throw new AppError(
        'You do not have permission to delete this image.',
        403,
        'FORBIDDEN'
      );
    }

    // Delete Cloudinary asset first; remove MongoDB metadata only after confirmed deletion or already-missing asset
    await deleteCloudinaryAssetOrThrow(photo.publicId);

    await Photo.deleteOne({ _id: photo._id, userId: req.userId });

    const deletedPhotoId = String(photo._id);
    await Memory.updateMany(
      { userId: req.userId, photoIds: deletedPhotoId },
      { $pull: { photoIds: deletedPhotoId } }
    );

    res.status(200).json({
      ok: true,
      data: {
        id: deletedPhotoId,
        publicId: photo.publicId,
      },
    });
  } catch (error) {
    next(error);
  }
};
