import React, { createContext, useContext } from 'react';

export const PlacementContext = createContext({});
const origin = [0, 0, 0];
export const useOffset = id => useContext(PlacementContext)[id] ?? origin;

// Group related meshes and poses so a layout edit preserves all local contacts.
export default function Placement({ id, children }) {
  const offset = useOffset(id);
  return <group name={`Layout_${id}`} position={offset}>{children}</group>;
}
