/**
 * Hotel photos arrive 3000 px wide (about 1 MB each). Cards use the partner's own 400 px copy of the same photo
 * (about 35 KB), so a list opens at once on a phone; when a copy is missing, the original is shown.
 */
const BIG = /^(https:\/\/static\.cupid\.travel\/hotels)\/(?!thumbnail\/)([^/]+)$/;
export const cardPhoto = (src: string) => ({
  src: src.replace(BIG, '$1/thumbnail/$2'),
  onError: (e: { currentTarget: HTMLImageElement }) => { if (e.currentTarget.src !== src) e.currentTarget.src = src; }
});
