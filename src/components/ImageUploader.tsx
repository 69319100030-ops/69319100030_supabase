import React, { useRef, useState } from 'react';
import { ImagePlus, Loader2, Trash2, CheckCircle2, AlertCircle } from 'lucide-react';
import { compressAndUploadImage, formatBytes } from '../utils/imageCompress';
import { CompressedImageResult } from '../types/service';
import { SafeImage } from './SafeImage';

interface ImageUploaderProps {
  label: string;
  value: string;
  onChange: (url: string) => void;
  folderPrefix?: string;
}

export const ImageUploader: React.FC<ImageUploaderProps> = ({
  label,
  value,
  onChange,
  folderPrefix = 'tickets',
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [compressing, setCompressing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [stats, setStats] = useState<CompressedImageResult | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setCompressing(true);
    setErrorMsg(null);
    try {
      const result = await compressAndUploadImage(file, folderPrefix);
      setStats(result);
      onChange(result.uploadedUrl);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถอัปโหลดรูปภาพได้');
    } finally {
      setCompressing(false);
      if (inputRef.current) {
        inputRef.current.value = '';
      }
    }
  };

  const handleRemove = () => {
    onChange('');
    setStats(null);
    setErrorMsg(null);
    if (inputRef.current) {
      inputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label className="block text-sm font-medium text-slate-700">{label}</label>
        {value && (
          <button
            type="button"
            onClick={handleRemove}
            className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:text-red-700 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            ลบรูปภาพ
          </button>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleFileChange}
        className="hidden"
      />

      {!value ? (
        <button
          type="button"
          disabled={compressing}
          onClick={() => inputRef.current?.click()}
          className="w-full flex flex-col items-center justify-center gap-2 py-5 px-4 border border-dashed border-slate-300 rounded-lg bg-slate-50 hover:bg-slate-100/80 hover:border-blue-400 transition-colors text-slate-600 cursor-pointer disabled:opacity-60"
        >
          {compressing ? (
            <>
              <Loader2 className="w-6 h-6 text-blue-600 animate-spin" />
              <span className="text-sm font-medium text-blue-700">
                กำลังบีบอัดขนาดภาพและอัปโหลด...
              </span>
            </>
          ) : (
            <>
              <ImagePlus className="w-6 h-6 text-slate-400" />
              <span className="text-sm font-medium text-slate-700">
                คลิกเพื่อเลือกไฟล์ภาพ (JPG, PNG, WebP)
              </span>
              <span className="text-xs text-slate-500">
                บีบอัดอัตโนมัติขนาดเล็กที่สุดก่อนบันทึกเพื่อประหยัดพื้นที่
              </span>
            </>
          )}
        </button>
      ) : (
        <div className="border border-slate-200 rounded-lg p-2.5 bg-white space-y-2">
          <SafeImage
            src={value}
            alt={label}
            className="w-full h-40 object-cover rounded-md"
            fallbackText="ไม่สามารถโหลดรูปภาพที่อัปโหลดได้"
          />
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            {stats ? (
              <div className="flex items-center gap-1.5 text-emerald-700">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span className="tabular-nums">
                  {formatBytes(stats.originalBytes)} → {formatBytes(stats.compressedBytes)} (ประหยัด{' '}
                  {stats.savingsPercent}%)
                </span>
              </div>
            ) : (
              <span className="text-slate-500">อัปโหลดไฟล์ภาพเรียบร้อย</span>
            )}
            <button
              type="button"
              disabled={compressing}
              onClick={() => inputRef.current?.click()}
              className="text-blue-600 hover:text-blue-700 font-medium whitespace-nowrap"
            >
              {compressing ? 'กำลังบีบอัด...' : 'เปลี่ยนรูปภาพ'}
            </button>
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="flex items-center gap-1.5 text-xs text-red-600 bg-red-50 border border-red-200 rounded-md px-2.5 py-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}
    </div>
  );
};
