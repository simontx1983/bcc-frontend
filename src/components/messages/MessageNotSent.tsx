/**
 * Says that the text in the box is a message that couldn't be sent, for
 * somebody who left the page before the error came and so never saw it.
 * Mounted empty and filled when it happens, so a screen reader reads it.
 */
export function MessageNotSent({ show }: { show: boolean }) {
  return (
    <p aria-live="polite" className="bcc-mono text-[11px] text-bcc-text">
      {show && (
        <span className="block pb-2">This message wasn&rsquo;t sent. Your text is still here.</span>
      )}
    </p>
  );
}
