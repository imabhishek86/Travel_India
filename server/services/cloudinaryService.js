import crypto from 'node:crypto';
import { getConfiguredCloudinary } from '../config/cloudinary.js';
import { AppError } from '../utils/appError.js';

export const buildUserMemoryFolder = (userId) => `travelmap-india/users/${String(userId)}/memories`;

const defaultUploadBufferToCloudinary = ({ buffer, folder, publicId }) => {
  const cloudinary = getConfiguredCloudinary();

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        public_id: publicId,
        resource_type: 'image',
        overwrite: false,
        unique_filename: false,
        use_filename: false,
      },
      (error, result) => {
        if (error || !result) {
          reject(
            new AppError(
              'Failed to upload image to cloud storage.',
              502,
              'CLOUDINARY_UPLOAD_FAILED'
            )
          );
          return;
        }
        resolve(result);
      }
    );

    stream.end(buffer);
  });
};

const defaultDestroyAssetInCloudinary = async (publicId) => {
  const cloudinary = getConfiguredCloudinary();
  const result = await cloudinary.uploader.destroy(publicId, {
    resource_type: 'image',
    invalidate: true,
  });
  return result;
};

// Overridable adapter for isolated unit/integration tests without network calls
let storageAdapter = {
  uploadBuffer: defaultUploadBufferToCloudinary,
  destroyAsset: defaultDestroyAssetInCloudinary,
};

export const setCloudinaryServiceAdapter = (customAdapter) => {
  storageAdapter = customAdapter
    ? {
        uploadBuffer: customAdapter.uploadBuffer || defaultUploadBufferToCloudinary,
        destroyAsset: customAdapter.destroyAsset || defaultDestroyAssetInCloudinary,
      }
    : {
        uploadBuffer: defaultUploadBufferToCloudinary,
        destroyAsset: defaultDestroyAssetInCloudinary,
      };
};

export const deleteCloudinaryAssets = async (publicIds = []) => {
  const validIds = publicIds.filter((id) => typeof id === 'string' && id.trim());
  const results = [];

  for (const publicId of validIds) {
    try {
      const res = await storageAdapter.destroyAsset(publicId);
      results.push({ publicId, result: res?.result || 'unknown' });
    } catch (error) {
      results.push({ publicId, error: error?.message || 'Destroy failed' });
    }
  }

  return results;
};

export const deleteCloudinaryAssetOrThrow = async (publicId) => {
  try {
    const res = await storageAdapter.destroyAsset(publicId);
    const outcome = res && typeof res.result === 'string' ? res.result : '';
    if (outcome !== 'ok' && outcome !== 'not found') {
      throw new AppError(
        'Cloud image deletion returned an unexpected response.',
        502,
        'CLOUDINARY_DELETE_FAILED'
      );
    }
    return outcome;
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError(
      'Unable to delete image from cloud storage.',
      502,
      'CLOUDINARY_DELETE_FAILED'
    );
  }
};

export const uploadMemoryImagesToCloudinary = async ({ files, userId }) => {
  const folder = buildUserMemoryFolder(userId);
  const uploadedAssets = [];

  try {
    for (const file of files) {
      const uniqueName = `mem-${Date.now()}-${crypto.randomUUID()}`;
      const result = await storageAdapter.uploadBuffer({
        buffer: file.buffer,
        folder,
        publicId: uniqueName,
        mimetype: file.mimetype,
        detectedFormat: file.detectedFormat,
      });

      const secureUrl =
        typeof result.secure_url === 'string' && result.secure_url.startsWith('https://')
          ? result.secure_url
          : '';

      if (!result.public_id || !secureUrl) {
        throw new AppError(
          'Cloud storage returned incomplete image metadata.',
          502,
          'CLOUDINARY_UPLOAD_FAILED'
        );
      }

      uploadedAssets.push({
        publicId: result.public_id,
        secureUrl,
        format: String(result.format || file.detectedFormat || 'jpeg').toLowerCase(),
        bytes: Number(result.bytes) || file.size || file.buffer.length,
        width: Number(result.width) || 0,
        height: Number(result.height) || 0,
        resourceType: 'image',
      });
    }

    return uploadedAssets;
  } catch (error) {
    // Clean up any partial uploads from this batch before failing
    if (uploadedAssets.length > 0) {
      await deleteCloudinaryAssets(uploadedAssets.map((asset) => asset.publicId));
    }

    if (error instanceof AppError) {
      throw error;
    }

    throw new AppError(
      'Failed to upload images to cloud storage.',
      502,
      'CLOUDINARY_UPLOAD_FAILED'
    );
  }
};
