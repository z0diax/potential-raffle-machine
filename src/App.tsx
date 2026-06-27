import React, { useState, useEffect } from 'react';
import { Ticket, Gift, HelpCircle, Sparkles, Sliders, ChevronLeft, ChevronRight, Menu } from 'lucide-react';
import { Entrant, Winner, Prize } from './types';
import ImportPanel from './components/ImportPanel';
import RaffleDraw from './components/RaffleDraw';
import { motion } from 'motion/react';

// Default initial prizes to populate if empty
const DEFAULT_PRIZES: Prize[] = [
  { id: '1', name: '🥇 1st Prize - Premium Tech Bundle', quantity: 1, drawnCount: 0 },
  { id: '2', name: '🥈 2nd Prize - Noise Cancelling Headphones', quantity: 2, drawnCount: 0 },
  { id: '3', name: '🥉 3rd Prize - Mechanical Keyboard', quantity: 3, drawnCount: 0 },
];

export default function App() {
  const [entrants, setEntrants] = useState<Entrant[]>(() => {
    try {
      const saved = localStorage.getItem('raffle_entrants');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });
  const [winners, setWinners] = useState<Winner[]>(() => {
    try {
      const saved = localStorage.getItem('raffle_winners');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });
  const [prizes, setPrizes] = useState<Prize[]>(() => {
    try {
      const saved = localStorage.getItem('raffle_prizes');
      return saved ? JSON.parse(saved) : DEFAULT_PRIZES;
    } catch (e) {
      return DEFAULT_PRIZES;
    }
  });

  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('raffle_sidebar_open');
      return saved !== null ? JSON.parse(saved) : true;
    } catch (e) {
      return true;
    }
  });

  // Save to LocalStorage whenever state changes
  useEffect(() => {
    try {
      localStorage.setItem('raffle_sidebar_open', JSON.stringify(sidebarOpen));
    } catch (e) {}
  }, [sidebarOpen]);

  // Save to LocalStorage whenever state changes
  useEffect(() => {
    try {
      localStorage.setItem('raffle_entrants', JSON.stringify(entrants));
    } catch (e) {}
  }, [entrants]);

  useEffect(() => {
    try {
      localStorage.setItem('raffle_winners', JSON.stringify(winners));
    } catch (e) {}
  }, [winners]);

  useEffect(() => {
    try {
      localStorage.setItem('raffle_prizes', JSON.stringify(prizes));
    } catch (e) {}
  }, [prizes]);

  // Handler functions
  const handleImportEntrants = (newEntrants: Entrant[], replace: boolean) => {
    if (replace) {
      setEntrants(newEntrants);
    } else {
      // Avoid duplicate tickets or names if needed, but append easily
      setEntrants(prev => [...prev, ...newEntrants]);
    }
  };

  const handleRemoveEntrant = (id: string) => {
    setEntrants(prev => prev.filter(e => e.id !== id));
  };

  const handleClearAllEntrants = () => {
    setEntrants([]);
  };

  const handleUpdateWeight = (id: string, weight: number) => {
    setEntrants(prev =>
      prev.map(e => (e.id === id ? { ...e, weight } : e))
    );
  };

  const handleAddWinner = (newWinner: Winner) => {
    setWinners(prev => [...prev, newWinner]);

    // Update prize counter if matched
    setPrizes(prev =>
      prev.map(p => {
        if (p.name === newWinner.prizeName) {
          return { ...p, drawnCount: Math.min(p.quantity, p.drawnCount + 1) };
        }
        return p;
      })
    );
  };

  const handleRemoveWinner = (id: string) => {
    const winnerToRemove = winners.find(w => w.id === id);
    setWinners(prev => prev.filter(w => w.id !== id));

    if (winnerToRemove) {
      // Decrement prize counter
      setPrizes(prev =>
        prev.map(p => {
          if (p.name === winnerToRemove.prizeName) {
            return { ...p, drawnCount: Math.max(0, p.drawnCount - 1) };
          }
          return p;
        })
      );
    }
  };

  const handleClearWinners = () => {
    setWinners([]);
    // Reset drawn counts
    setPrizes(prev => prev.map(p => ({ ...p, drawnCount: 0 })));
  };

  const handleAddPrize = (name: string, quantity: number) => {
    const newPrize: Prize = {
      id: crypto.randomUUID(),
      name,
      quantity,
      drawnCount: 0
    };
    setPrizes(prev => [...prev, newPrize]);
  };

  const handleDeletePrize = (id: string) => {
    setPrizes(prev => prev.filter(p => p.id !== id));
  };

  const handleResetToDefaults = () => {
    if (confirm('Reset all participants, winners history, and prize configurations to default state?')) {
      setEntrants([]);
      setWinners([]);
      setPrizes(DEFAULT_PRIZES);
      localStorage.clear();
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col font-sans selection:bg-indigo-100 selection:text-indigo-900" id="app-root">
      {/* Visual background gradient accents */}
      <div className="absolute top-0 left-0 right-0 h-[300px] bg-gradient-to-b from-indigo-50/50 to-slate-50 pointer-events-none" />

      {/* Header Bar */}
      <header className="border-b border-slate-200 bg-white/90 backdrop-blur-md sticky top-0 z-40 px-6 py-4 flex items-center justify-between shadow-sm">
        <div className="flex items-center space-x-3">
          <div className="bg-indigo-600 rounded-xl p-2.5 text-white shadow-md shadow-indigo-600/10">
            <Ticket className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-base font-bold tracking-tight text-slate-800">
              On-Cue Raffle
            </h1>
          </div>
        </div>

        <button
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="p-2.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 hover:text-indigo-600 rounded-xl transition-all shadow-sm cursor-pointer hover:border-indigo-200 flex items-center justify-center"
          id="toggle-sidebar-btn"
          title={sidebarOpen ? "Hide Settings Sidebar" : "Show Settings Sidebar"}
        >
          <Sliders className="h-4 w-4 text-indigo-600" />
        </button>
      </header>

      {/* Main Dashboard Space */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 relative z-10 flex flex-col">
        <div className="flex flex-col lg:flex-row gap-8 items-start justify-stretch w-full">
          
          {/* Left Column - Collapsible Sidebar */}
          <motion.aside
            animate={{ 
              width: sidebarOpen ? "360px" : "0px",
              opacity: sidebarOpen ? 1 : 0,
              display: sidebarOpen ? "block" : "none"
            }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
            className="w-full lg:w-[360px] flex-shrink-0 space-y-6 overflow-hidden pr-1"
          >
            {/* Quick Stats Summary Card */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xl shadow-slate-250/20 relative overflow-hidden">
              <div className="absolute right-0 bottom-0 w-24 h-24 bg-indigo-50 blur-2xl rounded-full pointer-events-none" />
              <div className="flex items-center space-x-2 text-indigo-600 mb-3">
                <Sparkles className="h-4 w-4" />
                <h2 className="text-xs font-bold tracking-wider uppercase font-mono">Raffle Snapshot</h2>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                  <span className="text-[10px] text-slate-500 font-semibold block">Total Entrants</span>
                  <span className="text-xl font-bold font-mono text-slate-800 mt-0.5 block">{entrants.length}</span>
                </div>
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                  <span className="text-[10px] text-slate-500 font-semibold block">Prizes Configured</span>
                  <span className="text-xl font-bold font-mono text-slate-800 mt-0.5 block">
                    {prizes.reduce((sum, p) => sum + p.quantity, 0)}
                  </span>
                </div>
              </div>
            </div>

            {/* Importer component */}
            <ImportPanel onImport={handleImportEntrants} onClearAll={handleClearAllEntrants} currentCount={entrants.length} />
          </motion.aside>

          {/* Right Column - Drawing Stage taking full remaining space */}
          <section className="flex-1 min-w-0 w-full">
            {/* Live Raffle draw engine and sound synthetics */}
            <RaffleDraw
              entrants={entrants}
              winners={winners}
              prizes={prizes}
              onAddWinner={handleAddWinner}
              onRemoveWinner={handleRemoveWinner}
              onClearWinners={handleClearWinners}
              onAddPrize={handleAddPrize}
              onDeletePrize={handleDeletePrize}
              onRemoveEntrantById={handleRemoveEntrant}
            />
          </section>

        </div>
      </main>

      {/* Clean elegant footer */}
      <footer className="border-t border-slate-200 bg-white py-6 px-6 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="font-medium text-slate-400">
            On-Cue Raffle &copy; {new Date().getFullYear()} &mdash; Modern local ledger with audio synthesis and smooth scrolling.
          </p>
          <div className="flex items-center space-x-1.5 text-[11px] text-slate-600 bg-slate-50 px-3 py-1.5 rounded-full border border-slate-200">
            <HelpCircle className="h-3.5 w-3.5 text-indigo-500" />
            <span>To save results forever, you can copy the winners table.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
