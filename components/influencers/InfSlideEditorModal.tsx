import React, { useState } from 'react';
import { useI18n } from '../../i18n';
import type { CarouselSlide } from '../../services/influencers/types';
import { renderSlidePreview } from '../../services/production/exportSlides';
import { updateCarouselSlides, getTask } from '../../services/influencers/tasks';

interface InfSlideEditorModalProps {
  taskId: string;
  slide: CarouselSlide;
  slideIndex: number;
  total: number;
  caption: string;
  onClose: () => void;
}

const FIELD_LABELS: Record<keyof Pick<CarouselSlide, 'intro' | 'line1' | 'hero' | 'line2' | 'badge'>, string> = {
  intro: 'تمهيد',
  line1: 'سطر ١',
  hero: 'الكلمة البطلة',
  line2: 'سطر ٢',
  badge: 'بادج',
};

const InfSlideEditorModal: React.FC<InfSlideEditorModalProps> = ({
  taskId, slide, slideIndex, total, onClose,
}) => {
  const { t } = useI18n();
  const [draft, setDraft] = useState({ ...slide });
  const [previewKey, setPreviewKey] = useState(0);

  const updateField = (field: keyof typeof draft, value: string) => {
    const next = { ...draft, [field]: value };
    setDraft(next);
    const task = getTask(taskId);
    if (!task?.result || !('slides' in task.result)) return;
    const slides = [...task.result.slides];
    slides[slideIndex] = next;
    updateCarouselSlides(taskId, slides);
    setPreviewKey((k) => k + 1);
  };

  const inputCls = 'w-full bg-gray-950 border border-gray-700 rounded-xl px-4 py-3 text-white text-sm focus:border-orange-500 focus:outline-none text-right';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in">
      <div className="bg-gray-900 border border-gray-700 rounded-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto shadow-2xl">
        {/* Modal header */}
        <div className="p-5 border-b border-gray-800 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-white font-bold text-lg flex items-center gap-2">
              {t('inf.editor.modalTitle')} ({slideIndex + 1}/{total}) ✨
            </h2>
            <p className="text-gray-500 text-sm mt-1">{t('inf.editor.modalSub')}</p>
          </div>
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-full bg-orange-600 hover:bg-orange-500 text-white text-sm font-bold transition"
          >
            {t('inf.editor.done')}
          </button>
        </div>

        <div className="p-5 grid md:grid-cols-2 gap-6">
          {/* Live white preview — left in LTR, right in RTL via dir on parent */}
          <div className="flex flex-col items-center order-2 md:order-1">
            <p className="text-gray-500 text-xs mb-3 self-start">{t('inf.editor.preview')}</p>
            <div className="bg-white rounded-2xl overflow-hidden shadow-2xl w-full max-w-[280px] aspect-[4/5] border border-gray-200">
              <img
                key={previewKey}
                src={renderSlidePreview(draft, slideIndex, total)}
                alt="preview"
                className="w-full h-full object-contain"
              />
            </div>
            <button className="mt-4 px-4 py-2 rounded-full border border-orange-700/60 text-orange-400 text-xs hover:bg-orange-900/20 transition">
              {t('inf.requestCover')}
            </button>
          </div>

          {/* RTL fields */}
          <div className="space-y-3 order-1 md:order-2" dir="rtl">
            {(Object.keys(FIELD_LABELS) as (keyof typeof FIELD_LABELS)[]).map((field) => (
              <div key={field}>
                <label className="text-gray-400 text-xs block mb-1.5">{FIELD_LABELS[field]}</label>
                <input
                  className={inputCls}
                  value={draft[field]}
                  onChange={(e) => updateField(field, e.target.value)}
                />
              </div>
            ))}
          </div>
        </div>

        <div className="p-5 border-t border-gray-800 flex justify-end gap-3">
          <button className="px-4 py-2 rounded-full bg-gray-800 hover:bg-gray-700 text-gray-300 text-sm transition">
            {t('inf.editor.regenerate')}
          </button>
        </div>
      </div>
    </div>
  );
};

export default InfSlideEditorModal;
