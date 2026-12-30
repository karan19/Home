// One delivery copy per library asset. Keep the office, café and home on
// identical URLs so useGLTF caches their shared furniture just once.
const cafe = [
  'bentwood','booth','camera','cold','communal','counter','cups','espresso',
  'grinder','guitar','jars','lamp','latte','marble','pour','retriever','vinyl',
];
const home = [
  'bedside-lamp','canvas-backpack','dumbbell-rack','espresso-machine',
  'folded-throw','garden-bench','oak-island-stool',
];

export const streetModels = new Map([
  ['world-cup/worldcup','trophy'],
  ['chess-set/chess-set','chess'],
  ['loft-foosball/foosball','foosball'],
  ['loft-telescope/telescope','telescope'],
  ...cafe.map(id => ['coffee-shop/'+id,'cafe-'+id]),
  ...home.map(id => ['house-props/'+id,'home-'+id]),
]);

export function modelUrl(path) {
  const packed = streetModels.get(path);
  return '/models/' + (packed ? 'stream/'+packed : path) + '.glb';
}
