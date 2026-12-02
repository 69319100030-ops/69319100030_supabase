import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Database,
  Download,
  Loader2,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import sqlSchemaText from '../../supabase_schema.sql?raw';
import { SUPABASE_PROJECT_URL } from '../lib/supabaseClient';
import { DatabaseHealth } from '../types/service';

interface DatabaseSetupPanelProps {
  health: DatabaseHealth;
  checking: boolean;
  seeding: boolean;
  onRecheck: () => Promise<void>;
  onSeedSampleData: () => Promise<{ success: boolean; message: string }>;
}

export const DatabaseSetupPanel: React.FC<DatabaseSetupPanelProps> = ({
  health,
  checking,
  seeding,
  onRecheck,
  onSeedSampleData,
}) => {
  const [copied, setCopied] = useState(false);
  const [seedFeedback, setSeedFeedback] = useState<{
    success: boolean;
    message: string;
  } | null>(null);

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(sqlSchemaText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownloadSql = () => {
    const blob = new Blob([sqlSchemaText], { type: 'text/sql;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'supabase_schema.sql';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSeed = async () => {
    setSeedFeedback(null);
    const res = await onSeedSampleData();
    setSeedFeedback(res);
  };

  return (
    <div className="space-y-6">
      {/* Connection Status & Actions */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Database className="w-5 h-5 text-blue-600" />
              <h2 className="text-base font-semibold text-slate-900">
                การเชื่อมต่อ Supabase & โครงสร้างฐานข้อมูล (SQL)
              </h2>
            </div>
            <p className="text-xs text-slate-500 font-mono">
              Endpoint (config.js): {SUPABASE_PROJECT_URL}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={checking}
              onClick={onRecheck}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap"
            >
              {checking ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" />
              )}
              ตรวจสอบการเชื่อมต่อ
            </button>

            <button
              type="button"
              disabled={seeding}
              onClick={handleSeed}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap"
            >
              {seeding ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              เพิ่มข้อมูลตัวอย่างลง Supabase
            </button>
          </div>
        </div>

        <div
          className={`p-3.5 rounded-lg border text-xs flex items-start gap-2.5 ${
            health.tablesReady
              ? 'bg-emerald-50/70 border-emerald-200 text-emerald-800'
              : 'bg-amber-50/80 border-amber-200 text-amber-800'
          }`}
        >
          {health.tablesReady ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
          )}
          <div className="space-y-1">
            <div className="font-medium">{health.message}</div>
            <div className="text-slate-600">
              ตารางในระบบ: <code className="font-mono">ticket_status</code>,{' '}
              <code className="font-mono">technicians</code>,{' '}
              <code className="font-mono">tickets</code>,{' '}
              <code className="font-mono">notification_logs</code> · Storage Bucket:{' '}
              <code className="font-mono">repair-attachments</code>
            </div>
          </div>
        </div>

        {seedFeedback && (
          <div
            className={`p-3 rounded-lg border text-xs ${
              seedFeedback.success
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-red-50 border-red-200 text-red-700'
            }`}
          >
            {seedFeedback.message}
          </div>
        )}
      </div>

      {/* Single-Shot SQL Viewer */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              สคริปต์ SQL ทีเดียวจบ (รันใน Supabase SQL Editor)
            </h3>
            <p className="text-xs text-slate-500">
              สร้าง 4 ตาราง + Enable RLS + Policy 4 ตัวต่อตาราง (USING true) + Storage Bucket
              & Policies (Public Read + Authenticated Upload) + ข้อมูลตัวอย่าง
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopySql}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  คัดลอกแล้ว
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  คัดลอก SQL ทั้งหมด
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleDownloadSql}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              ดาวน์โหลด .sql
            </button>
          </div>
        </div>

        <pre className="p-4 bg-slate-900 text-slate-100 text-xs font-mono overflow-x-auto max-h-[520px] leading-relaxed">
          {sqlSchemaText}
        </pre>
      </div>
    </div>
  );
};
