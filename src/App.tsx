import React from 'react';
import { CatanScene } from './scene/CatanScene';
import { BuildConfirmPopover } from './ui/BuildConfirmPopover';
import { BuildModal } from './ui/BuildModal';
import { DevCardsModal } from './ui/DevCardsModal';
import { DiscardModal } from './ui/DiscardModal';
import { Hud } from './ui/Hud';
import { IncomingTradeModal } from './ui/IncomingTradeModal';
import { MainMenu } from './ui/MainMenu';
import { RulesModal } from './ui/RulesModal';
import { StealModal } from './ui/StealModal';
import { TradeModal } from './ui/TradeModal';
import { VictoryModal } from './ui/VictoryModal';

export function App() {
  return (
    <div
      dir="rtl"
      className="relative w-screen h-screen overflow-hidden bg-[#23170e]"
    >
      {/* Full-viewport 3D Catan Board */}
      <CatanScene />

      {/* Main Menu & In-Game HUD */}
      <MainMenu />
      <Hud />
      <BuildConfirmPopover />

      {/* Modals */}
      <BuildModal />
      <TradeModal />
      <IncomingTradeModal />
      <DevCardsModal />
      <RulesModal />
      <DiscardModal />
      <StealModal />
      <VictoryModal />
    </div>
  );
}

export default App;
