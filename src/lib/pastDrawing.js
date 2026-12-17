import { JsonRpcProvider, id } from 'ethers';
import { getProvider, TERRAFORMS_ADDRESS } from './contract';
import { readCanvas } from './canvas';
import { parseCommitCalldata } from './seal';

// A drawing by the block that committed it (2026-12-17): /seal/decode/1955/26650344 always shows that
// drawing, whatever the parcel draws later. The contract logs each commit, and the transaction carries
// the drawing, so nothing is kept here.
const TERRAFORMED = id('Terraformed(uint256,address)');   // neither field is indexed
export const FIRST_BLOCK = 13823015;                       // Terraforms' deployment
export const isBlock = (s) => /^\d{8,9}$/.test(s) && Number(s) >= FIRST_BLOCK;

export const longDate = (unix) => new Date(unix * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

// Public nodes differ in how far back they serve logs, and the first may stop at a few weeks.
const FALLBACKS = ['https://eth.drpc.org', 'https://rpc.mevblocker.io', 'https://eth.api.pocket.network'];
const nodes = [getProvider, ...FALLBACKS.map((url) => {
  let p = null;
  return () => (p ??= new JsonRpcProvider(url, 1, { staticNetwork: true, batchMaxCount: 1 }));
})];
const TIMEOUT_MS = 4000;
const timed = (promise) => {
  let t;
  return Promise.race([promise, new Promise((_, no) => { t = setTimeout(() => no(new Error('timed out')), TIMEOUT_MS); })])
    .finally(() => clearTimeout(t));
};

// null: no commit by this parcel in that block, agreed by every node that answered. Throws when none did.
export async function readPastDrawing(tokenId, blockNumber) {
  let answered = false;
  let failure = null;
  for (const node of nodes) {
    try {
      const provider = node();
      const logs = await timed(provider.getLogs({ address: TERRAFORMS_ADDRESS, topics: [TERRAFORMED], fromBlock: blockNumber, toBlock: blockNumber }));
      answered = true;   // an empty answer can also be a node that lacks the block: ask the next one
      const log = logs.filter((l) => BigInt(l.data.slice(0, 66)) === BigInt(tokenId)).at(-1);
      if (!log) continue;
      const [tx, block] = await timed(Promise.all([provider.getTransaction(log.transactionHash), provider.getBlock(blockNumber)]));
      const call = tx.to?.toLowerCase() === TERRAFORMS_ADDRESS.toLowerCase() ? parseCommitCalldata(tx.data) : null;
      // sent through another contract (a Safe, say): the stored canvas as of that block
      const canvas = call?.tokenId === tokenId ? call.canvas.map(String) : (await timed(readCanvas(tokenId, { provider, blockTag: blockNumber }))).canvas;
      if (canvas.length !== 16) throw new Error('the drawing is incomplete');
      return { tokenId, blockNumber, timestamp: block.timestamp, hash: tx.hash, from: tx.from, status: 1, canvas };
    } catch (e) {
      failure = e;
    }
  }
  if (answered) return null;
  throw failure;
}
