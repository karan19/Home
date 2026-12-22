import { useState, useMemo, useEffect } from 'react';
import { loadLayout, layoutKey, placementOffsets } from '../config/furnitureLayout';
import { HOUSE_PALETTES } from '../context/HousePalette';

// The same house keeps its furniture and finishes in both views.
export function useHouseDesign() {
  const [edits, setEdits] = useState(loadLayout);
  const offsets = useMemo(() => placementOffsets(edits), [edits]);
  useEffect(() => {
    try { localStorage.setItem(layoutKey, JSON.stringify(edits)); }
    catch { /* Storage may be disabled. Layout edits still work in this tab. */ }
  }, [edits]);
  const [paletteId, setPaletteId] = useState(() => {
    try {
      const saved = localStorage.getItem('home-palette');
      return Object.hasOwn(HOUSE_PALETTES, saved) ? saved : 'sage';
    } catch { return 'sage'; }
  });
  useEffect(() => {
    try { localStorage.setItem('home-palette', paletteId); } catch { /* Storage can be unavailable. */ }
  }, [paletteId]);
  return { edits, setEdits, offsets, paletteId, setPaletteId };
}
