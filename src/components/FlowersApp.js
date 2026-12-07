'use client';

import { DesignerWithPlugin } from '@/components/DesignerApp';
import FlowerControls from '@/components/FlowerControls';
import {
  DEFAULT_TOKEN, FLOWER_URL_KEYS, flowerParamsFromUrl, writeFlowerUrl, generateFlower,
} from '@/lib/flowers';

// The private /flowers page (the maintainer, 2026-12-07): the workbench for the weekly flower on #7800.
// The designer's wallet, parcel grid, preview and commit panel, with the flower drawings and their
// part-height sliders in place of the patterns. It adds no transaction: the commit (and the return
// to daydream for a terraformed parcel) are the commit panel's, with all their checks.
const FLOWERS = Object.freeze({
  paramsFromUrl: flowerParamsFromUrl,
  writeUrl: writeFlowerUrl,
  urlKeys: FLOWER_URL_KEYS,
  generate: generateFlower,
  Controls: FlowerControls,
  defaultToken: DEFAULT_TOKEN,
  intro: (
    <>
      <h1 className="text-2xl mb-4">flowers</h1>
      <p className="text-sm opacity-75 mb-3 max-w-3xl">
        The weekly flower. Pick a drawing, fill its parts and set their heights, check the preview, then commit.
        A parcel that is already terraformed is returned to daydream first, in the commit panel.
      </p>
    </>
  ),
  footer: null,
});

export default function FlowersApp() {
  return <DesignerWithPlugin plugin={FLOWERS} />;
}
