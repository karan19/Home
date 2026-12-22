import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import Places from './shared/Places';
import { sceneFor } from './shared/scenes';

const params = new URLSearchParams(location.search);
const current = sceneFor(params);
const pages = {
  home: { title: 'Home', loading: 'Getting your home ready…', load: () => import('./App') },
  street: { title: 'Street 19', loading: 'Opening Street 19…', load: () => import('./street/Street') },
  cafe: { title: 'Chapter 19 · Coffee House', loading: 'Opening Chapter 19…', load: () => import('./cafe/Cafe') },
  office: { title: 'Studio 19 · Software Office', loading: 'Opening Studio 19…', load: () => import('./studio/Studio') },
};
const { title, loading, load } = pages[current];
document.title = title;
const Scene = React.lazy(load);
const root = import.meta.hot?.data.root ?? ReactDOM.createRoot(document.getElementById('root'));
if (import.meta.hot) import.meta.hot.data.root = root;
root.render(
  <React.StrictMode>
    <React.Suspense fallback={<div className="boot-loading" role="status">{loading}</div>}>
      <Scene />
      {current !== 'street' && !params.has('debug') && <Places current={current} />}
    </React.Suspense>
  </React.StrictMode>
);
