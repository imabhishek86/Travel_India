import mongoose from 'mongoose';
import { AppError } from '../utils/appError.js';
import { isValidSafeImageUrl, validatePasswordStrength } from '../utils/securityValidation.js';

const MAX_MESSAGE_LENGTH = 1000;
const MAX_SCOPED_MEMORY_IDS = 25;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const sanitizeText = (value, maxLength) => {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLength);
};

export const validateRegisterPayload = (req, _res, next) => {
  const body = req.body && typeof req.body === 'object' ? req.body : null;
  if (!body || Array.isArray(body)) {
    next(new AppError('Request body must be a JSON object.', 400, 'INVALID_REQUEST'));
    return;
  }

  const errors = [];
  const sanitized = {};

  const rawFullName =
    typeof body.fullName === 'string'
      ? body.fullName
      : typeof body.name === 'string'
        ? body.name
        : '';

  if (!rawFullName || rawFullName.trim().length < 2) {
    errors.push('Full name is required and must be at least 2 characters.');
  } else if (rawFullName.trim().length > 100) {
    errors.push('Full name must not exceed 100 characters.');
  } else {
    sanitized.fullName = sanitizeText(rawFullName, 100);
  }

  const normalizedEmail = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (!normalizedEmail || !EMAIL_PATTERN.test(normalizedEmail) || normalizedEmail.length > 254) {
    errors.push('A valid email address is required.');
  } else {
    sanitized.email = normalizedEmail;
  }

  const passwordError = validatePasswordStrength(body.password);
  if (passwordError) {
    errors.push(passwordError);
  } else {
    sanitized.password = body.password;
  }

  if (body.confirmPassword !== undefined) {
    if (typeof body.confirmPassword !== 'string' || body.confirmPassword !== body.password) {
      errors.push('Passwords do not match.');
    }
  }

  if (body.profileImage !== undefined && body.profileImage !== '') {
    if (typeof body.profileImage !== 'string') {
      errors.push('profileImage must be a string URL.');
    } else {
      const trimmedUrl = body.profileImage.trim();
      if (!isValidSafeImageUrl(trimmedUrl)) {
        errors.push('profileImage must be a valid http(s) URL or single-slash relative path.');
      } else {
        sanitized.profileImage = trimmedUrl;
      }
    }
  }

  if (errors.length > 0) {
    next(new AppError('Invalid registration payload.', 400, 'VALIDATION_ERROR', errors));
    return;
  }

  req.validatedRegister = sanitized;
  next();
};

export const validateLoginPayload = (req, _res, next) => {
  const body = req.body && typeof req.body === 'object' ? req.body : null;
  if (!body || Array.isArray(body)) {
    next(new AppError('Request body must be a JSON object.', 400, 'INVALID_REQUEST'));
    return;
  }

  const errors = [];
  const normalizedEmail = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (!normalizedEmail || !EMAIL_PATTERN.test(normalizedEmail)) {
    errors.push('A valid email address is required.');
  }

  if (typeof body.password !== 'string' || !body.password || body.password.length > 128) {
    errors.push('Password is required.');
  }

  if (errors.length > 0) {
    next(new AppError('Invalid login payload.', 400, 'VALIDATION_ERROR', errors));
    return;
  }

  req.validatedLogin = {
    email: normalizedEmail,
    password: body.password,
  };
  next();
};

export const validateObjectIdParam = (req, _res, next) => {
  const { id } = req.params;
  if (!id || !mongoose.Types.ObjectId.isValid(id)) {
    next(new AppError('Invalid memory ID format.', 400, 'INVALID_ID'));
    return;
  }
  next();
};

export const validateAssistantChat = (req, _res, next) => {
  const body = req.body && typeof req.body === 'object' ? req.body : null;
  if (!body || Array.isArray(body)) {
    next(new AppError('Request body must be a JSON object.', 400, 'INVALID_REQUEST'));
    return;
  }

  if (typeof body.message !== 'string' || !body.message.trim()) {
    next(new AppError('Message is required and must be a non-empty string.', 400, 'VALIDATION_ERROR'));
    return;
  }

  const trimmedMessage = body.message.trim();
  if (trimmedMessage.length > MAX_MESSAGE_LENGTH) {
    next(
      new AppError(
        `Message must not exceed ${MAX_MESSAGE_LENGTH} characters.`,
        400,
        'VALIDATION_ERROR'
      )
    );
    return;
  }

  let validatedMemoryIds = null;
  if (body.memoryIds !== undefined) {
    if (!Array.isArray(body.memoryIds) || body.memoryIds.length > MAX_SCOPED_MEMORY_IDS) {
      next(
        new AppError(
          `memoryIds must be an array of at most ${MAX_SCOPED_MEMORY_IDS} valid memory IDs.`,
          400,
          'VALIDATION_ERROR'
        )
      );
      return;
    }

    const seenIds = new Set();
    const cleanedIds = [];
    for (const rawId of body.memoryIds) {
      if (typeof rawId !== 'string' || !mongoose.Types.ObjectId.isValid(rawId.trim())) {
        next(new AppError('Each memoryId must be a valid MongoDB ObjectId.', 400, 'VALIDATION_ERROR'));
        return;
      }
      const trimmedId = rawId.trim();
      if (!seenIds.has(trimmedId)) {
        seenIds.add(trimmedId);
        cleanedIds.push(trimmedId);
      }
    }
    validatedMemoryIds = cleanedIds;
  }

  req.validatedChat = {
    message: trimmedMessage,
    memoryIds: validatedMemoryIds,
  };
  next();
};

export const validateMemoryPayload = (isUpdate = false) => (req, _res, next) => {
  const body = req.body && typeof req.body === 'object' ? req.body : null;
  if (!body || Array.isArray(body)) {
    next(new AppError('Request body must be a JSON object.', 400, 'INVALID_REQUEST'));
    return;
  }

  const errors = [];
  const sanitized = {};

  if (!isUpdate || body.locationId !== undefined) {
    if (typeof body.locationId !== 'string' || !body.locationId.trim()) {
      errors.push('locationId is required.');
    } else {
      sanitized.locationId = sanitizeText(body.locationId, 120);
    }
  }

  if (!isUpdate || body.locationName !== undefined) {
    if (typeof body.locationName !== 'string' || !body.locationName.trim()) {
      errors.push('locationName is required.');
    } else {
      sanitized.locationName = sanitizeText(body.locationName, 200);
    }
  }

  if (!isUpdate || body.title !== undefined) {
    if (typeof body.title !== 'string' || !body.title.trim()) {
      errors.push('title is required.');
    } else {
      sanitized.title = sanitizeText(body.title, 200);
    }
  }

  if (!isUpdate || body.description !== undefined) {
    if (typeof body.description !== 'string' || !body.description.trim()) {
      errors.push('description is required.');
    } else {
      sanitized.description = sanitizeText(body.description, 5000);
    }
  }

  if (!isUpdate || body.visitDate !== undefined) {
    const dateVal = typeof body.visitDate === 'string' ? body.visitDate.trim() : '';
    if (!DATE_PATTERN.test(dateVal)) {
      errors.push('visitDate is required in YYYY-MM-DD format.');
    } else {
      sanitized.visitDate = dateVal;
    }
  }

  if (body.stateName !== undefined) {
    if (typeof body.stateName !== 'string') {
      errors.push('stateName must be a string.');
    } else {
      sanitized.stateName = sanitizeText(body.stateName, 120);
    }
  }

  if (body.lat !== undefined && body.lat !== null && body.lat !== '') {
    const lat = Number(body.lat);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
      errors.push('lat must be a valid latitude between -90 and 90.');
    } else {
      sanitized.lat = lat;
    }
  }

  if (body.lng !== undefined && body.lng !== null && body.lng !== '') {
    const lng = Number(body.lng);
    if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
      errors.push('lng must be a valid longitude between -180 and 180.');
    } else {
      sanitized.lng = lng;
    }
  }

  if (body.photoIds !== undefined) {
    if (!Array.isArray(body.photoIds) || body.photoIds.length > 20) {
      errors.push('photoIds must be an array of at most 20 string IDs.');
    } else {
      const uniquePhotoIds = [];
      const seen = new Set();
      let hasInvalidPhotoId = false;

      for (const rawPid of body.photoIds) {
        if (typeof rawPid !== 'string' || !rawPid.trim() || rawPid.startsWith('data:')) {
          hasInvalidPhotoId = true;
          break;
        }
        const trimmedPid = rawPid.trim();
        if (!mongoose.Types.ObjectId.isValid(trimmedPid)) {
          hasInvalidPhotoId = true;
          break;
        }
        if (!seen.has(trimmedPid)) {
          seen.add(trimmedPid);
          uniquePhotoIds.push(trimmedPid);
        }
      }

      if (hasInvalidPhotoId) {
        errors.push('Each photoId must be a valid uploaded photo ID.');
      } else {
        sanitized.photoIds = uniquePhotoIds;
      }
    }
  }

  if (body.tags !== undefined) {
    if (!Array.isArray(body.tags) || body.tags.length > 20) {
      errors.push('tags must be an array of at most 20 string tags.');
    } else {
      const seenTags = new Set();
      const cleanedTags = [];
      for (const rawTag of body.tags) {
        if (typeof rawTag !== 'string') {
          errors.push('Each tag must be a string.');
          break;
        }
        const trimmedTag = sanitizeText(rawTag, 40);
        if (trimmedTag && !seenTags.has(trimmedTag.toLowerCase())) {
          seenTags.add(trimmedTag.toLowerCase());
          cleanedTags.push(trimmedTag);
        }
      }
      sanitized.tags = cleanedTags;
    }
  }

  if (!isUpdate && body.legacyLocalId !== undefined && body.legacyLocalId !== null && body.legacyLocalId !== '') {
    if (typeof body.legacyLocalId !== 'string') {
      errors.push('legacyLocalId must be a string.');
    } else {
      const trimmedLegacyId = sanitizeText(body.legacyLocalId, 120);
      if (trimmedLegacyId) {
        sanitized.legacyLocalId = trimmedLegacyId;
      }
    }
  }

  if (!isUpdate && body.clientRequestId !== undefined && body.clientRequestId !== null && body.clientRequestId !== '') {
    if (typeof body.clientRequestId !== 'string') {
      errors.push('clientRequestId must be a string.');
    } else {
      const trimmedClientReqId = sanitizeText(body.clientRequestId, 120);
      if (trimmedClientReqId) {
        sanitized.clientRequestId = trimmedClientReqId;
      }
    }
  }

  if (isUpdate && Object.keys(sanitized).length === 0 && errors.length === 0) {
    errors.push('At least one valid updatable field must be provided.');
  }

  if (errors.length > 0) {
    next(new AppError('Invalid memory payload.', 400, 'VALIDATION_ERROR', errors));
    return;
  }

  req.validatedMemory = sanitized;
  next();
};
