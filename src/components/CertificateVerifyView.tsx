import React, { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Loader2, ShieldAlert } from 'lucide-react';
import { fetchCertificateRecord } from '../lib/firebase.ts';
import { DIFFICULTY_LABELS, MODE_LABELS, toBnDigits } from '../lib/i18n.ts';
import type { CertificateRecord, UiLang } from '../types.ts';

interface CertificateVerifyViewProps {
  certId: string;
  uiLang: UiLang;
  onBack: () => void;
}

export const CertificateVerifyView: React.FC<CertificateVerifyViewProps> = ({
  certId,
  uiLang,
  onBack,
}) => {
  const bn = uiLang === 'bn';
  const [loading, setLoading] = useState(true);
  const [record, setRecord] = useState<CertificateRecord | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchCertificateRecord(certId)
      .then((res) => {
        if (active) setRecord(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [certId]);

  const formattedDate = record
    ? (() => {
        try {
          return new Intl.DateTimeFormat(bn ? 'bn-BD' : 'en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
          }).format(new Date(record.issuedAtMs));
        } catch {
          return new Date(record.issuedAtMs).toISOString().slice(0, 10);
        }
      })()
    : '';

  return (
    <div className="max-w-xl mx-auto py-8 animate-view-enter">
      <div className="bg-surface border border-hairline rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs font-mono text-ink-muted">{certId}</span>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-accent hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {bn ? 'অ্যাপে ফিরে যান' : 'Back to Studio'}
          </button>
        </div>

        {loading ? (
          <div className="py-12 flex flex-col items-center gap-3 text-sm text-ink-muted">
            <Loader2 className="w-5 h-5 animate-spin text-accent" />
            <span>{bn ? 'সনদ যাচাই করা হচ্ছে...' : 'Verifying certificate...'}</span>
          </div>
        ) : record ? (
          <div className="space-y-6 text-center">
            <div className="inline-flex items-center gap-2 text-success text-sm font-semibold">
              <CheckCircle2 className="w-5 h-5" />
              <span>{bn ? 'যাচাইকৃত আসল সনদ' : 'Verified Authentic Certificate'}</span>
            </div>

            <div className="space-y-1">
              <p className="text-xs text-ink-muted">{bn ? 'অর্জনকারী' : 'Awarded To'}</p>
              <h1 className="text-3xl font-bold text-ink">{record.recipientName}</h1>
              <p className="text-xs text-accent-soft">{record.tier}</p>
            </div>

            <div className="grid grid-cols-3 gap-4 py-4 border-y border-hairline">
              <div>
                <div className="text-[11px] text-ink-muted">{bn ? 'নিট গতি' : 'Net Speed'}</div>
                <div className="text-2xl font-bold font-mono tabular-nums text-accent">
                  {bn ? toBnDigits(record.wpm) : record.wpm} WPM
                </div>
              </div>
              <div>
                <div className="text-[11px] text-ink-muted">{bn ? 'সঠিকতা' : 'Accuracy'}</div>
                <div className="text-2xl font-semibold font-mono tabular-nums text-success">
                  {bn ? `${toBnDigits(record.accuracy)}%` : `${record.accuracy}%`}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-ink-muted">{bn ? 'সময়' : 'Duration'}</div>
                <div className="text-lg font-semibold text-ink pt-1">
                  {bn ? `${toBnDigits(record.durationSec / 60)} মি.` : `${record.durationSec / 60} min`}
                </div>
              </div>
            </div>

            <div className="text-xs text-ink-muted space-y-1">
              <p>
                {MODE_LABELS[record.mode][uiLang]} · {DIFFICULTY_LABELS[record.difficulty][uiLang]}
                {record.isExamPass ? (bn ? ' · মক পরীক্ষায় উত্তীর্ণ' : ' · Mock Exam Passed') : ''}
              </p>
              <p>{bn ? `প্রদানের তারিখ: ${formattedDate}` : `Issued on ${formattedDate}`}</p>
            </div>
          </div>
        ) : (
          <div className="py-10 text-center space-y-3">
            <ShieldAlert className="w-8 h-8 text-danger mx-auto" />
            <h1 className="text-xl font-semibold text-ink">
              {bn ? 'সনদটি ডাটাবেসে পাওয়া যায়নি' : 'Certificate Not Found'}
            </h1>
            <p className="text-sm text-ink-muted leading-relaxed">
              {bn
                ? 'এই সনদটি সম্ভবত লগইন ছাড়াই গেস্ট মোডে তৈরি হয়েছিল অথবা সনদ নম্বরটি সঠিক নয়।'
                : 'This certificate may have been printed in guest mode without signing in, or the ID may be invalid.'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
