import Header from '@/components/Header';
import { Footer } from '@/components/shared';

export const metadata = {
  title: 'How it works',
  description:
    'How the Terraform mandala site works: heightmaps and committing a drawing to a dreaming parcel, seals (what each kind stores, the format, the on-chain readers), and how to turn on a parcel’s antenna.',
  alternates: { canonical: 'https://terraformmandala.xyz/info' },
};

// One page for the explanations (the maintainer, 2026-12-02: "move all of the 'How it works / What each kind stores' content
// into a separate section ... cover the mandala, seal, and antenna information. We can group it all together").
// The seal section is what /seal (now /seal/decode) used to carry under the decoder; the antenna section is the
// former /antenna page (a mirror of terraformsantenna.info), which next.config.js redirects here. Read-only: this
// page never signs; the antenna steps link to Etherscan's write functions.
const TERRAFORMS = '0x4e1f41613c9084fdb9e34e11fae9412427480e56';
const ANTENNA = '0x331512a28a4cf80221af949b5d43041ff0fc7f01';
const BOX = { border: '1px solid rgba(232,232,232,0.15)' };

const etherscanWrite = (addr, fn) => `https://etherscan.io/address/${addr}#writeContract#${fn}`;
const etherscanWriteProxy = (addr, fn) => `https://etherscan.io/address/${addr}#writeProxyContract#${fn}`;

function EtherscanLink({ href, children }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="inline-block btn-primary btn-sm text-sm no-underline whitespace-nowrap mt-1">
      {children} ↗
    </a>
  );
}

function Part({ id, title, children }) {
  return (
    <section id={id} className="mt-12 pt-6 border-t border-current border-opacity-10 scroll-mt-24">
      <h2 className="text-xl mb-4">{title}</h2>
      <div className="text-sm opacity-80 leading-relaxed flex flex-col gap-3">{children}</div>
    </section>
  );
}

function Step({ label, title, children }) {
  return (
    <div className="mt-4 flex flex-col gap-2">
      <div className="flex items-baseline gap-3">
        <span className="text-xs opacity-60 uppercase tracking-wider">{label}</span>
        <h3 className="text-base">{title}</h3>
      </div>
      {children}
    </div>
  );
}

export default function InfoPage() {
  return (
    <div className="content-wrapper">
      <Header />
      <main className="px-6 flex-1 max-w-3xl">
        <h1 className="text-2xl mb-4">how it works</h1>
        <nav className="text-sm opacity-75 flex gap-4 flex-wrap">
          <a href="#mandala">[the mandala]</a>
          <a href="#seals">[seals]</a>
          <a href="#antenna">[antenna]</a>
        </nav>

        <Part id="mandala" title="The mandala">
          <p>
            A Terraforms parcel&apos;s drawing is a <strong>heightmap</strong>: 1,024 digits, 32 rows of 32, each cell a
            height from 0 to 9 (9 is an empty cell). While a parcel is dreaming, its owner, or the wallet they have
            authorised to dream, can commit a heightmap to it, and the parcel then draws it, animated by its own
            palette and characters.
          </p>
          <p>
            The <a href="/">designer</a> makes heightmaps: pick a pattern (classic, rings, temple, glyphs, or the
            drawings: spirals, tessellations, knots, fractals and more), set its heights, and the preview shows your parcel drawing it with its own
            on-chain renderer, exactly as the chain will once it is committed. Connect the wallet that owns a dreaming
            parcel to commit from the page, or copy the 16 numbers to commit through Etherscan.
          </p>
          <p>
            <strong>Renderers.</strong> A parcel draws with v0 (the original) or v2 (with the antenna). The preview
            can show either; a drawing commits only under the preview of the parcel&apos;s own renderer, and the commit
            panel offers the switch for that one parcel.
          </p>
          <p>
            <strong>Replacing a drawing.</strong> A terraformed parcel can go back to daydream (its owner only) and take
            a new drawing. On a Terrain parcel entering daydream is permanent, so the site never offers it there.
          </p>
          <p>
            <strong>What the site can sign.</strong> Only these: commit a drawing, switch a parcel&apos;s renderer, and
            return a terraformed parcel to daydream. None sends ETH, asks for an approval or moves a token, and each
            transaction is checked byte for byte before your wallet sees it.
          </p>
        </Part>

        <Part id="seals" title="Seals">
          <p>
            A <strong>seal</strong> is a message stored in a parcel&apos;s heightmap, the 1,024 digits its owner commits
            on-chain. It hides in the grain of a drawing, or fills the digits as patterned noise. It can be an{' '}
            <strong>inscription</strong> anyone can read, a <strong>sealed message</strong> that only its secret opens, a{' '}
            <strong>commitment</strong> to a text or file, or a <strong>list</strong> revealed one line at a time. The
            commit transaction dates it. <a href="/seal/decode">[decode a seal]</a> <a href="/seal/make">[make a seal]</a>
          </p>
          <p>What each kind stores:</p>
          <ul className="list-disc pl-5 flex flex-col gap-1">
            <li><strong>Inscription</strong>: the text itself.</li>
            <li><strong>Sealed message</strong>: the text, encrypted under keys derived from a random 32-byte secret and
              padded so its length is hidden. No other secret can open it.</li>
            <li><strong>Salted commitment</strong>: SHA-256 of the content with a random 16-byte salt, so even a short
              text cannot be guessed.</li>
            <li><strong>Plain hash</strong>: SHA-256 of the content, what sha256sum prints. Anyone can test guesses
              against it.</li>
            <li><strong>List</strong>: the Merkle root of salted lines, so each line can be revealed alone.</li>
          </ul>
          <p>
            <strong>In the grain</strong> (the flower layouts), each cell&apos;s parity, odd or even, is one bit. A public
            syndrome-trellis code reads a 48 to 112-byte frame from those bits, and sealing moves the fewest speckles
            by one height, so the drawing stays as drawn. The flower is parcel #6454&apos;s; a sealed message goes in
            the sunflower, whose larger field holds it.
          </p>
          <p>
            <strong>In the digits</strong> (the symmetric layouts), the frame is written as one decimal number and repeated
            by the layout&apos;s symmetry: up to 425 bytes with none, 56 in eight-fold. A changed digit breaks the symmetry
            or the frame&apos;s check.
          </p>
          <h3 className="text-base mt-2 opacity-100">Decode it yourself</h3>
          <p>
            The full format is at the top of <a href="/seal/seal.mjs">seal.mjs</a>, the file the decoder runs.{' '}
            <a href="/seal/decode.mjs">decode.mjs</a> reads a parcel or a commit transaction from any Ethereum node
            (Node 18+, nothing to install). Test vectors: <a href="/seal/vectors.json">vectors.json</a>.
          </p>
          <pre className="whitespace-pre-wrap p-2 text-xs" style={BOX}>{`node decode.mjs 4290
node decode.mjs 0x<commit transaction> --secret <secret>
node decode.mjs 0x<commit transaction> --text "the secret" --salt <salt>
node decode.mjs 0x<commit transaction> --file ./document.pdf
node decode.mjs 0x<commit transaction> --item tfs1:…`}</pre>
          <h3 className="text-base mt-2 opacity-100">On-chain</h3>
          <p>
            The decoder also runs on Ethereum, as two read-only contracts that nobody owns or can change. Grain:{' '}
            <strong>TerraformGrainReader</strong>,{' '}
            <code className="break-all">0xe6A9893749600e26cfEEce10982Cd6ddC0fE93EF</code>{' '}
            <a href="https://etherscan.io/address/0xe6a9893749600e26cfeece10982cd6ddc0fe93ef#readContract" target="_blank" rel="noopener noreferrer">[etherscan ↗]</a>.
            Digits: <strong>TerraformSealReader</strong>,{' '}
            <code className="break-all">0xF0ecd91e78E0042C1b81945BC8FFB3E7D0E3B623</code>{' '}
            <a href="https://etherscan.io/address/0xf0ecd91e78e0042c1b81945bc8ffb3e7d0e3b623#readContract" target="_blank" rel="noopener noreferrer">[etherscan ↗]</a>.
            Each reads a parcel&apos;s drawing from the Terraforms contract. Call <code>decode</code>, <code>textOf</code>,{' '}
            <code>open</code> or a <code>verify</code> function for free from Etherscan&apos;s Read Contract tab, any
            Ethereum node or another contract.
          </p>
        </Part>

        <Part id="antenna" title="Antenna">
          <p>
            The mandala algorithms were designed to look best on Terraforms pointing to the newer V2 rendering
            contracts with antenna turned on. If your parcels are still on the old V0 version, these steps walk you
            through upgrading. They are a backup of{' '}
            <a href="https://www.terraformsantenna.info/" target="_blank" rel="noopener noreferrer" className="underline">terraformsantenna.info</a>{' '}
            (source by{' '}
            <a href="https://github.com/imjameshall/terraformsantenna" target="_blank" rel="noopener noreferrer" className="underline">imjameshall</a>
            ), kept here in case the original goes down. Unlike the original, this page never connects a wallet or
            signs transactions: each step links you to the exact Etherscan write function so you execute it yourself.
            Always independently verify a transaction before you sign it.
          </p>

          <Step label="Step 1" title="Upgrade to V2">
            <p>The first step is to move your parcel into V2 if it isn&apos;t pointing to the new contracts already.</p>
            <p>
              <span className="opacity-100">What is V2?</span> It is a reversible, opt-in upgrade that changes how
              Terraforms parcel animations are rendered. The difference is most obvious for parcels in daydream and
              terraform mode.
            </p>
            <ul className="list-none flex flex-col gap-1 pl-0">
              <li><span className="opacity-100">V0:</span> Originally launched Terraform version.</li>
              <li><span className="opacity-100">V1:</span> Terraforms version that will run off the EVM on its own in 50 years.</li>
              <li><span className="opacity-100">V2:</span> The latest rendering contracts which include antenna mode.</li>
            </ul>
            <p>
              Call the upgrade write function on the Terraforms contract, passing your parcel IDs (comma separated).
              Contract: <code className="opacity-100 break-all">{TERRAFORMS}</code>
            </p>
            <EtherscanLink href={etherscanWrite(TERRAFORMS, 'F16')}>Terraforms contract · write #F16</EtherscanLink>
          </Step>

          <Step label="Step 2" title="Enter Daydream mode">
            <p>First, enter daydream mode for your parcel.</p>
            <p className="opacity-100" style={{ color: '#f87171' }}>Warning: this is irreversible!</p>
            <p>
              Call the daydream write function on the Terraforms contract, passing your parcel ID. Contract:{' '}
              <code className="opacity-100 break-all">{TERRAFORMS}</code>
            </p>
            <EtherscanLink href={etherscanWrite(TERRAFORMS, 'F6')}>Terraforms contract · write #F6</EtherscanLink>
          </Step>

          <Step label="Step 3" title="Turn the antenna ON">
            <p>Then turn the antenna on for your parcel.</p>
            <p>
              Call the antenna-on write function on the Terraforms Antenna proxy contract, passing your parcel ID.
              Contract: <code className="opacity-100 break-all">{ANTENNA}</code>
            </p>
            <EtherscanLink href={etherscanWriteProxy(ANTENNA, 'F20')}>Antenna proxy contract · write #F20</EtherscanLink>
          </Step>

          <Step label="Turn off" title="Turn the antenna OFF">
            <p>If you want to turn your antenna off, use this write function instead.</p>
            <p>
              Terraforms Antenna proxy contract: <code className="opacity-100 break-all">{ANTENNA}</code>
            </p>
            <EtherscanLink href={etherscanWriteProxy(ANTENNA, 'F19')}>Antenna proxy contract · write #F19</EtherscanLink>
          </Step>
        </Part>
      </main>
      <Footer />
    </div>
  );
}
