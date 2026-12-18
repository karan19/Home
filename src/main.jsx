import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';

const params = new URLSearchParams(location.search);
const studio = params.has('studio');
const coffee = params.has('coffee');
if (studio) {
  document.title = 'Studio 19 · Software Office';
  document.querySelector('.boot-loading').textContent = 'Opening Studio 19…';
} else if (coffee) {
  document.title = 'Chapter 19 · Coffee House';
  document.querySelector('.boot-loading').textContent = 'Opening Chapter 19…';
}
const Scene = React.lazy(() => studio ? import('./studio/Studio') : coffee ? import('./cafe/Cafe') : import('./App'));
ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode><React.Suspense fallback={null}><Scene /></React.Suspense></React.StrictMode>
);
