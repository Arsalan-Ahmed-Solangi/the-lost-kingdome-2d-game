import React, { useState } from 'react';
import { Compass, Map, Play, Settings, Volume2, VolumeX } from 'lucide-react';
import { SaveProgress } from '../../types/game';

interface TitleScreenProps {
  saveProgress: SaveProgress;
  muted: boolean;
  onStartAdventure: () => void;
  onContinue: () => void;
  onOpenMissions: () => void;
  onOpenSettings: () => void;
  onToggleMute: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  saveProgress,
  muted,
  onStartAdventure,
  onContinue,
  onOpenMissions,
  onOpenSettings,
  onToggleMute,
}) => {
  const [imgError, setImgError] = useState(false);
  const canContinue = saveProgress.unlockedMission > 1 || saveProgress.completedMissions.length > 0;

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between pointer-events-auto">
      {/* Fallback / atmospheric underlayer image if WebGL is still warming up */}
      {!imgError && (
        <img
          src="/src/assets/images/lost_kingdom_hero_1796756014497.jpg"
          alt="Overgrown ancient temple hidden inside a tropical jungle"
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="absolute inset-0 w-full h-full object-cover opacity-30 pointer-events-none"
        />
      )}

      {/* Measured contrast scrim so typography is crisp over the live 3D flyby */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 50% 42%, rgba(9,15,11,0.35) 0%, rgba(9,15,11,0.78) 65%, rgba(7,11,8,0.94) 100%)',
        }}
      />

      {/* Minimal Top Bar */}
      <header className="relative z-10 flex items-center justify-between px-8 py-6">
        <div className="flex items-center gap-3 text-sm text-[#c7b992]">
          <Compass className="w-4 h-4 text-[#d4af37]" />
          <span>Aethel-Zul Expedition</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular">5 Chapters</span>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#e7dcc0] bg-[#111b15]/90 border border-[#8c6b2f]/45 rounded hover:border-[#d4af37] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {muted ? <VolumeX className="w-4 h-4 text-[#d4af37]" /> : <Volume2 className="w-4 h-4 text-[#d4af37]" />}
            <span>{muted ? 'Muted' : 'Audio On'}</span>
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#e7dcc0] bg-[#111b15]/90 border border-[#8c6b2f]/45 rounded hover:border-[#d4af37] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Settings className="w-4 h-4 text-[#d4af37]" />
            <span>Settings</span>
          </button>
        </div>
      </header>

      {/* Center Hero Lockup */}
      <main className="relative z-10 flex flex-col items-center justify-center px-6 text-center max-w-3xl mx-auto">
        <p className="text-xs sm:text-sm tracking-[0.28em] text-[#d4af37] font-medium mb-3">
          SECRETS OF AN ANCIENT CIVILIZATION
        </p>

        <h1
          className="font-display text-5xl sm:text-7xl font-bold tracking-[0.12em] text-[#f7eed6] mb-5"
          style={{ textShadow: '0 6px 28px rgba(0, 0, 0, 0.75)' }}
        >
          LOST KINGDOM
        </h1>

        <div className="w-48 h-px bg-gradient-to-r from-transparent via-[#d4af37] to-transparent mb-6" />

        <p className="text-base sm:text-lg text-[#ded3b6] italic max-w-xl leading-relaxed mb-10">
          &ldquo;Some kingdoms are not lost. They are waiting to be discovered.&rdquo;
        </p>

        {/* Primary Action Cluster */}
        <div className="flex flex-wrap items-center justify-center gap-4">
          <button
            type="button"
            onClick={onStartAdventure}
            className="flex items-center gap-3 px-8 py-4 text-sm sm:text-base font-bold tracking-wider text-[#0c120d] bg-gradient-to-b from-[#e8c564] to-[#b8892a] border border-[#f5dc93] rounded shadow-lg hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap shrink-0"
          >
            <Play className="w-5 h-5 fill-current" />
            <span>START ADVENTURE</span>
          </button>

          {canContinue && (
            <button
              type="button"
              onClick={onContinue}
              className="flex items-center gap-2.5 px-6 py-4 text-sm font-semibold text-[#f2ead3] bg-[#142018]/95 border border-[#d4af37]/60 rounded hover:bg-[#1c2d22] hover:border-[#d4af37] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Continue (Chapter {saveProgress.unlockedMission})</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenMissions}
            className="flex items-center gap-2.5 px-6 py-4 text-sm font-medium text-[#e4d8b8] bg-[#111b15]/92 border border-[#8c6b2f]/50 rounded hover:border-[#d4af37] hover:text-[#f7eed6] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Map className="w-4 h-4 text-[#d4af37]" />
            <span>Mission Select</span>
          </button>
        </div>
      </main>

      {/* Subtle Footer */}
      <footer className="relative z-10 flex items-center justify-between px-8 py-5 text-xs text-[#a59b7e]">
        <span>WASD Move · Mouse Camera · Space Jump &amp; Climb · Shift Sprint · E Interact · Click Combat</span>
        {saveProgress.completedMissions.length > 0 && (
          <span className="font-mono-tabular text-[#d4af37]">
            Completed {saveProgress.completedMissions.length} / 5 Chapters
          </span>
        )}
      </footer>
    </div>
  );
};
