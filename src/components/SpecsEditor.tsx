import { useState } from 'react';
import { ChevronDown, ChevronRight, Plus, Trash2 } from 'lucide-react';
import { SpecSection, UILanguage } from '../types/phone';

interface SpecsEditorProps {
  sections: SpecSection[];
  onChangeSections: (next: SpecSection[]) => void;
  lang: UILanguage;
}

export function SpecsEditor({
  sections,
  onChangeSections,
  lang,
}: SpecsEditorProps) {
  const [openSectionId, setOpenSectionId] = useState<string>(
    sections[0]?.id ?? 'pr-general'
  );

  const updateRow = (
    sectionId: string,
    rowId: string,
    field: 'label' | 'value',
    nextVal: string
  ) => {
    onChangeSections(
      sections.map((sec) =>
        sec.id === sectionId
          ? {
              ...sec,
              rows: sec.rows.map((r) =>
                r.id === rowId ? { ...r, [field]: nextVal } : r
              ),
            }
          : sec
      )
    );
  };

  const addRow = (sectionId: string) => {
    onChangeSections(
      sections.map((sec) =>
        sec.id === sectionId
          ? {
              ...sec,
              rows: [
                ...sec.rows,
                {
                  id: `row-${Date.now()}`,
                  label: 'Feature',
                  value: 'Details',
                },
              ],
            }
          : sec
      )
    );
  };

  const deleteRow = (sectionId: string, rowId: string) => {
    onChangeSections(
      sections.map((sec) =>
        sec.id === sectionId
          ? {
              ...sec,
              rows: sec.rows.filter((r) => r.id !== rowId),
            }
          : sec
      )
    );
  };

  return (
    <div className="space-y-4">
      <div className="border-b border-slate-200 pb-4">
        <h2 className="font-display text-base font-bold text-slate-900">
          {lang === 'bn'
            ? '৩. সম্পূর্ণ স্পেসিফিকেশন টেবিল এডিটর'
            : '3. Full Specification Tables (14 Sections)'}
        </h2>
        <p className="mt-1 text-xs text-slate-600">
          {lang === 'bn'
            ? 'যেকোনো সেকশনে ক্লিক করে র‍্যাম, রম, প্রসেসর, ক্যামেরা, ব্যাটারি বা দামের তথ্য পরিবর্তন করুন।'
            : 'Click any specification section below to edit, add, or remove hardware rows.'}
        </p>
      </div>

      <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
        {sections.map((section) => {
          const isOpen = openSectionId === section.id;
          return (
            <div key={section.id}>
              <button
                type="button"
                onClick={() => setOpenSectionId(isOpen ? '' : section.id)}
                aria-expanded={isOpen}
                className="flex w-full items-center justify-between px-4 py-3 text-left text-sm font-semibold text-slate-900 hover:bg-slate-50 cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  {isOpen ? (
                    <ChevronDown className="h-4 w-4 text-slate-500" aria-hidden="true" />
                  ) : (
                    <ChevronRight className="h-4 w-4 text-slate-500" aria-hidden="true" />
                  )}
                  <span>{section.title}</span>
                </span>
                <span className="text-xs font-normal text-slate-600 tabular-nums">
                  {section.rows.length} {lang === 'bn' ? 'টি তথ্য' : 'rows'}
                </span>
              </button>

              {isOpen && (
                <div className="border-t border-slate-100 bg-slate-50/60 px-4 py-3 space-y-2.5">
                  {section.rows.map((row) => (
                    <div
                      key={row.id}
                      className="grid grid-cols-1 gap-2 sm:grid-cols-12 sm:items-center"
                    >
                      <input
                        type="text"
                        value={row.label}
                        onChange={(e) =>
                          updateRow(section.id, row.id, 'label', e.target.value)
                        }
                        aria-label={`${section.title} label`}
                        className="sm:col-span-4 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 focus:border-amber-500 focus:outline-none"
                      />
                      <input
                        type="text"
                        value={row.value}
                        onChange={(e) =>
                          updateRow(section.id, row.id, 'value', e.target.value)
                        }
                        aria-label={`${section.title} ${row.label} value`}
                        className="sm:col-span-7 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-amber-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => deleteRow(section.id, row.id)}
                        aria-label={`Remove ${row.label}`}
                        className="sm:col-span-1 inline-flex items-center justify-center rounded-md p-2 text-rose-700 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}

                  <button
                    type="button"
                    onClick={() => addRow(section.id)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{lang === 'bn' ? 'নতুন সারি যোগ করুন' : 'Add row'}</span>
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
