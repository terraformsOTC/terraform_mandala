import { NextResponse } from 'next/server';
import { fetchV0TokenHTML, fetchV2TokenHTML, extractAnimData } from '@/lib/tokenHTML';
import { getContract, rendererIndexOf, RENDERER_NAMES } from '@/lib/contract';
import { fetchUnmintedAnimData } from '@/lib/unminted';
import { parseParcelId } from '@/lib/parcelId';
import { enforce } from '@/lib/rateLimit';

export async function GET(req, { params }) {
  const { tokenId: rawTokenId } = await params;
  const parsed = parseParcelId(decodeURIComponent(String(rawTokenId || '')));
  if (!parsed) {
    return NextResponse.json({ error: 'invalid parcel id or coordinates' }, { status: 400 });
  }
  // Each call fans out to several renderer/contract RPC calls.
  const blocked = enforce(req, 'animdata', { max: 30, windowMs: 60_000 });
  if (blocked) return blocked;
  // ?renderer=v0|v2. Default v2. Both minted and unminted parcels support both.
  const rendererParam = new URL(req.url).searchParams.get('renderer');
  const requested = rendererParam === 'v0' ? 'v0' : 'v2';

  try {
    if (parsed.isUnminted) {
      const data = await fetchUnmintedAnimData(parsed, { renderer: requested });
      // For v2 unminted, the patched template carries bladeRailSequencer plus
      // our patched SEED/BIOME/BIOMECODE, so extractAnimData computes blade +
      // biomecode correctly. For v0 unminted, the patched template has none
      // of those — meta.biome/zone/chroma/biomecode/blade all come back null,
      // which matches the v0-minted path and the meta panel hides them.
      const meta = extractAnimData(data.html);
      return NextResponse.json({
        tokenId: data.coords,
        coords: data.coords,
        level: data.level,
        x: data.x,
        y: data.y,
        status: 0,
        owner: null,
        bg: data.bg,
        chars: data.chars,
        colors: data.colors,
        direction: data.direction,
        renderer: requested,
        seed: data.traits?.seed ?? meta.seed,
        biome: requested === 'v0' ? null : (data.traits?.biome ?? meta.biome),
        zone: requested === 'v0' ? null : (data.traits?.zone ?? meta.zone),
        chroma: requested === 'v0' ? null : (data.traits?.chroma ?? meta.chroma),
        biomecode: requested === 'v0' ? null : meta.biomecode,
        blade: requested === 'v0' ? null : meta.blade,
        isUnminted: true,
        html: data.html,
      }, { headers: { 'Cache-Control': 'public, max-age=300, stale-while-revalidate=600' } });
    }

    const tokenId = parsed.tokenId;
    const c = getContract();
    const [previewHtml, status, owner, parcelRenderer] = await Promise.all([
      requested === 'v0' ? fetchV0TokenHTML(tokenId) : fetchV2TokenHTML(tokenId),
      c.tokenToStatus(tokenId).then((s) => Number(s)).catch(() => null),
      c.ownerOf(tokenId).then((a) => String(a)).catch(() => null),
      // The renderer the parcel itself uses, shown beside the preview's toggle.
      rendererIndexOf(tokenId).then((i) => RENDERER_NAMES[Number(i)] ?? `index ${i}`).catch(() => null),
    ]);
    const meta = extractAnimData(previewHtml);

    return NextResponse.json({
      tokenId,
      status,
      owner,
      bg: meta.bg,
      chars: meta.chars,
      colors: meta.colors,
      direction: meta.direction,
      renderer: requested,
      parcelRenderer,
      seed: meta.seed,
      biome: meta.biome,
      zone: meta.zone,
      biomecode: meta.biomecode,
      blade: meta.blade,
      chroma: meta.chroma,
      isUnminted: false,
      html: previewHtml,
    }, { headers: { 'Cache-Control': 'public, max-age=60, stale-while-revalidate=120' } });
  } catch (err) {
    console.error('[animdata]', err.message);
    return NextResponse.json({ error: 'failed to fetch parcel data' }, { status: 500 });
  }
}
