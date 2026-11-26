import React, { useRef, useEffect, useState } from 'react';
import {
  Smartphone,
  ChevronLeft,
  Circle,
  Square,
  Play,
  Pause,
  Maximize2,
  Sliders,
  Bell
} from 'lucide-react';
import { api } from '../services/api';

interface ScreenMirrorViewProps {
  isConnected: boolean;
}

export const ScreenMirrorView: React.FC<ScreenMirrorViewProps> = ({ isConnected }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [fps, setFps] = useState(0);
  const [frameCount, setFrameCount] = useState(0);
  const [isStreaming, setIsStreaming] = useState(true);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    let lastTime = performance.now();
    let currentFrames = 0;

    const unsubscribe = api.on('SCREEN_FRAME', (data: any) => {
      if (!isStreaming) return;
      const base64Data = data.frame;
      if (!base64Data) return;

      const img = new Image();
      img.onload = () => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        if (canvas.width !== img.width || canvas.height !== img.height) {
          canvas.width = img.width;
          canvas.height = img.height;
        }
        ctx.drawImage(img, 0, 0);

        currentFrames++;
        const now = performance.now();
        if (now - lastTime >= 1000) {
          setFps(Math.round((currentFrames * 1000) / (now - lastTime)));
          currentFrames = 0;
          lastTime = now;
        }
      };
      img.src = `data:image/jpeg;base64,${base64Data}`;
    });

    return () => {
      unsubscribe();
    };
  }, [isStreaming]);

  // Handle canvas mouse clicks/swipes -> forward touch to phone!
  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    touchStartRef.current = { x, y };
  };

  const handleMouseUp = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || !touchStartRef.current) return;
    const rect = canvas.getBoundingClientRect();
    const endX = (e.clientX - rect.left) / rect.width;
    const endY = (e.clientY - rect.top) / rect.height;

    const dist = Math.hypot(endX - touchStartRef.current.x, endY - touchStartRef.current.y);
    if (dist < 0.03) {
      // Tap
      api.sendTouchEvent('tap', touchStartRef.current.x, touchStartRef.current.y);
    } else {
      // Swipe
      api.sendTouchEvent('swipe', touchStartRef.current.x, touchStartRef.current.y, endX, endY);
    }
    touchStartRef.current = null;
  };

  const sendNavAction = (action: string) => {
    api.sendTouchEvent(action);
  };

  return (
    <div className="h-full flex flex-col p-6 items-center justify-between bg-slate-950 overflow-hidden select-none">
      {/* Top Controls Bar */}
      <div className="w-full max-w-xl flex items-center justify-between bg-slate-900 border border-slate-800 px-4 py-2.5 rounded-2xl shadow-sm shrink-0">
        <div className="flex items-center gap-2">
          <Smartphone className="w-4 h-4 text-indigo-400" />
          <span className="text-xs font-bold text-white">Live Screen Mirror</span>
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 font-semibold">
            {fps} FPS
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsStreaming(!isStreaming)}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors"
            title={isStreaming ? 'Pause Stream' : 'Resume Stream'}
          >
            {isStreaming ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          </button>
          <button
            onClick={() => sendNavAction('notifications')}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors"
            title="Open Notification Shade"
          >
            <Bell className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Screen Frame Phone Canvas Container */}
      <div className="my-auto relative max-h-[72vh] aspect-[9/19.5] rounded-[36px] p-3 bg-slate-900 border-4 border-slate-800 shadow-2xl flex flex-col items-center justify-center">
        {/* Phone Speaker Notch */}
        <div className="w-20 h-4 bg-slate-950 rounded-full mb-2 shrink-0 border border-slate-800 flex items-center justify-center">
          <div className="w-8 h-1 rounded-full bg-slate-800" />
        </div>

        {/* Video Canvas */}
        <div className="relative w-full flex-1 rounded-[24px] overflow-hidden bg-slate-950 flex items-center justify-center">
          <canvas
            ref={canvasRef}
            onMouseDown={handleMouseDown}
            onMouseUp={handleMouseUp}
            className="w-full h-full object-contain cursor-pointer"
          />

          {!isConnected && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-slate-950 text-slate-400">
              <Smartphone className="w-10 h-10 text-slate-600 mb-2 animate-pulse" />
              <p className="text-xs">Connect phone on local Wi-Fi to start screen mirroring</p>
            </div>
          )}
        </div>
      </div>

      {/* Android Virtual Navigation Bar */}
      <div className="w-full max-w-xs flex items-center justify-around bg-slate-900/90 border border-slate-800 py-2.5 rounded-2xl shadow-md shrink-0">
        <button
          onClick={() => sendNavAction('back')}
          className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 active:scale-95 transition-all"
          title="Back"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <button
          onClick={() => sendNavAction('home')}
          className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 active:scale-95 transition-all"
          title="Home"
        >
          <Circle className="w-4 h-4" />
        </button>
        <button
          onClick={() => sendNavAction('recents')}
          className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 active:scale-95 transition-all"
          title="Recent Apps"
        >
          <Square className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
