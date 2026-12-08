import React from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Check,
  Lock,
  Map,
  Play,
  RotateCcw,
  Settings,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AtmosphereMode, GameSettings, LoreModalData, MissionConfig, SaveProgress } from '../../types/game';
import { MISSIONS } from '../../game/missions';

// ----------------------------------------------------------------------------
// Pause Menu
// ----------------------------------------------------------------------------
export const PauseModal: React.FC<{
  mission: MissionConfig;
  onResume: () => void;
  onRestart: () => void;
  onOpenSettings: () => void;
  onOpenMissions: () => void;
  onQuitToTitle: () => void;
}> = ({ mission, onResume, onRestart, onOpenSettings, onOpenMissions, onQuitToTitle }) => (
  <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#060a07]/85 p-6 pointer-events-auto">
    <div className="w-full max-w-md bg-[#0f1913] border border-[#8c6b2f]/60 rounded-lg p-7 shadow-2xl">
      <div className="text-xs text-[#d4af37] tracking-wider mb-1">Chapter {mission.id} · Paused</div>
      <h2 className="font-display text-2xl font-bold text-[#f7eed6] mb-6">{mission.title}</h2>

      <div className="flex flex-col gap-3">
        <button
          type="button"
          onClick={onResume}
          className="flex items-center justify-center gap-2 w-full py-3 bg-[#d4af37] text-[#090f0b] font-bold rounded hover:brightness-110 transition-all cursor-pointer"
        >
          <Play className="w-4 h-4 fill-current" />
          <span>Resume Expedition</span>
        </button>

        <button
          type="button"
          onClick={onRestart}
          className="flex items-center justify-center gap-2 w-full py-2.5 bg-[#16241b] border border-[#8c6b2f]/50 text-[#f2ead3] font-medium rounded hover:border-[#d4af37] transition-colors cursor-pointer"
        >
          <RotateCcw className="w-4 h-4 text-[#d4af37]" />
          <span>Restart Mission</span>
        </button>

        <button
          type="button"
          onClick={onOpenMissions}
          className="flex items-center justify-center gap-2 w-full py-2.5 bg-[#16241b] border border-[#8c6b2f]/50 text-[#f2ead3] font-medium rounded hover:border-[#d4af37] transition-colors cursor-pointer"
        >
          <Map className="w-4 h-4 text-[#d4af37]" />
          <span>Mission Select</span>
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          className="flex items-center justify-center gap-2 w-full py-2.5 bg-[#16241b] border border-[#8c6b2f]/50 text-[#f2ead3] font-medium rounded hover:border-[#d4af37] transition-colors cursor-pointer"
        >
          <Settings className="w-4 h-4 text-[#d4af37]" />
          <span>Settings</span>
        </button>

        <button
          type="button"
          onClick={onQuitToTitle}
          className="w-full py-2.5 mt-2 text-sm text-[#c7b992] hover:text-[#f7eed6] border border-transparent hover:border-[#8c6b2f]/40 rounded transition-colors cursor-pointer"
        >
          Return to Title Screen
        </button>
      </div>
    </div>
  </div>
);

// ----------------------------------------------------------------------------
// Mission Selection Modal
// ----------------------------------------------------------------------------
export const MissionSelectModal: React.FC<{
  saveProgress: SaveProgress;
  onSelectMission: (missionId: number) => void;
  onClose: () => void;
}> = ({ saveProgress, onSelectMission, onClose }) => (
  <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#060a07]/88 p-6 pointer-events-auto">
    <div className="w-full max-w-3xl max-h-[88vh] flex flex-col bg-[#0f1913] border border-[#8c6b2f]/60 rounded-lg shadow-2xl overflow-hidden">
      <div className="flex items-center justify-between px-6 py-5 border-b border-[#8c6b2f]/35">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#f7eed6]">Expedition Chapters</h2>
          <p className="text-xs text-[#bdb397] mt-1">Select any unlocked chapter or replay completed ruins</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close mission select"
          className="p-2 text-[#c7b992] hover:text-[#f7eed6] rounded cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="p-6 overflow-y-auto flex flex-col gap-3.5">
        {MISSIONS.map((m) => {
          const isCompleted = saveProgress.completedMissions.includes(m.id);
          const isUnlocked = m.id <= saveProgress.unlockedMission || isCompleted;

          return (
            <div
              key={m.id}
              className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded border ${
                isUnlocked
                  ? 'bg-[#14221a] border-[#8c6b2f]/45'
                  : 'bg-[#0c140f] border-[#2b382f] opacity-65'
              }`}
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 text-xs text-[#d4af37] font-medium">
                  <span>{m.subtitle}</span>
                  {isCompleted && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="flex items-center gap-1 text-[#4ade80]">
                        <Check className="w-3.5 h-3.5" /> Completed
                      </span>
                    </>
                  )}
                </div>
                <h3 className="font-display text-lg font-semibold text-[#f7eed6] mt-0.5">{m.title}</h3>
                <p className="text-xs text-[#c7b992] mt-1 leading-relaxed">{m.description}</p>
              </div>

              <button
                type="button"
                disabled={!isUnlocked}
                onClick={() => onSelectMission(m.id)}
                className={`flex items-center justify-center gap-2 px-5 py-2.5 rounded text-xs font-bold whitespace-nowrap shrink-0 ${
                  isUnlocked
                    ? 'bg-[#d4af37] text-[#090f0b] hover:brightness-110 cursor-pointer'
                    : 'bg-[#1a241d] text-[#7a857c] cursor-not-allowed'
                }`}
              >
                {isUnlocked ? (
                  <>
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>{isCompleted ? 'Replay' : 'Play'}</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-3.5 h-3.5" />
                    <span>Locked</span>
                  </>
                )}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  </div>
);

// ----------------------------------------------------------------------------
// Settings Modal
// ----------------------------------------------------------------------------
export const SettingsModal: React.FC<{
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onClose: () => void;
}> = ({ settings, onChange, onClose }) => {
  const atmospheres: { id: AtmosphereMode; label: string }[] = [
    { id: 'auto', label: 'Chapter Native' },
    { id: 'day', label: 'Golden Day' },
    { id: 'dusk', label: 'Temple Dusk' },
    { id: 'night', label: 'Starlit Night' },
  ];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#060a07]/88 p-6 pointer-events-auto">
      <div className="w-full max-w-lg bg-[#0f1913] border border-[#8c6b2f]/60 rounded-lg shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-5 border-b border-[#8c6b2f]/35">
          <h2 className="font-display text-2xl font-bold text-[#f7eed6]">Expedition Settings</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="p-2 text-[#c7b992] hover:text-[#f7eed6] rounded cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 flex flex-col gap-5 text-sm">
          {/* Audio Mute */}
          <div className="flex items-center justify-between">
            <span className="text-[#f2ead3] font-medium">Audio Output</span>
            <button
              type="button"
              onClick={() => onChange({ ...settings, muted: !settings.muted })}
              className="flex items-center gap-2 px-4 py-2 bg-[#16241b] border border-[#8c6b2f]/50 rounded text-xs font-semibold text-[#f2ead3] hover:border-[#d4af37] cursor-pointer"
            >
              {settings.muted ? <VolumeX className="w-4 h-4 text-[#f87171]" /> : <Volume2 className="w-4 h-4 text-[#d4af37]" />}
              <span>{settings.muted ? 'Muted' : 'Active'}</span>
            </button>
          </div>

          {/* Sliders */}
          <label className="flex flex-col gap-1.5">
            <div className="flex justify-between text-xs text-[#c7b992]">
              <span>Master Volume</span>
              <span className="font-mono-tabular">{Math.round(settings.masterVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.masterVolume}
              onChange={(e) => onChange({ ...settings, masterVolume: parseFloat(e.target.value) })}
              className="accent-[#d4af37] cursor-pointer"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <div className="flex justify-between text-xs text-[#c7b992]">
              <span>Music Volume</span>
              <span className="font-mono-tabular">{Math.round(settings.musicVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.musicVolume}
              onChange={(e) => onChange({ ...settings, musicVolume: parseFloat(e.target.value) })}
              className="accent-[#d4af37] cursor-pointer"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <div className="flex justify-between text-xs text-[#c7b992]">
              <span>Effects &amp; Ambience Volume</span>
              <span className="font-mono-tabular">{Math.round(settings.sfxVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.sfxVolume}
              onChange={(e) => onChange({ ...settings, sfxVolume: parseFloat(e.target.value) })}
              className="accent-[#d4af37] cursor-pointer"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <div className="flex justify-between text-xs text-[#c7b992]">
              <span>Mouse Camera Sensitivity</span>
              <span className="font-mono-tabular">{settings.mouseSensitivity.toFixed(1)}x</span>
            </div>
            <input
              type="range"
              min={0.4}
              max={2.2}
              step={0.1}
              value={settings.mouseSensitivity}
              onChange={(e) => onChange({ ...settings, mouseSensitivity: parseFloat(e.target.value) })}
              className="accent-[#d4af37] cursor-pointer"
            />
          </label>

          {/* Time of Day / Atmosphere */}
          <div className="flex flex-col gap-2">
            <span className="text-xs text-[#c7b992]">Day &amp; Night Atmosphere</span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {atmospheres.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => onChange({ ...settings, atmosphereOverride: a.id })}
                  className={`py-2 px-2.5 text-xs font-medium rounded border cursor-pointer ${
                    settings.atmosphereOverride === a.id
                      ? 'bg-[#d4af37] text-[#090f0b] border-[#f5dc93]'
                      : 'bg-[#16241b] text-[#e7dcc0] border-[#8c6b2f]/40 hover:border-[#d4af37]'
                  }`}
                >
                  {a.label}
                </button>
              ))}
            </div>
          </div>

          {/* Shadows Toggle */}
          <div className="flex items-center justify-between pt-2 border-t border-[#8c6b2f]/30">
            <span className="text-xs text-[#c7b992]">Dynamic Shadows (Disable for extra FPS)</span>
            <button
              type="button"
              onClick={() => onChange({ ...settings, shadowsEnabled: !settings.shadowsEnabled })}
              className="px-4 py-1.5 text-xs font-semibold bg-[#16241b] border border-[#8c6b2f]/50 rounded text-[#f2ead3] hover:border-[#d4af37] cursor-pointer"
            >
              {settings.shadowsEnabled ? 'Enabled' : 'Disabled'}
            </button>
          </div>
        </div>

        <div className="px-6 py-4 bg-[#0b130e] border-t border-[#8c6b2f]/30 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2 bg-[#d4af37] text-[#090f0b] text-xs font-bold rounded hover:brightness-110 cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};

// ----------------------------------------------------------------------------
// Ancient Clue / Lore Reader Modal
// ----------------------------------------------------------------------------
export const LoreModal: React.FC<{
  lore: LoreModalData;
  onClose: () => void;
}> = ({ lore, onClose }) => (
  <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#060a07]/82 p-6 pointer-events-auto">
    <div className="w-full max-w-lg bg-[#121c15] border border-[#d4af37]/65 rounded-lg p-7 shadow-2xl">
      <div className="flex items-center gap-2 text-xs text-[#d4af37] mb-2">
        <BookOpen className="w-4 h-4" />
        <span>Ancient Inscription</span>
      </div>
      <h3 className="font-display text-2xl font-bold text-[#f7eed6] mb-4">{lore.title}</h3>
      <p className="text-sm sm:text-base text-[#dfd4b7] leading-relaxed italic mb-6">{lore.text}</p>
      <div className="flex justify-end">
        <button
          type="button"
          onClick={onClose}
          className="px-6 py-2.5 bg-[#d4af37] text-[#090f0b] text-xs font-bold rounded hover:brightness-110 cursor-pointer"
        >
          Continue Exploring
        </button>
      </div>
    </div>
  </div>
);

// ----------------------------------------------------------------------------
// Mission Completed Modal
// ----------------------------------------------------------------------------
export const MissionCompleteModal: React.FC<{
  mission: MissionConfig;
  stats: { time: number; artifacts: number; totalArtifacts: number; enemiesDefeated: number };
  hasNextMission: boolean;
  onNextMission: () => void;
  onReplay: () => void;
  onReturnMenu: () => void;
}> = ({ mission, stats, hasNextMission, onNextMission, onReplay, onReturnMenu }) => {
  const mins = Math.floor(stats.time / 60);
  const secs = Math.floor(stats.time % 60);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#060a07]/88 p-6 pointer-events-auto">
      <div className="w-full max-w-lg bg-[#0f1913] border border-[#d4af37]/75 rounded-lg p-8 shadow-2xl text-center">
        <Award className="w-12 h-12 text-[#d4af37] mx-auto mb-3" />
        <div className="text-xs text-[#d4af37] tracking-wider mb-1">Chapter {mission.id} Cleared</div>
        <h2 className="font-display text-3xl font-bold text-[#f7eed6] mb-2">{mission.title}</h2>
        <p className="text-sm text-[#c7b992] mb-6">
          You unlocked the secrets of this threshold and recovered ancient relics of Aethel-Zul.
        </p>

        <div className="grid grid-cols-3 gap-3 py-4 px-3 bg-[#14221a] border border-[#8c6b2f]/40 rounded mb-7">
          <div>
            <div className="text-[11px] text-[#a59b7e]">Time</div>
            <div className="font-mono-tabular text-lg font-bold text-[#f7eed6]">
              {mins}:{secs.toString().padStart(2, '0')}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#a59b7e]">Relics</div>
            <div className="font-mono-tabular text-lg font-bold text-[#d4af37]">
              {stats.artifacts} / {stats.totalArtifacts}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#a59b7e]">Foes Defeated</div>
            <div className="font-mono-tabular text-lg font-bold text-[#f7eed6]">{stats.enemiesDefeated}</div>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          {hasNextMission && (
            <button
              type="button"
              onClick={onNextMission}
              className="flex items-center justify-center gap-2 w-full py-3.5 bg-[#d4af37] text-[#090f0b] font-bold rounded hover:brightness-110 cursor-pointer"
            >
              <span>Proceed to Chapter {mission.id + 1}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
          <div className="flex gap-3">
            <button
              type="button"
              onClick={onReplay}
              className="flex-1 py-2.5 bg-[#16241b] border border-[#8c6b2f]/50 text-[#f2ead3] text-sm font-medium rounded hover:border-[#d4af37] cursor-pointer"
            >
              Replay
            </button>
            <button
              type="button"
              onClick={onReturnMenu}
              className="flex-1 py-2.5 bg-[#16241b] border border-[#8c6b2f]/50 text-[#f2ead3] text-sm font-medium rounded hover:border-[#d4af37] cursor-pointer"
            >
              Main Menu
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// ----------------------------------------------------------------------------
// Game Over & Grand Victory Modals
// ----------------------------------------------------------------------------
export const GameOverModal: React.FC<{
  mission: MissionConfig;
  onRetry: () => void;
  onReturnMenu: () => void;
}> = ({ mission, onRetry, onReturnMenu }) => (
  <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0a0505]/90 p-6 pointer-events-auto">
    <div className="w-full max-w-md bg-[#171010] border border-[#b91c1c]/60 rounded-lg p-8 shadow-2xl text-center">
      <div className="text-xs text-[#f87171] tracking-wider mb-1">Expedition Fallen</div>
      <h2 className="font-display text-3xl font-bold text-[#f7eed6] mb-3">Defeated in {mission.title}</h2>
      <p className="text-sm text-[#cbb9b9] mb-7">
        The ancient guardians and traps claimed another treasure hunter. Rise again and uncover the truth.
      </p>
      <div className="flex flex-col gap-3">
        <button
          type="button"
          onClick={onRetry}
          className="flex items-center justify-center gap-2 w-full py-3 bg-[#d4af37] text-[#090f0b] font-bold rounded hover:brightness-110 cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          <span>Retry Chapter</span>
        </button>
        <button
          type="button"
          onClick={onReturnMenu}
          className="w-full py-2.5 bg-[#1f1616] border border-[#8c6b2f]/40 text-[#e7dcc0] text-sm rounded hover:border-[#d4af37] cursor-pointer"
        >
          Return to Title Screen
        </button>
      </div>
    </div>
  </div>
);

export const FinalVictoryModal: React.FC<{
  stats: { time: number; artifacts: number; totalArtifacts: number; enemiesDefeated: number };
  onPlayAgain: () => void;
  onReturnMenu: () => void;
}> = ({ stats, onPlayAgain, onReturnMenu }) => {
  const mins = Math.floor(stats.time / 60);
  const secs = Math.floor(stats.time % 60);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#05090d]/92 p-6 pointer-events-auto">
      <div className="w-full max-w-xl bg-[#0e1713] border border-[#d4af37] rounded-lg p-9 shadow-2xl text-center">
        <Award className="w-14 h-14 text-[#f5d061] mx-auto mb-4" />
        <div className="text-xs text-[#d4af37] tracking-[0.22em] mb-2">THE ULTIMATE SECRET UNCOVERED</div>
        <h2 className="font-display text-4xl font-bold text-[#f7eed6] mb-4">LOST KINGDOM CONQUERED</h2>
        <p className="text-sm sm:text-base text-[#ded3b6] leading-relaxed mb-7">
          With the Eternal King’s Automaton defeated and the Crown of Eternity in your hands, the starlit
          archives of Aethel-Zul awaken once more—illuminating the lost civilization for the world to remember.
        </p>

        <div className="grid grid-cols-3 gap-3 py-4 px-3 bg-[#14221a] border border-[#8c6b2f]/50 rounded mb-7">
          <div>
            <div className="text-[11px] text-[#a59b7e]">Sanctum Time</div>
            <div className="font-mono-tabular text-lg font-bold text-[#f7eed6]">
              {mins}:{secs.toString().padStart(2, '0')}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#a59b7e]">Chapter Relics</div>
            <div className="font-mono-tabular text-lg font-bold text-[#d4af37]">
              {stats.artifacts} / {stats.totalArtifacts}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#a59b7e]">Foes Defeated</div>
            <div className="font-mono-tabular text-lg font-bold text-[#f7eed6]">{stats.enemiesDefeated}</div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={onPlayAgain}
            className="flex-1 py-3 bg-[#d4af37] text-[#090f0b] font-bold rounded hover:brightness-110 cursor-pointer"
          >
            New Expedition
          </button>
          <button
            type="button"
            onClick={onReturnMenu}
            className="flex-1 py-3 bg-[#16241b] border border-[#8c6b2f]/60 text-[#f2ead3] font-medium rounded hover:border-[#d4af37] cursor-pointer"
          >
            Main Menu
          </button>
        </div>
      </div>
    </div>
  );
};
