import { isSafeUrl } from './db';

export const CLOUDINARY_SETUP_HINT =
  'To enable photo uploads, create a free Cloudinary account, then go to Settings → Upload → Add upload preset → choose Unsigned, and save the Cloud Name and Upload Preset in Admin → Site Settings.';

export const MAX_UPLOAD_IMAGE_BYTES = 10 * 1024 * 1024;

export function validateImageFile(file: File): string | null {
  if (!file.type || !file.type.startsWith('image/')) {
    return 'Please select a valid image file (JPG, PNG, WebP, or GIF).';
  }
  if (file.size > MAX_UPLOAD_IMAGE_BYTES) {
    return 'Image is too large. Please choose a file under 10 MB.';
  }
  return null;
}

export function uploadImageToCloudinary(
  file: File,
  cloudName: string,
  uploadPreset: string,
  onProgress?: (pct: number) => void
): Promise<string> {
  return new Promise((resolve, reject) => {
    const fileError = validateImageFile(file);
    if (fileError) {
      reject(new Error(fileError));
      return;
    }

    const trimmedCloud = (cloudName || '').trim();
    const trimmedPreset = (uploadPreset || '').trim();
    if (!trimmedCloud || !trimmedPreset) {
      reject(new Error(CLOUDINARY_SETUP_HINT));
      return;
    }

    const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(trimmedCloud)}/image/upload`;
    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_preset', trimmedPreset);

    const xhr = new XMLHttpRequest();
    onProgress?.(5);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        const pct = Math.min(99, Math.round((event.loaded / event.total) * 100));
        onProgress?.(pct);
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const res = JSON.parse(xhr.responseText);
          const secureUrl = typeof res?.secure_url === 'string' ? res.secure_url.trim() : '';
          if (secureUrl && isSafeUrl(secureUrl)) {
            onProgress?.(100);
            resolve(secureUrl);
          } else {
            reject(new Error('Upload finished but Cloudinary did not return a valid image URL.'));
          }
        } catch {
          reject(new Error('Could not read upload response from Cloudinary.'));
        }
      } else {
        let message = 'Image upload failed. Please check your Cloud Name and Unsigned Upload Preset.';
        try {
          const errJson = JSON.parse(xhr.responseText);
          if (errJson?.error?.message) {
            message = `Cloudinary upload failed: ${errJson.error.message}`;
          }
        } catch {
          // Keep default message
        }
        reject(new Error(message));
      }
    };

    xhr.onerror = () => {
      reject(new Error('Network error while uploading image to Cloudinary. Please try again.'));
    };

    xhr.open('POST', endpoint, true);
    xhr.send(formData);
  });
}
