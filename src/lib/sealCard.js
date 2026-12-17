// The card a shared decode link shows: a drawing in its parcel's own colours, and whether it carries a message.
// Text in ASCII only (see the site's own opengraph-image.js).
import { ImageResponse } from 'next/og';
import { heightmapFromCanvas, findSeal } from './seal';
import { fetchV2TokenHTML, extractAnimData } from './tokenHTML';

export const CARD_SIZE = { width: 1200, height: 630 };

// The parcel's 388x560 box, its grid inside 24 px of padding, drawn 1.05x.
const BOX = { width: 407, height: 588, pad: 25 };
const CELL = { width: (407 - 50) / 32, height: (588 - 50) / 32 };
// Drawings can change and errors should not stick, so an hour at the edge instead of the default year.
const CACHE = { 'Cache-Control': 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400' };
const ROWS = Array.from({ length: 32 }, (_, r) => r);

// `canvas`: the drawing's 16 numbers (none when the parcel stores nothing); `date`: when it was committed, if known.
export async function sealCard({ tokenId, canvas, date = null }) {
  const html = await fetchV2TokenHTML(tokenId);
  const { bg, colors } = extractAnimData(html);
  const heightmap = canvas.length === 16 ? heightmapFromCanvas(canvas) : null;
  const seal = heightmap && await findSeal(heightmap);
  // runs of one height, so a row is a few boxes instead of 32
  const runs = (r) => heightmap.slice(r * 32, r * 32 + 32).match(/(\d)\1*/g);
  const lines = seal?.mode === 'inscription'
    ? ['A message is hidden', 'in this drawing.']
    : seal ? ['A seal is hidden', 'in this drawing.'] : heightmap ? ['The drawing stored', 'by this parcel.'] : ['No drawing is stored', 'by this parcel.'];

  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', background: '#0a0a0a', color: '#e8e8e8', display: 'flex', alignItems: 'center', padding: '0 70px', fontFamily: 'monospace' }}>
        <div style={{ display: 'flex', flexDirection: 'column', width: BOX.width, height: BOX.height, padding: BOX.pad, background: bg || '#000', marginRight: 70 }}>
          {heightmap && ROWS.map((r) => (
            <div key={r} style={{ display: 'flex', height: CELL.height }}>
              {runs(r).map((run, i) => (
                <div
                  key={i}
                  style={{
                    width: CELL.width * run.length,
                    height: CELL.height - 2,
                    background: run[0] === '9' ? 'transparent' : colors?.['abcdefghij'[run[0]]] || '#888',
                  }}
                />
              ))}
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', fontSize: 26, opacity: 0.6, marginBottom: 24 }}>{`Terraforms parcel #${tokenId}${date ? `, ${date}` : ''}`}</div>
          <div style={{ display: 'flex', flexDirection: 'column', fontSize: 52, lineHeight: 1.2, marginBottom: 40 }}>
            {lines.map((l) => <div key={l} style={{ display: 'flex' }}>{l}</div>)}
          </div>
          <div style={{ display: 'flex', fontSize: 26, border: '1px solid #e8e8e8', padding: '10px 18px', alignSelf: 'flex-start' }}>[decode it]</div>
        </div>
      </div>
    ),
    { ...CARD_SIZE, headers: CACHE },
  );
}
