import { useInteractiveAudio } from '../../../hooks/useInteractiveAudio';
import React, { useLayoutEffect, useMemo } from 'react';
import { useGLTF, useTexture } from '@react-three/drei';
import { SRGBColorSpace } from 'three';
import { shelfBooks, volumeAtFace } from './shelfBooks';
import { BookNote, useReadingView } from './BookNote';
import FittedModel from '../../FittedModel';
import { LIVING_ROOM } from '../../../config/groundFloorCoordinates';

function Bookshelf({
  dayMode,
  position = LIVING_ROOM.bookshelf.position,
  rotation = LIVING_ROOM.bookshelf.rotation
}) {
  const { toggle } = useInteractiveAudio('bezos');
  const { modelPath, modelSize, floorOffset } = LIVING_ROOM.bookshelf;
  const books = useMemo(shelfBooks, []);
  const { selected, choose, close, notePosition } = useReadingView(position);
  const jackets = useTexture('/models/bookshelf/spines.svg');
  jackets.colorSpace = SRGBColorSpace;
  jackets.anisotropy = 8;

  // Pull the selected copy forward a little, including its covers and pages.
  useLayoutEffect(() => {
    if (!selected) return;
    const { start, end } = selected;
    const vertices = books.attributes.position;
    const original = vertices.array.slice(start * 3, end * 3);
    for (let i = start; i < end; i++) vertices.setZ(i, vertices.getZ(i) + .045);
    vertices.needsUpdate = true;
    books.computeBoundingSphere();
    books.computeBoundingBox();
    return () => {
      vertices.array.set(original, start * 3);
      vertices.needsUpdate = true;
      books.computeBoundingSphere();
      books.computeBoundingBox();
    };
  }, [books, selected]);

  return (
    <group position={position} rotation={rotation} name="Bookshelf"
      onClick={event => {
        event.stopPropagation();
        if (event.delta > 4) return;
        if (event.object.geometry === books) {
          const volume = volumeAtFace(books, event.faceIndex);
          if (volume) choose(volume);
          return;
        }
        toggle();
      }}
      onPointerOver={event => { event.stopPropagation(); document.body.style.cursor = 'pointer'; }}
      onPointerOut={() => { document.body.style.cursor = 'auto'; }}>
      <FittedModel
        modelPath={modelPath}
        modelSize={modelSize}
        floorOffset={floorOffset}
        name="Meshy_Bookshelf"
      />
      <mesh name="Bookshelf_Books" geometry={books} position={[0, floorOffset, 0]} castShadow receiveShadow>
        <meshStandardMaterial map={jackets} roughness={.72} emissiveMap={jackets} emissive="white" emissiveIntensity={.23} />
      </mesh>
      {selected && <BookNote title={selected.title} dayMode={dayMode} position={notePosition} onClose={close} />}
    </group>
  );
}

export default Bookshelf;

useGLTF.preload(LIVING_ROOM.bookshelf.modelPath);
