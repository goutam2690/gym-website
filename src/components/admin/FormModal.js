'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { api } from '@/lib/client-api';
import { FormFields } from './FormFields';
import { useFeedback } from './Feedback';
import { Modal } from './Modal';

/** A form in a dialog that sends JSON. `prepare` can reshape the values before sending. */
export function FormModal({ title, fields, initial, path, method = 'POST', prepare = (v) => v, success = 'Saved', submitLabel = 'Save', onClose, onSaved, children }) {
  const { toast } = useFeedback();
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    try {
      const result = await api(path, { method, body: prepare(values) });
      toast.success(typeof success === 'function' ? success(result) : success);
      onSaved?.(result);
      onClose();
    } catch (error) {
      setErrors({ ...error.fields, _form: error.message });
      setBusy(false);
    }
  }

  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        {children}
        <FormFields fields={fields} values={values} errors={errors} onChange={(name, value) => setValues((v) => ({ ...v, [name]: value }))} />
        {errors._form && <p role="alert" className="mt-5 border-l-2 border-bad bg-bad/10 px-4 py-3 text-sm">{errors._form}</p>}
        <div className="mt-7 flex justify-end gap-3">
          <Button variant="dark" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={busy}>{submitLabel}</Button>
        </div>
      </form>
    </Modal>
  );
}
