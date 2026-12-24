import { useEffect, useId, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from './Icon.jsx';
import PeoplePicker from './PeoplePicker.jsx';
import VideoLinkInput from './VideoLinkInput.jsx';
import { SegmentEditor, blankSegment, nextSegmentSuffix } from './RecordEditor.jsx';
import { validateForm, normalizeUrl } from '@/lib/contributionForms.js';
import { segmentName, segmentsOf, setPath, withSegments } from '@/lib/segmentDraft.js';
import { getEntry } from '@/lib/catalog.js';
import { useAuth } from '@/hooks/useAuth.jsx';
import { submitContribution } from '@/lib/staffApi.js';

/** The question mark beside a label: says why a field is locked. */
function WhyLocked({ id, text }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="field-why">
      <button type="button" className="field-why__btn" aria-label="Why is this locked?" aria-expanded={open} aria-describedby={id}
        onClick={() => setOpen((value) => !value)} onBlur={() => setOpen(false)}>?</button>
      <span className={`field-why__text${open ? ' is-open' : ''}`} role="tooltip" id={id}>{text}</span>
    </span>
  );
}

function Field({ field, value, error, onChange, formId, locked = null }) {
  const id = `${formId}-${field.name}`;
  const describedBy = [error ? `${id}-err` : null, locked ? `${id}-why` : null, field.help ? `${id}-help` : null].filter(Boolean).join(' ') || undefined;
  const common = { id, name: field.name, value: value ?? '', 'aria-invalid': error ? 'true' : undefined, 'aria-describedby': describedBy, disabled: Boolean(locked), onChange: (e) => onChange(field.name, e.target.value) };
  return (
    <div className={`field${error ? ' has-error' : ''}${locked ? ' is-locked' : ''}`}>
      <div className="field__top">
      <label htmlFor={id}>{field.label}{locked ? null : field.required ? <span className="field__req" aria-hidden="true"> *</span> : <span className="field__opt"> (optional)</span>}</label>
      {locked ? <WhyLocked id={`${id}-why`} text={locked} /> : null}
      </div>
      {field.type === 'character' || field.type === 'gadget' ? (
        <PeoplePicker single kind={field.type} inputId={id} label={field.label} ids={value ? [value] : []} onChange={([picked = '']) => onChange(field.name, picked)} />
      ) : field.type === 'video' ? (
        <VideoLinkInput {...common} rows={field.rows ?? 3} placeholder={field.placeholder} onChange={(text) => onChange(field.name, text)}
          onFound={({ type, data, site }) => { onChange(field.name, data); onChange('sourceType', type); if (site) onChange('label', (label) => label || site); }} />
      ) : field.type === 'textarea' ? <textarea rows={field.rows ?? 3} {...common} />
        : field.type === 'select' ? (
          <div className="select-wrap">
            <select {...common}><option value="">Choose…</option>{field.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
            <Icon name="chevronDown" size={16} className="select-wrap__chev" />
          </div>
        ) : <input type={field.type === 'number' ? 'number' : field.type === 'url' ? 'url' : 'text'} min={field.min} placeholder={field.placeholder} {...common} />}
      {field.help ? <p className="field__help" id={`${id}-help`}>{field.help}</p> : null}
      {error ? <p className="field__error" id={`${id}-err`} role="alert">{error}</p> : null}
    </div>
  );
}

export default function ContributionForm({ category, initialValues = null, onValuesChange = null, onDone = null }) {
  const formId = useId();
  const fields = category.fields();
  const { user, ready, backendConfigured, signIn } = useAuth();
  const [values, setValues] = useState(initialValues ?? {});
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState('idle'); // idle | submitting | done
  const [result, setResult] = useState(null);
  const [submitError, setSubmitError] = useState(null);
  const [copied, setCopied] = useState(false);

  // Lets a parent mirror the answers (live preview, kept drafts).
  useEffect(() => { onValuesChange?.(values); }, [values, onValuesChange]);
  useEffect(() => { if (status === 'done') onDone?.(); }, [status, onDone]);

  // The backend rejects unauthenticated submissions, so the UI shows the
  // login prompt instead of a form that could only fail. Auth state loads
  // asynchronously: wait for it so a signed-in user never sees a flash of
  // the prompt.
  if (backendConfigured && ready && !user) {
    return (
      <div className="submission-result submission-result--gate" role="note">
        <span className="submission-result__icon"><Icon name="user" size={24} /></span>
        <h3>Sign in to contribute</h3>
        <p>Contributions are tied to a Discord account so the community can credit you, follow up
          on your submission, and keep the archive accountable. Browsing never needs an account;
          contributing always does.</p>
        <div className="btn-row">
          <button type="button" className="btn btn--primary" onClick={signIn}>
            <Icon name="user" size={16} /> Sign in with Discord
          </button>
        </div>
      </div>
    );
  }
  if (backendConfigured && !ready) {
    return <p className="muted small">Checking your session…</p>;
  }

  const onChange = (name, value) => {
    setValues((v) => ({ ...v, [name]: typeof value === 'function' ? value(v[name]) : value }));
    if (errors[name]) setErrors((e) => { const n = { ...e }; delete n[name]; return n; });
  };

  // Segments: once there is one, the stories carry the titles.
  const segments = category.segments ? segmentsOf(values) : [];
  const titleLock = segments.length
    ? 'Locked, because this episode has segments: every story has its own title below. Remove the segments to use this field again.'
    : null;
  const setField = (path, value) => {
    setValues((v) => setPath(v, path, value));
    if (errors.segments) setErrors(({ segments: _gone, ...rest }) => rest);
  };
  const addSegment = () => {
    const segment = { ...blankSegment('new', segments.length + 1), id: `new-${nextSegmentSuffix(segments)}` };
    // The title typed so far becomes the first story's.
    if (!segments.length && values.title?.trim()) segment.title = { en: values.title.trim(), ja: null };
    setField('segments', [...segments, segment]);
    if (errors.title) setErrors(({ title: _gone, ...rest }) => rest);
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    const asked = titleLock ? fields.filter((f) => f.name !== 'title') : fields;
    const found = validateForm(asked, values, { entryExists: (id) => Boolean(getEntry(id)) });
    const unnamed = segments.map((s, i) => (segmentName(s) ? null : i + 1)).filter(Boolean);
    if (unnamed.length) found.segments = `Segment ${unnamed.join(', ')} still ${unnamed.length > 1 ? 'need' : 'needs'} a title.`;
    setErrors(found);
    if (Object.keys(found).length) {
      const first = fields.find((f) => found[f.name]);
      document.getElementById(first ? `${formId}-${first.name}` : `${formId}-segments`)?.focus();
      return;
    }
    // Signed in with a configured backend: submit for real. The server
    // re-validates everything, applies rate limits, and returns a number.
    // Bare domains (example.com/page) are coerced to https:// before sending.
    if (user && backendConfigured) {
      const normalized = category.segments ? withSegments(values) : { ...values };
      for (const f of fields) {
        if ((f.validate === 'url' || f.validate === 'urlList') && typeof normalized[f.name] === 'string') {
          normalized[f.name] = normalized[f.name].split(/\r?\n/).map(normalizeUrl).join('\n');
        }
      }
      setStatus('submitting');
      setSubmitError(null);
      try {
        const send = (payload) => submitContribution({
          type: category.id,
          title: suggestionTitle(category, segments.length ? { ...normalized, title: segments.map(segmentName).join(' / ') } : normalized),
          // Character and gadget forms use their own id fields; the backend
          // stores them as entry_id (any `[a-z0-9-]` id is valid) so the
          // contribution shows up on that page's activity box and links to it.
          entryId: ['entryId', 'characterId', 'gadgetId']
            .map((k) => (typeof normalized[k] === 'string' ? normalized[k].trim() : ''))
            .find((v) => v) ?? null,
          payload,
          honeypot: normalized.company ?? null,
        });
        const res = await send(normalized).catch((err) => {
          // A backend from before segments insists on a title: give it one
          // instead of turning the person away.
          if (!segments.length || !err.fieldErrors?.title) throw err;
          return send({ ...normalized, title: segments.map(segmentName).join(' / ').slice(0, 300) });
        });
        setResult({ number: res.number, submitted: true });
        setStatus('done');
        return;
      } catch (err) {
        setSubmitError(err);
        setStatus('idle');  // input values are preserved for the user to retry
        if (err.fieldErrors) setErrors(err.fieldErrors);
        return;
      }
    }
    // No backend yet: produce the same draft as before.
    setResult({ payload: { category: category.id, contributedAt: new Date().toISOString().slice(0, 10), fields: category.segments ? withSegments(values) : values }, reference: `draft-${category.id}-${Date.now().toString(36)}` });
    setStatus('done');
  };

  const json = result ? JSON.stringify(result.payload, null, 2) : '';
  const copy = async () => {
    try { await navigator.clipboard.writeText(json); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { setCopied(false); }
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `${result.reference}.json` });
    document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
  };
  const again = () => { setValues({}); setErrors({}); setResult(null); setStatus('idle'); };

  if (status === 'done' && result) {
    if (result.submitted) {
      return (
        <div className="submission-result" role="status">
          <span className="submission-result__icon"><Icon name="check" size={24} /></span>
          <h3>Submitted, thank you!</h3>
          <p>Your contribution is number <strong className="mono">#{result.number}</strong>. It is now
            pending review by a checker. You can follow its status any time in{' '}
            <Link to="/account">My contributions</Link>.</p>
          <div className="btn-row">
            <button type="button" className="btn btn--ghost" onClick={again}>Submit another</button>
          </div>
        </div>
      );
    }
    return (
      <div className="submission-result" role="status">
        <span className="submission-result__icon"><Icon name="check" size={24} /></span>
        <h3>Your draft is ready</h3>
        <p><strong>Nothing was saved or sent.</strong> Copy the draft below or download it as a file, then pass it to a maintainer for review. Every accepted change is recorded in the archive's change log.</p>
        <p className="muted small">Draft reference: <span className="mono">{result.reference}</span></p>
        <pre className="submission-result__json" tabIndex={0} aria-label="Submission draft as JSON">{json}</pre>
        <div className="btn-row">
          <button type="button" className="btn btn--primary" onClick={copy}><Icon name="copy" size={16} /> {copied ? 'Copied' : 'Copy draft'}</button>
          <button type="button" className="btn btn--ghost" onClick={download}><Icon name="download" size={16} /> Download .json</button>
          <button type="button" className="btn btn--ghost" onClick={again}>Start another</button>
        </div>
      </div>
    );
  }

  return (
    <form className="contribution-form" onSubmit={onSubmit} noValidate>
      {backendConfigured && !user ? (
        <p className="notice">Sign in with Discord to submit this contribution; it takes a moment and
          helps us keep the archive accountable. Without an account you can still prepare a draft below.</p>
      ) : null}
      {submitError ? (
        <p className="form-summary" role="alert">
          {submitError.status === 429 || submitError.status === 409
            ? submitError.message
            : `The submission failed: ${submitError.message} Your input is preserved, so you can try again.`}
        </p>
      ) : null}
      {Object.keys(errors).length ? <p className="form-summary" role="alert">Please fix {Object.keys(errors).length === 1 ? '1 field' : `${Object.keys(errors).length} fields`} below.</p> : null}
      {/* Honeypot: real users never see or fill this. */}
      <input type="text" name="company" tabIndex={-1} autoComplete="off" aria-hidden="true"
        style={{ position: 'absolute', left: '-9999px' }} value={values.company ?? ''} onChange={(e) => onChange('company', e.target.value)} />
      <div className="contribution-form__grid">
        {fields.map((f) => (
          <div key={f.name} className={['textarea', 'video', 'character', 'gadget'].includes(f.type) ? 'span-2' : ''}>
            <Field field={f} value={values[f.name]} error={errors[f.name]} onChange={onChange} formId={formId}
              locked={f.name === 'title' ? titleLock : null} />
          </div>
        ))}
        {category.segments && values.version !== 'movie' ? (
          <div className="span-2 segment-list" id={`${formId}-segments`} tabIndex={-1}>
            <h3 className="section-heading">Segments <span className="muted small">{segments.length ? `(${segments.length}; each holds one story)` : '(for an episode with more than one story)'}</span></h3>
            {segments.map((segment, i) => (
              <SegmentEditor key={segment.id} draft={{ segments }} index={i} total={segments.length} setField={setField} min={0} open />
            ))}
            {errors.segments ? <p className="field__error" role="alert">{errors.segments}</p> : null}
            <div className="btn-row">
              <button type="button" className="btn btn--ghost" onClick={addSegment}><Icon name="plus" size={15} /> Add Segment</button>
            </div>
          </div>
        ) : null}
      </div>
      <div className="btn-row">
        <button type="submit" className="btn btn--primary" disabled={status === 'submitting'}>
          {status === 'submitting' ? 'Submitting…' : user && backendConfigured ? 'Submit contribution' : 'Create the draft'}
        </button>
        <button type="button" className="btn btn--ghost" onClick={again}>Reset form</button>
      </div>
    </form>
  );
}

/** Human title for the submission, used in lists and notifications. */
function suggestionTitle(category, values) {
  const pick = (...keys) => {
    for (const key of keys) {
      const v = values[key];
      if (typeof v === 'string' && v.trim()) return v.trim();
    }
    return null;
  };
  const what = pick('title', 'nameEn', 'field', 'problem');
  const entry = pick('entryId', 'characterId', 'gadgetId');
  const bits = [category.label, what].filter(Boolean);
  return (entry ? `${bits.join(': ')} (${entry})` : bits.join(': ')).slice(0, 200) || category.label;
}
