export interface Entrant {
  id: string;
  name: string;
  email?: string;
  ticketNumber: string;
  weight: number; // Weight of the entry (e.g. number of entries)
  addedAt: number;
}

export interface Winner {
  id: string;
  entrantId: string;
  entrantName: string;
  entrantEmail?: string;
  ticketNumber: string;
  prizeName: string;
  drawnAt: number;
}

export interface Prize {
  id: string;
  name: string;
  quantity: number;
  drawnCount: number;
}
