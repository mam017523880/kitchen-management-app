import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Edit3, FolderPlus, Layers } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { ChecklistCategory, ChecklistTemplate, PriorityLevel } from '../types';

const CATEGORIES: ChecklistCategory[] = [
  'opening',
  'closing',
  'operation',
  'cleaning',
  'food_safety',
  'temperature',
  'equipment',
  'hygiene',
  'maintenance',
];

export const ChecklistsView: React.FC = () => {
  const { t } = useTranslation('checklist');
  const { t: tc } = useTranslation('common');
  const { session, activeCompany, activeData, db, addSection, updateSection, saveChecklistTemplate, showToast } = useApp();

  const [categoryFilter, setCategoryFilter] = useState<'all' | ChecklistCategory>('all');
  const [sectionModal, setSectionModal] = useState(false);
  const [newSectionName, setNewSectionName] = useState('');
  const [editingItem, setEditingItem] = useState<ChecklistTemplate | null>(null);
  const [itemModal, setItemModal] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<ChecklistCategory>('opening');
  const [sectionId, setSectionId] = useState('');
  const [assignedEmployeeId, setAssignedEmployeeId] = useState('');
  const [priority, setPriority] = useState<PriorityLevel>('normal');
  const [deadline, setDeadline] = useState('08:00');
  const [recurrence, setRecurrence] = useState<'daily' | 'weekly' | 'shift' | 'once'>('daily');
  const [requirePhoto, setRequirePhoto] = useState(false);
  const [requireTemp, setRequireTemp] = useState(false);
  const [tempMin, setTempMin] = useState('0');
  const [tempMax, setTempMax] = useState('4');

  if (!session || !activeCompany || !activeData) return null;
  const canManage = session.role === 'manager' || session.role === 'super_admin';
  const companyEmployees = db.employees.filter((e) => e.companyId === activeCompany.id);
  const activeSections = activeData.sections.filter((s) => s.status === 'active');

  const filteredItems = activeData.checklists.filter((c) =>
    categoryFilter === 'all' ? true : c.category === categoryFilter
  );

  const openCreateItem = () => {
    setEditingItem(null);
    setTitle('');
    setDescription('');
    setCategory('opening');
    setSectionId(activeSections[0]?.id || '');
    setAssignedEmployeeId(companyEmployees[companyEmployees.length - 1]?.id || '');
    setPriority('normal');
    setDeadline('08:00');
    setRecurrence('daily');
    setRequirePhoto(false);
    setRequireTemp(false);
    setTempMin('0');
    setTempMax('4');
    setItemModal(true);
  };

  const openEditItem = (item: ChecklistTemplate) => {
    setEditingItem(item);
    setTitle(item.title);
    setDescription(item.description);
    setCategory(item.category);
    setSectionId(item.sectionId);
    setAssignedEmployeeId(item.assignedEmployeeId);
    setPriority(item.priority);
    setDeadline(item.deadline);
    setRecurrence(item.recurrence);
    setRequirePhoto(item.requirePhoto);
    setRequireTemp(item.requireTemp);
    setTempMin(String(item.tempMin ?? 0));
    setTempMax(String(item.tempMax ?? 4));
    setItemModal(true);
  };

  const handleSaveItem = (e: React.FormEvent) => {
    e.preventDefault();
    saveChecklistTemplate({
      id: editingItem?.id,
      title,
      description,
      category,
      sectionId,
      assignedEmployeeId,
      priority,
      deadline,
      recurrence,
      requirePhoto,
      requireTemp,
      tempMin: requireTemp ? Number(tempMin) : undefined,
      tempMax: requireTemp ? Number(tempMax) : undefined,
      active: true,
    });
    showToast(editingItem ? t('versionNotice') : tc('actions.save'), 'success');
    setItemModal(false);
  };

  const handleAddSection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSectionName.trim()) return;
    addSection(newSectionName, 'prep');
    setNewSectionName('');
    setSectionModal(false);
    showToast(tc('actions.save'), 'success');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight">{t('title')}</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">{t('subtitle')}</p>
        </div>
        {canManage && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSectionModal(true)}
              className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
            >
              <FolderPlus className="w-4 h-4" />
              <span>{t('addSection')}</span>
            </button>
            <button
              type="button"
              onClick={openCreateItem}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{t('addItem')}</span>
            </button>
          </div>
        )}
      </div>

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setCategoryFilter('all')}
          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
            categoryFilter === 'all'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          {tc('actions.all')}
        </button>
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategoryFilter(cat)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              categoryFilter === cat
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {t(`categories.${cat}`)}
          </button>
        ))}
      </div>

      {/* Checklist Templates List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredItems.length === 0 ? (
          <div className="md:col-span-2 p-8 text-center rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 text-sm text-slate-500">
            {tc('common.noData')}
          </div>
        ) : (
          filteredItems.map((item) => {
            const sec = activeData.sections.find((s) => s.id === item.sectionId);
            const emp = companyEmployees.find((e) => e.id === item.assignedEmployeeId);
            return (
              <div
                key={item.id}
                className="p-5 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      <span>{t(`categories.${item.category}`)}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{sec?.name || '-'}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="font-mono-num">v{item.version}</span>
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                      {item.title}
                    </h3>
                  </div>
                  {canManage && (
                    <button
                      type="button"
                      onClick={() => openEditItem(item)}
                      aria-label={t('editItem')}
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {item.description}
                </p>

                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <div>
                    <span className={item.priority === 'critical' ? 'text-red-600 dark:text-red-400 font-semibold' : ''}>
                      {tc(`status.${item.priority}`)}
                    </span>
                    <span aria-hidden="true"> · </span>
                    <span className="font-mono-num">{item.deadline}</span>
                    {emp && (
                      <>
                        <span aria-hidden="true"> · </span>
                        <span>{emp.fullName}</span>
                      </>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                    {item.requirePhoto && <span>{t('workflow.photoEvidence')}</span>}
                    {item.requireTemp && (
                      <span className="font-mono-num">
                        {item.tempMin}°C–{item.tempMax}°C
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Kitchen Sections Grid */}
      <section className="p-5 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 space-y-4">
        <h2 className="text-sm font-semibold flex items-center gap-2">
          <Layers className="w-4 h-4 text-slate-500" />
          <span>{t('sectionsTitle')}</span>
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {activeSections.map((sec) => (
            <div
              key={sec.id}
              className="px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2"
            >
              <span className="text-xs font-medium truncate">{sec.name}</span>
              {canManage && (
                <button
                  type="button"
                  onClick={() => updateSection(sec.id, sec.name, 'archived')}
                  className="text-[11px] text-slate-400 hover:text-red-500 shrink-0 cursor-pointer"
                >
                  {tc('actions.delete')}
                </button>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Add Section Modal */}
      {sectionModal && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <h3 className="text-base font-semibold">{t('addSection')}</h3>
            <form onSubmit={handleAddSection} className="space-y-3">
              <input
                type="text"
                required
                value={newSectionName}
                onChange={(e) => setNewSectionName(e.target.value)}
                placeholder={t('sectionName')}
                className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
              />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setSectionModal(false)} className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg cursor-pointer">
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

      {/* Add/Edit Checklist Template Modal */}
      {itemModal && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4 my-8">
            <div className="space-y-1">
              <h3 className="text-base font-semibold">{editingItem ? t('editItem') : t('addItem')}</h3>
              {editingItem && <p className="text-xs text-slate-500">{t('versionNotice')}</p>}
            </div>
            <form onSubmit={handleSaveItem} className="space-y-3">
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={t('fields.taskName')}
                className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
              />
              <textarea
                rows={2}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t('fields.description')}
                className="w-full px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
              />
              <div className="grid grid-cols-2 gap-3">
                <select value={category} onChange={(e) => setCategory(e.target.value as ChecklistCategory)} className="px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700">
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>{t(`categories.${cat}`)}</option>
                  ))}
                </select>
                <select value={sectionId} onChange={(e) => setSectionId(e.target.value)} className="px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700">
                  {activeSections.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
                <select value={assignedEmployeeId} onChange={(e) => setAssignedEmployeeId(e.target.value)} className="px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700">
                  {companyEmployees.map((emp) => (
                    <option key={emp.id} value={emp.id}>{emp.fullName} ({emp.employeeCode})</option>
                  ))}
                </select>
                <select value={priority} onChange={(e) => setPriority(e.target.value as PriorityLevel)} className="px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700">
                  <option value="low">{tc('status.low')}</option>
                  <option value="normal">{tc('status.normal')}</option>
                  <option value="high">{tc('status.high')}</option>
                  <option value="critical">{tc('status.critical')}</option>
                </select>
                <input type="time" value={deadline} onChange={(e) => setDeadline(e.target.value)} className="px-3 py-2 text-sm font-mono-num rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700" />
                <select value={recurrence} onChange={(e) => setRecurrence(e.target.value as 'daily' | 'weekly' | 'shift' | 'once')} className="px-3 py-2 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700">
                  <option value="daily">Daily</option>
                  <option value="shift">Shift</option>
                  <option value="weekly">Weekly</option>
                  <option value="once">Once</option>
                </select>
              </div>
              <div className="flex flex-wrap gap-4 pt-1">
                <label className="flex items-center gap-2 text-xs">
                  <input type="checkbox" checked={requirePhoto} onChange={(e) => setRequirePhoto(e.target.checked)} />
                  <span>{t('fields.requirePhoto')}</span>
                </label>
                <label className="flex items-center gap-2 text-xs">
                  <input type="checkbox" checked={requireTemp} onChange={(e) => setRequireTemp(e.target.checked)} />
                  <span>{t('fields.requireTemp')}</span>
                </label>
              </div>
              {requireTemp && (
                <div className="grid grid-cols-2 gap-3">
                  <input type="number" step="0.1" value={tempMin} onChange={(e) => setTempMin(e.target.value)} placeholder={t('fields.tempMin')} className="px-3 py-2 text-sm font-mono-num rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700" />
                  <input type="number" step="0.1" value={tempMax} onChange={(e) => setTempMax(e.target.value)} placeholder={t('fields.tempMax')} className="px-3 py-2 text-sm font-mono-num rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700" />
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setItemModal(false)} className="px-4 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg cursor-pointer">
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
