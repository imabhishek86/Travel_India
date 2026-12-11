import { v2 as cloudinary } from 'cloudinary';
import { AppError } from '../utils/appError.js';

export const getCloudinaryCredentials = () => {
  const cloudName =
    typeof process.env.CLOUDINARY_CLOUD_NAME === 'string'
      ? process.env.CLOUDINARY_CLOUD_NAME.trim()
      : '';
  const apiKey =
    typeof process.env.CLOUDINARY_API_KEY === 'string'
      ? process.env.CLOUDINARY_API_KEY.trim()
      : '';
  const apiSecret =
    typeof process.env.CLOUDINARY_API_SECRET === 'string'
      ? process.env.CLOUDINARY_API_SECRET.trim()
      : '';

  return { cloudName, apiKey, apiSecret };
};

export const isCloudinaryConfigured = () => {
  const { cloudName, apiKey, apiSecret } = getCloudinaryCredentials();
  return Boolean(cloudName && apiKey && apiSecret);
};

export const getCloudinaryStatus = () => ({
  configured: isCloudinaryConfigured(),
});

export const getConfiguredCloudinary = () => {
  const { cloudName, apiKey, apiSecret } = getCloudinaryCredentials();

  if (!cloudName || !apiKey || !apiSecret) {
    throw new AppError(
      'Image storage service is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET on the server.',
      503,
      'CLOUDINARY_NOT_CONFIGURED'
    );
  }

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true,
  });

  return cloudinary;
};
