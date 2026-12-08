import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  GamePhase,
  GameSettings,
  HUDState,
  LoreModalData,
  SaveProgress,
  ToastNotification,
} from './types/game';
import { getMissionById, MISSIONS } from './game/missions';
import { soundEngine } from './audio/SoundEngine';
import { GameScene } from './components/game/GameScene';
import { TitleScreen } from './components/ui/TitleScreen';
import { GameHUD } from './components/ui/GameHUD';
import {
  FinalVictoryModal,
  GameOverModal,
  LoreModal,
  MissionCompleteModal,
  MissionSelectModal,
  PauseModal,
  SettingsModal,
} from './components/ui/Modals';

const SAVE_KEY = 'lost_kingdom_save_v1';
const SETTINGS_KEY = 'lost_kingdom_settings_v1';

const DEFAULT_SETTINGS: GameSettings = {
  masterVolume: 0.75,
  musicVolume: 0.55,
  sfxVolume: 0.85,
  muted: false,
  mouseSensitivity: 1.0,
  atmosphereOverride: 'auto',
  shadowsEnabled: true,
};

const DEFAULT_SAVE: SaveProgress = {
  unlockedMission: 1,
  completedMissions: [],
  totalArtifactsCollected: 0,
  bestTimes: {},
};

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...JSON.parse(raw) };
  } catch {
    return fallback;
  }
}

export default function App() {
  const [phase, setPhase] = useState<GamePhase>('title');
  const [currentMissionId, setCurrentMissionId] = useState<number>(1);
  const [runKey, setRunKey] = useState<number>(1);

  const [settings, setSettings] = useState<GameSettings>(() => loadJson(SETTINGS_KEY, DEFAULT_SETTINGS));
  const [saveProgress, setSaveProgress] = useState<SaveProgress>(() => loadJson(SAVE_KEY, DEFAULT_SAVE));

  const [showMissionsModal, setShowMissionsModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [loreData, setLoreData] = useState<LoreModalData | null>(null);
  const [toasts, setToasts] = useState<ToastNotification[]>([]);
  const toastIdRef = useRef(1);

  const [completionStats, setCompletionStats] = useState({
    time: 0,
    artifacts: 0,
    totalArtifacts: 3,
    enemiesDefeated: 0,
  });

  const mission = useMemo(() => getMissionById(currentMissionId), [currentMissionId]);

  const [hud, setHud] = useState<HUDState>(() => ({
    hp: 100,
    maxHp: 100,
    stamina: 100,
    maxStamina: 100,
    artifactsCollected: 0,
    totalArtifacts: mission.totalArtifacts,
    treasuresFound: 0,
    enemiesDefeated: 0,
    keysOwned: [],
    puzzleProgress: 0,
    puzzleTarget: mission.puzzleTargetCount,
    doorUnlocked: false,
    objectiveText: mission.puzzleDescription,
    objectiveTarget: null,
    playerPos: mission.playerSpawn,
    cameraYaw: mission.playerSpawnYaw,
    activePrompt: null,
    activeBoss: null,
    isClimbing: false,
    isNearWaterfall: false,
    elapsedTime: 0,
    pointerLocked: false,
  }));

  // Persist settings & sync sound engine
  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors
    }
    soundEngine.updateSettings(settings);
  }, [settings]);

  // Persist save progress
  useEffect(() => {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(saveProgress));
    } catch {
      // Ignore storage quota errors
    }
  }, [saveProgress]);

  // Manage ambient audio based on phase and mission
  useEffect(() => {
    if (phase === 'playing') {
      soundEngine.startAmbience(mission.ambientSoundMode);
    } else if (phase === 'title') {
      soundEngine.setCombatIntensity(false);
    }
  }, [phase, mission.ambientSoundMode]);

  const pushToast = useCallback((toast: Omit<ToastNotification, 'id'>) => {
    const id = toastIdRef.current++;
    setToasts((prev) => [...prev.slice(-2), { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const launchMission = useCallback(
    (missionId: number) => {
      const m = getMissionById(missionId);
      soundEngine.init();
      soundEngine.startAmbience(m.ambientSoundMode);
      setCurrentMissionId(missionId);
      setRunKey((k) => k + 1);
      setLoreData(null);
      setShowMissionsModal(false);
      setShowSettingsModal(false);
      setToasts([]);
      setPhase('playing');
      pushToast({
        title: `Chapter ${m.id}: ${m.title}`,
        detail: m.puzzleDescription,
        kind: 'objective',
      });
    },
    [pushToast]
  );

  const handleStartAdventure = () => {
    launchMission(1);
  };

  const handleContinue = () => {
    launchMission(saveProgress.unlockedMission);
  };

  const handleMissionComplete = useCallback(
    (stats: { time: number; artifacts: number; totalArtifacts: number; enemiesDefeated: number }) => {
      setCompletionStats(stats);
      setSaveProgress((prev) => {
        const completed = prev.completedMissions.includes(currentMissionId)
          ? prev.completedMissions
          : [...prev.completedMissions, currentMissionId];
        const nextUnlocked = Math.min(MISSIONS.length, Math.max(prev.unlockedMission, currentMissionId + 1));
        const prevBest = prev.bestTimes[currentMissionId];
        const bestTimes = {
          ...prev.bestTimes,
          [currentMissionId]: prevBest ? Math.min(prevBest, stats.time) : stats.time,
        };
        return {
          unlockedMission: nextUnlocked,
          completedMissions: completed,
          totalArtifactsCollected: prev.totalArtifactsCollected + stats.artifacts,
          bestTimes,
        };
      });

      soundEngine.setCombatIntensity(false);
      if (currentMissionId >= MISSIONS.length) {
        setPhase('victory');
      } else {
        setPhase('mission_complete');
      }
    },
    [currentMissionId]
  );

  const handleGameOver = useCallback(() => {
    soundEngine.setCombatIntensity(false);
    setPhase('game_over');
  }, []);

  const toggleMute = () => {
    soundEngine.init();
    setSettings((s) => ({ ...s, muted: !s.muted }));
  };

  // Pause simulation cleanly when reading lore or inspecting modals
  const effectiveScenePhase: GamePhase =
    loreData || showMissionsModal || showSettingsModal
      ? phase === 'title'
        ? 'title'
        : 'paused'
      : phase;

  return (
    <div className="relative w-full h-full bg-[#090f0b] overflow-hidden">
      {/* Full-Viewport 3D Game World */}
      <Suspense
        fallback={
          <div className="w-full h-full flex flex-col items-center justify-center bg-[#090f0b] text-[#f2ead3]">
            <div className="font-display text-2xl text-[#d4af37] tracking-widest mb-2">LOST KINGDOM</div>
            <div className="text-xs text-[#a59b7e]">Preparing ancient ruins and jungle canopy...</div>
          </div>
        }
      >
        <GameScene
          mission={mission}
          phase={effectiveScenePhase}
          settings={settings}
          runKey={runKey}
          onHudUpdate={setHud}
          onToast={pushToast}
          onOpenLore={setLoreData}
          onMissionComplete={handleMissionComplete}
          onGameOver={handleGameOver}
          onPauseToggle={() => setPhase((p) => (p === 'playing' ? 'paused' : p === 'paused' ? 'playing' : p))}
        />
      </Suspense>

      {/* Title Screen */}
      {phase === 'title' && (
        <TitleScreen
          saveProgress={saveProgress}
          muted={settings.muted}
          onStartAdventure={handleStartAdventure}
          onContinue={handleContinue}
          onOpenMissions={() => {
            soundEngine.init();
            setShowMissionsModal(true);
          }}
          onOpenSettings={() => {
            soundEngine.init();
            setShowSettingsModal(true);
          }}
          onToggleMute={toggleMute}
        />
      )}

      {/* Active Gameplay HUD */}
      {phase === 'playing' && !loreData && !showMissionsModal && !showSettingsModal && (
        <GameHUD
          mission={mission}
          hud={hud}
          toasts={toasts}
          muted={settings.muted}
          onToggleMute={toggleMute}
          onPause={() => {
            if (document.pointerLockElement) document.exitPointerLock?.();
            setPhase('paused');
          }}
        />
      )}

      {/* Ancient Clue / Lore Modal */}
      {loreData && <LoreModal lore={loreData} onClose={() => setLoreData(null)} />}

      {/* Pause Modal */}
      {phase === 'paused' && !showMissionsModal && !showSettingsModal && (
        <PauseModal
          mission={mission}
          onResume={() => setPhase('playing')}
          onRestart={() => launchMission(currentMissionId)}
          onOpenMissions={() => setShowMissionsModal(true)}
          onOpenSettings={() => setShowSettingsModal(true)}
          onQuitToTitle={() => {
            soundEngine.setCombatIntensity(false);
            setCurrentMissionId(1);
            setRunKey((k) => k + 1);
            setPhase('title');
          }}
        />
      )}

      {/* Mission Complete Modal */}
      {phase === 'mission_complete' && (
        <MissionCompleteModal
          mission={mission}
          stats={completionStats}
          hasNextMission={currentMissionId < MISSIONS.length}
          onNextMission={() => launchMission(currentMissionId + 1)}
          onReplay={() => launchMission(currentMissionId)}
          onReturnMenu={() => {
            setCurrentMissionId(1);
            setRunKey((k) => k + 1);
            setPhase('title');
          }}
        />
      )}

      {/* Game Over Modal */}
      {phase === 'game_over' && (
        <GameOverModal
          mission={mission}
          onRetry={() => launchMission(currentMissionId)}
          onReturnMenu={() => {
            setCurrentMissionId(1);
            setRunKey((k) => k + 1);
            setPhase('title');
          }}
        />
      )}

      {/* Final Victory Modal */}
      {phase === 'victory' && (
        <FinalVictoryModal
          stats={completionStats}
          onPlayAgain={() => launchMission(1)}
          onReturnMenu={() => {
            setCurrentMissionId(1);
            setRunKey((k) => k + 1);
            setPhase('title');
          }}
        />
      )}

      {/* Mission Select Modal */}
      {showMissionsModal && (
        <MissionSelectModal
          saveProgress={saveProgress}
          onSelectMission={(id) => launchMission(id)}
          onClose={() => setShowMissionsModal(false)}
        />
      )}

      {/* Settings Modal */}
      {showSettingsModal && (
        <SettingsModal
          settings={settings}
          onChange={setSettings}
          onClose={() => setShowSettingsModal(false)}
        />
      )}
    </div>
  );
}
