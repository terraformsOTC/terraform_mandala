import { getContract, getProvider } from './contract';

// The canvas a parcel stores (tokenToCanvasData, 16 uint256) and its status. A parcel that
// never committed stores nothing: the public getter reverts past the end of the array, so the
// canvas is the run of slots before the first revert.
export async function readCanvas(tokenId, { provider = getProvider(), blockTag = 'latest' } = {}) {
  const c = getContract().connect(provider);
  const [status, ...slots] = await Promise.allSettled([
    c.tokenToStatus(tokenId, { blockTag }),
    ...Array.from({ length: 16 }, (_, i) => c.tokenToCanvasData(tokenId, i, { blockTag })),
  ]);
  if (status.status !== 'fulfilled') throw status.reason;
  const canvas = [];
  for (const s of slots) {
    if (s.status !== 'fulfilled') break;
    canvas.push(s.value.toString());
  }
  return { tokenId, status: Number(status.value), canvas };
}

export const isMinted = (tokenId) => Number.isInteger(tokenId) && tokenId >= 1 && tokenId <= 9911;
