import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, Share2, X } from 'lucide-react';
import { copyCanvasPng, downloadCanvasPng, renderShareCardToCanvas, type ShareCardPayload } from '../lib/shareCard.ts';
import type { UiLang } from '../types.ts';

interface ShareCardModalProps {
  data: ShareCardPayload;
  uiLang: UiLang;
  onClose: () => void;
}

export const ShareCardModal: React.FC<ShareCardModalProps> = ({ data, uiLang, onClose }) => {
  const bn = uiLang === 'bn';
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [name, setName] = useState(data.recipientName || (bn ? 'লিপিটাইপ শিক্ষার্থী' : 'LipiType Typist'));
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!canvasRef.current) return;
    renderShareCardToCanvas(canvasRef.current, { ...data, recipientName: name });
  }, [data, name]);

  const handleDownload = () => {
    if (!canvasRef.current) return;
    downloadCanvasPng(canvasRef.current, `lipitype-${data.mode}-${data.wpm}wpm.png`);
  };

  const handleCopy = async () => {
    if (!canvasRef.current) return;
    const ok = await copyCanvasPng(canvasRef.current);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleNativeShare = async () => {
    if (!canvasRef.current || !navigator.share) return;
    canvasRef.current.toBlob(async (blob) => {
      if (!blob) return;
      try {
        const file = new File([blob], `lipitype-${data.wpm}wpm.png`, { type: 'image/png' });
        await navigator.share({
          title: 'LipiType Studio Score',
          text: `${data.wpm} WPM · ${data.accuracy}% accuracy on LipiType Studio!`,
          files: [file],
        });
      } catch {
        // User cancelled share
      }
    }, 'image/png');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm p-4 sm:p-6 flex items-center justify-center overflow-y-auto animate-pop-in"
      role="dialog"
      aria-modal="true"
      aria-label={bn ? 'স্কোর কার্ড শেয়ার করুন' : 'Share Score Card'}
    >
      <div className="w-full max-w-[780px] bg-surface border border-hairline rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-ink">
              {bn ? 'সোশ্যাল মিডিয়া স্কোর কার্ড' : 'Shareable Score Card'}
            </h2>
            <p className="text-xs text-ink-muted">
              {bn ? 'Facebook, WhatsApp বা LinkedIn-এ সরাসরি শেয়ার বা ডাউনলোড করুন (1200×630 PNG)।' : 'High-res 1200×630 PNG ready for Facebook, WhatsApp, or LinkedIn.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={bn ? 'বন্ধ করুন' : 'Close'}
            className="w-9 h-9 rounded-lg border border-hairline-strong flex items-center justify-center text-ink-muted hover:text-ink hover:bg-surface-raised transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label htmlFor="share-card-name" className="text-xs text-ink-muted whitespace-nowrap">
            {bn ? 'কার্ডে নাম:' : 'Display name:'}
          </label>
          <input
            id="share-card-name"
            type="text"
            value={name}
            maxLength={32}
            onChange={(e) => setName(e.target.value)}
            className="flex-1 min-w-[180px] max-w-[280px] bg-canvas border border-hairline-strong focus:border-accent rounded-lg px-3 py-1.5 text-sm text-ink outline-none"
          />
        </div>

        <div className="rounded-xl overflow-hidden border border-hairline bg-canvas">
          <canvas ref={canvasRef} className="w-full h-auto block" />
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
          {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
            <button
              type="button"
              onClick={handleNativeShare}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-hairline-strong text-xs font-medium text-ink hover:bg-surface-raised transition-colors"
            >
              <Share2 className="w-3.5 h-3.5" />
              {bn ? 'শেয়ার' : 'Share'}
            </button>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-hairline-strong text-xs font-medium text-ink hover:bg-surface-raised transition-colors"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? (bn ? 'কপি হয়েছে' : 'Copied') : (bn ? 'ছবি কপি' : 'Copy Image')}
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-accent text-accent-ink hover:bg-accent-hover text-xs font-semibold transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            {bn ? 'PNG ডাউনলোড' : 'Download PNG'}
          </button>
        </div>
      </div>
    </div>
  );
};
