import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import Places from './shared/Places';
import { sceneFor } from './shared/scenes';
import { createStreetOpening } from './street/opening';

const params = new URLSearchParams(location.search);
const current = sceneFor(params);
const pages = {
  home: { title: 'Home', loading: 'Getting your home ready…', load: () => import('./App') },
  street: { title: 'Street 19', load: () => import('./street/Street') },
  cafe: { title: 'Chapter 19 · Coffee House', loading: 'Opening Chapter 19…', load: () => import('./cafe/Cafe') },
  office: { title: 'Studio 19 · Software Office', loading: 'Opening Studio 19…', load: () => import('./studio/Studio') },
};
const { title, loading, load } = pages[current];
document.title = title;
const Scene = React.lazy(load);
const container = document.getElementById('root');
const opening = current === 'street' ? import.meta.hot?.data.opening ?? createStreetOpening(
  document.getElementById('street-opening'), container, import.meta.env.DEV && params.has('loading-preview')
) : null;
const root = import.meta.hot?.data.root ?? ReactDOM.createRoot(container, opening ? {
  onUncaughtError(error) {
    opening.fail();
    console.error(error);
  },
} : undefined);
if (import.meta.hot) Object.assign(import.meta.hot.data,{root, opening});
root.render(
  <React.StrictMode>
    <React.Suspense fallback={loading ? <div className="boot-loading" role="status">{loading}</div> : null}>
      <Scene opening={opening}/>
      {current !== 'street' && !params.has('debug') && <Places current={current} />}
    </React.Suspense>
  </React.StrictMode>
);
