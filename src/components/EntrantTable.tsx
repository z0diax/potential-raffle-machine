import React, { useState } from 'react';
import { Search, Trash2, Edit2, Ticket, X, Check, ArrowUpDown } from 'lucide-react';
import { Entrant } from '../types';
import { motion, AnimatePresence } from 'motion/react';

interface EntrantTableProps {
  entrants: Entrant[];
  onRemove: (id: string) => void;
  onClearAll: () => void;
  onUpdateWeight: (id: string, weight: number) => void;
}

type SortField = 'name' | 'email' | 'ticket' | 'weight' | 'addedAt';
type SortOrder = 'asc' | 'desc';

export default function EntrantTable({ entrants, onRemove, onClearAll, onUpdateWeight }: EntrantTableProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editWeight, setEditWeight] = useState<number>(1);
  const [sortField, setSortField] = useState<SortField>('addedAt');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8;

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('desc');
    }
  };

  const startEditing = (entrant: Entrant) => {
    setEditingId(entrant.id);
    setEditWeight(entrant.weight);
  };

  const saveWeightEdit = (id: string) => {
    onUpdateWeight(id, Math.max(1, editWeight));
    setEditingId(null);
  };

  const cancelEditing = () => {
    setEditingId(null);
  };

  // Filter entrants
  const filtered = entrants.filter((e) => {
    const term = searchTerm.toLowerCase();
    return (
      e.name.toLowerCase().includes(term) ||
      (e.email && e.email.toLowerCase().includes(term)) ||
      e.ticketNumber.toLowerCase().includes(term)
    );
  });

  // Sort entrants
  const sorted = [...filtered].sort((a, b) => {
    let comparison = 0;
    if (sortField === 'name') {
      comparison = a.name.localeCompare(b.name);
    } else if (sortField === 'email') {
      comparison = (a.email || '').localeCompare(b.email || '');
    } else if (sortField === 'ticket') {
      comparison = a.ticketNumber.localeCompare(b.ticketNumber);
    } else if (sortField === 'weight') {
      comparison = a.weight - b.weight;
    } else if (sortField === 'addedAt') {
      comparison = a.addedAt - b.addedAt;
    }

    return sortOrder === 'asc' ? comparison : -comparison;
  });

  // Paginated data
  const totalPages = Math.ceil(sorted.length / itemsPerPage);
  const paginatedEntrants = sorted.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  // If page is out of bounds due to deletion, clamp it
  const validPage = Math.min(currentPage, Math.max(1, totalPages));
  if (validPage !== currentPage) {
    setCurrentPage(validPage);
  }

  // Calculate total tickets
  const totalTickets = entrants.reduce((sum, e) => sum + e.weight, 0);

  return (
    <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xl shadow-slate-100/40" id="entrant-table-container">
      {/* Header and Search */}
      <div className="p-6 border-b border-slate-200/80 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <Ticket className="h-5 w-5 text-indigo-600" />
            Entrants & Tickets List
          </h2>
          <p className="text-xs text-slate-500 mt-1 font-medium">
            Total of <span className="text-slate-800 font-bold font-mono">{entrants.length}</span> unique people holding <span className="text-slate-800 font-bold font-mono">{totalTickets}</span> tickets.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search participants..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 pr-4 py-2.5 bg-white border border-slate-200 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 rounded-xl text-xs text-slate-700 outline-none w-full sm:w-64 transition placeholder-slate-400"
              id="search-entrants-input"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                id="btn-clear-search"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          {entrants.length > 0 && (
            <button
              onClick={() => {
                if (confirm('Are you sure you want to clear all entrants? This will also clear active tickets.')) {
                  onClearAll();
                }
              }}
              className="text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50 border border-rose-200 px-3.5 py-2.5 rounded-xl font-semibold transition cursor-pointer shadow-sm"
              id="btn-clear-all-entrants"
            >
              Clear All
            </button>
          )}
        </div>
      </div>

      {/* Table Area */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse" id="entrant-table">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 text-[11px] font-bold tracking-wider font-sans uppercase">
              <th className="py-4 px-6 cursor-pointer select-none hover:text-slate-700 transition" onClick={() => handleSort('name')}>
                <div className="flex items-center gap-1.5">
                   Name
                  <ArrowUpDown className="h-3 w-3" />
                </div>
              </th>
              <th className="py-4 px-6 cursor-pointer select-none hover:text-slate-700 transition hidden md:table-cell" onClick={() => handleSort('email')}>
                <div className="flex items-center gap-1.5">
                   Batch / Info
                  <ArrowUpDown className="h-3 w-3" />
                </div>
              </th>
              <th className="py-4 px-6 cursor-pointer select-none hover:text-slate-700 transition text-center" onClick={() => handleSort('weight')}>
                <div className="flex items-center justify-center gap-1.5">
                  Tickets/Weight
                  <ArrowUpDown className="h-3 w-3" />
                </div>
              </th>
              <th className="py-4 px-6 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-slate-600 text-xs bg-white">
            <AnimatePresence mode="popLayout">
              {paginatedEntrants.length === 0 ? (
                <motion.tr
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  id="empty-table-row"
                >
                  <td colSpan={4} className="py-12 text-center text-slate-400 font-sans leading-relaxed">
                    <p className="text-sm font-semibold text-slate-500">No entrants found</p>
                    <p className="text-xs text-slate-400 mt-1 font-medium">Add them using the left panel or load some sample data to start!</p>
                  </td>
                </motion.tr>
              ) : (
                paginatedEntrants.map((entrant) => {
                  const isEditing = editingId === entrant.id;
                  const winProbability = totalTickets > 0 ? ((entrant.weight / totalTickets) * 100).toFixed(1) : '0';

                  return (
                    <motion.tr
                      key={entrant.id}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, x: -10 }}
                      transition={{ duration: 0.12 }}
                      className="hover:bg-slate-50/60 transition duration-150 group"
                      id={`entrant-row-${entrant.id}`}
                    >
                      {/* Name */}
                      <td className="py-3.5 px-6 font-semibold text-slate-800">
                        <div>
                          {entrant.name}
                          <span className="md:hidden block text-[10px] text-slate-400 mt-0.5 font-medium">
                            {entrant.email || 'No email/batch'}
                          </span>
                        </div>
                      </td>

                      {/* Email / Batch */}
                      <td className="py-3.5 px-6 text-slate-500 hidden md:table-cell font-medium">
                        {entrant.email || <span className="text-slate-300 font-serif italic">-</span>}
                      </td>

                      {/* Weight/Ticket Count */}
                      <td className="py-3.5 px-6 text-center">
                        {isEditing ? (
                          <div className="flex items-center justify-center gap-2 max-w-[120px] mx-auto">
                            <input
                              type="number"
                              min="1"
                              max="100"
                              value={editWeight}
                              onChange={(e) => setEditWeight(Math.max(1, parseInt(e.target.value, 10) || 1))}
                              className="w-14 bg-white border border-slate-350 rounded-lg px-2 py-1 text-center font-mono text-slate-800 text-xs focus:outline-none focus:border-indigo-500"
                              id={`edit-weight-input-${entrant.id}`}
                            />
                            <button
                              onClick={() => saveWeightEdit(entrant.id)}
                              className="p-1 text-emerald-600 hover:text-emerald-700 bg-emerald-50 rounded border border-emerald-200 cursor-pointer"
                              id={`save-weight-${entrant.id}`}
                            >
                              <Check className="h-3 w-3" />
                            </button>
                            <button
                              onClick={cancelEditing}
                              className="p-1 text-rose-600 hover:text-rose-700 bg-rose-50 rounded border border-rose-200 cursor-pointer"
                              id={`cancel-weight-${entrant.id}`}
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex flex-col items-center justify-center">
                            <span className="bg-slate-50 text-slate-700 px-2.5 py-1 rounded-full text-[11px] font-mono border border-slate-200 font-semibold">
                              {entrant.weight} {entrant.weight === 1 ? 'ticket' : 'tickets'}
                            </span>
                            <span className="text-[10px] text-slate-400 mt-1 font-semibold font-mono">
                              {winProbability}% chance
                            </span>
                          </div>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-6 text-right">
                        <div className="flex items-center justify-end gap-2 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity duration-150">
                          {!isEditing && (
                            <button
                              onClick={() => startEditing(entrant)}
                              className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition border border-transparent hover:border-slate-200 cursor-pointer"
                              title="Edit Tickets"
                              id={`btn-edit-${entrant.id}`}
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <button
                            onClick={() => onRemove(entrant.id)}
                            className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition border border-transparent hover:border-rose-100 cursor-pointer"
                            title="Delete Entrant"
                            id={`btn-delete-${entrant.id}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </motion.tr>
                  );
                })
              )}
            </AnimatePresence>
          </tbody>
        </table>
      </div>

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500 font-medium">
          <span>
            Page <span className="text-slate-800 font-bold">{currentPage}</span> of <span className="text-slate-800 font-bold">{totalPages}</span>
          </span>
          <div className="flex gap-2">
            <button
              onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
              disabled={currentPage === 1}
              className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition cursor-pointer ${
                currentPage === 1
                  ? 'border-slate-100 text-slate-300 bg-slate-50 cursor-not-allowed'
                  : 'border-slate-200 text-slate-600 bg-white hover:bg-slate-50 hover:text-slate-800'
              }`}
              id="btn-prev-page"
            >
              Previous
            </button>
            <button
              onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
              disabled={currentPage === totalPages}
              className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition cursor-pointer ${
                currentPage === totalPages
                  ? 'border-slate-100 text-slate-300 bg-slate-50 cursor-not-allowed'
                  : 'border-slate-200 text-slate-600 bg-white hover:bg-slate-50 hover:text-slate-800'
              }`}
              id="btn-next-page"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
