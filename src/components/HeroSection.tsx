import React, { useEffect, useState } from 'react';
import type { SiteContent, SiteSettings } from '../types';
import { isSafeUrl } from '../lib/db';

interface HeroSectionProps {
  siteSettings: SiteSettings;
  siteContent: SiteContent;
}

export function HeroSection({ siteSettings, siteContent }: HeroSectionProps) {
  const [bannerError, setBannerError] = useState(false);
  const bannerUrl = (siteSettings.heroBannerUrl || '').trim();
  const showBannerImage = Boolean(bannerUrl && isSafeUrl(bannerUrl) && !bannerError);

  useEffect(() => {
    setBannerError(false);
  }, [bannerUrl]);

  return (
    <section
      aria-label="Welcome banner"
      className="relative rounded-3xl overflow-hidden border border-[#c9a227]/60 shadow-sm bg-[#0d5c3f] islamic-pattern-dark text-white"
    >
      {showBannerImage && (
        <>
          <img
            src={bannerUrl}
            alt={siteSettings.siteName}
            onError={() => setBannerError(true)}
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#083b28]/92 via-[#0d5c3f]/84 to-[#083b28]/82" />
        </>
      )}

      <div className="relative px-6 py-8 sm:px-10 sm:py-10 text-center max-w-3xl mx-auto space-y-3.5">
        <p
          dir="rtl"
          lang="ar"
          className="font-arabic text-2xl sm:text-3xl text-white leading-relaxed"
        >
          بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
        </p>

        <div className="gold-hairline max-w-[200px] mx-auto" />

        <div className="space-y-2">
          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
            {siteSettings.siteName}
          </h1>
          <p className="text-sm sm:text-base font-semibold text-white/95">
            {siteSettings.tagline}
          </p>
          {siteContent.heroSubtitle && (
            <p className="text-xs sm:text-sm text-white/90 max-w-2xl mx-auto leading-relaxed pt-0.5">
              {siteContent.heroSubtitle}
            </p>
          )}
        </div>

        {siteContent.announcementBanner && (
          <div className="pt-2">
            <div className="inline-block px-4 py-2 rounded-xl bg-[#083b28]/90 border border-[#c9a227] text-white text-xs font-semibold">
              {siteContent.announcementBanner}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
