import { useEffect, useRef, useState } from 'react';
import { CharacterModal } from './components/CharacterModal';
import { GameHUD } from './components/GameHUD';
import { GarageModal } from './components/GarageModal';
import { InventoryDrawer } from './components/InventoryDrawer';
import { MobileControls } from './components/MobileControls';
import { OutcomeModal } from './components/OutcomeModal';
import { PauseModal } from './components/PauseModal';
import { SettingsModal } from './components/SettingsModal';
import { TitleScreen } from './components/TitleScreen';
import { tryPurchaseUpgrade } from './game/core/rules';
import { loadSaveData, persistSaveData, resetSaveData } from './game/core/saveSystem';
import type {
  CharacterCustomisation,
  GameSettings,
  HudSnapshot,
  SaveData,
  VehicleCustomisation,
  VehicleUpgrades,
} from './game/core/types';
import { DeadMileEngine } from './game/engine/DeadMileEngine';

export default function App() {
  const mountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<DeadMileEngine | null>(null);

  const [saveData, setSaveData] = useState<SaveData>(() => loadSaveData());
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [isTouchDevice, setIsTouchDevice] = useState(false);

  // Keep latest settings/inventory refs for keyboard listener
  const hudRef = useRef<HudSnapshot | null>(null);
  hudRef.current = hud;
  const settingsOpenRef = useRef(false);
  settingsOpenRef.current = settingsOpen;
  const inventoryOpenRef = useRef(false);
  inventoryOpenRef.current = inventoryOpen;

  useEffect(() => {
    const checkTouch = () => {
      setIsTouchDevice(
        window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 820,
      );
    };
    checkTouch();
    window.addEventListener('resize', checkTouch);
    return () => window.removeEventListener('resize', checkTouch);
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const initialSave = loadSaveData();
    const engine = new DeadMileEngine(
      container,
      initialSave,
      (snap) => setHud(snap),
      (synced) => {
        persistSaveData(synced);
        setSaveData(synced);
      },
    );
    engineRef.current = engine;

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      engine.startNewRun();
    } else {
      engine.setPhase('title');
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Global menu/pause/inventory keyboard bindings
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      const curHud = hudRef.current;
      if (!engine || !curHud) return;

      if (curHud.phase === 'title' && !settingsOpenRef.current) {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          engine.startNewRun();
        }
        return;
      }

      if (curHud.phase === 'playing') {
        if (e.code === 'Escape' || e.code === 'KeyP') {
          e.preventDefault();
          if (inventoryOpenRef.current) {
            setInventoryOpen(false);
          } else {
            engine.setPhase('paused');
          }
        } else if (e.code === 'KeyI' || e.code === 'Tab') {
          e.preventDefault();
          setInventoryOpen((v) => !v);
        }
        return;
      }

      if (curHud.phase === 'paused') {
        if (e.code === 'Escape' || e.code === 'KeyP') {
          e.preventDefault();
          if (settingsOpenRef.current) {
            setSettingsOpen(false);
          } else {
            engine.setPhase('playing');
          }
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const saveDataRef = useRef(saveData);
  saveDataRef.current = saveData;

  const applySaveUpdate = (next: SaveData) => {
    saveDataRef.current = next;
    persistSaveData(next);
    setSaveData(next);
    engineRef.current?.updateSaveData(next);
  };

  const handleCharacterChange = (nextChar: CharacterCustomisation) => {
    applySaveUpdate({ ...saveDataRef.current, character: nextChar });
  };

  const handleVehicleChange = (nextVeh: VehicleCustomisation) => {
    applySaveUpdate({ ...saveDataRef.current, vehicle: nextVeh });
  };

  const handleBuyUpgrade = (key: keyof VehicleUpgrades) => {
    const copy = structuredClone(saveDataRef.current);
    const res = tryPurchaseUpgrade(copy, key);
    if (res.ok) {
      applySaveUpdate(copy);
    }
  };

  const handleSettingsChange = (nextSettings: GameSettings) => {
    applySaveUpdate({ ...saveDataRef.current, settings: nextSettings });
  };

  const handleResetSave = () => {
    const fresh = resetSaveData();
    saveDataRef.current = fresh;
    setSaveData(fresh);
    engineRef.current?.updateSaveData(fresh);
    engineRef.current?.resetRunState();
  };

  const showTouch =
    hud?.phase === 'playing' &&
    !inventoryOpen &&
    (saveData.settings.showMobileControls === 'on' ||
      (saveData.settings.showMobileControls === 'auto' && isTouchDevice));

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0d0f12]">
      {/* Dedicated isolated WebGL Canvas container */}
      <div
        ref={mountRef}
        data-testid="game-canvas"
        className="fixed inset-0 z-0"
      />

      {hud?.phase === 'title' && (
        <TitleScreen
          bestScore={saveData.stats.bestScore}
          missionsCompleted={saveData.stats.missionsCompleted}
          onPlay={() => engineRef.current?.startNewRun()}
          onOpenCharacter={() => engineRef.current?.setPhase('customise-character')}
          onOpenGarage={() => engineRef.current?.setPhase('customise-vehicle')}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      )}

      {hud?.phase === 'customise-character' && (
        <CharacterModal
          character={saveData.character}
          onChange={handleCharacterChange}
          onOrbit={(d) => engineRef.current?.setShowcaseOrbit(d)}
          onBack={() => engineRef.current?.setPhase('title')}
        />
      )}

      {hud?.phase === 'customise-vehicle' && (
        <GarageModal
          vehicle={saveData.vehicle}
          upgrades={saveData.upgrades}
          money={saveData.money}
          onChangeVehicle={handleVehicleChange}
          onBuyUpgrade={handleBuyUpgrade}
          onOrbit={(d) => engineRef.current?.setShowcaseOrbit(d)}
          onBack={() => engineRef.current?.setPhase('title')}
        />
      )}

      {hud?.phase === 'playing' && (
        <>
          <GameHUD
            hud={hud}
            muted={saveData.settings.muted}
            mountedWeaponId={saveData.vehicle.mountedWeapon}
            showTouch={Boolean(showTouch)}
            onToggleCamera={() => engineRef.current?.toggleCameraMode()}
            onTogglePause={() => engineRef.current?.setPhase('paused')}
            onToggleMute={() =>
              handleSettingsChange({ ...saveData.settings, muted: !saveData.settings.muted })
            }
            onToggleInventory={() => setInventoryOpen((v) => !v)}
            onSelectWeapon={(w) => engineRef.current?.selectWeapon(w)}
            onInteract={() => engineRef.current?.triggerInteract()}
            onUseMedkit={() => engineRef.current?.useMedkit()}
            onRefuelTruck={() => engineRef.current?.useFuelCanOnTruck()}
            onRepairTruck={() => engineRef.current?.useRepairKitOnTruck()}
            onToggleHeadlights={() => engineRef.current?.toggleHeadlights()}
          />

          {showTouch && (
            <MobileControls
              inVehicle={hud.inVehicle}
              hasInteraction={Boolean(hud.interactionPrompt)}
              onVirtualInput={(patch) => engineRef.current?.setVirtualInput(patch)}
              onInteract={() => engineRef.current?.triggerInteract()}
              onReload={() => engineRef.current?.triggerReload()}
              onToggleCamera={() => engineRef.current?.toggleCameraMode()}
            />
          )}

          {inventoryOpen && (
            <InventoryDrawer
              inventory={hud.inventory}
              money={hud.money}
              inVehicle={hud.inVehicle}
              onUseMedkit={() => engineRef.current?.useMedkit()}
              onRefuelTruck={() => engineRef.current?.useFuelCanOnTruck()}
              onRepairTruck={() => engineRef.current?.useRepairKitOnTruck()}
              onClose={() => setInventoryOpen(false)}
            />
          )}
        </>
      )}

      {hud?.phase === 'paused' && (
        <PauseModal
          onResume={() => engineRef.current?.setPhase('playing')}
          onOpenSettings={() => setSettingsOpen(true)}
          onRestart={() => engineRef.current?.startNewRun()}
          onMainMenu={() => {
            setInventoryOpen(false);
            engineRef.current?.resetRunState();
            engineRef.current?.setPhase('title');
          }}
        />
      )}

      {hud?.phase === 'gameover' && hud.endSummary && hud.outcome !== 'none' && (
        <OutcomeModal
          outcome={hud.outcome}
          summary={hud.endSummary}
          onPlayAgain={() => engineRef.current?.startNewRun()}
          onMainMenu={() => {
            engineRef.current?.resetRunState();
            engineRef.current?.setPhase('title');
          }}
        />
      )}

      {settingsOpen && (
        <SettingsModal
          settings={saveData.settings}
          onChange={handleSettingsChange}
          onResetSave={handleResetSave}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}
