import React, { useState, useEffect, useRef } from 'react';
import { Gift, Play, RotateCcw, Award, CheckCircle, ShieldAlert, Sparkles, Volume2, VolumeX, ListPlus, Trophy, Trash2, UserCheck, Maximize2, Minimize2 } from 'lucide-react';
import { Entrant, Winner, Prize } from '../types';
import { motion, AnimatePresence } from 'motion/react';
import { playTick, playDrumroll, playWinFanfare } from '../utils/audio';
import confetti from 'canvas-confetti';

interface RaffleDrawProps {
  entrants: Entrant[];
  winners: Winner[];
  prizes: Prize[];
  onAddWinner: (winner: Winner) => void;
  onRemoveWinner: (id: string) => void;
  onClearWinners: () => void;
  onAddPrize: (name: string, quantity: number) => void;
  onDeletePrize: (id: string) => void;
  onRemoveEntrantById: (id: string) => void; // For draw-without-replacement
}

export default function RaffleDraw({
  entrants,
  winners,
  prizes,
  onAddWinner,
  onRemoveWinner,
  onClearWinners,
  onAddPrize,
  onDeletePrize,
  onRemoveEntrantById,
}: RaffleDrawProps) {
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [selectedPrizeId, setSelectedPrizeId] = useState<string>('general');
  const [drawCount, setDrawCount] = useState<number>(1);
  const [removeOnWin, setRemoveOnWin] = useState<boolean>(true);

  // Fullscreen State & Ref
  const [isFullscreen, setIsFullscreen] = useState(false);
  const boardRef = useRef<HTMLDivElement>(null);
  const confettiCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Sync fullscreen state with native browser fullscreen element
  useEffect(() => {
    const handleFullscreenChange = () => {
      if (!document.fullscreenElement) {
        setIsFullscreen(false);
      }
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, []);

  const toggleFullscreen = () => {
    setIsFullscreen(prev => !prev);

    // Progressive enhancement: try native browser fullscreen
    if (!document.fullscreenElement) {
      if (boardRef.current && boardRef.current.requestFullscreen) {
        boardRef.current.requestFullscreen().catch(() => {
          // Fallback to React state is already active
        });
      }
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    }
  };

  // Realistic Side-Cannon Confetti celebration inside the drawing board
  const triggerConfettiCelebration = () => {
    if (!confettiCanvasRef.current) return;

    try {
      // Create local confetti instance on the custom canvas
      const myConfetti = confetti.create(confettiCanvasRef.current, {
        resize: true,
        useWorker: true
      });

      // Initial burst
      myConfetti({
        particleCount: 120,
        spread: 80,
        origin: { y: 0.6 }
      });

      const duration = 4 * 1000;
      const end = Date.now() + duration;

      const frame = () => {
        myConfetti({
          particleCount: 4,
          angle: 60,
          spread: 55,
          origin: { x: 0, y: 0.85 }
        });
        myConfetti({
          particleCount: 4,
          angle: 120,
          spread: 55,
          origin: { x: 1, y: 0.85 }
        });

        if (Date.now() < end) {
          requestAnimationFrame(frame);
        }
      };

      setTimeout(() => {
        frame();
      }, 200);
    } catch (e) {
      console.error('Local confetti canvas failed:', e);
    }
  };

  // Drawing States
  const [isDrawing, setIsDrawing] = useState(false);
  const [scrollItems, setScrollItems] = useState<Entrant[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [currentWinner, setCurrentWinner] = useState<Entrant | null>(null);
  const [drawnPrizeName, setDrawnPrizeName] = useState('');
  const [showCelebration, setShowCelebration] = useState(false);

  // Custom Prize input
  const [newPrizeName, setNewPrizeName] = useState('');
  const [newPrizeQty, setNewPrizeQty] = useState(1);
  const [showPrizeManager, setShowPrizeManager] = useState(false);

  const drumrollRef = useRef<{ stop: () => void } | null>(null);

  // Prepare standard prizes if none exist
  const activePrize = prizes.find(p => p.id === selectedPrizeId) || { name: "Grand Prize Drawing", quantity: 1, drawnCount: 0 };

  // Generate weighted pool of entrants
  const getWeightedPool = (): Entrant[] => {
    const pool: Entrant[] = [];
    entrants.forEach(e => {
      for (let i = 0; i < e.weight; i++) {
        pool.push(e);
      }
    });
    return pool;
  };

  const handleAddCustomPrize = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPrizeName.trim()) return;
    onAddPrize(newPrizeName.trim(), Math.max(1, newPrizeQty));
    setNewPrizeName('');
    setNewPrizeQty(1);
  };

  // Start the drawing process
  const startDraw = () => {
    if (entrants.length === 0) return;
    if (isDrawing) return;

    const weightedPool = getWeightedPool();
    if (weightedPool.length === 0) return;

    setIsDrawing(true);
    setShowCelebration(false);
    setCurrentWinner(null);
    
    // Set prize name
    let prizeName = "Raffle Drawing";
    if (selectedPrizeId === 'general') {
      prizeName = "Raffle Drawing";
    } else {
      const p = prizes.find(pr => pr.id === selectedPrizeId);
      if (p) {
        prizeName = p.name;
      }
    }
    setDrawnPrizeName(prizeName);

    // Create a circular-like list of random entrants for the rolling marquee visual
    const totalRolls = 160; // Perfect number of ticks for a dramatic 30-second draw
    const rollItemsList: Entrant[] = [];
    for (let i = 0; i < totalRolls; i++) {
      const randomIndex = Math.floor(Math.random() * weightedPool.length);
      rollItemsList.push(weightedPool[randomIndex]);
    }
    
    // Pick actual winner from pool
    const winnerIndex = Math.floor(Math.random() * weightedPool.length);
    const chosenWinner = weightedPool[winnerIndex];
    
    // Force the final item in the scroll list to be the actual chosen winner
    rollItemsList[rollItemsList.length - 1] = chosenWinner;
    setScrollItems(rollItemsList);

    // Compute exact delay sequences that sum up to exactly 30,000 milliseconds (30 seconds)
    const baseDelays: number[] = [];
    let sumBaseDelays = 0;
    for (let i = 0; i < totalRolls; i++) {
      const progress = i / totalRolls;
      // Exponential curve: starts very fast (low delay) and slows down heavily at the end
      const d = 20 + Math.pow(progress, 4) * 1000;
      baseDelays.push(d);
      sumBaseDelays += d;
    }
    
    // Scale each delay proportionally so the entire animation takes exactly 30 seconds
    const scalingFactor = 30000 / sumBaseDelays;
    const delays = baseDelays.map(d => d * scalingFactor);

    // Play sound effects
    if (soundEnabled) {
      drumrollRef.current = playDrumroll(30); // Play drumroll for full 30 seconds
    }

    // Run scrolling animation with computed slowdown delays
    let currentStep = 0;
    const runTick = () => {
      if (currentStep >= totalRolls) {
        // Drawing finished!
        setIsDrawing(false);
        setCurrentWinner(chosenWinner);
        setShowCelebration(true);
        triggerConfettiCelebration(); // Fire the spectacular confetti bursts!
        
        if (soundEnabled) {
          if (drumrollRef.current) drumrollRef.current.stop();
          playWinFanfare();
        }

        // Register the winner in state
        const newWinnerRecord: Winner = {
          id: crypto.randomUUID(),
          entrantId: chosenWinner.id,
          entrantName: chosenWinner.name,
          entrantEmail: chosenWinner.email,
          ticketNumber: chosenWinner.ticketNumber,
          prizeName: prizeName,
          drawnAt: Date.now()
        };
        onAddWinner(newWinnerRecord);

        // Draw without replacement if requested
        if (removeOnWin) {
          onRemoveEntrantById(chosenWinner.id);
        }
        return;
      }

      setCurrentIndex(currentStep);
      if (soundEnabled) {
        playTick();
      }

      const nextDelay = delays[currentStep] || 300;
      currentStep++;
      setTimeout(runTick, nextDelay);
    };

    runTick();
  };

  return (
    <div className="space-y-6" id="raffle-draw-container">
      {/* Settings Board */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xl shadow-slate-100/40 relative overflow-hidden">
        <div className="absolute right-0 top-0 w-64 h-64 bg-indigo-50/50 blur-[120px] rounded-full pointer-events-none" />
        
        {/* Title / Controls Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200/80 pb-5 mb-5 relative z-10">
          <div>
            <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
              <Trophy className="h-5 w-5 text-indigo-600" />
              Live Drawing Room
            </h2>
            <p className="text-xs text-slate-500 mt-1 font-medium">
              Select your prize, configure settings, and spin the raffle wheel.
            </p>
          </div>

          <div className="flex items-center gap-3">
            {/* Fullscreen Toggle */}
            <button
              onClick={toggleFullscreen}
              className={`p-2 rounded-xl border transition flex items-center gap-2 text-xs font-semibold cursor-pointer ${
                isFullscreen
                  ? 'bg-indigo-600 border-indigo-700 text-white shadow-md shadow-indigo-600/10'
                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
              id="btn-toggle-fullscreen"
              title="Toggle Fullscreen Mode"
            >
              {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
              <span className="hidden sm:inline">{isFullscreen ? "Exit Fullscreen" : "Fullscreen"}</span>
            </button>

            {/* Audio Toggle */}
            <button
              onClick={() => setSoundEnabled(!soundEnabled)}
              className={`p-2 rounded-xl border transition flex items-center gap-2 text-xs font-semibold cursor-pointer ${
                soundEnabled
                  ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                  : 'bg-white border-slate-200 text-slate-500 hover:text-slate-800'
              }`}
              title={soundEnabled ? "Mute sounds" : "Enable sounds"}
              id="btn-toggle-sound"
            >
              {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              <span className="hidden sm:inline">{soundEnabled ? "Sounds On" : "Muted"}</span>
            </button>

            {/* Prize Manager Toggle */}
            <button
              onClick={() => setShowPrizeManager(!showPrizeManager)}
              className={`p-2 rounded-xl border transition flex items-center gap-2 text-xs font-semibold cursor-pointer ${
                showPrizeManager
                  ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
              id="btn-toggle-prize-mgr"
            >
              <Gift className="h-4 w-4" />
              <span className="hidden sm:inline">Manage Prizes</span>
            </button>
          </div>
        </div>

        {/* Dynamic Prize Manager Form */}
        <AnimatePresence>
          {showPrizeManager && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden mb-5 border-b border-slate-200 pb-5 relative z-10"
              id="prize-manager-panel"
            >
              <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 grid grid-cols-1 md:grid-cols-2 gap-4">
                <form onSubmit={handleAddCustomPrize} className="space-y-3">
                  <h3 className="text-xs font-bold text-slate-700">Add New Prize</h3>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      placeholder="e.g. iPad Pro"
                      value={newPrizeName}
                      onChange={(e) => setNewPrizeName(e.target.value)}
                      className="col-span-2 bg-white border border-slate-200 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 rounded-lg px-3 py-1.5 text-xs text-slate-800 outline-none placeholder-slate-400"
                    />
                    <input
                      type="number"
                      min="1"
                      value={newPrizeQty}
                      onChange={(e) => setNewPrizeQty(Math.max(1, parseInt(e.target.value, 10) || 1))}
                      className="bg-white border border-slate-200 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 rounded-lg px-2 py-1.5 text-xs text-slate-800 outline-none text-center font-mono"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-1.5 rounded-lg text-xs transition flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <ListPlus className="h-3.5 w-3.5" />
                    Save Prize Option
                  </button>
                </form>

                <div className="space-y-2">
                  <h3 className="text-xs font-bold text-slate-700">Current Prize Options</h3>
                  <div className="max-h-[120px] overflow-y-auto space-y-1.5 pr-1 text-xs">
                    {prizes.length === 0 ? (
                      <span className="text-slate-400 italic block py-1 font-medium">No custom prizes yet. Default "General Draw" active.</span>
                    ) : (
                      prizes.map((p) => (
                        <div key={p.id} className="flex items-center justify-between bg-white px-3 py-1.5 rounded-lg border border-slate-200">
                          <span className="font-semibold text-slate-700">{p.name} <span className="text-[10px] text-slate-400 font-mono">({p.drawnCount}/{p.quantity} drawn)</span></span>
                          <button
                            onClick={() => onDeletePrize(p.id)}
                            className="text-rose-500 hover:text-rose-700 p-0.5 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Configuration Selectors */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6 relative z-10">
          {/* Select Prize */}
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1.5 font-sans">Select Raffle Prize</label>
            <select
              value={selectedPrizeId}
              onChange={(e) => setSelectedPrizeId(e.target.value)}
              className="w-full bg-white border border-slate-200 hover:border-slate-300 focus:border-indigo-500 rounded-xl px-3 py-2.5 text-xs text-slate-700 font-semibold outline-none transition cursor-pointer"
              id="select-prize-dropdown"
            >
              <option value="general">🎟️ General Raffle Draw</option>
              {prizes.map((p) => (
                <option key={p.id} value={p.id} disabled={p.drawnCount >= p.quantity}>
                  🏆 {p.name} ({p.drawnCount}/{p.quantity} drawn)
                </option>
              ))}
            </select>
          </div>

          {/* Remove Winner Option */}
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1.5 font-sans">Draw Mode (Replacement)</label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setRemoveOnWin(true)}
                className={`flex-1 py-2 px-3 rounded-xl border text-xs font-semibold transition cursor-pointer flex justify-center items-center gap-1 ${
                  removeOnWin
                    ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                    : 'bg-white border-slate-200 text-slate-400 hover:text-slate-600'
                }`}
                id="btn-draw-mode-without"
              >
                No Replacement
              </button>
              <button
                type="button"
                onClick={() => setRemoveOnWin(false)}
                className={`flex-1 py-2 px-3 rounded-xl border text-xs font-semibold transition cursor-pointer flex justify-center items-center gap-1 ${
                  !removeOnWin
                    ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                    : 'bg-white border-slate-200 text-slate-400 hover:text-slate-600'
                }`}
                id="btn-draw-mode-with"
              >
                With Replacement
              </button>
            </div>
            <p className="text-[10px] text-slate-400 mt-1.5 font-medium leading-normal">
              {removeOnWin ? "Winner is removed from the entrant list after drawing." : "Winner can potentially win multiple prizes."}
            </p>
          </div>
        </div>

        {/* The Animated Rolling Board (High-Fidelity) */}
        <div 
          ref={boardRef}
          className={`bg-slate-950 border border-slate-900 flex flex-col items-center justify-center relative overflow-hidden transition-all duration-300 ${
            isFullscreen 
              ? 'fixed inset-0 z-50 w-screen h-screen rounded-none p-12' 
              : 'rounded-2xl p-8 min-h-[180px]'
          }`} 
          id="drawing-board"
        >
          {/* Confetti canvas local to the drawing board container */}
          <canvas 
            ref={confettiCanvasRef} 
            className="absolute inset-0 w-full h-full pointer-events-none z-30" 
          />

          {isFullscreen && (
            <button
              onClick={toggleFullscreen}
              className="absolute top-6 right-6 p-3 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white rounded-xl transition cursor-pointer flex items-center gap-1.5 text-xs font-semibold z-50 shadow-lg"
              id="btn-exit-fullscreen-overlay"
            >
              <Minimize2 className="h-4 w-4" />
              Exit Fullscreen
            </button>
          )}

          <AnimatePresence mode="wait">
            {isDrawing ? (
              /* Drawing Rolling animation */
              <motion.div
                key="drawing-active"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                className="w-full flex flex-col items-center justify-center py-4"
              >
                <span className={`font-semibold uppercase tracking-widest font-mono flex items-center gap-2 mb-6 text-indigo-400 ${isFullscreen ? 'text-2xl' : 'text-xs'}`}>
                  <span className="animate-ping h-2.5 w-2.5 rounded-full bg-indigo-400" />
                  Drawing Winner for "{drawnPrizeName}"...
                </span>

                {/* Vertical rolling list simulator */}
                <div className={`w-full max-w-2xl relative overflow-hidden flex items-center justify-center border-y border-slate-800/80 bg-slate-900/30 rounded-2xl ${isFullscreen ? 'h-36 border-y-2' : 'h-16'}`}>
                  {scrollItems.length > 0 && (
                    <motion.div
                      key={currentIndex}
                      initial={{ y: 24, opacity: 0, filter: 'blur(4px)' }}
                      animate={{ y: 0, opacity: 1, filter: 'blur(0)' }}
                      transition={{ type: 'spring', stiffness: 500, damping: 25 }}
                      className="text-center flex flex-col items-center justify-center"
                    >
                      <span className={`font-black text-white font-sans tracking-tight ${isFullscreen ? 'text-4xl md:text-5xl lg:text-6xl' : 'text-base'}`}>
                        {scrollItems[currentIndex]?.name}
                      </span>
                    </motion.div>
                  )}
                </div>
              </motion.div>
            ) : showCelebration && currentWinner ? (
              /* Congratulations Screen with Animated Blur Pastel Gradient */
              <motion.div
                key="celebration"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                className={`relative w-full max-w-3xl p-8 sm:p-12 md:p-16 rounded-3xl overflow-hidden border border-white/40 shadow-2xl flex flex-col items-center justify-center text-center z-20 animate-pastel-flow backdrop-blur-xl ${
                  isFullscreen ? 'scale-110 my-auto' : ''
                }`}
                id="celebration-panel"
              >
                {/* Floating Soft Blur Layer inside the card */}
                <div className="absolute inset-0 overflow-hidden pointer-events-none z-0 mix-blend-overlay opacity-80">
                  <div className="absolute top-1/4 left-1/4 w-48 h-48 bg-white/40 rounded-full blur-[40px] animate-pulse" />
                  <div className="absolute bottom-1/4 right-1/4 w-48 h-48 bg-white/40 rounded-full blur-[40px] animate-pulse" />
                </div>

                {/* Content Layer (Dark high-contrast typography over pastel blur) */}
                <div className="relative z-10 flex flex-col items-center">
                  <div className="inline-flex p-4 bg-indigo-50 border border-indigo-100 text-indigo-600 rounded-full mb-4 shadow-md shadow-indigo-100/30 animate-bounce">
                    <Award className="h-10 w-10" />
                  </div>
                  
                  <h3 className="font-extrabold text-indigo-600 uppercase tracking-[0.2em] font-mono text-xs sm:text-sm">
                    We Have A Winner!
                  </h3>
                  
                  <h2 className="font-black text-slate-950 mt-4 font-sans tracking-tight leading-none text-4xl sm:text-5xl md:text-6xl lg:text-7xl drop-shadow-sm px-4">
                    {currentWinner.name}
                  </h2>
                  
                  {/* Column I / Batch Year Display */}
                  {currentWinner.email && (
                    <div className="bg-white/95 shadow-sm border border-slate-200/80 text-slate-800 font-bold px-5 py-2 rounded-full inline-flex items-center gap-2 mt-4 font-sans text-xs sm:text-sm">
                      <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                      Batch: {currentWinner.email}
                    </div>
                  )}
                  
                  <p className="text-slate-600 font-sans font-medium flex items-center gap-2 justify-center mt-4 text-xs sm:text-sm">
                    Prize: <span className="text-indigo-600 font-extrabold">{drawnPrizeName}</span>
                  </p>

                  <div className="flex gap-4 mt-8">
                    <button
                      onClick={startDraw}
                      disabled={entrants.length === 0}
                      className="bg-indigo-600 hover:bg-indigo-500 hover:scale-[1.02] text-white font-bold px-6 py-3 rounded-2xl text-xs sm:text-sm transition-all duration-300 cursor-pointer flex items-center gap-2 shadow-lg shadow-indigo-600/25"
                      id="btn-draw-again"
                    >
                      <Play className="h-4 w-4" />
                      Draw Next
                    </button>
                    <button
                      onClick={() => {
                        setShowCelebration(false);
                        setCurrentWinner(null);
                      }}
                      className="bg-slate-900 hover:bg-slate-800 text-white font-bold px-6 py-3 rounded-2xl text-xs sm:text-sm transition cursor-pointer border border-slate-800 shadow-md"
                      id="btn-draw-reset"
                    >
                      Close Banner
                    </button>
                  </div>
                </div>
              </motion.div>
            ) : (
              /* Ready Board State */
              <motion.div
                key="draw-ready"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="text-center py-6 flex flex-col items-center justify-center"
              >
                <div className="p-3 bg-slate-900 border border-slate-800 text-slate-500 rounded-full mb-3">
                  <Play className="h-6 w-6 text-slate-400 ml-0.5" />
                </div>
                <h3 className={`font-semibold text-slate-300 ${isFullscreen ? 'text-2xl' : 'text-sm'}`}>Ready to Draw Winners</h3>
                <p className={`text-slate-500 max-w-sm mt-1 leading-relaxed ${isFullscreen ? 'text-lg mb-8' : 'text-xs mb-6'}`}>
                  Click below to spin the ticket rolls. A winner will be chosen at random from the active entrant pool.
                </p>

                <button
                  onClick={startDraw}
                  disabled={entrants.length === 0}
                  className={`relative font-semibold transition-all duration-300 flex items-center gap-2 cursor-pointer shadow-xl ${
                    entrants.length > 0
                      ? 'bg-indigo-600 text-white hover:bg-indigo-500 hover:scale-[1.02] shadow-indigo-600/25'
                      : 'bg-slate-850 text-slate-500 border border-slate-800 cursor-not-allowed shadow-none'
                  } ${isFullscreen ? 'px-12 py-5 rounded-3xl text-lg' : 'px-8 py-3 rounded-2xl text-sm'}`}
                  id="btn-start-draw"
                >
                  <Sparkles className="h-4 w-4" />
                  Spin the Raffle!
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Drawn Winners Log / Ledger */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xl shadow-slate-100/40" id="winners-ledger">
        <div className="p-5 border-b border-slate-200/80 flex items-center justify-between bg-white">
          <div>
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
              <UserCheck className="h-4 w-4 text-emerald-600" />
              Winners Registry
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5 font-medium">Drawn results ledger</p>
          </div>

          {winners.length > 0 && (
            <button
              onClick={() => {
                if (confirm('Are you sure you want to wipe clean the winners ledger?')) {
                  onClearWinners();
                }
              }}
              className="text-[10px] text-rose-600 hover:text-rose-700 bg-rose-50 border border-rose-200 px-2.5 py-1.5 rounded-lg transition font-bold cursor-pointer shadow-sm"
              id="btn-clear-winners"
            >
              Reset Registry
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 text-[10px] font-bold tracking-wider uppercase font-sans">
                <th className="py-3 px-5">Winner Name</th>
                <th className="py-3 px-5">Prize Won</th>
                <th className="py-3 px-5">Time Drawn</th>
                <th className="py-3 px-5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-600 bg-white">
              <AnimatePresence mode="popLayout">
                {winners.length === 0 ? (
                  <motion.tr
                    key="empty-winners"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    id="empty-winners-row"
                  >
                    <td colSpan={4} className="py-8 text-center text-slate-400 italic font-medium font-sans">
                      No winners drawn yet. Complete a draw above to log the results.
                    </td>
                  </motion.tr>
                ) : (
                  [...winners].reverse().map((w) => (
                    <motion.tr
                      key={w.id}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, x: -10 }}
                      className="hover:bg-slate-50/60 transition group"
                      id={`winner-row-${w.id}`}
                    >
                      <td className="py-3 px-5 font-semibold text-slate-800">
                        <div>
                          {w.entrantName}
                          {w.entrantEmail && <span className="block text-[10px] text-slate-400 font-medium">{w.entrantEmail}</span>}
                        </div>
                      </td>
                      <td className="py-3 px-5 font-bold text-slate-700 flex items-center gap-1.5">
                        <Gift className="h-3.5 w-3.5 text-indigo-500" />
                        {w.prizeName}
                      </td>
                      <td className="py-3 px-5 text-slate-400 text-[10px] font-semibold">
                        {new Date(w.drawnAt).toLocaleTimeString()}
                      </td>
                      <td className="py-3 px-5 text-right">
                        <button
                          onClick={() => onRemoveWinner(w.id)}
                          className="p-1 text-slate-400 hover:text-rose-600 hover:bg-slate-50 rounded transition cursor-pointer"
                          title="Remove from log"
                          id={`btn-delete-winner-${w.id}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </motion.tr>
                  ))
                )}
              </AnimatePresence>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
