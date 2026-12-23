'use client';

import { Plus, Trash2, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Img } from '@/components/ui/Img';
import { api } from '@/lib/client-api';
import { IconButton } from './Bits';
import { useApi, useDebounced } from './hooks';

/**
 * One renderer for every admin form. Field shape:
 * { name, label, type, options?, hint?, wide?, folder?, resourceType?, fields?, showIf?(values) }
 * types: text textarea number date time email tel url password checkbox select tags media url-image url-images rows customer multi
 */
export function FormFields({ fields, values, errors = {}, onChange }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      {fields.filter((f) => !f.showIf || f.showIf(values)).map((f) => (
        <FieldControl key={f.name} field={f} value={values[f.name]} error={errors[f.name] || nestedError(errors, f.name)} onChange={(v) => onChange(f.name, v)} />
      ))}
    </div>
  );
}

const nestedError = (errors, name) => Object.entries(errors).find(([key]) => key.startsWith(`${name}.`))?.[1];
const WIDE = new Set(['textarea', 'tags', 'media', 'url-image', 'url-images', 'rows', 'customer', 'multi']);

function FieldControl({ field, value, error, onChange }) {
  const { type = 'text', label, hint, options } = field;
  const className = field.wide || WIDE.has(type) ? 'sm:col-span-2' : '';

  if (type === 'checkbox') {
    return (
      <label className={`flex items-start gap-3 self-center ${className}`}>
        <input type="checkbox" checked={Boolean(value)} onChange={(e) => onChange(e.target.checked)} className="mt-1 size-4.5 accent-ember" />
        <span>{label}{hint && <span className="block text-sm text-ash">{hint}</span>}</span>
      </label>
    );
  }
  if (type === 'rows') return <RowsInput field={field} value={value || []} error={error} onChange={onChange} />;
  if (type === 'url-images') return <ImageList field={field} value={value || []} error={error} onChange={onChange} />;
  if (type === 'multi') {
    const chosen = value || [];
    return (
      <fieldset className={className}>
        <legend className="mb-1.5 text-sm font-medium">{label}</legend>
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          {options.map(([v, text]) => (
            <label key={v} className="flex items-center gap-2">
              <input type="checkbox" className="size-4 accent-ember" checked={chosen.includes(v)} onChange={(e) => onChange(e.target.checked ? [...chosen, v] : chosen.filter((x) => x !== v))} />{text}
            </label>
          ))}
        </div>
        <p className="mt-1.5 text-sm text-ash">{hint}</p>
      </fieldset>
    );
  }

  return (
    <Field label={label} error={error} hint={hint} className={className}>
      {(p) => {
        if (type === 'textarea') return <textarea {...p} rows={field.rows || 4} className="input" value={value ?? ''} onChange={(e) => onChange(e.target.value)} />;
        if (type === 'tags') return <textarea {...p} rows={field.rows || 4} className="input" placeholder="One per line" value={(value || []).join('\n')} onChange={(e) => onChange(e.target.value.split('\n'))} />;
        if (type === 'select') return <select {...p} className="input" value={value ?? ''} onChange={(e) => onChange(e.target.value)}>{options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}</select>;
        if (type === 'media') return <MediaInput inputProps={p} field={field} value={value} onChange={onChange} />;
        if (type === 'url-image') return <MediaInput inputProps={p} field={field} value={{ url: value || '' }} onChange={(m) => onChange(m.url)} />;
        if (type === 'customer') return <CustomerPicker inputProps={p} value={value} onChange={onChange} />;
        return <input {...p} type={type} step={type === 'number' ? 'any' : undefined} autoComplete={type === 'password' ? 'new-password' : 'off'} className="input" value={value ?? ''} onChange={(e) => onChange(e.target.value)} />;
      }}
    </Field>
  );
}

/** Upload to Cloudinary, or paste a link when uploads are not set up. */
function MediaInput({ inputProps, field, value, onChange }) {
  const file = useRef(null);
  const [state, setState] = useState({ busy: false, error: '' });
  const resourceType = field.resourceType || 'image';

  async function upload(e) {
    const chosen = e.target.files?.[0];
    e.target.value = '';
    if (!chosen) return;
    const limit = resourceType === 'video' ? 100 : 10;
    if (chosen.size > limit * 1024 * 1024) return setState({ busy: false, error: `Choose a file under ${limit} MB.` });
    setState({ busy: true, error: '' });
    try {
      const { url, fields } = await api('/api/admin/uploads/sign', { method: 'POST', body: { folder: field.folder || 'site', resourceType } });
      const form = new FormData();
      Object.entries(fields).forEach(([k, v]) => form.append(k, v));
      form.append('file', chosen);
      const res = await fetch(url, { method: 'POST', body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || 'The upload failed.');
      onChange({ url: data.secure_url, publicId: data.public_id });
      setState({ busy: false, error: '' });
    } catch (error) {
      setState({ busy: false, error: error.message });
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      {value?.url && (resourceType === 'video'
        ? <video src={value.url} muted className="h-14 w-20 bg-iron object-cover" />
        : <Img src={value.url} alt="" width={80} height={56} className="h-14 w-20 bg-iron object-cover" />)}
      <input {...inputProps} className="input min-w-40 flex-1" placeholder="https://" value={value?.url || ''} onChange={(e) => onChange({ url: e.target.value, publicId: '' })} />
      <input ref={file} type="file" hidden accept={resourceType === 'video' ? 'video/mp4,video/webm,video/quicktime' : 'image/jpeg,image/png,image/webp,image/avif'} onChange={upload} />
      <Button variant="dark" loading={state.busy} onClick={() => file.current.click()}>{!state.busy && <Upload className="size-4" aria-hidden />}Upload</Button>
      {state.error && <p role="alert" className="w-full text-sm text-bad">{state.error}</p>}
    </div>
  );
}

function ImageList({ field, value, error, onChange }) {
  return (
    <fieldset className="sm:col-span-2">
      <legend className="mb-1.5 text-sm font-medium">{field.label}</legend>
      <div className="grid gap-3">
        {value.map((url, i) => (
          <div key={i} className="flex items-start gap-2">
            <div className="flex-1"><MediaInput inputProps={{ 'aria-label': `Image ${i + 1}` }} field={field} value={{ url }} onChange={(m) => onChange(value.map((x, n) => (n === i ? m.url : x)))} /></div>
            <IconButton icon={Trash2} label={`Remove image ${i + 1}`} danger onClick={() => onChange(value.filter((_, n) => n !== i))} />
          </div>
        ))}
        <Button variant="dark" size="sm" className="justify-self-start" onClick={() => onChange([...value, ''])}><Plus className="size-4" aria-hidden />Add image</Button>
      </div>
      {(error || field.hint) && <p className={`mt-1.5 text-sm ${error ? 'text-bad' : 'text-ash'}`}>{error || field.hint}</p>}
    </fieldset>
  );
}

function RowsInput({ field, value, error, onChange }) {
  const blank = Object.fromEntries(field.fields.map((f) => [f.name, f.type === 'number' ? 0 : '']));
  return (
    <fieldset className="sm:col-span-2">
      <legend className="mb-1.5 text-sm font-medium">{field.label}</legend>
      <div className="grid gap-3">
        {value.map((row, i) => (
          <div key={i} className="flex items-start gap-2 border border-line p-4">
            <div className="flex-1"><FormFields fields={field.fields} values={row} onChange={(name, v) => onChange(value.map((r, n) => (n === i ? { ...r, [name]: v } : r)))} /></div>
            <IconButton icon={Trash2} label={`Remove item ${i + 1}`} danger onClick={() => onChange(value.filter((_, n) => n !== i))} />
          </div>
        ))}
        <Button variant="dark" size="sm" className="justify-self-start" onClick={() => onChange([...value, blank])}><Plus className="size-4" aria-hidden />Add item</Button>
      </div>
      {error && <p className="mt-1.5 text-sm text-bad">{error}</p>}
    </fieldset>
  );
}

/** Search-as-you-type customer selection. Value is { _id, name, phone } or null. */
export function CustomerPicker({ inputProps, value, onChange }) {
  const [text, setText] = useState('');
  const q = useDebounced(text.trim());
  const { data, loading } = useApi(!value && q.length > 1 ? `/api/admin/customers?limit=6&q=${encodeURIComponent(q)}` : null);

  if (value) {
    return (
      <div className="flex items-center justify-between gap-4 border border-line bg-iron px-3.5 py-2.5">
        <span>{value.name} <span className="ml-2 text-ash">{value.phone}</span></span>
        <button type="button" className="text-sm underline underline-offset-4 hover:text-ember" onClick={() => onChange(null)}>Change</button>
      </div>
    );
  }
  return (
    <div>
      <input {...inputProps} type="search" className="input" placeholder="Search by name, phone or email" value={text} onChange={(e) => setText(e.target.value)} />
      {q.length > 1 && data && !loading && (
        <ul className="border border-t-0 border-line">
          {data.items.map((c) => (
            <li key={c._id}><button type="button" className="flex w-full justify-between gap-4 px-3.5 py-2.5 text-left hover:bg-iron" onClick={() => { setText(''); onChange({ _id: c._id, name: c.name, phone: c.phone }); }}>{c.name}<span className="text-ash">{c.phone}</span></button></li>
          ))}
          {!data.items.length && <li className="px-3.5 py-2.5 text-ash">No customer found. Add them under Customers first.</li>}
        </ul>
      )}
    </div>
  );
}
