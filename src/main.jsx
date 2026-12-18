import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';

const coffee = new URLSearchParams(location.search).has('coffee');
if (coffee) {
  document.title = 'Chapter 19 · Coffee House';
  document.querySelector('.boot-loading').textContent = 'Opening Chapter 19…';
}
const Scene = React.lazy(() => coffee ? import('./cafe/Cafe') : import('./App'));
ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode><React.Suspense fallback={null}><Scene /></React.Suspense></React.StrictMode>
);
