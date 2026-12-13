// Collects streamed text and hands it on once per animation frame.

/**
 * Buffers strings pushed at any rate and passes them to `onFlush`, joined, at most once per
 * animation frame. A network stream can deliver dozens of chunks per frame; rendering each one
 * would parse and update the UI for work the screen never shows. A short timer backs up the frame
 * callback, which browsers pause in hidden tabs. Call `flush()` when the stream ends or is
 * aborted so no text is left in the buffer.
 *
 *   const batch = frameBatch((text) => setText((all) => all + text));
 *   for await (const chunk of chunks) batch.push(chunk);
 *   batch.flush();
 */
export function frameBatch(onFlush: (batch: string) => void) {
  let pending = "";
  let frame = 0;
  let timer = 0;

  function flush() {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    frame = timer = 0;
    if (!pending) return;
    const batch = pending;
    pending = "";
    onFlush(batch);
  }

  return {
    push(chunk: string) {
      pending += chunk;
      if (frame) return;
      frame = requestAnimationFrame(flush);
      timer = window.setTimeout(flush, 100);
    },
    flush,
  };
}
