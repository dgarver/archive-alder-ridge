import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { FIXTURE } from '../domain/fixture';
import { hydrate, initialState, makeReducer, type Action, type DemoState } from './machine';

export const STORAGE_PREFIX = 'archive-demo:alder-ridge:';
export const STORAGE_KEY = `${STORAGE_PREFIX}state`;
export const FINDING_COUNT = 3;
/** Findings reveal over at most two seconds. */
export const REVEAL_STEP_MS = 520;

const reducer = makeReducer(FIXTURE);

function load(): DemoState {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return (raw && hydrate(FIXTURE, JSON.parse(raw))) || initialState(FIXTURE);
  } catch {
    return initialState(FIXTURE);
  }
}

function clearDemoKeys() {
  try {
    for (let i = sessionStorage.length - 1; i >= 0; i--) {
      const k = sessionStorage.key(i);
      if (k?.startsWith(STORAGE_PREFIX)) sessionStorage.removeItem(k);
    }
  } catch {
    /* storage unavailable: nothing to clear */
  }
}

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

export function useDemo() {
  const [state, rawDispatch] = useReducer(reducer, undefined, load);
  const [revealed, setRevealed] = useState(state.stage === 'new' ? 0 : FINDING_COUNT);
  const timers = useRef<number[]>([]);

  const clearTimers = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };

  // Persist every change for this browser session.
  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* storage unavailable: the demo still works in memory */
    }
  }, [state]);

  // Reveal completed checks in order, then settle. Instant with reduced motion.
  useEffect(() => {
    if (state.stage === 'new') {
      setRevealed(0);
      return;
    }
    if (state.stage !== 'investigating' || state.runId === null) {
      setRevealed(FINDING_COUNT);
      return;
    }
    const runId = state.runId;
    if (prefersReducedMotion()) {
      setRevealed(FINDING_COUNT);
      rawDispatch({ type: 'INVESTIGATION_COMPLETE', runId });
      return;
    }
    setRevealed(0);
    for (let i = 1; i <= FINDING_COUNT; i++) {
      timers.current.push(window.setTimeout(() => setRevealed(i), i * REVEAL_STEP_MS));
    }
    timers.current.push(
      window.setTimeout(() => rawDispatch({ type: 'INVESTIGATION_COMPLETE', runId }), FINDING_COUNT * REVEAL_STEP_MS + 150),
    );
    return clearTimers;
  }, [state.stage, state.runId]);

  const dispatch = useCallback((a: Action) => {
    if (a.type === 'RESET') {
      clearTimers();
      clearDemoKeys();
    }
    rawDispatch(a);
  }, []);

  return { state, dispatch, revealed };
}
