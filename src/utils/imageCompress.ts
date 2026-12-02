import { fieldServiceDb, STORAGE_BUCKET_NAME } from '../lib/supabaseClient';
import { CompressedImageResult } from '../types/service';

const MAX_DIMENSION = 760;
const TARGET_MAX_BYTES = 75 * 1024; // ~75 KB target for extreme storage savings

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('ไม่สามารถอ่านไฟล์รูปภาพได้ กรุณาตรวจสอบไฟล์อีกครั้ง'));
    };
    img.src = objectUrl;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('การบีบอัดไฟล์รูปภาพล้มเหลว'));
          return;
        }
        resolve(blob);
      },
      mimeType,
      quality
    );
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('ไม่สามารถแปลงข้อมูลภาพได้'));
      }
    };
    reader.onerror = () => reject(new Error('ไม่สามารถแปลงข้อมูลภาพได้'));
    reader.readAsDataURL(blob);
  });
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export async function compressAndUploadImage(
  file: File,
  folderPrefix = 'tickets'
): Promise<CompressedImageResult> {
  if (!file.type.startsWith('image/')) {
    throw new Error('รองรับเฉพาะไฟล์รูปภาพเท่านั้น (JPG, PNG, WebP)');
  }

  const img = await loadImageFromFile(file);
  let targetWidth = img.naturalWidth || img.width;
  let targetHeight = img.naturalHeight || img.height;

  if (targetWidth > MAX_DIMENSION || targetHeight > MAX_DIMENSION) {
    if (targetWidth >= targetHeight) {
      targetHeight = Math.round((targetHeight / targetWidth) * MAX_DIMENSION);
      targetWidth = MAX_DIMENSION;
    } else {
      targetWidth = Math.round((targetWidth / targetHeight) * MAX_DIMENSION);
      targetHeight = MAX_DIMENSION;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('เบราว์เซอร์ไม่รองรับการบีบอัดภาพ Canvas');
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  // Use WebP when supported, fallback to JPEG
  let mimeType = 'image/webp';
  let compressedBlob = await canvasToBlob(canvas, mimeType, 0.66);
  if (compressedBlob.type !== 'image/webp') {
    mimeType = 'image/jpeg';
    compressedBlob = await canvasToBlob(canvas, mimeType, 0.66);
  }

  // Iteratively squeeze quality if still larger than target max bytes
  const qualitySteps = [0.54, 0.42, 0.32];
  for (const q of qualitySteps) {
    if (compressedBlob.size <= TARGET_MAX_BYTES) break;
    compressedBlob = await canvasToBlob(canvas, mimeType, q);
  }

  // If still oversized, scale down 75% once more
  if (compressedBlob.size > TARGET_MAX_BYTES * 1.4) {
    const smallerCanvas = document.createElement('canvas');
    smallerCanvas.width = Math.max(320, Math.round(targetWidth * 0.7));
    smallerCanvas.height = Math.max(240, Math.round(targetHeight * 0.7));
    const sCtx = smallerCanvas.getContext('2d');
    if (sCtx) {
      sCtx.drawImage(canvas, 0, 0, smallerCanvas.width, smallerCanvas.height);
      compressedBlob = await canvasToBlob(smallerCanvas, mimeType, 0.45);
      targetWidth = smallerCanvas.width;
      targetHeight = smallerCanvas.height;
    }
  }

  const ext = mimeType === 'image/webp' ? 'webp' : 'jpg';
  const cleanBase = file.name.replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 24) || 'photo';
  const fileName = `${folderPrefix}/${Date.now()}_${cleanBase}.${ext}`;
  const dataUrl = await blobToDataUrl(compressedBlob);

  const originalBytes = file.size;
  const compressedBytes = compressedBlob.size;
  const savingsPercent = Math.max(
    0,
    Math.round(((originalBytes - compressedBytes) / Math.max(1, originalBytes)) * 1000) / 10
  );

  // Attempt upload to Supabase Storage Bucket
  let uploadedUrl = dataUrl;
  let storageSource: 'supabase_storage' | 'compressed_inline' = 'compressed_inline';

  try {
    const { data, error } = await fieldServiceDb.storage
      .from(STORAGE_BUCKET_NAME)
      .upload(fileName, compressedBlob, {
        contentType: mimeType,
        cacheControl: '31536000',
        upsert: true,
      });

    if (!error && data?.path) {
      const { data: publicUrlData } = fieldServiceDb.storage
        .from(STORAGE_BUCKET_NAME)
        .getPublicUrl(data.path);
      if (publicUrlData?.publicUrl) {
        uploadedUrl = publicUrlData.publicUrl;
        storageSource = 'supabase_storage';
      }
    }
  } catch {
    // Fallback cleanly to compressed inline dataUrl so workflow never breaks
  }

  return {
    blob: compressedBlob,
    dataUrl,
    fileName,
    originalBytes,
    compressedBytes,
    savingsPercent,
    width: targetWidth,
    height: targetHeight,
    uploadedUrl,
    storageSource,
  };
}
