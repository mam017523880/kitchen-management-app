import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Trash2, Volume2, BellRing, Info } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  playAlarmRingtone,
  requestBrowserNotificationPermission,
  RINGTONE_LIST,
} from '../lib/audioAlarms';
import { getLocaleTag } from '../i18n';
import type { AlarmRingtone, AlarmScheduleType } from '../types';

export const AlarmsView: React.FC = () => {
  const { t } = useTranslation('notifications');
  const { t: tc } = useTranslation('common');
  const { session, activeData, language, saveAlarm, deleteAlarm, toggleAlarm, showToast } = useApp();

  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [time, setTime] = useState('07:30');
  const [scheduleType, setScheduleType] = useState<AlarmScheduleType>('daily');
  const [customDate, setCustomDate] = useState(new Date().toISOString().slice(0, 10));
  const [ringtone, setRingtone] = useState<AlarmRingtone>('kitchen_timer');
  const [snoozeMinutes, setSnoozeMinutes] = useState('5');
  const [notifStatus, setNotifStatus] = useState<string>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );

  if (!session || !activeData) return null;
  const locale = getLocaleTag(language);

  const myAlarms = activeData.alarms.filter((a) => a.ownerId === session.userId);
  const myHistory = activeData.alarmHistory.filter((h) => h.ownerId === session.userId);

  const handleRequestNotifications = async () => {
    const res = await requestBrowserNotificationPermission();
    setNotifStatus(res);
    if (res === 'granted') {
      showToast(t('alarms.pushEnabled'), 'success');
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    saveAlarm({
      title,
      description,
      time,
      scheduleType,
      days: [0, 1, 2, 3, 4, 5, 6],
      customDate: scheduleType === 'custom' ? customDate : undefined,
      ringtone,
      enabled: true,
      snoozeMinutes: Number(snoozeMinutes) || 5,
    });
    setTitle('');
    setDescription('');
    setModalOpen(false);
    showToast(tc('actions.save'), 'success');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight">{t('alarms.title')}</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">{t('alarms.subtitle')}</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {notifStatus !== 'granted' && notifStatus !== 'unsupported' && (
            <button
              type="button"
              onClick={handleRequestNotifications}
              className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer"
            >
              {t('alarms.enablePush')}
            </button>
          )}
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{t('alarms.addAlarm')}</span>
          </button>
        </div>
      </div>

      {/* Transparent browser capability notice */}
      <div className="p-4 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-start gap-3 text-xs text-slate-600 dark:text-slate-400">
        <Info className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
        <p className="leading-relaxed">{t('alarms.bgNotice')}</p>
      </div>

      {/* Personal Alarms Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {myAlarms.length === 0 ? (
          <div className="md:col-span-2 lg:col-span-3 p-8 text-center rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 text-sm text-slate-500">
            {tc('common.noData')}
          </div>
        ) : (
          myAlarms.map((alarm) => (
            <div
              key={alarm.id}
              className="p-5 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-3xl font-bold font-mono-num text-slate-900 dark:text-white">
                    {alarm.time}
                  </div>
                  <div className="text-xs text-slate-500">
                    {t(`alarms.${alarm.scheduleType}`)} · {t(`alarms.ringtones.${alarm.ringtone}`)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => toggleAlarm(alarm.id)}
                  className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer ${
                    alarm.enabled
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {alarm.enabled ? tc('actions.enable') : tc('actions.disable')}
                </button>
              </div>
              <div className="space-y-0.5">
                <h3 className="text-sm font-semibold">{alarm.title}</h3>
                {alarm.description && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">{alarm.description}</p>
                )}
              </div>
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => playAlarmRingtone(alarm.ringtone)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>{tc('actions.test')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => deleteAlarm(alarm.id)}
                  aria-label={tc('actions.delete')}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Ringtone Soundboard */}
      <section className="p-5 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-3">
        <h2 className="text-sm font-semibold flex items-center gap-2">
          <BellRing className="w-4 h-4 text-slate-500" />
          <span>{t('alarms.ringtone')}</span>
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {RINGTONE_LIST.map((rt) => (
            <button
              key={rt}
              type="button"
              onClick={() => playAlarmRingtone(rt)}
              className="px-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900 text-xs font-medium flex items-center justify-between gap-2 cursor-pointer"
            >
              <span className="truncate">{t(`alarms.ringtones.${rt}`)}</span>
              <Volume2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
            </button>
          ))}
        </div>
      </section>

      {/* Alarm History */}
      {myHistory.length > 0 && (
        <section className="p-5 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-3">
          <h2 className="text-sm font-semibold">{t('alarms.history')}</h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {myHistory.slice(0, 10).map((h) => (
              <div key={h.id} className="py-2 flex items-center justify-between">
                <span>{h.title} · {h.action}</span>
                <span className="font-mono-num text-slate-500">
                  {new Date(h.timestamp).toLocaleString(locale)}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Add Alarm Modal */}
      {modalOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <h3 className="text-base font-semibold">{t('alarms.addAlarm')}</h3>
            <form onSubmit={handleSave} className="space-y-3">
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={t('alarms.alarmTitle')}
                className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
              />
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t('alarms.alarmDesc')}
                className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="time"
                  required
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="px-3 py-2 text-sm font-mono-num rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
                />
                <select
                  value={scheduleType}
                  onChange={(e) => setScheduleType(e.target.value as AlarmScheduleType)}
                  className="px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
                >
                  <option value="daily">{t('alarms.daily')}</option>
                  <option value="weekly">{t('alarms.weekly')}</option>
                  <option value="custom">{t('alarms.custom')}</option>
                </select>
              </div>
              {scheduleType === 'custom' && (
                <input
                  type="date"
                  value={customDate}
                  onChange={(e) => setCustomDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono-num rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
                />
              )}
              <div className="flex gap-2">
                <select
                  value={ringtone}
                  onChange={(e) => setRingtone(e.target.value as AlarmRingtone)}
                  className="flex-1 px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
                >
                  {RINGTONE_LIST.map((rt) => (
                    <option key={rt} value={rt}>{t(`alarms.ringtones.${rt}`)}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => playAlarmRingtone(ringtone)}
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs cursor-pointer"
                >
                  {tc('actions.test')}
                </button>
              </div>
              <input
                type="number"
                min={1}
                max={60}
                value={snoozeMinutes}
                onChange={(e) => setSnoozeMinutes(e.target.value)}
                placeholder={t('alarms.snooze')}
                className="w-full px-3 py-2 text-sm font-mono-num rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg cursor-pointer">
                  {tc('actions.cancel')}
                </button>
                <button type="submit" className="px-4 py-2 text-xs bg-blue-600 text-white rounded-lg font-semibold cursor-pointer">
                  {tc('actions.save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
