import React, { useEffect, useRef } from 'react';
import { scenes } from './scenes';
import './places.css';

export default function Places({ current }) {
  const menu = useRef();
  useEffect(() => {
    const close = e => {
      if (!menu.current.open) return;
      if (e.key === 'Escape') {
        menu.current.open = false;
        menu.current.querySelector('summary').focus();
      } else if (!menu.current.contains(e.target)) menu.current.open = false;
    };
    window.addEventListener('pointerdown', close);
    window.addEventListener('focusin', close);
    window.addEventListener('keydown', close);
    return () => {
      window.removeEventListener('pointerdown', close);
      window.removeEventListener('focusin', close);
      window.removeEventListener('keydown', close);
    };
  }, []);
  return <details ref={menu} className={'places places-' + current}>
    <summary>
      <svg viewBox="0 0 24 24"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.8"/></svg>
      Places
      <svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>
    </summary>
    <nav aria-label="Places">
      {Object.entries(scenes).map(([id, { href, name, icon }]) => (
        <a key={id} href={href} aria-current={id === current ? 'page' : undefined}
          onClick={e => {
            if (id === current) e.preventDefault();
            menu.current.open = false;
          }}>
          <svg aria-hidden="true" viewBox="0 0 24 24"><path d={icon}/></svg>{name}
        </a>
      ))}
    </nav>
  </details>;
}
