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
      <h2 id="intro-h">Demand-informed inventory acquisition</h2>
      <p>
        This is a demo of a possible feature in a suite of AI tools for Archive growth managers. This agent spots demand that resale
        sites can’t meet, then finds and activates new supply: past buyers who could trade their items in.
      </p>
      <p>
        We chose it for this case study because a demo can show it end to end in a few minutes, and it rests on few unverified
        assumptions. Every brand, number and outcome here is synthetic.
      </p>
      <h3>What it assumes</h3>
      <ol>
        <li>
          <strong>Archive sees everything that happens on the resale sites it hosts.</strong> That covers search and browsing
          telemetry, plus buyer and seller histories.
        </li>
        <li>
          <strong>Many partner brands give customers a reason to send items back</strong>, through direct resale or a trade-in
          program.
        </li>
        <li>
          <strong>The brand will share what it knows about past buyers.</strong> That could mean full access to its customer records
          and sales history, or specific, pre-approved queries for this use case.
        </li>
      </ol>
      <p className="muted">If any of these don’t hold, we’d take the feature in a different direction.</p>
      <form method="dialog">
        <button className="primary" autoFocus>
          Start the demo
        </button>
      </form>
    </dialog>
  );
}
