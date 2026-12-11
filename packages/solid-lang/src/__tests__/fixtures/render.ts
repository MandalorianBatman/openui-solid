import { flush } from "solid-js";

/** Lets queued Solid updates, effects, tool promises and query refetches run. */
export async function settle(rounds = 3) {
  for (let i = 0; i < rounds; i++) {
    flush();
    await new Promise((r) => setTimeout(r, 0));
  }
  flush();
}
