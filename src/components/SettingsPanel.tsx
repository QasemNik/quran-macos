import { useCallback, useRef, useState } from 'react';
import {
  Settings,
  Type,
  Check,
  Plus,
  Minus,
  X,
  Sun,
  Moon,
  Monitor,
  Copy,
  BookOpen,
  ChevronDown,
} from 'lucide-react';
import type { AppSettings, Theme, CopyNumberStyle, CopyReferenceStyle, CopyAyahBracketStyle } from '@/types/quran';
import {
  PickerModal,
  RadioOptionList,
  Section,
  Toggle,
} from '@/components/settings/SettingsPrimitives';
import { useDismissablePopup } from '@/components/settings/useDismissablePopup';
import ThemeSelect from '@/components/ThemeSelect';
import DrawerOverlay from '@/components/DrawerOverlay';
import { useDialogA11y } from '@/lib/dialogA11y';
import { QURAN_SCRIPTS } from '@/lib/quranScripts';
import { QURAN_FONTS, getQuranFontFamily } from '@/lib/quranFonts';

interface SettingsPanelProps {
  settings: AppSettings;
  onChange: (settings: AppSettings) => void;
  isOpen: boolean;
  onClose: () => void;
}

const copyStyles: { value: CopyNumberStyle; label: string }[] = [
  { value: 'plain', label: 'رقم عادي: 37' },
  { value: 'brackets', label: 'بين قوسين: ﴿37﴾' },
  { value: 'none', label: 'بدون رقم' },
];

const copyAyahBracketStyles: { value: CopyAyahBracketStyle; label: string }[] = [
  { value: 'curly', label: 'قوسان معقوفان { }' },
  { value: 'ornate', label: 'القوسان المزخرفان ﴿ ﴾' },
  { value: 'none', label: 'بدون أقواس' },
];

const copyReferenceStyles: { value: CopyReferenceStyle; label: string }[] = [
  { value: 'inline', label: 'مع النص' },
  { value: 'wordFootnote', label: 'الهامش  في Word' },
  { value: 'indesignFootnote', label: ' الهامش في InDesign' },
  { value: 'none', label: 'بدون مرجع' },
];

export default function SettingsPanel({ settings, onChange, isOpen, onClose }: SettingsPanelProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const scriptPopupRef = useRef<HTMLDivElement>(null);
  const fontPopupRef = useRef<HTMLDivElement>(null);
  const [scriptPopupRequested, setScriptPopupRequested] = useState(false);
  const [fontPopupRequested, setFontPopupRequested] = useState(false);
  const [fontSizeRequested, setFontSizeRequested] = useState(false);
  const scriptPopupOpen = isOpen && scriptPopupRequested;
  const fontSizeOpen = isOpen && fontSizeRequested;
  const fontPopupOpen = isOpen && fontPopupRequested;

  const closeScriptPopup = useCallback(() => setScriptPopupRequested(false), []);
  const closeFontPopup = useCallback(() => setFontPopupRequested(false), []);

  useDialogA11y({
    containerRef: panelRef,
    initialFocusRef: closeButtonRef,
    isOpen,
    resetScrollOnOpen: true,
  });
  useDismissablePopup({
    open: scriptPopupOpen,
    popupRef: scriptPopupRef,
    onClose: closeScriptPopup,
    checkedSelector: 'input[name="quranScript"]:checked',
  });
  useDismissablePopup({
    open: fontPopupOpen,
    popupRef: fontPopupRef,
    onClose: closeFontPopup,
    checkedSelector: 'input[name="quranFont"]:checked',
  });

  const update = (patch: Partial<AppSettings>) => onChange({ ...settings, ...patch });

  const selectedScript = QURAN_SCRIPTS.find((script) => script.id === settings.scriptId) ?? QURAN_SCRIPTS[0];
  const selectedFont = QURAN_FONTS.find((font) => font.id === settings.quranFontId) ?? QURAN_FONTS[0];

  return (
    <>
      {isOpen && <DrawerOverlay className="fixed z-40" onClose={onClose} />}
      <div
        ref={panelRef}
        role="dialog"
        aria-modal={isOpen}
        aria-hidden={!isOpen}
        aria-label="الإعدادات"
        tabIndex={-1}
        className={`fixed left-0 w-80 bg-(--bg-card) shadow-2xl z-50 flex flex-col transition-transform duration-300 overflow-hidden
           ${isOpen ? 'translate-x-0' : '-translate-x-full'}`}
        style={{
          top: 'var(--header-bottom, 0px)',
          bottom: 'var(--footer-height, 0px)',
        }}
      >
        <div className="shrink-0 bg-(--bg-card) border-b border-(--border) px-4 py-3 flex items-center justify-between z-10">
          <div className="flex items-center gap-2">
            <Settings className="w-5 h-5 text-(--accent)" />
            <h2 className="text-sm font-semibold">الإعدادات</h2>
          </div>
          <button ref={closeButtonRef} onClick={onClose} aria-label="إغلاق الإعدادات" className="p-1.5 rounded-lg hover:bg-(--border-light) transition-smooth">
            <X className="w-5 h-5 text-(--text-secondary)" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-6">
          {/* Theme */}
          <Section
            title="المظهر"
            icon={settings.theme === 'system' ? Monitor : settings.theme === 'light' ? Sun : Moon}
          >
            <ThemeSelect
              theme={settings.theme}
              onChange={(theme: Theme) => update({ theme })}
            />
          </Section>

       
          {/* Change Font Size */}
          <section>
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Type className="h-4 w-4 text-(--text-secondary)" />
                <h3 className="text-xs font-semibold uppercase tracking-wide text-(--text-secondary)">
                  حجم النص
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setFontSizeRequested((open) => !open)}
                aria-expanded={fontSizeOpen}
                aria-controls="font-size-panel"
                aria-label={fontSizeOpen ? 'إخفاء حجم النص' : 'إظهار حجم النص'}
                className="rounded-md p-1 text-(--text-secondary) hover:bg-(--border-light) transition-smooth"
              >
                <ChevronDown className={`h-4 w-4 transition-transform ${fontSizeOpen ? 'rotate-180' : ''}`} />
              </button>
            </div>

            {fontSizeOpen && (
              <div id="font-size-panel" className="rounded-xl border border-(--border) bg-(--bg-secondary) p-3">
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => update({ fontSize: Math.max(16, settings.fontSize - 2) })}
                    className="w-10 h-10 rounded-lg border border-var(--border) flex items-center justify-center hover:bg-(--border-light) transition-smooth"
                    aria-label="تصغير حجم النص"
                  >
                    <Minus className="w-4 h-4"/>
                  </button>
                  <div className="flex-1 text-center">
                    <span className="text-2xl font-bold text-(--accent-text)">{settings.fontSize}</span>
                    <span className="text-xs text-(--text-secondary) mr-1">px</span>
                  </div>
                  <button
                    onClick={() => update({ fontSize: Math.min(56, settings.fontSize + 2) })}
                    className="w-10 h-10 rounded-lg border border-var(--border) flex items-center justify-center hover:bg-(--border-light) transition-smooth"
                    aria-label="تكبير حجم النص"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
                <div className="mt-2">
                  <input
                    type="range"
                    min={16}
                    max={56}
                    step={2}
                    value={settings.fontSize}
                    onChange={(e) => update({ fontSize: Number(e.target.value) })}
                    className="w-full accent-(--accent)"
                    aria-label="حجم النص"
                  />
                </div>
              </div>
            )}
          </section>

          {/* Brackets around copied ayahs */}
          <Section title="الأقواس" icon={Copy}>
            <p className="text-xs leading-6 text-(--text-secondary) mb-2">
              وضع الآية بين القوسين
            </p>
            <RadioOptionList
              name="copyAyahBracketStyle"
              options={copyAyahBracketStyles}
              value={settings.copyAyahBracketStyle}
              onChange={(value) => update({ copyAyahBracketStyle: value })}
              ariaLabel="نوع أقواس الآية"
            />
          </Section>

          {/* Copy reference placement */}
          <Section title="موضع إدراج مرجع الآية" icon={Copy}>
            <RadioOptionList
              name="copyReferenceStyle"
              options={copyReferenceStyles}
              value={settings.copyReferenceStyle}
              onChange={(value) => update({ copyReferenceStyle: value })}
            />
          </Section>

          {/* Quran script */}
          <Section title="رسم النص" icon={BookOpen}>
            <div className="relative">
              <button
                type="button"
                aria-haspopup="dialog"
                aria-expanded={scriptPopupOpen}
                aria-controls="quran-script-popup"
                onClick={() => {
                  setFontPopupRequested(false);
                  setScriptPopupRequested((open) => !open);
                }}
                className={`w-full flex items-start gap-3 px-3 py-3 rounded-lg border text-right transition-smooth ${
                  scriptPopupOpen
                    ? 'border-(--accent) bg-(--accent)/5'
                    : 'border-(--border) hover:bg-(--bg-secondary)'
                }`}
              >
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-medium">{selectedScript.name}</span>
                  <span className="mt-0.5 block text-xs text-(--text-secondary)">{selectedScript.hint}</span>
                  <span
                    className="mt-2 block text-base leading-relaxed text-(--text-primary)"
                    dir="rtl"
                    style={{ fontFamily: getQuranFontFamily(settings.quranFontId, selectedScript.id) }}
                  >
                    {selectedScript.preview}
                  </span>
                </span>
                <ChevronDown className={`mt-0.5 h-4 w-4 shrink-0 text-(--text-secondary) transition-transform ${scriptPopupOpen ? 'rotate-180' : ''}`} />
              </button>
            </div>
          </Section>

          {/* Quran font */}
          <Section title="الخط" icon={Type}>
            <div className="relative">
              <button
                type="button"
                aria-haspopup="dialog"
                aria-expanded={fontPopupOpen}
                aria-controls="quran-font-popup"
                onClick={() => {
                  setScriptPopupRequested(false);
                  setFontPopupRequested((open) => !open);
                }}
                className={`w-full flex items-start gap-3 px-3 py-3 rounded-lg border text-right transition-smooth ${
                  fontPopupOpen
                    ? 'border-(--accent) bg-(--accent)/5'
                    : 'border-(--border) hover:bg-(--bg-secondary)'
                }`}
              >
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-medium">{selectedFont.name}</span>
                  <span className="mt-0.5 block text-xs text-(--text-secondary)">{selectedFont.hint}</span>
                  <span
                    className="mt-2 block text-base leading-relaxed text-(--text-primary)"
                    dir="rtl"
                    style={{ fontFamily: getQuranFontFamily(settings.quranFontId, settings.scriptId) }}
                  >
                    {selectedFont.preview}
                  </span>
                </span>
                <ChevronDown className={`mt-0.5 h-4 w-4 shrink-0 text-(--text-secondary) transition-transform ${fontPopupOpen ? 'rotate-180' : ''}`} />
              </button>
            </div>
          </Section>

          {/* Display Numbers */}
          <Section title="رقم الآية عند النسخ" icon={Copy}>
            <div className="space-y-2">
              {copyStyles.map((c) => (
                <button
                key={c.value}
                onClick={() => update({ copyNumberStyle: c.value })}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg border transition-smooth ${settings.copyNumberStyle === c.value
                  ? 'border-(--accent) bg-(--accent)/5'
                  : 'border-(--border) hover:bg-(--bg-secondary)'
                }`}
                >
                  <span className="text-sm font-medium">{c.label}</span>
                  {settings.copyNumberStyle === c.value && <Check className="w-4 h-4 text-(--accent)" />}
                </button>
              ))}

              {/* enable/disable numbers */}
              <div className="mt-3 flex items-center justify-between gap-3 rounded-lg border border-(--border) px-3 py-3">
                <div className="min-w-0">
                  <span className="block text-sm font-medium">
                    إظهار رقم الآية الأخيرة
                  </span>
                  <span className="mt-1 block text-xs text-(--text-secondary)">
                    يظهر الرقم بعد آخر آية كاملة في النص المنسوخ.
                  </span>
                </div>
                <Toggle
                  active={!settings.omitLastAyahNumber}
                  onClick={() => update({ omitLastAyahNumber: !settings.omitLastAyahNumber })}
                  label={settings.omitLastAyahNumber ? 'إظهار' : 'إخفاء'}
                />
              </div>
            </div>
          </Section>

        
          {/* Footer Source */}
          <div className="flex items-center justify-between gap-3
           text-xs text-(--text-secondary)">
            <a href="https://github.com/QasemNik/quran-lite/releases" target="_blank">
            <span dir="ltr" className="shrink-0 tabular-nums">
              v{__APP_VERSION__}
            </span>
            </a>
            <a
              href="https://tanzil.net"
              target="_blank"
              rel="noreferrer"
              className="inline rounded px-1 -mx-1 text-(--accent-dark)
             dark:bg-[color-mix(in_srgb,var(--accent-light)_15%,transparent)] pine-night:bg-[color-mix(in_srgb,var(--accent-light)_15%,transparent)] lapis-night:bg-[color-mix(in_srgb,var(--accent-light)_15%,transparent)] spiritual-green:bg-[color-mix(in_srgb,var(--accent-light)_15%,transparent)] midnight-gold:bg-[color-mix(in_srgb,var(--accent-light)_15%,transparent)]
             bg-[color-mix(in_srgb,var(--accent)_20%,transparent)]"
            >
              tanzil.net
            </a>
          </div>
        </div>

        {scriptPopupOpen && (
          <PickerModal
            id="quran-script-popup"
            title="رسم النص"
            ariaLabel="اختيار رسم النص"
            closeLabel="إغلاق قائمة رسم النص"
            radioName="quranScript"
            options={QURAN_SCRIPTS.map((option) => ({
              value: option.id,
              label: option.name,
              hint: option.hint,
              preview: option.preview,
              previewFontFamily: getQuranFontFamily(settings.quranFontId, option.id),
            }))}
            value={settings.scriptId}
            onSelect={(id) => {
              update({ scriptId: id });
              closeScriptPopup();
            }}
            onClose={closeScriptPopup}
            popupRef={scriptPopupRef}
          />
        )}

        {fontPopupOpen && (
          <PickerModal
            id="quran-font-popup"
            title="الخط"
            ariaLabel="اختيار الخط"
            closeLabel="إغلاق قائمة الخط"
            radioName="quranFont"
            options={QURAN_FONTS.map((option) => ({
              value: option.id,
              label: option.name,
              hint: option.hint,
              preview: option.preview,
              previewFontFamily: getQuranFontFamily(option.id, settings.scriptId),
            }))}
            value={settings.quranFontId}
            onSelect={(id) => {
              update({ quranFontId: id });
              closeFontPopup();
            }}
            onClose={closeFontPopup}
            popupRef={fontPopupRef}
          />
        )}
      </div>
    </>
  );
}