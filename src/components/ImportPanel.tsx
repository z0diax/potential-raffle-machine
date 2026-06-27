import React, { useState, useRef, useEffect } from 'react';
import { Upload, Clipboard, Plus, RefreshCw, AlertCircle, Sparkles, Check, Link } from 'lucide-react';
import { Entrant } from '../types';
import { motion, AnimatePresence } from 'motion/react';

interface ImportPanelProps {
  onImport: (newEntrants: Entrant[], replace: boolean) => void;
  onClearAll: () => void;
  currentCount: number;
}

const SAMPLE_LISTS = [
  {
    name: "🚀 Startup Tech Hackathon",
    desc: "45 tech enthusiasts with weights based on submission tasks",
    data: [
      "Alice Vance, alice@vance.io, 3",
      "Bob Miller, bob.m@tech.com, 1",
      "Charlie Song, charlie@songdev.net, 2",
      "Diana Prince, diana@waynecorp.com, 5",
      "Ethan Hunt, ethan@imf.gov, 1",
      "Fiona Gallagher, fiona@southside.co, 2",
      "George Costanza, george@vandelay.com, 1",
      "Hannah Abbott, hannah@hogwarts.edu, 3",
      "Ian Malcolm, ian@jurassic.org, 4",
      "Julia Roberts, julia@cinema.com, 2",
      "Kevin Flynn, flynn@encom.com, 3",
      "Lara Croft, lara@tomb.org, 5",
      "Michael Scott, michael@dundermifflin.com, 1",
      "Neo Anderson, neo@matrix.net, 5",
      "Olivia Dunham, olivia@fringe.gov, 2",
      "Peter Parker, peter@dailybugle.com, 4",
      "Quinn Fabray, quinn@mckinley.edu, 1",
      "Rachel Green, rachel@centralperk.com, 2",
      "Steve Rogers, cap@avengers.org, 4",
      "Tony Stark, tony@starkindustries.com, 5",
      "Ursula Buffay, ursula@twin.com, 1",
      "Victor Stone, cyborg@star.labs, 3",
      "Wendy Darling, wendy@neverland.co, 2",
      "Xavier Charles, professor@xmen.org, 5",
      "Ygritte Wild, ygritte@beyondwall.net, 2",
      "Zack Morris, zack@bayside.edu, 1"
    ]
  },
  {
    name: "🎉 Company Summer Gala",
    desc: "15 company members with standard equal weights",
    data: [
      "Sarah Jenkins, sarah.j@company.com, 1",
      "David Chen, david.c@company.com, 1",
      "Elena Rostova, elena.r@company.com, 1",
      "Marcus Aurelius, marcus.a@company.com, 1",
      "Sophia Loren, sophia.l@company.com, 1",
      "James Bond, james.b@company.com, 1",
      "Clara Oswald, clara.o@company.com, 1",
      "Arthur Dent, arthur.d@company.com, 1",
      "Bruce Wayne, bruce.w@company.com, 1",
      "Diana Prince, diana.p@company.com, 1",
      "Peter Quill, star-lord@guardians.com, 1",
      "Gamora Zen, gamora@guardians.com, 1",
      "Groot Toddler, groot@guardians.com, 1",
      "Rocket Raccoon, rocket@guardians.com, 1",
      "Drax Destroyer, drax@guardians.com, 1"
    ]
  }
];

export default function ImportPanel({ onImport, onClearAll, currentCount }: ImportPanelProps) {
  const [activeTab, setActiveTab] = useState<'single' | 'bulk' | 'samples' | 'sheets'>('single');
  const [singleName, setSingleName] = useState('');
  const [singleEmail, setSingleEmail] = useState('');
  const [singleWeight, setSingleWeight] = useState(1);
  const [bulkText, setBulkText] = useState('');
  const [sheetUrl, setSheetUrl] = useState(() => localStorage.getItem('raffle_sheet_url') || '');
  const [isSyncing, setIsSyncing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Auto-cancel confirmation after 4 seconds
  useEffect(() => {
    if (!confirmReset) return;
    const timer = setTimeout(() => {
      setConfirmReset(false);
    }, 4000);
    return () => clearTimeout(timer);
  }, [confirmReset]);

  const showNotification = (type: 'success' | 'error', message: string) => {
    setNotification({ type, message });
    setTimeout(() => {
      setNotification(null);
    }, 4000);
  };

  const generateTicketNumber = () => {
    return 'TKT-' + Math.floor(100000 + Math.random() * 900000);
  };

  const handleAddSingle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!singleName.trim()) {
      showNotification('error', 'Name is required.');
      return;
    }

    const newEntrant: Entrant = {
      id: crypto.randomUUID(),
      name: singleName.trim(),
      email: singleEmail.trim() || undefined,
      ticketNumber: generateTicketNumber(),
      weight: Math.max(1, singleWeight),
      addedAt: Date.now()
    };

    onImport([newEntrant], false);
    showNotification('success', `Added "${newEntrant.name}" to the raffle!`);
    
    // Reset form
    setSingleName('');
    setSingleEmail('');
    setSingleWeight(1);
  };

  const parseCsvLine = (line: string): string[] => {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;
    
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"') {
        inQuotes = !inQuotes;
      } else if (char === ',' && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
    result.push(current.trim());
    return result;
  };

  const parseTextToEntrants = (text: string): Entrant[] => {
    const lines = text.split(/\r?\n/);
    const entrants: Entrant[] = [];

    // Check if the first line is a header
    let startIdx = 0;
    if (lines.length > 0) {
      const firstLineLower = lines[0].toLowerCase();
      if (
        firstLineLower.includes('name') || 
        firstLineLower.includes('email') || 
        firstLineLower.includes('ticket') || 
        firstLineLower.includes('weight')
      ) {
        startIdx = 1;
      }
    }

    for (let i = startIdx; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;

      // Split by comma taking quotes into account, fallback to tabs
      let parts = parseCsvLine(line);
      if (parts.length === 1 && line.includes('\t')) {
        parts = line.split('\t').map(p => p.trim());
      }

      const name = parts[0]?.replace(/^"|"$/g, '').trim();
      if (!name) continue;

      let email = parts[1]?.replace(/^"|"$/g, '').trim();
      let weightStr = parts[2]?.replace(/^"|"$/g, '').trim();

      let finalEmail: string | undefined = undefined;
      let finalWeight = 1;

      if (email) {
        if (email.includes('@')) {
          finalEmail = email;
        } else if (!isNaN(Number(email))) {
          finalWeight = Math.max(1, parseInt(email, 10));
          finalEmail = undefined;
        }
      }

      if (weightStr && !isNaN(Number(weightStr))) {
        finalWeight = Math.max(1, parseInt(weightStr, 10));
      }

      entrants.push({
        id: crypto.randomUUID(),
        name,
        email: finalEmail,
        ticketNumber: generateTicketNumber(),
        weight: finalWeight,
        addedAt: Date.now()
      });
    }

    return entrants;
  };

  const parseSheetCsvToEntrants = (text: string): Entrant[] => {
    const lines = text.split(/\r?\n/);
    const entrants: Entrant[] = [];

    let startIdx = 0;
    if (lines.length > 0) {
      const parts = parseCsvLine(lines[0]);
      const col3Lower = parts[3]?.toLowerCase() || '';
      const col8Lower = parts[8]?.toLowerCase() || '';
      const firstLineLower = lines[0].toLowerCase();
      if (
        col3Lower.includes('name') || 
        col3Lower.includes('participant') || 
        col3Lower.includes('entrant') || 
        col8Lower.includes('year') || 
        col8Lower.includes('batch') || 
        col8Lower.includes('class') ||
        firstLineLower.includes('name') ||
        firstLineLower.includes('batch') ||
        firstLineLower.includes('year') ||
        firstLineLower.includes('timestamp')
      ) {
        startIdx = 1;
      }
    }

    for (let i = startIdx; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;

      const parts = parseCsvLine(line);
      
      // Column D is the 4th column (index 3)
      const name = parts[3]?.replace(/^"|"$/g, '').trim();
      if (!name) continue;

      // Column I is the 9th column (index 8)
      const batchRaw = parts[8]?.replace(/^"|"$/g, '').trim() || '';
      const formattedBatch = batchRaw 
        ? (batchRaw.toLowerCase().startsWith('batch') || batchRaw.toLowerCase().startsWith('class')
          ? batchRaw 
          : `Batch: ${batchRaw}`) 
        : undefined;

      entrants.push({
        id: crypto.randomUUID(),
        name,
        email: formattedBatch,
        ticketNumber: generateTicketNumber(),
        weight: 1,
        addedAt: Date.now()
      });
    }

    return entrants;
  };

  const getGoogleSheetsExportUrl = (url: string): string | null => {
    const trimmed = url.trim();
    if (!trimmed) return null;

    // Direct CSV link
    if (trimmed.includes('export?format=csv') || trimmed.includes('/pub?output=csv')) {
      return trimmed;
    }

    const idMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
    if (!idMatch) return null;
    const id = idMatch[1];

    const gidMatch = trimmed.match(/[#&?]gid=([0-9]+)/);
    const gid = gidMatch ? gidMatch[1] : null;

    let exportUrl = `https://docs.google.com/spreadsheets/d/${id}/export?format=csv`;
    if (gid) {
      exportUrl += `&gid=${gid}`;
    }
    return exportUrl;
  };

  const handleGoogleSheetsSync = async (replace: boolean) => {
    if (!sheetUrl.trim()) {
      showNotification('error', 'Please enter a Google Sheet URL first.');
      return;
    }

    const exportUrl = getGoogleSheetsExportUrl(sheetUrl);
    if (!exportUrl) {
      showNotification('error', 'Invalid Google Sheets URL format. Make sure it contains a spreadsheet ID.');
      return;
    }

    setIsSyncing(true);
    try {
      const response = await fetch(exportUrl);
      if (!response.ok) {
        throw new Error(`Google Sheets fetch failed with status ${response.status}. Make sure "Anyone with the link can view" is enabled.`);
      }

      const csvText = await response.text();
      if (!csvText || csvText.trim().length === 0) {
        throw new Error('Google Sheet returned empty data.');
      }

      const entrants = parseSheetCsvToEntrants(csvText);
      if (entrants.length === 0) {
        throw new Error('Could not parse any valid entrants. Make sure Column D contains Names and is not empty.');
      }

      onImport(entrants, replace);
      localStorage.setItem('raffle_sheet_url', sheetUrl.trim());
      showNotification('success', `Successfully synced ${entrants.length} entrants from Google Sheet!`);
    } catch (err: any) {
      console.error(err);
      showNotification('error', err.message || 'Failed to sync with Google Sheet. Make sure the sheet is shared publicly.');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleBulkImport = (replace: boolean) => {
    if (!bulkText.trim()) {
      showNotification('error', 'Please enter some text or upload a file first.');
      return;
    }

    const entrants = parseTextToEntrants(bulkText);
    if (entrants.length === 0) {
      showNotification('error', 'Could not parse any valid entrants. Check the format.');
      return;
    }

    onImport(entrants, replace);
    showNotification('success', `Successfully imported ${entrants.length} entrants!`);
    setBulkText('');
  };

  const handleLoadSample = (sampleData: string[], replace: boolean) => {
    const rawText = sampleData.join('\n');
    const entrants = parseTextToEntrants(rawText);
    onImport(entrants, replace);
    showNotification('success', `Loaded ${entrants.length} sample entrants!`);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    
    const file = e.dataTransfer.files[0];
    if (file) {
      processFile(file);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const processFile = (file: File) => {
    if (!file.name.endsWith('.csv') && !file.name.endsWith('.txt')) {
      showNotification('error', 'Only CSV and TXT files are supported.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      if (text) {
        setBulkText(text);
        showNotification('success', `Loaded file "${file.name}". Click Import below to add.`);
        setActiveTab('bulk');
      }
    };
    reader.onerror = () => {
      showNotification('error', 'Failed to read file.');
    };
    reader.readAsText(file);
  };

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xl shadow-slate-100/40" id="import-panel-container">
      {/* Title */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center space-x-2">
          <Sparkles className="h-5 w-5 text-indigo-600" />
          <h2 className="text-lg font-bold text-slate-800">Add Raffle Entrants</h2>
        </div>
        <div className="flex items-center gap-2">
          {currentCount > 0 && (
            <button
              onClick={() => {
                if (confirmReset) {
                  onClearAll();
                  showNotification('success', 'Successfully cleared all entrants!');
                  setConfirmReset(false);
                } else {
                  setConfirmReset(true);
                }
              }}
              className={`text-[11px] font-bold px-2.5 py-1.5 rounded-xl transition-all cursor-pointer flex items-center gap-1 border ${
                confirmReset 
                  ? 'bg-red-600 hover:bg-red-700 text-white border-red-500 animate-pulse' 
                  : 'text-rose-600 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 border-rose-100'
              }`}
              id="btn-reset-data"
              title="Reset all raffle entrants"
            >
              {confirmReset ? "Confirm Reset?" : "Reset"}
            </button>
          )}
          <span className="text-xs bg-indigo-50 text-indigo-700 border border-indigo-100 px-2.5 py-1.5 rounded-xl font-semibold font-mono">
            {currentCount} total entrants
          </span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex space-x-1 bg-slate-100/80 p-1 rounded-xl border border-slate-200/60 mb-6">
        <button
          onClick={() => setActiveTab('single')}
          className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all duration-200 cursor-pointer flex justify-center items-center gap-2 ${
            activeTab === 'single'
              ? 'bg-white text-indigo-700 shadow-sm border border-slate-200/40'
              : 'text-slate-500 hover:text-slate-800 hover:bg-slate-200/40'
          }`}
          id="tab-add-single"
        >
          <Plus className="h-4 w-4" />
          Single
        </button>
        <button
          onClick={() => setActiveTab('bulk')}
          className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all duration-200 cursor-pointer flex justify-center items-center gap-2 ${
            activeTab === 'bulk'
              ? 'bg-white text-indigo-700 shadow-sm border border-slate-200/40'
              : 'text-slate-500 hover:text-slate-800 hover:bg-slate-200/40'
          }`}
          id="tab-add-bulk"
        >
          <Clipboard className="h-4 w-4" />
          Bulk Copy/Upload
        </button>
        <button
          onClick={() => setActiveTab('sheets')}
          className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all duration-200 cursor-pointer flex justify-center items-center gap-2 ${
            activeTab === 'sheets'
              ? 'bg-white text-indigo-700 shadow-sm border border-slate-200/40'
              : 'text-slate-500 hover:text-slate-800 hover:bg-slate-200/40'
          }`}
          id="tab-add-sheets"
        >
          <Link className="h-4 w-4" />
          Google Sheet
        </button>
        <button
          onClick={() => setActiveTab('samples')}
          className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all duration-200 cursor-pointer flex justify-center items-center gap-2 ${
            activeTab === 'samples'
              ? 'bg-white text-indigo-700 shadow-sm border border-slate-200/40'
              : 'text-slate-500 hover:text-slate-800 hover:bg-slate-200/40'
          }`}
          id="tab-add-samples"
        >
          <RefreshCw className="h-4 w-4" />
          Sample Data
        </button>
      </div>

      {/* Tabs Content */}
      <div className="min-h-[220px]">
        <AnimatePresence mode="wait">
          {activeTab === 'single' && (
            <motion.form
              key="single"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.15 }}
              onSubmit={handleAddSingle}
              className="space-y-4"
              id="single-entry-form"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1.5 font-sans">Full Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Jean-Luc Picard"
                  value={singleName}
                  onChange={(e) => setSingleName(e.target.value)}
                  className="w-full bg-white border border-slate-200 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 rounded-xl px-4 py-2.5 text-sm text-slate-800 outline-none transition placeholder-slate-400"
                  id="single-name-input"
                />
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-500 mb-1.5 font-sans">Email (Optional)</label>
                  <input
                     type="email"
                     placeholder="picard@starfleet.org"
                     value={singleEmail}
                     onChange={(e) => setSingleEmail(e.target.value)}
                     className="w-full bg-white border border-slate-200 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 rounded-xl px-4 py-2.5 text-sm text-slate-800 outline-none transition placeholder-slate-400"
                     id="single-email-input"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1.5 font-sans">Tickets</label>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    value={singleWeight}
                    onChange={(e) => setSingleWeight(Math.max(1, parseInt(e.target.value, 10) || 1))}
                    className="w-full bg-white border border-slate-200 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 rounded-xl px-4 py-2.5 text-sm text-slate-800 outline-none transition font-mono"
                    id="single-weight-input"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full mt-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-3 rounded-xl transition shadow-md shadow-indigo-600/10 hover:shadow-indigo-600/20 flex items-center justify-center gap-2 cursor-pointer text-sm"
                id="btn-add-entrant"
              >
                <Plus className="h-4 w-4" />
                Add Entrant
              </button>
            </motion.form>
          )}

          {activeTab === 'bulk' && (
            <motion.div
              key="bulk"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.15 }}
              className="space-y-4"
              id="bulk-entry-container"
            >
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={`relative border-2 border-dashed rounded-xl p-4 transition-all duration-200 ${
                  isDragging
                    ? 'border-indigo-500 bg-indigo-50/50'
                    : 'border-slate-200 hover:border-slate-300 bg-slate-50'
                }`}
              >
                <textarea
                  rows={4}
                  placeholder={`Paste multiple lines of entrants, one per line:\nFormat options:\n- Name\n- Name, email\n- Name, email, tickets/weight`}
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                  className="w-full bg-transparent border-0 resize-none outline-none focus:ring-0 text-xs font-mono text-slate-800 leading-relaxed placeholder-slate-400"
                  id="bulk-textarea"
                />

                <div className="flex items-center justify-between border-t border-slate-200/60 pt-3 mt-2 text-xs">
                  <span className="text-slate-400">
                    Supports .txt or .csv files drag & drop
                  </span>
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="text-indigo-600 hover:text-indigo-700 font-semibold flex items-center gap-1 cursor-pointer hover:underline"
                    id="btn-upload-file"
                  >
                    <Upload className="h-3 w-3" />
                    Browse file
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".csv,.txt"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <button
                  onClick={() => handleBulkImport(false)}
                  className="bg-white hover:bg-slate-50 text-slate-700 font-semibold py-3 rounded-xl transition text-xs flex items-center justify-center gap-2 cursor-pointer border border-slate-200 shadow-sm"
                  id="btn-append-bulk"
                >
                  <Plus className="h-3.5 w-3.5 text-slate-500" />
                  Append Entries
                </button>
                <button
                  onClick={() => handleBulkImport(true)}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-3 rounded-xl transition text-xs flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-indigo-600/10"
                  id="btn-replace-bulk"
                >
                  <Check className="h-3.5 w-3.5" />
                  Replace List
                </button>
              </div>
            </motion.div>
          )}

          {activeTab === 'samples' && (
            <motion.div
              key="samples"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.15 }}
              className="space-y-4"
              id="samples-container"
            >
              <div className="space-y-3 max-h-[220px] overflow-y-auto pr-1">
                {SAMPLE_LISTS.map((sample, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 bg-slate-50/80 border border-slate-150 rounded-xl hover:border-slate-250 transition duration-150 flex flex-col justify-between"
                  >
                    <div>
                      <h4 className="text-xs font-bold text-indigo-700 font-sans mb-1">{sample.name}</h4>
                      <p className="text-[11px] text-slate-500 leading-normal mb-3">{sample.desc}</p>
                    </div>
                    <div className="flex justify-end gap-2.5">
                      <button
                        onClick={() => handleLoadSample(sample.data, false)}
                        className="text-[11px] font-semibold text-slate-600 hover:text-slate-800 bg-white border border-slate-200 hover:bg-slate-50 px-3 py-1.5 rounded-lg transition cursor-pointer shadow-sm"
                        id={`btn-sample-append-${idx}`}
                      >
                        + Append
                      </button>
                      <button
                        onClick={() => handleLoadSample(sample.data, true)}
                        className="text-[11px] font-semibold bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-1.5 rounded-lg transition cursor-pointer shadow-sm"
                        id={`btn-sample-replace-${idx}`}
                      >
                        ✓ Load & Replace
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {activeTab === 'sheets' && (
            <motion.div
              key="sheets"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.15 }}
              className="space-y-4"
              id="sheets-sync-container"
            >
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1.5 font-sans">Google Sheet Link / URL</label>
                  <input
                    type="url"
                    placeholder="https://docs.google.com/spreadsheets/d/your-id/edit"
                    value={sheetUrl}
                    onChange={(e) => setSheetUrl(e.target.value)}
                    className="w-full bg-white border border-slate-200 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 rounded-xl px-4 py-2.5 text-xs text-slate-800 outline-none transition placeholder-slate-400"
                    id="sheet-url-input"
                  />
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2 text-xs text-slate-600 leading-relaxed font-sans">
                  <h4 className="font-bold text-slate-700 flex items-center gap-1.5">
                    <span className="flex h-1.5 w-1.5 rounded-full bg-indigo-600" />
                    How to prepare your Google Sheet:
                  </h4>
                  <ol className="list-decimal list-inside space-y-1 pl-1 text-[11px] text-slate-500">
                    <li>Open your Google Sheet and click the blue <strong>Share</strong> button.</li>
                    <li>Under General Access, change "Restricted" to <strong>"Anyone with the link can view"</strong>.</li>
                    <li>Copy the sheet's browser link and paste it above.</li>
                    <li>The app will automatically extract the Name from <strong>Column D</strong> and the Batch Year from <strong>Column I</strong>. (The first header row is automatically skipped!)</li>
                  </ol>
                </div>
              </div>

              <div className="pt-1">
                <button
                  onClick={() => handleGoogleSheetsSync(true)}
                  disabled={isSyncing}
                  className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-semibold py-3 rounded-xl transition text-xs flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-indigo-600/10"
                  id="btn-sync-replace"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                  {isSyncing ? 'Syncing...' : 'Sync'}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Notifications */}
      <AnimatePresence>
        {notification && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            className={`mt-4 p-3 rounded-xl text-xs flex items-start gap-2.5 border ${
              notification.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-rose-50 text-rose-800 border-rose-200'
            }`}
            id="import-notification"
          >
            {notification.type === 'success' ? (
              <Check className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
            )}
            <span className="leading-normal font-medium">{notification.message}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
