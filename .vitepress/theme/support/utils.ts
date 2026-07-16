/**
 * Leading-edge throttle with a trailing debounce: fires immediately, then at most
 * once per `delay`, and always fires once more after the last call.
 *
 * `ReturnType<typeof setTimeout>` rather than `number` — the DOM and Node overloads
 * disagree, and both lib types are loaded here.
 */
export function throttleAndDebounce(fn: () => void, delay: number): () => void {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  let called = false;

  return () => {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }

    if (!called) {
      fn();
      called = true;
      setTimeout(() => {
        called = false;
      }, delay);
    } else {
      timeoutId = setTimeout(fn, delay);
    }
  };
}
