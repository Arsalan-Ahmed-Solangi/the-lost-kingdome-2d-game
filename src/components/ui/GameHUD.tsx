import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Compass,
  Gem,
  Heart,
  KeyRound,
  Pause,
  ShieldAlert,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { HUDState, MissionConfig, ToastNotification } from '../../types/game';

interface GameHUDProps {
  mission: MissionConfig;
  hud: HUDState;
  toasts: ToastNotification[];
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
}

function getBearingInfo(
  playerPos: { x: number; z: number },
  targetPos: { x: number; z: number } | null,
  cameraYaw: number
): { distance: number; directionLabel: string; relativeAngleDeg: number } | null {
  if (!targetPos) return null;
  const dx = targetPos.x - playerPos.x;
  const dz = targetPos.z - playerPos.z;
  const distance = Math.round(Math.hypot(dx, dz));
  // Camera forward is (-sin(yaw), -cos(yaw))
  const forwardX = -Math.sin(cameraYaw);
  const forwardZ = -Math.cos(cameraYaw);
  const rightX = Math.cos(cameraYaw);
  const rightZ = -Math.sin(cameraYaw);

  const fDot = (dx * forwardX + dz * forwardZ) / Math.max(0.001, Math.hypot(dx, dz));
  const rDot = (dx * rightX + dz * rightZ) / Math.max(0.001, Math.hypot(dx, dz));
  const angle = Math.atan2(rDot, fDot);
  const deg = Math.round((angle * 180) / Math.PI);

  let directionLabel = 'Ahead';
  if (deg > 28 && deg <= 125) directionLabel = 'Right';
  else if (deg < -28 && deg >= -125) directionLabel = 'Left';
  else if (Math.abs(deg) > 125) directionLabel = 'Behind';

  return { distance, directionLabel, relativeAngleDeg: deg };
}

export const GameHUD: React.FC<GameHUDProps> = ({
  mission,
  hud,
  toasts,
  muted,
  onToggleMute,
  onPause,
}) => {
  const [controlsCollapsed, setControlsCollapsed] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyH') setControlsCollapsed((v) => !v);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const hpPct = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100));
  const stamPct = Math.max(0, Math.min(100, (hud.stamina / hud.maxStamina) * 100));
  const bearing = getBearingInfo(hud.playerPos, hud.objectiveTarget, hud.cameraYaw);

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-4 sm:p-6">
      {/* Top Row: Vitals (Left) · Objective Compass (Center) · Utility Controls (Right) */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left: Explorer Vitals & Artifacts */}
        <div className="bg-[#0b130e]/90 border border-[#8c6b2f]/45 rounded px-4 py-3 w-64 shadow-md pointer-events-auto">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="flex items-center gap-1.5 font-medium text-[#f2ead3]">
              <Heart className="w-3.5 h-3.5 text-[#e05252]" />
              <span>Health</span>
            </span>
            <span className="font-mono-tabular text-[#e7dcc0]">
              {Math.ceil(hud.hp)} / {hud.maxHp}
            </span>
          </div>
          <div className="h-2.5 w-full bg-[#1b271f] rounded-sm overflow-hidden mb-2.5 border border-[#3a4a3e]">
            <div
              className="h-full transition-all duration-150"
              style={{
                width: `${hpPct}%`,
                background: hpPct > 35 ? 'linear-gradient(90deg, #b83232, #e05a47)' : '#dc2626',
              }}
            />
          </div>

          <div className="flex items-center justify-between text-[11px] text-[#b4c4b8] mb-1">
            <span>Stamina</span>
            <span className="font-mono-tabular">{Math.round(stamPct)}%</span>
          </div>
          <div className="h-1.5 w-full bg-[#1b271f] rounded-sm overflow-hidden mb-3">
            <div
              className="h-full bg-[#3ba36f] transition-all duration-100"
              style={{ width: `${stamPct}%` }}
            />
          </div>

          <div className="pt-2 border-t border-[#8c6b2f]/30 flex items-center justify-between text-xs text-[#e5d8b8]">
            <span className="flex items-center gap-1.5">
              <Gem className="w-3.5 h-3.5 text-[#d4af37]" />
              <span className="font-mono-tabular">
                {hud.artifactsCollected}/{hud.totalArtifacts} Relics
              </span>
            </span>
            <span aria-hidden="true" className="text-[#8c6b2f]">·</span>
            <span className="font-mono-tabular text-[#c9be9f]">
              {hud.puzzleProgress}/{hud.puzzleTarget} Seals
            </span>
            {hud.keysOwned.length > 0 && (
              <>
                <span aria-hidden="true" className="text-[#8c6b2f]">·</span>
                <span className="flex items-center gap-1 text-[#ffd700]">
                  <KeyRound className="w-3.5 h-3.5" />
                </span>
              </>
            )}
          </div>
        </div>

        {/* Top-Center: Mission Banner & Objective Compass */}
        <div className="flex flex-col items-center bg-[#0b130e]/90 border border-[#8c6b2f]/45 rounded px-4 sm:px-5 py-2 sm:py-2.5 max-w-md sm:max-w-lg text-center shadow-md">
          <div className="flex items-center gap-2 text-[11px] text-[#d4af37] font-medium tracking-wider">
            <span>Chapter {mission.id}</span>
            <span aria-hidden="true">·</span>
            <span>{mission.title}</span>
          </div>
          <div className="text-sm font-semibold text-[#f5ecd6] mt-0.5">{hud.objectiveText}</div>
          {bearing && (
            <div className="flex items-center gap-2 mt-1 text-xs text-[#c7b992] font-mono-tabular">
              <Compass
                className="w-3.5 h-3.5 text-[#d4af37]"
                style={{ transform: `rotate(${bearing.relativeAngleDeg}deg)` }}
              />
              <span>
                {bearing.distance}m {bearing.directionLabel}
              </span>
            </div>
          )}
        </div>

        {/* Top-Right: Audio & Pause Buttons + Toasts */}
        <div className="flex flex-col items-end gap-2.5">
          <div className="flex items-center gap-2 pointer-events-auto">
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              className="p-2.5 bg-[#0b130e]/90 border border-[#8c6b2f]/45 rounded text-[#e7dcc0] hover:border-[#d4af37] transition-colors cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4 text-[#d4af37]" /> : <Volume2 className="w-4 h-4 text-[#d4af37]" />}
            </button>
            <button
              type="button"
              onClick={onPause}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#0b130e]/90 border border-[#8c6b2f]/45 rounded text-[#e7dcc0] hover:border-[#d4af37] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Pause className="w-3.5 h-3.5 text-[#d4af37]" />
              <span>Pause</span>
            </button>
          </div>

          {/* Discovery / Objective Notifications */}
          <div className="flex flex-col items-end gap-2 max-w-xs">
            {toasts.map((t) => (
              <div
                key={t.id}
                className="bg-[#0d1711]/95 border border-[#d4af37]/55 rounded px-3.5 py-2.5 text-right shadow-md"
              >
                <div
                  className={`text-xs font-semibold ${
                    t.kind === 'warning'
                      ? 'text-[#f87171]'
                      : t.kind === 'artifact'
                      ? 'text-[#f6d365]'
                      : 'text-[#f2ead3]'
                  }`}
                >
                  {t.title}
                </div>
                {t.detail && <div className="text-[11px] text-[#bdb397] mt-0.5">{t.detail}</div>}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Area: Boss Bar, Contextual Prompt & Collapsible Controls Legend */}
      <div className="flex flex-col items-center gap-3">
        {/* Boss Health Bar */}
        {hud.activeBoss && (
          <div className="w-full max-w-md bg-[#0b130e]/95 border border-[#c98b2e]/70 rounded px-4 py-2.5 shadow-lg">
            <div className="flex items-center justify-between text-xs font-semibold text-[#f7d87c] mb-1.5">
              <span className="flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-[#f59e0b]" />
                <span>{hud.activeBoss.name}</span>
              </span>
              <span className="font-mono-tabular">
                {Math.ceil(hud.activeBoss.hp)} / {hud.activeBoss.maxHp}
              </span>
            </div>
            <div className="h-2.5 w-full bg-[#1f1814] rounded-sm overflow-hidden border border-[#6e4b1e]">
              <div
                className="h-full bg-gradient-to-r from-[#b91c1c] to-[#f59e0b] transition-all duration-150"
                style={{ width: `${Math.max(0, (hud.activeBoss.hp / hud.activeBoss.maxHp) * 100)}%` }}
              />
            </div>
          </div>
        )}

        {/* Contextual Interaction Prompt */}
        {hud.activePrompt && (
          <div className="bg-[#0d1711]/95 border border-[#d4af37] rounded px-5 py-2.5 shadow-lg flex items-center gap-3">
            <span className="px-2 py-0.5 text-xs font-bold font-mono-tabular bg-[#d4af37] text-[#090f0b] rounded-sm">
              {hud.activePrompt.actionKey}
            </span>
            <span className="text-sm font-medium text-[#f7eed6]">{hud.activePrompt.label}</span>
          </div>
        )}

        {hud.isClimbing && (
          <div className="bg-[#0d1711]/95 border border-[#4ade80]/60 rounded px-4 py-1.5 text-xs text-[#d7f5e1]">
            Climbing · Hold W or Space to ascend · S to descend
          </div>
        )}

        {/* Collapsible Bottom Controls Strip */}
        <div className="flex flex-col items-center pointer-events-auto">
          <button
            type="button"
            onClick={() => setControlsCollapsed((v) => !v)}
            className="flex items-center gap-1 px-3 py-1 text-[11px] text-[#c7b992] bg-[#0b130e]/90 border border-b-0 border-[#8c6b2f]/40 rounded-t hover:text-[#f2ead3] cursor-pointer"
          >
            {controlsCollapsed ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            <span>{controlsCollapsed ? 'Show Controls' : 'Hide Controls'}</span>
          </button>

          {!controlsCollapsed && (
            <div className="bg-[#0b130e]/90 border border-[#8c6b2f]/45 rounded px-4 py-2 text-[11px] sm:text-xs text-[#d6cbb0] flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
              <span>
                <strong className="text-[#d4af37]">WASD</strong> Move
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <strong className="text-[#d4af37]">Mouse</strong> {hud.pointerLocked ? 'Look' : 'Click or Drag Camera'}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <strong className="text-[#d4af37]">Space</strong> Jump / Climb
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <strong className="text-[#d4af37]">Shift</strong> Sprint
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <strong className="text-[#d4af37]">E</strong> Interact
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <strong className="text-[#d4af37]">Click / F</strong> Attack
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
