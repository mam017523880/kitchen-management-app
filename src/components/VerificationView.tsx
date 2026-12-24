import React, { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Camera, Upload, Check, XCircle, Lock, StopCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { validateImageFile } from '../lib/securityCore';
import type { ChecklistSubmission, SubmissionStatus } from '../types';

export const VerificationView: React.FC = () => {
  const { t } = useTranslation('checklist');
  const { t: tc } = useTranslation('common');
  const { session, activeData, submitChecklistTask, reviewChecklistSubmission, showToast } = useApp();

  const [statusFilter, setStatusFilter] = useState<'all' | SubmissionStatus>('all');
  const [selectedSub, setSelectedSub] = useState<ChecklistSubmission | null>(null);
  const [tempInput, setTempInput] = useState('');
  const [comment, setComment] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [actionError, setActionError] = useState('');
  const [cameraActive, setCameraActive] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  if (!session || !activeData) return null;
  const canReviewRole = session.role !== 'staff';

  const visibleSubmissions = activeData.submissions.filter((s) => {
    if (session.role === 'staff' && s.employeeId !== session.userId && s.assignedEmployeeId !== session.userId) {
      return false;
    }
    if (statusFilter !== 'all' && s.status !== statusFilter) return false;
    return true;
  });

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    streamRef.current = null;
    setCameraActive(false);
  };

  const startCamera = async () => {
    setActionError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      setCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 100);
    } catch {
      setActionError('Camera unavailable on this device. Please upload an image file.');
    }
  };

  const captureSnapshot = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = Math.min(video.videoWidth || 640, 800);
    canvas.height = Math.round((canvas.width / (video.videoWidth || 640)) * (video.videoHeight || 480));
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      // Burn subtle immutable timestamp & employee ID stamp
      ctx.fillStyle = 'rgba(11, 18, 32, 0.72)';
      ctx.fillRect(0, canvas.height - 28, canvas.width, 28);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '12px monospace';
      ctx.fillText(
        `${session.employeeCode} · ${new Date().toISOString().slice(0, 19).replace('T', ' ')}`,
        10,
        canvas.height - 10
      );
      setPhotoDataUrl(canvas.toDataURL('image/jpeg', 0.8));
    }
    stopCamera();
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setActionError('');
    const file = e.target.files?.[0];
    if (!file) return;
    const check = validateImageFile(file);
    if (!check.valid) {
      setActionError(check.error || 'Invalid image');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotoDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const openModal = (sub: ChecklistSubmission) => {
    setSelectedSub(sub);
    setTempInput(sub.temperatureReading !== undefined ? String(sub.temperatureReading) : '');
    setComment(sub.employeeComment || '');
    setPhotoDataUrl(sub.photoUrl || '');
    setRejectionReason(sub.rejectionReason || '');
    setActionError('');
  };

  const closeModal = () => {
    stopCamera();
    setSelectedSub(null);
    setActionError('');
  };

  const handleTaskSubmit = (nextStatus: 'in_progress' | 'submitted') => {
    if (!selectedSub) return;
    setActionError('');
    const res = submitChecklistTask({
      submissionId: selectedSub.id,
      status: nextStatus,
      temperatureReading: tempInput.trim() !== '' ? Number(tempInput) : undefined,
      photoUrl: photoDataUrl || undefined,
      employeeComment: comment,
    });
    if (!res.ok) {
      setActionError(
        res.error === 'photoRequired' || res.error === 'tempRequired'
          ? t(`workflow.${res.error}`)
          : res.error || 'Submission failed'
      );
      return;
    }
    showToast(tc(`status.${nextStatus}`), 'success');
    closeModal();
  };

  const handleReviewDecision = (decision: 'under_review' | 'approved' | 'rejected') => {
    if (!selectedSub) return;
    setActionError('');
    const res = reviewChecklistSubmission({
      submissionId: selectedSub.id,
      decision,
      supervisorComment: comment,
      rejectionReason: decision === 'rejected' ? rejectionReason : undefined,
    });
    if (!res.ok) {
      setActionError(res.error || 'Review failed');
      return;
    }
    showToast(tc(`status.${decision}`), decision === 'rejected' ? 'info' : 'success');
    closeModal();
  };

  const statusColor = (status: SubmissionStatus) => {
    switch (status) {
      case 'approved':
        return 'text-emerald-600 dark:text-emerald-400';
      case 'rejected':
        return 'text-red-600 dark:text-red-400';
      case 'submitted':
      case 'under_review':
        return 'text-amber-600 dark:text-amber-400';
      default:
        return 'text-slate-600 dark:text-slate-400';
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">{t('workflow.title')}</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">{t('workflow.subtitle')}</p>
      </div>

      {/* Status Filter Segmented Bar */}
      <div className="flex flex-wrap gap-1.5 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800">
        {(['all', 'pending', 'in_progress', 'submitted', 'under_review', 'approved', 'rejected'] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer ${
              statusFilter === st
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {st === 'all' ? tc('actions.all') : tc(`status.${st}`)}
          </button>
        ))}
      </div>

      {/* Submissions Table */}
      <div className="rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                <th className="py-3 px-4 text-start font-medium">{t('fields.taskName')}</th>
                <th className="py-3 px-4 text-start font-medium">{t('fields.assignedTo')}</th>
                <th className="py-3 px-4 text-start font-medium">{t('temperature.reading')}</th>
                <th className="py-3 px-4 text-start font-medium">{tc('common.status')}</th>
                <th className="py-3 px-4 text-end font-medium">{tc('common.actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {visibleSubmissions.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-xs text-slate-500">
                    {tc('common.noData')}
                  </td>
                </tr>
              ) : (
                visibleSubmissions.map((sub) => (
                  <tr key={sub.id} className="hover:bg-slate-50 dark:hover:bg-slate-900/50">
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900 dark:text-white">{sub.title}</div>
                      <div className="text-xs text-slate-500">
                        {t(`categories.${sub.category}`)} · v{sub.templateVersion}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs">
                      {sub.employeeName} <span className="font-mono-num text-slate-500">({sub.employeeCode})</span>
                    </td>
                    <td className="py-3 px-4 font-mono-num text-xs">
                      {sub.temperatureReading !== undefined ? `${sub.temperatureReading}°C` : '—'}
                    </td>
                    <td className={`py-3 px-4 text-xs font-semibold ${statusColor(sub.status)}`}>
                      {tc(`status.${sub.status}`)}
                    </td>
                    <td className="py-3 px-4 text-end">
                      <button
                        type="button"
                        onClick={() => openModal(sub)}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        {sub.status === 'approved' ? tc('actions.viewDetails') : tc('actions.review')}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Submission / Review Modal */}
      {selectedSub && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4 my-8">
            <div className="space-y-1">
              <div className="text-xs text-slate-500">
                <span className={statusColor(selectedSub.status) + ' font-semibold'}>
                  {tc(`status.${selectedSub.status}`)}
                </span>
                <span aria-hidden="true"> · </span>
                <span>{selectedSub.employeeName}</span>
                <span aria-hidden="true"> · </span>
                <span className="font-mono-num">v{selectedSub.templateVersion}</span>
              </div>
              <h3 className="text-base font-semibold">{selectedSub.title}</h3>
            </div>

            {selectedSub.status === 'approved' && (
              <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
                <Lock className="w-4 h-4 shrink-0" />
                <span>
                  {t('workflow.immutableNote')} ({selectedSub.reviewerName})
                </span>
              </div>
            )}

            {selectedSub.rejectionReason && selectedSub.status === 'rejected' && (
              <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300">
                <strong>{t('fields.rejectionReason')}:</strong> {selectedSub.rejectionReason}
              </div>
            )}

            {actionError && (
              <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300">
                {actionError}
              </div>
            )}

            {/* Self-approval warning for supervisors */}
            {session.role === 'supervisor' &&
              selectedSub.employeeId === session.userId &&
              (selectedSub.status === 'submitted' || selectedSub.status === 'under_review') && (
                <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 text-xs text-amber-800 dark:text-amber-300">
                  {t('workflow.selfApprovalBlocked')}
                </div>
              )}

            {/* Photo Evidence Section */}
            <div className="space-y-2">
              <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {t('workflow.photoEvidence')} ({t('workflow.photoValidated')})
              </div>
              {photoDataUrl && (
                <img
                  src={photoDataUrl}
                  alt="Checklist evidence"
                  className="w-full max-h-56 object-cover rounded-lg border border-slate-200 dark:border-slate-700"
                />
              )}
              {cameraActive && (
                <div className="space-y-2">
                  <video ref={videoRef} autoPlay playsInline className="w-full rounded-lg bg-black max-h-56 object-cover" />
                  <div className="flex gap-2">
                    <button type="button" onClick={captureSnapshot} className="flex-1 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold cursor-pointer">
                      {t('workflow.takeSnapshot')}
                    </button>
                    <button type="button" onClick={stopCamera} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs flex items-center gap-1 cursor-pointer">
                      <StopCircle className="w-3.5 h-3.5" />
                      {t('workflow.stopCamera')}
                    </button>
                  </div>
                </div>
              )}
              {(selectedSub.status === 'pending' || selectedSub.status === 'in_progress' || selectedSub.status === 'rejected') && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={startCamera}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>{t('workflow.captureCamera')}</span>
                  </button>
                  <label className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium flex items-center gap-1.5 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{t('workflow.uploadPhoto')}</span>
                    <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleFileUpload} className="hidden" />
                  </label>
                </div>
              )}
            </div>

            {/* Temperature & Comment Inputs */}
            {selectedSub.status !== 'approved' && (
              <div className="space-y-3">
                {(selectedSub.status === 'pending' || selectedSub.status === 'in_progress' || selectedSub.status === 'rejected') && (
                  <input
                    type="number"
                    step="0.1"
                    value={tempInput}
                    onChange={(e) => setTempInput(e.target.value)}
                    placeholder={t('temperature.reading')}
                    className="w-full px-3 py-2 text-sm font-mono-num rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
                  />
                )}
                <textarea
                  rows={2}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder={canReviewRole && (selectedSub.status === 'submitted' || selectedSub.status === 'under_review') ? t('fields.supervisorComment') : t('fields.employeeComment')}
                  className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
                />
                {canReviewRole && (selectedSub.status === 'submitted' || selectedSub.status === 'under_review') && (
                  <textarea
                    rows={2}
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    placeholder={t('fields.rejectionReason')}
                    className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-red-300 dark:border-red-900/60"
                  />
                )}
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={closeModal}
                className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs cursor-pointer"
              >
                {tc('actions.close')}
              </button>

              {(selectedSub.status === 'pending' || selectedSub.status === 'in_progress' || selectedSub.status === 'rejected') && (
                <>
                  {selectedSub.status === 'pending' && (
                    <button
                      type="button"
                      onClick={() => handleTaskSubmit('in_progress')}
                      className="px-4 py-2 rounded-lg border border-blue-500 text-blue-600 dark:text-blue-400 text-xs font-medium cursor-pointer"
                    >
                      {t('workflow.startTask')}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleTaskSubmit('submitted')}
                    className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    {selectedSub.status === 'rejected' ? t('workflow.resubmitTask') : t('workflow.submitTask')}
                  </button>
                </>
              )}

              {canReviewRole && (selectedSub.status === 'submitted' || selectedSub.status === 'under_review') && (
                <>
                  <button
                    type="button"
                    onClick={() => handleReviewDecision('rejected')}
                    className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>{t('workflow.rejectBtn')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleReviewDecision('approved')}
                    className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{t('workflow.approveBtn')}</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
