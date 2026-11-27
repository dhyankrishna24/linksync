import React from 'react';
import {
  Battery,
  BatteryCharging,
  Wifi,
  Signal,
  Bell,
  Volume2,
  VolumeX,
  Vibrate,
  Flashlight,
  Radio,
  RefreshCw,
  Search
} from 'lucide-react';
import { DeviceInfo } from '../types';

interface TopBarProps {
  device: DeviceInfo | null;
  isConnected: boolean;
  isRinging: boolean;
  isTorchOn?: boolean;
  onToggleFindPhone: () => void;
  onSetRingMode: (mode: 'normal' | 'vibrate' | 'silent') => void;
  onToggleFlashlight: () => void;
  onRefresh: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  device,
  isConnected,
  isRinging,
  isTorchOn = false,
  onToggleFindPhone,
  onSetRingMode,
  onToggleFlashlight,
  onRefresh
}) => {
  return (
    <header className="h-16 bg-slate-900/80 backdrop-blur-md border-b border-slate-800 px-6 flex items-center justify-between shrink-0 select-none">
      {/* Device Info Badges */}
      <div className="flex items-center gap-4">
        {isConnected && device ? (
          <>
            {/* Battery Indicator */}
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700/60 text-xs">
              {device.isCharging ? (
                <BatteryCharging className="w-4 h-4 text-emerald-400 animate-pulse" />
              ) : (
                <Battery
                  className={`w-4 h-4 ${
                    device.batteryLevel <= 20
                      ? 'text-rose-400'
                      : device.batteryLevel <= 50
                      ? 'text-amber-400'
                      : 'text-emerald-400'
                  }`}
                />
              )}
              <span className="font-semibold text-slate-200">{device.batteryLevel}%</span>
              {device.isCharging && (
                <span className="text-[10px] text-emerald-400 uppercase font-bold tracking-wider">
                  {device.chargingType}
                </span>
              )}
            </div>

            {/* Wi-Fi Indicator */}
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700/60 text-xs text-slate-300">
              <Wifi className="w-3.5 h-3.5 text-indigo-400" />
              <span className="truncate max-w-[120px] font-medium">{device.wifiSsid}</span>
            </div>

            {/* Cellular Indicator */}
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700/60 text-xs text-slate-300">
              <Signal className="w-3.5 h-3.5 text-slate-400" />
              <span className="font-medium">{device.carrierName}</span>
              <span className="text-[10px] px-1 py-0.2 rounded bg-slate-700 text-slate-400">
                {device.networkType}
              </span>
            </div>
          </>
        ) : (
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Radio className="w-4 h-4 text-amber-500 animate-pulse" />
            <span>Waiting for phone connection on local Wi-Fi...</span>
          </div>
        )}
      </div>

      {/* Quick Action Controls */}
      <div className="flex items-center gap-2">
        {isConnected && (
          <>
            {/* Find My Phone Button */}
            <button
              onClick={onToggleFindPhone}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                isRinging
                  ? 'bg-rose-600 text-white animate-bounce shadow-lg shadow-rose-600/30'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
              }`}
              title="Ring phone at maximum volume"
            >
              <Bell className="w-3.5 h-3.5" />
              <span>{isRinging ? 'Stop Ringing' : 'Ring Phone'}</span>
            </button>

            {/* Ring Mode Cycle */}
            <div className="flex items-center bg-slate-800 rounded-lg p-0.5 border border-slate-700">
              <button
                onClick={() => onSetRingMode('normal')}
                className={`p-1.5 rounded-md transition-colors ${
                  device?.ringerMode === 'normal'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
                title="Normal Sound"
              >
                <Volume2 className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => onSetRingMode('vibrate')}
                className={`p-1.5 rounded-md transition-colors ${
                  device?.ringerMode === 'vibrate'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
                title="Vibrate"
              >
                <Vibrate className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => onSetRingMode('silent')}
                className={`p-1.5 rounded-md transition-colors ${
                  device?.ringerMode === 'silent'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
                title="Silent"
              >
                <VolumeX className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Flashlight toggle */}
            <button
              onClick={onToggleFlashlight}
              className={`p-2 rounded-lg border transition-colors ${
                isTorchOn
                  ? 'bg-amber-500 text-slate-950 border-amber-400 font-bold shadow-md shadow-amber-500/20'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border-slate-700'
              }`}
              title={isTorchOn ? 'Turn Flashlight Off' : 'Turn Flashlight On'}
            >
              <Flashlight className="w-3.5 h-3.5" />
            </button>
          </>
        )}

        {/* Refresh button */}
        <button
          onClick={onRefresh}
          className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 transition-colors"
          title="Refresh connection"
        >
          <RefreshCw className="w-3.5 h-3.5" />
        </button>
      </div>
    </header>
  );
};
