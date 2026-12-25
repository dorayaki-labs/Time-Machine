// "Upload" next to an image box. Only staff see it; the server checks again.
import { useRef, useState } from 'react';
import Icon from './Icon.jsx';
import { useAuth, isStaff } from '@/hooks/useAuth.jsx';
import { uploadImage } from '@/lib/uploadImage.js';

export default function UploadButton({ onUploaded, multiple = false, label = 'Upload a picture' }) {
  const { profile } = useAuth();
  const input = useRef(null);
  const [status, setStatus] = useState({ busy: null, error: null });
  if (!isStaff(profile)) return null;

  const send = async (e) => {
    const files = [...e.target.files];
    e.target.value = '';
    let done = 0;
    try {
      for (const file of files) {
        setStatus({ busy: files.length > 1 ? `Uploading ${done + 1} of ${files.length}…` : 'Uploading…', error: null });
        onUploaded(await uploadImage(file));
        done += 1;
      }
      setStatus({ busy: null, error: null });
    } catch (err) {
      setStatus({ busy: null, error: err.message });
    }
  };

  return (
    <>
      <button type="button" className="btn btn--ghost btn--sm upload-btn" disabled={Boolean(status.busy)} onClick={() => input.current.click()}>
        <Icon name="plus" size={15} /> {status.busy ?? label}
      </button>
      <input ref={input} type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple={multiple} hidden onChange={send} />
      {status.error ? <p className="field__error" role="alert">{status.error}</p> : null}
    </>
  );
}
