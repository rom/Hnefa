// Web Worker running the Hnefa! AI so that the page stays smooth.
import { chooseMove } from './ai.js';

self.onmessage = (e) => {
  const { id, data, opts } = e.data || {};
  let move = null, error = null;
  try { move = chooseMove(data, opts); } catch (err) { error = String(err && err.message || err); }
  self.postMessage({ id, move, error });
};
