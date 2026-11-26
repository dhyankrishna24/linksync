import React, { useState } from 'react';
import {
  FolderSync,
  UploadCloud,
  File,
  CheckCircle2,
  FolderOpen,
  ArrowUpRight,
  ArrowDownLeft
} from 'lucide-react';
import { FileTransferItem } from '../types';
import { api } from '../services/api';

interface FilesViewProps {
  onOpenFolder: (path?: string) => void;
}

export const FilesView: React.FC<FilesViewProps> = ({ onOpenFolder }) => {
  const [transfers, setTransfers] = useState<FileTransferItem[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);

  const handleFileUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const transferId = Date.now().toString() + i;

      const newTransfer: FileTransferItem = {
        id: transferId,
        name: file.name,
        size: file.size,
        progress: 0,
        speed: 'Uploading...',
        status: 'transferring',
        direction: 'upload',
        timestamp: Date.now()
      };

      setTransfers((prev) => [newTransfer, ...prev]);

      try {
        await api.uploadFile(file, (percent) => {
          setUploadProgress(percent);
          setTransfers((prev) =>
            prev.map((t) => (t.id === transferId ? { ...t, progress: percent } : t))
          );
        });

        setTransfers((prev) =>
          prev.map((t) =>
            t.id === transferId ? { ...t, status: 'completed', progress: 100 } : t
          )
        );
      } catch (e) {
        setTransfers((prev) =>
          prev.map((t) => (t.id === transferId ? { ...t, status: 'failed' } : t))
        );
      } finally {
        setUploadProgress(null);
      }
    }
  };

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <div className="p-8 max-w-5xl mx-auto h-full flex flex-col space-y-6 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between shrink-0">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
            <FolderSync className="w-6 h-6 text-indigo-400" /> Wireless File Transfer
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Send files, APKs, photos, or documents instantly to your phone via local Wi-Fi.
          </p>
        </div>

        <button
          onClick={() => onOpenFolder()}
          className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-800 text-xs font-semibold flex items-center gap-2 transition-colors"
        >
          <FolderOpen className="w-4 h-4 text-amber-400" /> Open LinkSync Downloads
        </button>
      </div>

      {/* Drag & Drop Upload Zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          handleFileUpload(e.dataTransfer.files);
        }}
        className={`p-10 rounded-3xl border-2 border-dashed transition-all flex flex-col items-center justify-center gap-3 cursor-pointer ${
          isDragging
            ? 'border-indigo-500 bg-indigo-500/10'
            : 'border-slate-800 hover:border-slate-700 bg-slate-900/60'
        }`}
        onClick={() => {
          const input = document.createElement('input');
          input.type = 'file';
          input.multiple = true;
          input.onchange = (e) => {
            const target = e.target as HTMLInputElement;
            handleFileUpload(target.files);
          };
          input.click();
        }}
      >
        <div className="w-14 h-14 rounded-2xl bg-indigo-500/20 text-indigo-400 flex items-center justify-center">
          <UploadCloud className="w-7 h-7" />
        </div>
        <div className="text-center">
          <h3 className="text-sm font-semibold text-white">
            Drag & drop files here, or <span className="text-indigo-400 underline">browse</span>
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            Transfers at maximum local Wi-Fi speed directly into Phone's Downloads folder.
          </p>
        </div>
      </div>

      {/* Transfer History List */}
      <div className="flex-1 flex flex-col min-h-0">
        <h3 className="text-sm font-bold text-white mb-3">Transfer Activity</h3>
        <div className="flex-1 overflow-y-auto space-y-2 pr-2">
          {transfers.map((item) => (
            <div
              key={item.id}
              className="p-3.5 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-between"
            >
              <div className="flex items-center gap-3">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                    item.direction === 'upload'
                      ? 'bg-indigo-500/20 text-indigo-400'
                      : 'bg-emerald-500/20 text-emerald-400'
                  }`}
                >
                  {item.direction === 'upload' ? (
                    <ArrowUpRight className="w-4 h-4" />
                  ) : (
                    <ArrowDownLeft className="w-4 h-4" />
                  )}
                </div>
                <div>
                  <h4 className="text-xs font-semibold text-slate-200">{item.name}</h4>
                  <p className="text-[11px] text-slate-400">
                    {formatBytes(item.size)} •{' '}
                    {new Date(item.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                {item.status === 'transferring' ? (
                  <div className="flex items-center gap-2">
                    <div className="w-24 bg-slate-800 h-2 rounded-full overflow-hidden">
                      <div
                        className="bg-indigo-500 h-full rounded-full transition-all"
                        style={{ width: `${item.progress}%` }}
                      />
                    </div>
                    <span className="text-xs text-indigo-400 font-semibold">{item.progress}%</span>
                  </div>
                ) : item.status === 'completed' ? (
                  <span className="text-xs text-emerald-400 font-semibold flex items-center gap-1">
                    <CheckCircle2 className="w-4 h-4" /> Sent
                  </span>
                ) : (
                  <span className="text-xs text-rose-400 font-semibold">Failed</span>
                )}
              </div>
            </div>
          ))}

          {transfers.length === 0 && (
            <div className="h-40 flex flex-col items-center justify-center text-slate-500 text-xs">
              No files transferred yet
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
