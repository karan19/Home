// Use the same destinations for the Places menu and the street entrances.
export const scenes = {
  home: { href: '/?home', name: 'Home', icon: 'M3 10 12 3l9 7v10H3zM9 20v-7h6v7' },
  street: { href: '/', name: 'Street 19', icon: 'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16m6-14v16' },
  cafe: { href: '?coffee', name: 'Chapter 19 café', icon: 'M3 8h14v6a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5zM17 9h2a3 3 0 0 1 0 6h-2M7 3v2m5-2v2' },
  office: { href: '?studio', name: 'Studio 19 office', icon: 'M4 21V3h11v18M2 21h20M15 9h5v12M8 7h3m-3 4h3m-3 4h3' },
};

export function sceneFor(params) {
  if (params.has('studio')) return 'office';
  if (params.has('coffee')) return 'cafe';
  if (params.has('street') || params.has('walk')) return 'street';
  // Older house bookmarks used these options without a scene prefix.
  if (['home','view','pov','time','debug','loading-preview'].some(key => params.has(key))) return 'home';
  return 'street';
}
