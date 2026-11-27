import React, { useState, useEffect } from 'react';
import {
  Smartphone,
  QrCode,
  Wifi,
  Search,
  CheckCircle2,
  X,
  ArrowRight,
  RefreshCw
} from 'lucide-react';
import QRCode from 'qrcode';
import { DeviceInfo } from '../types';

interface PairingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConnect: (ip: string, httpPort?: number, wsPort?: number) => void;
}

export const PairingModal: React.FC<PairingModalProps> = ({
  isOpen,
  onClose,
  onConnect
}) => {
  const [activeTab, setActiveTab] = useState<'scan' | 'manual' | 'qr'>('scan');
  const [targetIp, setTargetIp] = useState('192.168.1.33');
  const [httpPort, setHttpPort] = useState('8080');
  const [wsPort, setWsPort] = useState('8088');
  const [discoveredDevices, setDiscoveredDevices] = useState<DeviceInfo[]>([]);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  useEffect(() => {
    if (isOpen) {
      // Scan for devices via UDP
      if ((window as any).linksync?.discoverDevices) {
        (window as any).linksync.discoverDevices();
        const cleanup = (window as any).linksync.onDeviceDiscovered((dev: DeviceInfo) => {
          setDiscoveredDevices((prev) => {
            if (!prev.find((d) => d.ip === dev.ip)) {
              return [...prev, dev];
            }
            return prev;
          });
        });
        return cleanup;
      }

      // Generate local QR code
      const qrPayload = JSON.stringify({
        app: 'LinkSync',
        client: 'desktop',
        timestamp: Date.now()
      });
      QRCode.toDataURL(qrPayload, { width: 220, margin: 2 }).then(setQrDataUrl);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleManualConnect = () => {
    if (targetIp.trim()) {
      onConnect(targetIp.trim(), parseInt(httpPort) || 8080, parseInt(wsPort) || 8088);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-6 select-none animate-in fade-in duration-150">
      <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-2xl flex flex-col">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Smartphone className="w-5 h-5 text-indigo-400" />
            <h3 className="text-base font-bold text-white">Pair Your Phone</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-800 bg-slate-950/40 p-1">
          <button
            onClick={() => setActiveTab('scan')}
            className={`flex-1 py-2 text-xs font-semibold rounded-xl transition-all ${
              activeTab === 'scan' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
            }`}
          >
            Auto Discovery (Wi-Fi)
          </button>
          <button
            onClick={() => setActiveTab('manual')}
            className={`flex-1 py-2 text-xs font-semibold rounded-xl transition-all ${
              activeTab === 'manual' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
            }`}
          >
            Direct IP & Port
          </button>
          <button
            onClick={() => setActiveTab('qr')}
            className={`flex-1 py-2 text-xs font-semibold rounded-xl transition-all ${
              activeTab === 'qr' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
            }`}
          >
            QR Code
          </button>
        </div>

        {/* Tab Content */}
        <div className="p-6">
          {activeTab === 'scan' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400 flex items-center gap-1.5">
                  <Wifi className="w-3.5 h-3.5 text-indigo-400 animate-pulse" /> Scanning your local network...
                </span>
                <button
                  onClick={() => (window as any).linksync?.discoverDevices?.()}
                  className="text-xs text-indigo-400 hover:text-indigo-300 font-semibold flex items-center gap-1"
                >
                  <RefreshCw className="w-3 h-3" /> Scan Again
                </button>
              </div>

              {/* Discovered Devices List */}
              <div className="space-y-2 max-h-56 overflow-y-auto">
                {discoveredDevices.map((dev) => (
                  <div
                    key={dev.ip}
                    className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 hover:border-indigo-500/50 flex items-center justify-between transition-all"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-indigo-500/20 text-indigo-400 flex items-center justify-center font-bold text-xs">
                        <Smartphone className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="text-xs font-semibold text-white">{dev.name}</h4>
                        <p className="text-[11px] text-slate-400">
                          {dev.ip}:{dev.httpPort || 8080} • Android {dev.androidVersion}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        onConnect(dev.ip, dev.httpPort, dev.wsPort);
                        onClose();
                      }}
                      className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1 transition-colors"
                    >
                      Connect <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                ))}

                {discoveredDevices.length === 0 && (
                  <div className="py-8 text-center text-xs text-slate-500">
                    No phone detected yet. Ensure LinkSync app is opened on your Android phone connected to the same Wi-Fi.
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'manual' && (
            <div className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                  Phone Local IP Address:
                </label>
                <input
                  type="text"
                  placeholder="e.g. 192.168.1.100"
                  value={targetIp}
                  onChange={(e) => setTargetIp(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                    HTTP Port:
                  </label>
                  <input
                    type="text"
                    value={httpPort}
                    onChange={(e) => setHttpPort(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                    WebSocket Port:
                  </label>
                  <input
                    type="text"
                    value={wsPort}
                    onChange={(e) => setWsPort(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <button
                onClick={handleManualConnect}
                className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2 transition-colors mt-2"
              >
                Connect to Phone
              </button>
            </div>
          )}

          {activeTab === 'qr' && (
            <div className="flex flex-col items-center justify-center py-4 text-center">
              {qrDataUrl && (
                <div className="p-3 bg-white rounded-2xl shadow-lg mb-3">
                  <img src={qrDataUrl} alt="Pairing QR Code" className="w-48 h-48" />
                </div>
              )}
              <p className="text-xs text-slate-300 font-medium">Scan with LinkSync camera on phone</p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Automatically pairs and exchanges encryption keys
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
