/**
 * Create temporary browser object URLs for local image previews before upload.
 * Always pair with revokeImagePreviews to prevent memory leaks.
 */
export const createImagePreviews = (files) => {
  if (!files || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return [];
  }

  const fileList = Array.from(files).filter(Boolean);
  return fileList.map((file) => ({
    file,
    name: file.name || 'image',
    size: Number(file.size) || 0,
    type: file.type || '',
    previewUrl: URL.createObjectURL(file),
  }));
};

/**
 * Revoke a single preview entry or array of preview entries / object URLs.
 */
export const revokeImagePreviews = (previews) => {
  if (!previews || typeof URL === 'undefined' || typeof URL.revokeObjectURL !== 'function') {
    return;
  }

  const items = Array.isArray(previews) ? previews : [previews];
  for (const item of items) {
    const url = typeof item === 'string' ? item : item?.previewUrl;
    if (typeof url === 'string' && url.startsWith('blob:')) {
      URL.revokeObjectURL(url);
    }
  }
};
