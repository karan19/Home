import React from 'react';

const icons = {
  eye: "M2 12Q12 -3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
  sound: "M3 9h4l5-4v14l-5-4H3z M16 9q3 3 0 6M19 6q6 6 0 12",
  mute: "M3 9h4l5-4v14l-5-4H3z M16 10l5 5m0-5-5 5",
  goal: 'M2 15V5h20v10M2 10h20M7 5v8m5-8v6m5-6v8M15 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  zoom: 'M18 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0ZM16 16l5 5M7.5 10h6m-3-3v6',
  play: 'M7 4l12 8-12 8z',
  pause: 'M8 5v14m8-14v14',
  again: 'M3 11a9 9 0 1 1 2 7M3 4v7h7',
  next: 'M5 5l10 7-10 7zM19 5v14',
  exit: 'M5 5l14 14M19 5L5 19',
  seat: 'M4 4v10h7m-4 4h13v-5h-5V8H9V4H4Zm0 0v2m16-2v2',
  table: 'M3 6h18v12H3zM12 6v12M3 9h3v6H3m18-6h-3v6h3M9 3v3m6 12v3',
};

export default function Button({ icon, label, children, ...props }) {
  return <button type="button" aria-label={label} title={label} {...props}>
    <svg viewBox="0 0 24 24" width="19" height="19" fill={icon==='play'?'currentColor':'none'}
      stroke="currentColor" strokeWidth={icon==='pause'?3.5:1.9} strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
      <path d={icons[icon]}/>
    </svg>{children}
  </button>;
}
