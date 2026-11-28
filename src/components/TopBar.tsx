import { Check, Copy } from 'lucide-react';
import { UILanguage } from '../types/phone';

interface TopBarProps {
  activeSection: 'import' | 'gallery' | 'overview' | 'specs' | 'export';
  onSelectSection: (
    section: 'import' | 'gallery' | 'overview' | 'specs' | 'export'
  ) => void;
  onCopyHtml: () => void;
  copied: boolean;
  lang: UILanguage;
}

export function TopBar({
  activeSection,
  onSelectSection,
  onCopyHtml,
  copied,
  lang,
}: TopBarProps) {
  const navItems: Array<{
    id: 'import' | 'gallery' | 'specs' | 'export';
    labelEn: string;
    labelBn: string;
  }> = [
    { id: 'import', labelEn: 'URL Import', labelBn: 'লিংক ইম্পোর্ট' },
    { id: 'gallery', labelEn: 'Gallery', labelBn: 'ছবি ও স্লাইডার' },
    { id: 'specs', labelEn: 'Specs', labelBn: 'স্পেসিফিকেশন' },
    { id: 'export', labelEn: 'Export', labelBn: 'HTML কোড' },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-8 px-4 py-3 sm:px-6">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            onSelectSection('gallery');
          }}
          className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          SpecPress Studio
        </a>

        <nav
          className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
          aria-label="Workspace sections"
        >
          {navItems.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
                className={`min-h-[28px] py-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                  isActive
                    ? 'border-amber-600 text-slate-900 font-semibold'
                    : 'border-transparent hover:text-slate-900'
                }`}
              >
                {lang === 'bn' ? item.labelBn : item.labelEn}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onCopyHtml}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                <span>{lang === 'bn' ? 'কপি হয়েছে' : 'Copied HTML'}</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{lang === 'bn' ? 'Blogger HTML কপি' : 'Copy Blogger HTML'}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
