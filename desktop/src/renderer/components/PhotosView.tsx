import React, { useState } from 'react';
import {
  Image as ImageIcon,
  Download,
  Trash2,
  Copy,
  ExternalLink,
  X,
  RefreshCw,
  Eye
} from 'lucide-react';
import { PhotoItem } from '../types';

interface PhotosViewProps {
  photos: PhotoItem[];
  onRefresh: () => void;
  onDeletePhoto: (id: string) => void;
}

export const PhotosView: React.FC<PhotosViewProps> = ({
  photos,
  onRefresh,
  onDeletePhoto
}) => {
  const [selectedPhoto, setSelectedPhoto] = useState<PhotoItem | null>(null);

  const handleDownload = (photo: PhotoItem) => {
    const a = document.createElement('a');
    a.href = photo.fullUrl;
    a.download = photo.displayName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleCopyLink = (photo: PhotoItem) => {
    navigator.clipboard.writeText(photo.fullUrl);
  };

  return (
    <div className="p-8 max-w-7xl mx-auto h-full flex flex-col space-y-6 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between shrink-0">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
            <ImageIcon className="w-6 h-6 text-indigo-400" /> Phone Photos & Gallery
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Browse, download, or copy photos directly from your phone's camera roll.
          </p>
        </div>
        <button
          onClick={onRefresh}
          className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-800 flex items-center gap-2 text-xs font-semibold transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh Gallery
        </button>
      </div>

      {/* Grid of Photos */}
      <div className="flex-1 overflow-y-auto pr-2">
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
          {photos.map((photo) => (
            <div
              key={photo.id}
              onClick={() => setSelectedPhoto(photo)}
              className="group relative aspect-square rounded-2xl overflow-hidden bg-slate-900 border border-slate-800 hover:border-indigo-500/50 cursor-pointer transition-all hover:scale-[1.02] shadow-sm"
            >
              <img
                src={photo.thumbnailUrl}
                alt={photo.displayName}
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                loading="lazy"
                onError={(e) => {
                  const target = e.currentTarget;
                  const proxySrc = `/proxy?url=${encodeURIComponent(photo.thumbnailUrl)}`;
                  if (!target.src.includes('/proxy?')) {
                    target.src = proxySrc;
                  }
                }}
              />

              {/* Hover Overlay with Quick Actions */}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-between p-2.5">
                <div className="flex justify-end gap-1">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDownload(photo);
                    }}
                    className="p-1.5 rounded-lg bg-slate-900/90 text-white hover:bg-indigo-600 transition-colors shadow-md"
                    title="Download to PC"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="text-[11px] text-white font-medium truncate drop-shadow-md">
                  {photo.displayName}
                </div>
              </div>
            </div>
          ))}

          {photos.length === 0 && (
            <div className="col-span-full h-72 flex flex-col items-center justify-center text-slate-500 text-xs">
              <ImageIcon className="w-8 h-8 text-slate-600 mb-2" />
              <span>No photos found on connected phone</span>
            </div>
          )}
        </div>
      </div>

      {/* Fullscreen Lightbox Modal */}
      {selectedPhoto && (
        <div
          onClick={() => setSelectedPhoto(null)}
          className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-6 animate-in fade-in duration-200"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-4xl max-h-[90vh] bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden flex flex-col shadow-2xl"
          >
            {/* Modal Top Bar */}
            <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-white">{selectedPhoto.displayName}</h3>
                <p className="text-[11px] text-slate-400">
                  {selectedPhoto.width} × {selectedPhoto.height} •{' '}
                  {(selectedPhoto.sizeBytes / (1024 * 1024)).toFixed(2)} MB
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleDownload(selectedPhoto)}
                  className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" /> Save to PC
                </button>
                <button
                  onClick={() => {
                    if (confirm('Delete this photo from your phone?')) {
                      onDeletePhoto(selectedPhoto.id);
                      setSelectedPhoto(null);
                    }
                  }}
                  className="p-2 rounded-xl bg-slate-800 hover:bg-rose-600 text-slate-300 hover:text-white transition-colors"
                  title="Delete from phone"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setSelectedPhoto(null)}
                  className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Modal Photo Viewer */}
            <div className="flex-1 overflow-auto flex items-center justify-center p-4 bg-slate-950">
              <img
                src={selectedPhoto.fullUrl}
                alt={selectedPhoto.displayName}
                className="max-h-[70vh] max-w-full rounded-xl object-contain shadow-lg"
                onError={(e) => {
                  const target = e.currentTarget;
                  const proxySrc = `/proxy?url=${encodeURIComponent(selectedPhoto.fullUrl)}`;
                  if (!target.src.includes('/proxy?')) {
                    target.src = proxySrc;
                  }
                }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
