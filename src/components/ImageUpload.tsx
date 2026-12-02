import React, { useRef, useState } from 'react';
import { Upload, X, Image as ImageIcon, AlertCircle, Link2, RefreshCw, ExternalLink } from 'lucide-react';
import { convertDriveLinkToImageUrl, isGoogleDriveUrl, isSafeUrl } from '../lib/db';

interface ImageUploadProps {
  value: string;
  onChange: (url: string) => void;
  cloudName: string;
  uploadPreset: string;
  label?: string;
  helperText?: string;
  previewHeightClass?: string;
  disabled?: boolean;
}

export interface ProductPhotoFieldsProps {
  uploadedUrl: string;
  onUploadedUrlChange: (url: string) => void;
  driveLink: string;
  onDriveLinkChange: (link: string) => void;
  cloudName: string;
  uploadPreset: string;
  label?: string;
  disabled?: boolean;
}

const CLOUDINARY_SETUP_HINT =
  'To enable uploads, create a free Cloudinary account, then go to Settings → Upload → Add upload preset → choose Unsigned, and save the Cloud Name and Upload Preset in Admin → Site Settings.';

export function convertDriveLink(link: string): string | null {
  return convertDriveLinkToImageUrl(link);
}

export function ProductPhotoFields({
  uploadedUrl,
  onUploadedUrlChange,
  driveLink,
  onDriveLinkChange,
  cloudName,
  uploadPreset,
  label = 'Product Photo',
  disabled = false
}: ProductPhotoFieldsProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadPreviewBroken, setUploadPreviewBroken] = useState(false);
  const [drivePreviewBroken, setDrivePreviewBroken] = useState(false);

  const trimmedCloud = (cloudName || '').trim();
  const trimmedPreset = (uploadPreset || '').trim();
  const cloudinaryConfigured = Boolean(trimmedCloud && trimmedPreset);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    setUploadError(null);

    if (!file.type.startsWith('image/')) {
      setUploadError('Please select a valid image file (JPG, PNG, WebP, or SVG).');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setUploadError('Image is too large. Please choose a file under 10 MB.');
      return;
    }
    if (!cloudinaryConfigured) {
      setUploadError(CLOUDINARY_SETUP_HINT);
      return;
    }

    const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(trimmedCloud)}/image/upload`;
    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_preset', trimmedPreset);

    const xhr = new XMLHttpRequest();
    setUploading(true);
    setProgress(5);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        const pct = Math.min(99, Math.round((event.loaded / event.total) * 100));
        setProgress(pct);
      }
    };

    xhr.onload = () => {
      setUploading(false);
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const res = JSON.parse(xhr.responseText);
          const secureUrl = typeof res?.secure_url === 'string' ? res.secure_url.trim() : '';
          if (secureUrl && isSafeUrl(secureUrl)) {
            setProgress(100);
            setUploadPreviewBroken(false);
            onUploadedUrlChange(secureUrl);
          } else {
            setUploadError('Upload finished but Cloudinary did not return a valid image URL.');
          }
        } catch {
          setUploadError('Could not read upload response from Cloudinary.');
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
        setUploadError(message);
      }
    };

    xhr.onerror = () => {
      setUploading(false);
      setUploadError('Network error while uploading image to Cloudinary. Please try again.');
    };

    xhr.open('POST', endpoint, true);
    xhr.send(formData);
  };

  const trimmedUpload = uploadedUrl.trim();
  const hasValidUploadPreview = Boolean(trimmedUpload && isSafeUrl(trimmedUpload) && !uploadPreviewBroken);

  const trimmedDrive = driveLink.trim();
  const driveThumbUrl = convertDriveLink(trimmedDrive);
  const isDriveUrl = Boolean(trimmedDrive && isGoogleDriveUrl(trimmedDrive));
  const hasValidDrivePreview = Boolean(driveThumbUrl && !drivePreviewBroken);

  return (
    <div className="space-y-2.5">
      <div>
        <label className="block text-xs font-semibold text-stone-700">{label}</label>
        <p className="text-[11px] text-stone-600 mt-0.5">
          Add a direct photo upload and a Google Drive link side by side — both are saved and usable for this product.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {/* Direct Photo Upload */}
        <div className="p-3.5 rounded-2xl bg-[#faf7f0] border border-[#e6dfd0] space-y-2.5 flex flex-col justify-between">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#083b28]">Direct Photo Upload</span>
              {trimmedUpload && (
                <button
                  type="button"
                  disabled={disabled || uploading}
                  onClick={() => {
                    onUploadedUrlChange('');
                    setUploadPreviewBroken(false);
                    setUploadError(null);
                  }}
                  className="text-[11px] font-semibold text-rose-700 hover:text-rose-800 inline-flex items-center gap-1"
                >
                  <X className="w-3 h-3" /> Remove
                </button>
              )}
            </div>

            {hasValidUploadPreview && (
              <div className="relative w-full h-32 rounded-xl overflow-hidden border border-[#e5d39b]/80 bg-white">
                <img
                  src={trimmedUpload}
                  alt="Uploaded product preview"
                  onError={() => setUploadPreviewBroken(true)}
                  className="w-full h-full object-cover"
                />
                {cloudinaryConfigured && !uploading && (
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => fileInputRef.current?.click()}
                    className="absolute bottom-2 right-2 px-2.5 py-1 rounded-lg bg-[#0d5c3f]/95 hover:bg-[#09442e] text-white text-[11px] font-semibold inline-flex items-center gap-1 shadow-sm"
                  >
                    <RefreshCw className="w-3 h-3" /> Replace
                  </button>
                )}
              </div>
            )}

            {cloudinaryConfigured ? (
              <div className="space-y-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  disabled={disabled || uploading}
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={disabled || uploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-dashed border-[#0d5c3f]/40 bg-white hover:bg-[#f2ecdd] text-[#0d5c3f] text-xs font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
                >
                  <Upload className="w-4 h-4 shrink-0" />
                  {uploading
                    ? `Uploading... ${progress}%`
                    : trimmedUpload
                    ? 'Replace Uploaded Photo'
                    : 'Upload Photo via Cloudinary'}
                </button>

                {uploading && (
                  <div className="w-full h-1.5 rounded-full bg-stone-200 overflow-hidden">
                    <div
                      className="h-full bg-[#0d5c3f] transition-all duration-150"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                )}
              </div>
            ) : (
              <div className="p-2.5 rounded-xl bg-white border border-[#c9a227]/60 text-stone-800 text-[11px] leading-relaxed flex items-start gap-2">
                <ImageIcon className="w-3.5 h-3.5 text-[#c9a227] shrink-0 mt-0.5" />
                <p>{CLOUDINARY_SETUP_HINT}</p>
              </div>
            )}

            {uploadError && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-[11px] flex items-start gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-rose-700" />
                <span>{uploadError}</span>
              </div>
            )}
          </div>

          <div className="relative">
            <Link2 className="w-3.5 h-3.5 text-stone-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              disabled={disabled || uploading}
              value={uploadedUrl}
              onChange={(e) => {
                setUploadPreviewBroken(false);
                setUploadError(null);
                onUploadedUrlChange(e.target.value);
              }}
              placeholder="Direct photo URL (https://...)"
              className="w-full pl-8 pr-3 py-2 bg-white border border-[#dfd7c5] rounded-xl text-xs font-mono text-stone-900 placeholder:text-stone-500 focus:outline-none focus:ring-2 focus:ring-[#0d5c3f]/30 focus:border-[#0d5c3f]"
            />
          </div>
        </div>

        {/* Google Drive Link */}
        <div className="p-3.5 rounded-2xl bg-[#faf7f0] border border-[#e6dfd0] space-y-2.5 flex flex-col justify-between">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#083b28]">Google Drive Link</span>
              {trimmedDrive && (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    onDriveLinkChange('');
                    setDrivePreviewBroken(false);
                  }}
                  className="text-[11px] font-semibold text-rose-700 hover:text-rose-800 inline-flex items-center gap-1"
                >
                  <X className="w-3 h-3" /> Clear
                </button>
              )}
            </div>

            {hasValidDrivePreview && (
              <div className="relative w-full h-32 rounded-xl overflow-hidden border border-[#e5d39b]/80 bg-white">
                <img
                  src={driveThumbUrl || ''}
                  alt="Google Drive photo preview"
                  onError={() => setDrivePreviewBroken(true)}
                  className="w-full h-full object-cover"
                />
                {isSafeUrl(trimmedDrive) && (
                  <a
                    href={trimmedDrive}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="absolute bottom-2 right-2 px-2.5 py-1 rounded-lg bg-white/95 hover:bg-white text-[#0d5c3f] border border-[#e6dfd0] text-[11px] font-semibold inline-flex items-center gap-1 shadow-sm"
                  >
                    Open <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            )}

            <input
              type="text"
              disabled={disabled}
              value={driveLink}
              onChange={(e) => {
                setDrivePreviewBroken(false);
                onDriveLinkChange(e.target.value);
              }}
              placeholder="https://drive.google.com/file/d/FILE_ID/view?usp=sharing"
              className="w-full px-3 py-2.5 rounded-xl border border-[#dfd7c5] bg-white text-xs font-mono text-stone-900 placeholder:text-stone-500 focus:outline-none focus:ring-2 focus:ring-[#0d5c3f]/30 focus:border-[#0d5c3f]"
            />

            {trimmedDrive !== '' && !driveThumbUrl && !isDriveUrl && (
              <p className="text-[11px] text-rose-700 leading-snug">
                That does not look like a Google Drive share link. Open the file in Drive, choose Share, copy the link, and paste it here.
              </p>
            )}
            {trimmedDrive !== '' && driveThumbUrl && !drivePreviewBroken && (
              <p className="text-[11px] text-[#0d5c3f] font-medium leading-snug">
                Drive photo linked — saved alongside any uploaded photo.
              </p>
            )}
            {trimmedDrive !== '' && driveThumbUrl && drivePreviewBroken && (
              <p className="text-[11px] text-amber-800 leading-snug">
                Drive link saved. Make sure the file is shared as “Anyone with the link” so its image preview loads.
              </p>
            )}
            {trimmedDrive !== '' && !driveThumbUrl && isDriveUrl && (
              <p className="text-[11px] text-[#0d5c3f] font-medium leading-snug">
                Google Drive link saved — will stay clickable on the product.
              </p>
            )}
          </div>

          <p className="text-[11px] text-stone-600 leading-snug">
            Paste a Google Drive share link to attach a Drive photo with this product.
          </p>
        </div>
      </div>
    </div>
  );
}

export function ImageUpload({
  value,
  onChange,
  cloudName,
  uploadPreset,
  label = 'Image',
  helperText,
  previewHeightClass = 'h-40',
  disabled = false
}: ImageUploadProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [previewBroken, setPreviewBroken] = useState(false);
  const [driveValue, setDriveValue] = useState('');

  const trimmedCloud = (cloudName || '').trim();
  const trimmedPreset = (uploadPreset || '').trim();
  const cloudinaryConfigured = Boolean(trimmedCloud && trimmedPreset);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    setUploadError(null);

    if (!file.type.startsWith('image/')) {
      setUploadError('Please select a valid image file (JPG, PNG, WebP, or SVG).');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setUploadError('Image is too large. Please choose a file under 10 MB.');
      return;
    }
    if (!cloudinaryConfigured) {
      setUploadError(CLOUDINARY_SETUP_HINT);
      return;
    }

    const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(trimmedCloud)}/image/upload`;
    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_preset', trimmedPreset);

    const xhr = new XMLHttpRequest();
    setUploading(true);
    setProgress(5);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        const pct = Math.min(99, Math.round((event.loaded / event.total) * 100));
        setProgress(pct);
      }
    };

    xhr.onload = () => {
      setUploading(false);
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const res = JSON.parse(xhr.responseText);
          const secureUrl = typeof res?.secure_url === 'string' ? res.secure_url.trim() : '';
          if (secureUrl && isSafeUrl(secureUrl)) {
            setProgress(100);
            setPreviewBroken(false);
            onChange(secureUrl);
          } else {
            setUploadError('Upload finished but Cloudinary did not return a valid image URL.');
          }
        } catch {
          setUploadError('Could not read upload response from Cloudinary.');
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
        setUploadError(message);
      }
    };

    xhr.onerror = () => {
      setUploading(false);
      setUploadError('Network error while uploading image to Cloudinary. Please try again.');
    };

    xhr.open('POST', endpoint, true);
    xhr.send(formData);
  };

  const hasValidPreview = Boolean(value.trim() && isSafeUrl(value.trim()) && !previewBroken);

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <label className="block text-xs font-semibold text-stone-700">{label}</label>
        {value.trim() && (
          <button
            type="button"
            disabled={disabled || uploading}
            onClick={() => {
              onChange('');
              setPreviewBroken(false);
              setUploadError(null);
            }}
            className="text-[11px] font-semibold text-rose-700 hover:text-rose-800 inline-flex items-center gap-1"
          >
            <X className="w-3 h-3" /> Remove
          </button>
        )}
      </div>

      {hasValidPreview && (
        <div className={`relative w-full ${previewHeightClass} rounded-2xl overflow-hidden border border-[#e5d39b]/80 bg-[#faf7f0]`}>
          <img
            src={value.trim()}
            alt={label}
            onError={() => setPreviewBroken(true)}
            className="w-full h-full object-cover"
          />
          {cloudinaryConfigured && !uploading && (
            <button
              type="button"
              disabled={disabled}
              onClick={() => fileInputRef.current?.click()}
              className="absolute bottom-2.5 right-2.5 px-3 py-1.5 rounded-xl bg-[#0d5c3f]/95 hover:bg-[#09442e] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Replace
            </button>
          )}
        </div>
      )}

      {cloudinaryConfigured ? (
        <div className="space-y-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            disabled={disabled || uploading}
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            disabled={disabled || uploading}
            onClick={() => fileInputRef.current?.click()}
            className="w-full px-4 py-3 rounded-xl border border-dashed border-[#0d5c3f]/35 bg-[#faf7f0] hover:bg-[#f2ecdd] text-[#0d5c3f] text-xs font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
          >
            <Upload className="w-4 h-4" />
            {uploading
              ? `Uploading image... ${progress}%`
              : value.trim()
              ? 'Upload Replacement Image'
              : 'Upload Image via Cloudinary'}
          </button>

          {uploading && (
            <div className="w-full h-2 rounded-full bg-stone-200 overflow-hidden">
              <div
                className="h-full bg-[#0d5c3f] transition-all duration-150"
                style={{ width: `${progress}%` }}
              />
            </div>
          )}
        </div>
      ) : (
        <div className="p-3.5 rounded-xl bg-[#faf7f0] border border-[#c9a227]/60 text-stone-800 text-xs leading-relaxed flex items-start gap-2.5">
          <ImageIcon className="w-4 h-4 text-[#c9a227] shrink-0 mt-0.5" />
          <p>{CLOUDINARY_SETUP_HINT}</p>
        </div>
      )}

      {uploadError && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-700" />
          <span>{uploadError}</span>
        </div>
      )}

      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-stone-700">Google Drive link</label>
        <div className="flex gap-2">
          <input
            type="text"
            value={driveValue}
            onChange={(e) => setDriveValue(e.target.value)}
            placeholder="https://drive.google.com/file/d/FILE_ID/view?usp=sharing"
            disabled={disabled}
            className="flex-1 min-w-0 rounded-xl border border-[#e6dfd0] bg-white px-3 py-2 text-sm text-stone-800 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#0d5c3f]/30"
          />
          <button
            type="button"
            disabled={disabled || !convertDriveLink(driveValue)}
            onClick={() => {
              const direct = convertDriveLink(driveValue);
              if (direct) {
                onChange(direct);
                setPreviewBroken(false);
              }
            }}
            className="shrink-0 rounded-xl bg-[#0d5c3f] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
          >
            Use Drive Link
          </button>
        </div>
        {driveValue.trim() !== '' && !convertDriveLink(driveValue) && (
          <p className="text-[11px] text-red-600">
            That does not look like a Google Drive share link. Open the file in Drive, choose Share, copy the link and paste it here.
          </p>
        )}
        {convertDriveLink(driveValue) && (
          <img
            src={convertDriveLink(driveValue) || ''}
            alt="Google Drive preview"
            className="h-24 w-full rounded-xl border border-[#e6dfd0] object-cover"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
            onLoad={(e) => {
              e.currentTarget.style.display = '';
            }}
          />
        )}
      </div>

      <div className="relative">
        <Link2 className="w-3.5 h-3.5 text-stone-600 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          disabled={disabled || uploading}
          value={value}
          onChange={(e) => {
            setPreviewBroken(false);
            setUploadError(null);
            onChange(e.target.value);
          }}
          placeholder="Direct image URL (https://...)"
          className="w-full pl-9 pr-3.5 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-xs font-mono text-stone-900 placeholder:text-stone-600 focus:outline-none focus:ring-2 focus:ring-[#0d5c3f]/30 focus:border-[#0d5c3f]"
        />
      </div>

      {helperText && <p className="text-[11px] text-stone-600">{helperText}</p>}
    </div>
  );
}
