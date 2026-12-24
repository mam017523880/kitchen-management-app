import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Copy, Check, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { buildOtpAuthUri, generateTotpCode } from '../lib/cryptoTotp';

interface TotpQrPanelProps {
  secret: string;
  username: string;
  companyName: string;
  recoveryCodes?: string[];
  showLivePreviewCode?: boolean;
}

export const TotpQrPanel: React.FC<TotpQrPanelProps> = ({
  secret,
  username,
  companyName,
  recoveryCodes,
  showLivePreviewCode = true,
}) => {
  const { t } = useTranslation('auth');
  const { t: tc } = useTranslation('common');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [liveCode, setLiveCode] = useState<string>('');

  useEffect(() => {
    const uri = buildOtpAuthUri({ secret, username, companyName });
    QRCode.toDataURL(uri, {
      width: 196,
      margin: 2,
      color: { dark: '#0B1220', light: '#FFFFFF' },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [secret, username, companyName]);

  useEffect(() => {
    if (!showLivePreviewCode) return;
    let active = true;
    const refresh = () => {
      generateTotpCode(secret).then((code) => {
        if (active) setLiveCode(code);
      });
    };
    refresh();
    const timer = setInterval(refresh, 5000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [secret, showLivePreviewCode]);

  const handleCopy = () => {
    navigator.clipboard?.writeText(secret).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row items-center gap-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        <div className="w-40 h-40 shrink-0 rounded-lg bg-white p-2 border border-slate-200 flex items-center justify-center">
          {qrDataUrl ? (
            <img src={qrDataUrl} alt="TOTP QR code" className="w-full h-full object-contain" />
          ) : (
            <ShieldCheck className="w-10 h-10 text-slate-400" />
          )}
        </div>
        <div className="flex-1 space-y-2 text-start w-full">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {t('enroll.manualKey')}
          </div>
          <div className="flex items-center gap-2">
            <code className="flex-1 px-3 py-2 text-xs font-mono-num rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 break-all">
              {secret}
            </code>
            <button
              type="button"
              onClick={handleCopy}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? tc('actions.copied') : tc('actions.copy')}
            </button>
          </div>
          {showLivePreviewCode && liveCode && (
            <div className="pt-1 text-xs text-slate-600 dark:text-slate-400">
              {t('login.totpHint')}:{' '}
              <span className="font-mono-num font-semibold text-blue-600 dark:text-blue-400">
                {liveCode}
              </span>
            </div>
          )}
        </div>
      </div>

      {recoveryCodes && recoveryCodes.length > 0 && (
        <div className="p-4 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/60 space-y-2">
          <div className="text-sm font-semibold text-amber-900 dark:text-amber-300">
            {t('enroll.recoveryTitle')}
          </div>
          <p className="text-xs text-amber-800/80 dark:text-amber-400/90">
            {t('enroll.recoveryWarning')}
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
            {recoveryCodes.map((code) => (
              <code
                key={code}
                className="px-2.5 py-1.5 text-xs font-mono-num text-center rounded bg-white dark:bg-slate-950 border border-amber-200 dark:border-amber-900/50 text-slate-900 dark:text-slate-100"
              >
                {code}
              </code>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
