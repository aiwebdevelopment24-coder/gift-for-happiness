import React, { useMemo } from 'react';
import { BookOpen, ScrollText } from 'lucide-react';
import { getDailyEntry } from '../data/daily-ayah-hadith';

// Display-only Bengali conversion. The dataset file itself is never changed:
// every number and hadith source name is converted to Bengali only here.
const BENGALI_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

const toBengaliDigits = (value: number | string): string =>
  String(value).replace(/[0-9]/g, (d) => BENGALI_DIGITS[Number(d)]);

const formatSourceBengali = (source: string): string => {
  if (source.includes('Bukhari')) return 'সহিহ বুখারী';
  if (source.includes('Muslim')) return 'সহিহ মুসলিম';
  if (source.includes('Tirmidhi')) return 'জামে তিরমিজি';
  return source;
};

export function DailySection() {
  const { ayah, hadith } = useMemo(() => getDailyEntry(), []);

  return (
    <section aria-label="Daily Ayah and Hadith" className="space-y-4">
      <div className="flex items-center gap-3">
        <div className="gold-hairline flex-1" />
        <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#083b28]">
          Daily Reflection
        </span>
        <div className="gold-hairline flex-1" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Daily Ayah Card */}
        <article className="bg-white rounded-3xl border border-[#e6dfd0] shadow-sm overflow-hidden flex flex-col">
          <div className="px-6 py-3.5 bg-[#faf7f0] border-b border-[#ece5d5] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-xl bg-[#0d5c3f] text-[#c9a227] flex items-center justify-center shrink-0">
                <BookOpen className="w-3.5 h-3.5" />
              </span>
              <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-[#083b28]">
                Daily Ayah
              </h2>
            </div>
            <span className="text-[11px] font-semibold text-stone-800 bg-white border border-[#c9a227]/70 px-2.5 py-0.5 rounded-lg">
              {ayah.theme}
            </span>
          </div>
          <div className="p-6 flex-1 flex flex-col justify-between space-y-5">
            <div className="space-y-4">
              <p
                dir="rtl"
                lang="ar"
                className="font-arabic text-2xl sm:text-[26px] leading-[2.15] text-right text-[#083b28]"
              >
                {ayah.arabic}
              </p>
              <div className="gold-hairline" />
              <p className="text-sm sm:text-[15px] leading-relaxed text-stone-800">
                {ayah.meaning_bengali}
              </p>
            </div>
            <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-600 border-t border-stone-200/70">
              <span className="font-semibold text-[#0d5c3f] tabular-nums">
                {ayah.surah} · {toBengaliDigits(ayah.surah_number)}:{toBengaliDigits(ayah.ayah_number)}
              </span>
              {ayah.partial && ayah.partial_note && (
                <span className="text-[11px] italic text-stone-600">
                  {ayah.partial_note}
                </span>
              )}
            </div>
          </div>
        </article>

        {/* Daily Hadith Card */}
        <article className="bg-white rounded-3xl border border-[#e6dfd0] shadow-sm overflow-hidden flex flex-col">
          <div className="px-6 py-3.5 bg-[#faf7f0] border-b border-[#ece5d5] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-xl bg-[#0d5c3f] text-[#c9a227] flex items-center justify-center shrink-0">
                <ScrollText className="w-3.5 h-3.5" />
              </span>
              <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-[#083b28]">
                Daily Hadith
              </h2>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wide text-[#083b28] bg-emerald-50 border border-emerald-300 px-2 py-0.5 rounded-lg">
                সহিহ
              </span>
              <span className="text-[11px] font-semibold text-stone-800 bg-white border border-[#c9a227]/70 px-2.5 py-0.5 rounded-lg">
                {hadith.theme}
              </span>
            </div>
          </div>
          <div className="p-6 flex-1 flex flex-col justify-between space-y-5">
            <div className="space-y-4">
              <p
                dir="rtl"
                lang="ar"
                className="font-arabic text-2xl sm:text-[26px] leading-[2.15] text-right text-[#083b28]"
              >
                {hadith.arabic}
              </p>
              <div className="gold-hairline" />
              <p className="text-sm sm:text-[15px] leading-relaxed text-stone-800">
                {hadith.meaning_bengali}
              </p>
            </div>
            <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-600 border-t border-stone-200/70">
              <span className="font-semibold text-[#0d5c3f] tabular-nums">
                {formatSourceBengali(hadith.source)} · হাদিস {toBengaliDigits(hadith.number)}
              </span>
              {hadith.partial && hadith.partial_note && (
                <span className="text-[11px] italic text-stone-600">
                  {hadith.partial_note}
                </span>
              )}
            </div>
          </div>
        </article>
      </div>
    </section>
  );
}
