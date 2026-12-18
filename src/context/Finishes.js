import { createContext, useContext } from 'react';

export const Finishes = createContext(null);
export const useFinishes = () => useContext(Finishes);
