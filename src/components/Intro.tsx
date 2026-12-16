import { useEffect, useRef } from 'react';

/** Framing for the demo. A native modal dialog: focus is trapped and Escape closes it. */
export function IntroDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog ref={ref} className="intro" aria-labelledby="intro-h" onClose={onClose} onCancel={onClose}>
      <p className="demo-label">Demo · Synthetic data</p>
      <h2 id="intro-h">Growth agent: Demand-informed inventory acquisition</h2>
      <p>
        This demo covers one feature in a suite of tools I’m considering as a “growth agent,” to help Archive’s customers unlock
        resale growth. This agent spots demand that resale sites can’t currently meet, then finds and activates new supply: past
        buyers who could trade their items in.
      </p>
      <p>
        I chose it for this case study because it’s a contained demo I can show end to end in a few minutes, with minimal
        assumptions or domain expertise on my part. Every brand, number and outcome here is synthetic.
      </p>
      <h3>What it assumes</h3>
      <ol>
        <li>
          <strong>Brands are willing to share information about past buyers.</strong> That could mean full access to customer
          records and sales history, or specific, pre-approved queries to support this use case.
        </li>
        <li>
          <strong>Partners are willing to reach out to previous customers to unlock inventory.</strong>
        </li>
      </ol>
      <p className="muted">If either doesn’t hold, I’d take the feature in a different direction.</p>
      <form method="dialog">
        <button className="primary" autoFocus>
          Start the demo
        </button>
      </form>
    </dialog>
  );
}
