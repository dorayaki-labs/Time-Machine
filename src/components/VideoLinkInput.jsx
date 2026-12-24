// The box for a video link. Paste anything: the kind of source, the name and the
// address that plays inside our page are filled in from it.
import { useRef, useState } from 'react';
import { readVideoLink } from '@/lib/videoLinks.js';

function explain(found) {
  const kind = found.type === 'direct' ? 'a video file' : found.site ?? 'a player from another website';
  if (!found.sure) return found.site ? `This ${found.site} link does not lead to one video. Open the video and copy that link.` : 'Not every website lets its page play here. If it stays empty, use the site\'s own "Embed" button and paste that code.';
  return found.changed ? `Recognised ${kind}. The link was changed to the one that plays here.` : `Recognised ${kind}.`;
}

/** `onFound` receives { type, data, site } after a paste, or once typing is done. */
export default function VideoLinkInput({ value, onChange, onFound, rows = 0, ...rest }) {
  const [message, setMessage] = useState(null);
  const before = useRef(value ?? '');
  const read = (text) => {
    before.current = text;
    const found = readVideoLink(text);
    setMessage(found ? explain(found) : null);
    if (found) { before.current = found.data; onFound(found); }
  };
  const props = {
    ...rest,
    value: value ?? '',
    onFocus: (e) => { before.current = e.target.value; },
    onChange: (e) => {
      onChange(e.target.value);
      if (/^insertFrom(Paste|Drop)/.test(e.nativeEvent.inputType ?? '')) read(e.target.value);
      else setMessage(null);
    },
    // Only when the link was changed, so a type chosen by hand stays.
    onBlur: (e) => { if (e.target.value !== before.current) read(e.target.value); },
  };
  return (
    <>
      {rows ? <textarea rows={rows} {...props} /> : <input type="text" {...props} />}
      {message ? <p className="field__help" role="status">{message}</p> : null}
    </>
  );
}
