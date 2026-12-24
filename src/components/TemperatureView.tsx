import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Download, Thermometer, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { useApp } from '../context/AppContext';
import { getLocaleTag } from '../i18n';
import type { EquipmentType } from '../types';

export const TemperatureView: React.FC = () => {
  const { t } = useTranslation('checklist');
  const { t: tc } = useTranslation('common');
  const { session, activeData, language, addEquipment, logTemperatureReading, recordCorrectiveAction, verifyTemperatureLog, showToast } = useApp();

  const [eqModal, setEqModal] = useState(false);
  const [logEqId, setLogEqId] = useState('');
  const [readingVal, setReadingVal] = useState('');
  const [actionDrafts, setActionDrafts] = useState<Record<string, string>>({});

  const [eqName, setEqName] = useState('');
  const [eqCode, setEqCode] = useState('');
  const [eqLocation, setEqLocation] = useState('');
  const [eqType, setEqType] = useState<EquipmentType>('chiller');
  const [minTemp, setMinTemp] = useState('0');
  const [maxTemp, setMaxTemp] = useState('4');

  if (!session || !activeData) return null;
  const canManage = session.role === 'manager' || session.role === 'super_admin';
  const canVerify = session.role !== 'staff';
  const locale = getLocaleTag(language);

  const selectedEquipmentId = logEqId || activeData.equipment[0]?.id || '';

  const handleLogReading = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEquipmentId || readingVal.trim() === '') return;
    logTemperatureReading(selectedEquipmentId, Number(readingVal));
    setReadingVal('');
    showToast(tc('actions.save'), 'success');
  };

  const handleAddEquipment = (e: React.FormEvent) => {
    e.preventDefault();
    addEquipment({
      name: eqName,
      code: eqCode,
      location: eqLocation,
      type: eqType,
      minTemp: Number(minTemp),
      maxTemp: Number(maxTemp),
    });
    setEqName('');
    setEqCode('');
    setEqLocation('');
    setEqModal(false);
    showToast(tc('actions.save'), 'success');
  };

  const handleExportCsv = () => {
    const headers = ['Timestamp', 'Equipment', 'Reading(C)', 'Min(C)', 'Max(C)', 'Alert', 'Employee', 'CorrectiveAction'];
    const rows = activeData.temperatureLogs.map((l) => [
      l.createdAt,
      `"${l.equipmentName}"`,
      l.reading,
      l.minTemp,
      l.maxTemp,
      l.isAlert ? 'ALERT' : 'OK',
      `"${l.employeeName}"`,
      `"${(l.correctiveAction || '').replace(/"/g, '""')}"`,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `temperature-logs-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const chartData = [...activeData.temperatureLogs].reverse().map((l) => ({
    time: new Date(l.createdAt).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }),
    reading: l.reading,
    name: l.equipmentName,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight">{t('temperature.title')}</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">{t('temperature.subtitle')}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{tc('actions.exportCsv')}</span>
          </button>
          {canManage && (
            <button
              type="button"
              onClick={() => setEqModal(true)}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{t('temperature.addEquipment')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Quick Log Form + Trend Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <form
          onSubmit={handleLogReading}
          className="p-5 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-4"
        >
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <Thermometer className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span>{t('temperature.logReading')}</span>
          </h2>
          <select
            value={selectedEquipmentId}
            onChange={(e) => setLogEqId(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
          >
            {activeData.equipment.map((eq) => (
              <option key={eq.id} value={eq.id}>
                {eq.name} ({eq.code}) · {eq.minTemp}°C–{eq.maxTemp}°C
              </option>
            ))}
          </select>
          <input
            type="number"
            step="0.1"
            required
            value={readingVal}
            onChange={(e) => setReadingVal(e.target.value)}
            placeholder={t('temperature.reading')}
            className="w-full px-3 py-2.5 text-lg font-mono-num rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
          />
          <button
            type="submit"
            className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
          >
            {t('temperature.logReading')}
          </button>
          <p className="text-[11px] text-slate-500">{t('temperature.immutableWarning')}</p>
        </form>

        <div className="lg:col-span-2 p-5 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-3">
          <h2 className="text-sm font-semibold">{t('temperature.title')}</h2>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                <XAxis dataKey="time" tick={{ fontSize: 11, fill: '#94A3B8' }} />
                <YAxis tick={{ fontSize: 11, fill: '#94A3B8' }} unit="°C" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0F172A',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    color: '#F8FAFC',
                    fontSize: '12px',
                  }}
                />
                <Line type="monotone" dataKey="reading" stroke="#2563EB" strokeWidth={2} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Immutable Readings Log */}
      <div className="rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                <th className="py-3 px-4 text-start font-medium">{t('temperature.equipmentName')}</th>
                <th className="py-3 px-4 text-start font-medium">{t('temperature.reading')}</th>
                <th className="py-3 px-4 text-start font-medium">{t('temperature.acceptableRange')}</th>
                <th className="py-3 px-4 text-start font-medium">{t('temperature.correctiveAction')}</th>
                <th className="py-3 px-4 text-end font-medium">{tc('common.time')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {activeData.temperatureLogs.map((log) => (
                <tr key={log.id} className={log.isAlert ? 'bg-red-50/40 dark:bg-red-950/15' : ''}>
                  <td className="py-3 px-4">
                    <div className="font-medium">{log.equipmentName}</div>
                    <div className="text-xs text-slate-500">{log.employeeName}</div>
                  </td>
                  <td className="py-3 px-4">
                    <div className={`font-mono-num font-bold flex items-center gap-1.5 ${log.isAlert ? 'text-red-600 dark:text-red-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                      {log.isAlert ? <AlertTriangle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
                      <span>{log.reading}°C</span>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {log.isAlert ? t('temperature.outOfRange') : t('temperature.inRange')}
                    </div>
                  </td>
                  <td className="py-3 px-4 font-mono-num text-xs text-slate-600 dark:text-slate-400">
                    {log.minTemp}°C – {log.maxTemp}°C
                  </td>
                  <td className="py-3 px-4 text-xs max-w-xs">
                    {log.correctiveAction ? (
                      <div className="text-slate-700 dark:text-slate-300">{log.correctiveAction}</div>
                    ) : log.isAlert ? (
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={actionDrafts[log.id] || ''}
                          onChange={(e) => setActionDrafts((d) => ({ ...d, [log.id]: e.target.value }))}
                          placeholder={t('temperature.correctiveAction')}
                          className="flex-1 min-w-[140px] px-2 py-1 text-xs rounded bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (actionDrafts[log.id]?.trim()) {
                              recordCorrectiveAction(log.id, actionDrafts[log.id]);
                              setActionDrafts((d) => ({ ...d, [log.id]: '' }));
                            }
                          }}
                          className="px-2.5 py-1 rounded bg-red-600 text-white text-xs cursor-pointer"
                        >
                          {tc('actions.save')}
                        </button>
                      </div>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                    {canVerify && !log.verifiedById && (
                      <button
                        type="button"
                        onClick={() => verifyTemperatureLog(log.id)}
                        className="mt-1 text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                      >
                        {t('temperature.verifyReading')}
                      </button>
                    )}
                    {log.verifiedByName && (
                      <div className="mt-1 text-[11px] text-emerald-600 dark:text-emerald-400">
                        {t('temperature.verifiedBy')}: {log.verifiedByName}
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-4 font-mono-num text-xs text-end text-slate-500 whitespace-nowrap">
                    {new Date(log.createdAt).toLocaleString(locale)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Equipment Modal */}
      {eqModal && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <h3 className="text-base font-semibold">{t('temperature.addEquipment')}</h3>
            <form onSubmit={handleAddEquipment} className="space-y-3">
              <input type="text" required value={eqName} onChange={(e) => setEqName(e.target.value)} placeholder={t('temperature.equipmentName')} className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700" />
              <div className="grid grid-cols-2 gap-3">
                <input type="text" required value={eqCode} onChange={(e) => setEqCode(e.target.value)} placeholder={t('temperature.equipmentCode')} className="px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700" />
                <input type="text" required value={eqLocation} onChange={(e) => setEqLocation(e.target.value)} placeholder={t('temperature.location')} className="px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700" />
              </div>
              <select value={eqType} onChange={(e) => setEqType(e.target.value as EquipmentType)} className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700">
                {(['chiller', 'freezer', 'prep_cooler', 'blast_chiller', 'dry_storage'] as const).map((ty) => (
                  <option key={ty} value={ty}>{t(`temperature.types.${ty}`)}</option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-3">
                <input type="number" step="0.1" required value={minTemp} onChange={(e) => setMinTemp(e.target.value)} placeholder={t('fields.tempMin')} className="px-3 py-2 text-sm font-mono-num rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700" />
                <input type="number" step="0.1" required value={maxTemp} onChange={(e) => setMaxTemp(e.target.value)} placeholder={t('fields.tempMax')} className="px-3 py-2 text-sm font-mono-num rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setEqModal(false)} className="px-4 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg cursor-pointer">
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
