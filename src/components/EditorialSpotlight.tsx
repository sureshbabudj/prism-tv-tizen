import { memo } from 'react';
import { useCatalogStore } from '../store';
import type { NavTabId } from '../types/channel';

interface EditorialSpotlightProps {
  activeTab: NavTabId;
  selectedOtherLanguageLabel: string | null;
  hidden: boolean;
}

export const EditorialSpotlight = memo(function EditorialSpotlight({
  activeTab,
  selectedOtherLanguageLabel,
  hidden,
}: EditorialSpotlightProps) {
  const focusedChannel = useCatalogStore((s) => s.focusedChannel);
  const isLoading = useCatalogStore((s) => s.isLoading);
  const catalogError = useCatalogStore((s) => s.error);

  return (
    <section
      className={`relative z-10 mt-6 mb-3 flex h-20 items-end justify-between px-1 ${
        hidden ? 'invisible pointer-events-none opacity-0' : ''
      }`}
    >
      {focusedChannel ? (
        <div className="min-w-0">
          <div className="flex items-center space-x-3 text-sm font-medium text-prism-muted">
            <span className="inline-flex items-center space-x-1.5 font-semibold tracking-wider text-red-400">
              <span className="h-2 w-2 rounded-full bg-prism-live" />
              <span>LIVE</span>
            </span>
            <span>·</span>
            <span className="uppercase tracking-wider text-prism-text/80">
              {focusedChannel.primaryGenre}
            </span>
            <span>·</span>
            <span>
              {focusedChannel.languages.join(', ').toUpperCase() || 'GLOBAL'}
            </span>
            <span>·</span>
            <span className="text-white/90">{focusedChannel.bestQuality}</span>
            {focusedChannel.streams.length > 1 && (
              <>
                <span>·</span>
                <span>{focusedChannel.streams.length} feeds</span>
              </>
            )}
          </div>
          <h2 className="mt-1 truncate text-4xl font-bold tracking-tight text-white">
            {focusedChannel.name}
          </h2>
        </div>
      ) : (
        <div>
          <h2 className="text-4xl font-bold tracking-tight text-white">
            {activeTab === 'other-languages' && selectedOtherLanguageLabel
              ? selectedOtherLanguageLabel
              : activeTab === 'home'
                ? 'Live TV'
                : activeTab === 'tamil'
                  ? 'Tamil'
                  : activeTab === 'english'
                    ? 'English'
                    : activeTab === 'favorites'
                      ? 'Favorites'
                      : 'Search'}
          </h2>
          {isLoading && (
            <p className="mt-1 text-base text-prism-muted">
              Loading live TV catalog...
            </p>
          )}
          {catalogError && (
            <p className="mt-1 text-base text-red-300">{catalogError}</p>
          )}
        </div>
      )}
    </section>
  );
});
