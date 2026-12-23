import { useId } from 'react';

/** Label + control + hint/error. `children` receives the ids needed to wire up accessibility. */
export function Field({ label, error, hint, children, className }) {
  const id = useId();
  const noteId = `${id}-note`;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-chalk">{label}</label>
      {children({ id, 'aria-invalid': error ? true : undefined, 'aria-describedby': error || hint ? noteId : undefined })}
      {(error || hint) && (
        <p id={noteId} className={`mt-1.5 text-sm ${error ? 'text-bad' : 'text-ash'}`}>{error || hint}</p>
      )}
    </div>
  );
}
