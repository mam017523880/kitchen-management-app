import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Send, Search, Image as ImageIcon, Pin, Plus, Check } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { validateImageFile } from '../lib/securityCore';
import { getLocaleTag } from '../i18n';
import type { NoticePriority } from '../types';

export const ChatView: React.FC = () => {
  const { t } = useTranslation('notifications');
  const { t: tc } = useTranslation('common');
  const { session, activeCompany, activeData, language, sendChatMessage } = useApp();

  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState('');

  if (!session || !activeCompany || !activeData) return null;
  const locale = getLocaleTag(language);

  const filteredMessages = activeData.messages.filter((m) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return m.text.toLowerCase().includes(q) || m.senderName.toLowerCase().includes(q);
  });

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() && !attachmentUrl) return;
    sendChatMessage(text, attachmentUrl || undefined);
    setText('');
    setAttachmentUrl('');
  };

  const handleAttach = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!validateImageFile(file).valid) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setAttachmentUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight">{t('chat.title')}</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">{t('chat.subtitle')}</p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 absolute top-1/2 -translate-y-1/2 start-3 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('chat.searchPlaceholder')}
            className="w-full ps-9 pe-3 py-2 text-xs rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800"
          />
        </div>
      </div>

      <div className="rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 flex flex-col h-[560px]">
        <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 flex items-center justify-between gap-2">
          <span className="font-medium text-slate-700 dark:text-slate-300">{activeCompany.name}</span>
          <span className="truncate">{t('chat.mixedLangNote')}</span>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {filteredMessages.map((msg) => {
            const isMine = msg.senderId === session.userId;
            return (
              <div key={msg.id} className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                <div className="text-[11px] text-slate-500 mb-1 flex items-center gap-1.5">
                  <span className="font-medium text-slate-700 dark:text-slate-300">{msg.senderName}</span>
                  <span>·</span>
                  <span>{tc(`roles.${msg.senderRole}`)}</span>
                </div>
                <div
                  dir="auto"
                  className={`max-w-[82%] sm:max-w-[68%] px-4 py-2.5 rounded-xl text-sm space-y-2 ${
                    isMine
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                  }`}
                >
                  {msg.text && <p className="whitespace-pre-wrap leading-relaxed">{msg.text}</p>}
                  {msg.attachmentUrl && (
                    <img
                      src={msg.attachmentUrl}
                      alt="Attachment"
                      className="max-h-48 rounded-lg object-cover"
                    />
                  )}
                </div>
                <div className="text-[10px] text-slate-400 mt-1 font-mono-num">
                  {new Date(msg.createdAt).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}
                  {' · '}
                  {t('chat.readBy')} {msg.readBy.length}
                </div>
              </div>
            );
          })}
        </div>

        <form onSubmit={handleSend} className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
          {attachmentUrl && (
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <img src={attachmentUrl} alt="Preview" className="w-10 h-10 rounded object-cover" />
              <button type="button" onClick={() => setAttachmentUrl('')} className="text-red-500 cursor-pointer">
                {tc('actions.delete')}
              </button>
            </div>
          )}
          <div className="flex items-center gap-2">
            <label className="p-2.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
              <ImageIcon className="w-4 h-4" />
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleAttach} className="hidden" />
            </label>
            <input
              type="text"
              dir="auto"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={t('chat.placeholder')}
              className="flex-1 px-3.5 py-2.5 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            <button
              type="submit"
              className="px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{t('chat.send')}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export const NoticesView: React.FC = () => {
  const { t, i18n } = useTranslation('notifications');
  const { t: tc } = useTranslation('common');
  const { session, activeData, language, publishNotice, markNoticeRead, toggleNoticePin, showToast } = useApp();

  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<NoticePriority>('normal');
  const [pinned, setPinned] = useState(false);
  const [expiresAt, setExpiresAt] = useState('');

  if (!session || !activeData) return null;
  const canPublish = session.role !== 'staff';
  const locale = getLocaleTag(language);

  const sortedNotices = [...activeData.notices].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  const handlePublish = (e: React.FormEvent) => {
    e.preventDefault();
    publishNotice({ title, description, priority, pinned, expiresAt: expiresAt || undefined });
    setTitle('');
    setDescription('');
    setPriority('normal');
    setPinned(false);
    setExpiresAt('');
    setModalOpen(false);
    showToast(tc('actions.save'), 'success');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight">{t('notices.title')}</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {canPublish ? t('notices.subtitle') : t('notices.readOnlyHint')}
          </p>
        </div>
        {canPublish && (
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{t('notices.publish')}</span>
          </button>
        )}
      </div>

      <div className="space-y-4">
        {sortedNotices.map((n) => {
          const isRead = n.readBy.includes(session.userId);
          return (
            <article
              key={n.id}
              className="p-5 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="text-xs text-slate-500 flex flex-wrap items-center gap-1.5">
                    <span
                      className={
                        n.priority === 'urgent' || n.priority === 'critical'
                          ? 'text-red-600 dark:text-red-400 font-semibold'
                          : n.priority === 'important'
                          ? 'text-amber-600 dark:text-amber-400 font-semibold'
                          : ''
                      }
                    >
                      {tc(`status.${n.priority}`)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{n.authorName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num">{new Date(n.createdAt).toLocaleDateString(locale)}</span>
                    {n.pinned && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 font-medium">
                          <Pin className="w-3 h-3" /> {t('notices.pinned')}
                        </span>
                      </>
                    )}
                  </div>
                  <h3 dir="auto" className="text-base font-semibold text-slate-900 dark:text-white text-start">
                    {i18n.exists(`notifications:notices.items.${n.id}.title`)
                      ? t(`notices.items.${n.id}.title`)
                      : n.title}
                  </h3>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {canPublish && (
                    <button
                      type="button"
                      onClick={() => toggleNoticePin(n.id)}
                      aria-label={t('notices.pinNotice')}
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Pin className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => markNoticeRead(n.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium flex items-center gap-1 cursor-pointer ${
                      isRead
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {isRead && <Check className="w-3 h-3" />}
                    <span>{isRead ? t('notices.read') : t('notices.markRead')}</span>
                  </button>
                </div>
              </div>
              <p dir="auto" className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed text-start">
                {i18n.exists(`notifications:notices.items.${n.id}.description`)
                  ? t(`notices.items.${n.id}.description`)
                  : n.description}
              </p>
            </article>
          );
        })}
      </div>

      {modalOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <h3 className="text-base font-semibold">{t('notices.publish')}</h3>
            <form onSubmit={handlePublish} className="space-y-3">
              <input type="text" required dir="auto" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t('notices.noticeTitle')} className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700" />
              <textarea rows={3} required dir="auto" value={description} onChange={(e) => setDescription(e.target.value)} placeholder={t('notices.noticeBody')} className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700" />
              <div className="grid grid-cols-2 gap-3">
                <select value={priority} onChange={(e) => setPriority(e.target.value as NoticePriority)} className="px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700">
                  <option value="normal">{tc('status.normal')}</option>
                  <option value="important">{tc('status.important')}</option>
                  <option value="urgent">{tc('status.urgent')}</option>
                  <option value="critical">{tc('status.critical')}</option>
                </select>
                <input type="date" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} className="px-3 py-2 text-sm font-mono-num rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700" />
              </div>
              <label className="flex items-center gap-2 text-xs">
                <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} />
                <span>{t('notices.pinNotice')}</span>
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg cursor-pointer">
                  {tc('actions.cancel')}
                </button>
                <button type="submit" className="px-4 py-2 text-xs bg-blue-600 text-white rounded-lg font-semibold cursor-pointer">
                  {t('notices.publish')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
