'use client';

import { createContext, useContext, useState } from 'react';

interface ParkingSearchContextValue {
  searchQuery: string;
  setSearchQuery: (query: string) => void;
}

const ParkingSearchContext = createContext<ParkingSearchContextValue | null>(null);

/** Shares the live parking search query between the header search bar and parking directory. */
export function ParkingSearchProvider({ children }: { children: React.ReactNode }) {
  const [searchQuery, setSearchQuery] = useState('');

  return (
    <ParkingSearchContext.Provider value={{ searchQuery, setSearchQuery }}>
      {children}
    </ParkingSearchContext.Provider>
  );
}

/** Reads the shared parking search state. */
export function useParkingSearch() {
  const ctx = useContext(ParkingSearchContext);
  if (!ctx) {
    throw new Error('useParkingSearch must be used inside ParkingSearchProvider.');
  }
  return ctx;
}
