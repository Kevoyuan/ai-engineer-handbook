/** Preserve the reader's visible content when an asynchronous teaching portal
 * is inserted entirely above the viewport. Capture a real downstream DOM
 * marker before insertion; after the portal commits, correct only its measured
 * displacement. Native scroll anchoring may already have done some/all of it. */
export type ReaderPortalPosition = {
  scroller: HTMLElement;
  marker: Element;
  top: number;
};

export function captureReaderPortalPosition(
  pane: HTMLElement | null,
  insertionPoint: Element,
): ReaderPortalPosition | null {
  const marker = insertionPoint.nextElementSibling;
  const mobile = matchMedia("(max-width: 767px)").matches;
  const scroller = mobile ? pane?.closest<HTMLElement>(".workspace") : pane;
  if (!marker || !scroller) return null;
  const visibleTop = scroller.getBoundingClientRect().top + (mobile ? 60 : 64);
  // Never scroll a reader who can see the insertion itself. Their current
  // content should stay in place and the new experiment appears below it.
  if (insertionPoint.getBoundingClientRect().bottom > visibleTop) return null;
  return { scroller, marker, top: marker.getBoundingClientRect().top };
}

export function restoreReaderPortalPosition(position: ReaderPortalPosition | null) {
  if (!position || !position.scroller.isConnected || !position.marker.isConnected) return;
  const displacement = position.marker.getBoundingClientRect().top - position.top;
  // Both measurements bracket the synchronous layout-effect portal commit.
  // This is the remaining shift, after any browser-native scroll compensation.
  if (Math.abs(displacement) >= 1) position.scroller.scrollTop += displacement;
}
