import { useState, type ReactNode } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Copy,
  ExternalLink,
  FileText,
} from 'lucide-react';
import type { UILanguage } from '../types/phone';

export interface GuideLinkAction {
  label: string;
  href: string;
}

export interface GuideCopyBox {
  value: string;
  hint?: string;
}

export interface GuideStepItem {
  title: string;
  description: string;
  links?: GuideLinkAction[];
  copyBoxes?: GuideCopyBox[];
  inlineAction?: ReactNode;
}

export interface GuideTroubleItem {
  problem: string;
  fix: string;
}

interface SetupGuideStepsProps {
  title: string;
  lang: UILanguage;
  defaultOpen?: boolean;
  steps: GuideStepItem[];
  footnote?: string;
  commonProblems?: GuideTroubleItem[];
}

export function CopyValueRow({
  value,
  hint,
  lang,
}: {
  value: string;
  hint?: string;
  lang: UILanguage;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard denial in non-HTTPS contexts
    }
  };

  return (
    <div className="space-y-1">
      <div className="flex items-center gap-2">
        <code className="flex-1 min-w-0 truncate rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B111E] px-3 py-2 font-mono text-xs text-slate-800 dark:text-slate-200 select-all">
          {value}
        </code>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
              <span className="text-emerald-600 dark:text-emerald-400">
                {lang === 'bn' ? 'কপি হয়েছে' : 'Copied'}
              </span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{lang === 'bn' ? 'কপি' : 'Copy'}</span>
            </>
          )}
        </button>
      </div>
      {hint && <p className="text-[11px] text-slate-500 dark:text-slate-400">{hint}</p>}
    </div>
  );
}

export function SetupGuideSteps({
  title,
  lang,
  defaultOpen = false,
  steps,
  footnote,
  commonProblems,
}: SetupGuideStepsProps) {
  const [open, setOpen] = useState(defaultOpen);
  const [showProblems, setShowProblems] = useState(false);

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#0C1322] overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-xs font-semibold text-amber-700 dark:text-amber-400 hover:bg-slate-100/70 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
      >
        <span className="flex items-center gap-2">
          <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{title}</span>
        </span>
        {open ? (
          <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" />
        ) : (
          <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
        )}
      </button>

      {open && (
        <div className="border-t border-slate-200 dark:border-slate-800/90 px-4 py-4 space-y-4">
          <ol className="space-y-4">
            {steps.map((step, idx) => {
              const isLast = idx === steps.length - 1;
              return (
                <li key={idx} className="relative flex gap-3.5">
                  {/* Numbered coral/red circular badge + vertical timeline connector */}
                  <div className="flex flex-col items-center shrink-0">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-orange-500 to-rose-600 text-[11px] font-bold text-white shadow-xs">
                      {idx + 1}
                    </span>
                    {!isLast && (
                      <span
                        aria-hidden="true"
                        className="mt-1.5 w-px flex-1 bg-slate-300 dark:bg-slate-800"
                      />
                    )}
                  </div>

                  {/* Step Body */}
                  <div className={`min-w-0 flex-1 space-y-2 ${isLast ? '' : 'pb-1'}`}>
                    <div className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                      {step.title}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {step.description}
                    </p>

                    {step.links && step.links.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        {step.links.map((lnk) => (
                          <a
                            key={lnk.href + lnk.label}
                            href={lnk.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:border-orange-500/60 hover:text-orange-600 dark:hover:text-orange-400 transition-colors whitespace-nowrap"
                          >
                            <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>{lnk.label}</span>
                          </a>
                        ))}
                      </div>
                    )}

                    {step.copyBoxes && step.copyBoxes.length > 0 && (
                      <div className="space-y-2 pt-0.5">
                        {step.copyBoxes.map((box) => (
                          <CopyValueRow
                            key={box.value}
                            value={box.value}
                            hint={box.hint}
                            lang={lang}
                          />
                        ))}
                      </div>
                    )}

                    {step.inlineAction && <div className="pt-1">{step.inlineAction}</div>}
                  </div>
                </li>
              );
            })}
          </ol>

          {footnote && (
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed pt-1">
              {footnote}
            </p>
          )}

          {commonProblems && commonProblems.length > 0 && (
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
              <button
                type="button"
                onClick={() => setShowProblems((v) => !v)}
                aria-expanded={showProblems}
                className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer"
              >
                <span>{lang === 'bn' ? 'সাধারণ সমস্যা ও সমাধান (Common problems)' : 'Common problems'}</span>
                {showProblems ? (
                  <ChevronDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                )}
              </button>
              {showProblems && (
                <div className="border-t border-slate-200 dark:border-slate-800 px-3.5 py-3 space-y-2.5">
                  {commonProblems.map((item, idx) => (
                    <div key={idx} className="space-y-0.5 text-xs">
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {item.problem}
                      </div>
                      <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                        {item.fix}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
