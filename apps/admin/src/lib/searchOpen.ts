import { createContext, useContext } from 'react';

/** Opens the search window from anywhere: the header box, `/`, Ctrl+K or ⌘K. */
export const SearchOpen = createContext<(() => void) | null>(null);
export const useOpenSearch = () => useContext(SearchOpen);
