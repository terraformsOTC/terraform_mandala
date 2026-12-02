// Parse a Terraforms tokenURI's JSON, tolerating the v2 renderer's unescaped HTML (the maintainer, 2026-12-02).
//
// From 2026-12-17 19:04:09 UTC (1639749489 + 157784760: a 5-year constant where the comment above it says 50)
// TokenURI v2 puts the parcel's whole HTML page into `animation_url` unescaped, so every v2 parcel's document stops
// being JSON (proven on a mainnet fork). Parse as JSON; if that fails, cut the animation_url value out (from
// `"animation_url":"` to the last `</html>`), parse what is left and put the HTML back as a string. The name,
// attributes and image are untouched by the bug. Anything else that fails to parse throws the original error.
// The same parser is in the Estimator (backend/src/tokenUriJson.js).
const KEY = '"animation_url":"';
const END = '</html>';

export function parseTokenUriJson(text) {
  try {
    return JSON.parse(text);
  } catch (err) {
    const key = text.indexOf(KEY);
    const end = key < 0 ? -1 : text.lastIndexOf(END + '"');
    if (key < 0 || end < key) throw err;
    const from = key + KEY.length;
    const to = end + END.length;
    let doc;
    try {
      doc = JSON.parse(text.slice(0, from) + text.slice(to));
    } catch {
      throw err;
    }
    doc.animation_url = text.slice(from, to);
    return doc;
  }
}
