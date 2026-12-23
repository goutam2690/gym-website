'use client';

import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { api } from '@/lib/client-api';
import { DataTable, IconButton, PageHeader, SearchBox, Select, Toolbar } from './Bits';
import { useFeedback } from './Feedback';
import { FormModal } from './FormModal';
import { useList } from './hooks';

/**
 * List + search + filters + add/edit/delete for a simple collection.
 * filters: [{ name, label, all, options }]; actions(row, { patch, reload }): extra row buttons.
 */
export function ResourcePage({ title, noun, resource, columns, fields, defaults, filters = [], search = 'Search', empty, toForm = (r) => r, prepare, actions, canWrite = true, canDelete = canWrite, header, deleteText }) {
  const list = useList(`/api/admin/${resource}`);
  const { toast, confirm } = useFeedback();
  const [editing, setEditing] = useState(null);

  const patch = async (row, body, message = 'Saved') => {
    try {
      await api(`/api/admin/${resource}/${row._id}`, { method: 'PATCH', body });
      toast.success(message);
      list.reload();
    } catch (error) {
      toast.error(error.message);
    }
  };
  const remove = async (row) => {
    const yes = await confirm({ title: `Delete this ${noun}?`, text: deleteText || 'It will be removed permanently. This cannot be undone.', action: `Delete ${noun}`, danger: true });
    if (!yes) return;
    try {
      await api(`/api/admin/${resource}/${row._id}`, { method: 'DELETE' });
      toast.success(`Deleted the ${noun}`);
      list.reload();
    } catch (error) {
      toast.error(error.message);
    }
  };

  const rowActions = {
    label: '',
    align: 'right',
    render: (row) => (
      <div className="flex justify-end">
        {actions?.(row, { patch, reload: list.reload })}
        {canWrite && <IconButton icon={Pencil} label={`Edit ${noun}`} onClick={() => setEditing(row)} />}
        {canDelete && <IconButton icon={Trash2} label={`Delete ${noun}`} danger onClick={() => remove(row)} />}
      </div>
    ),
  };
  const formFields = typeof fields === 'function' ? fields(editing) : fields;

  return (
    <>
      <PageHeader title={title}>
        {typeof header === 'function' ? header(list) : header}
        {canWrite && <Button onClick={() => setEditing({})}><Plus className="size-4" aria-hidden />Add {noun}</Button>}
      </PageHeader>
      <Toolbar>
        <SearchBox value={list.filters.q} onChange={(v) => list.setFilter('q', v)} placeholder={search} />
        {filters.map((f) => <Select key={f.name} {...f} value={list.filters[f.name]} onChange={(v) => list.setFilter(f.name, v)} />)}
      </Toolbar>
      <DataTable columns={[...columns, rowActions]} list={list} empty={empty} />
      {editing && (
        <FormModal
          key={editing._id || 'new'}
          title={editing._id ? `Edit ${noun}` : `Add ${noun}`}
          fields={formFields}
          initial={{ ...defaults, ...(editing._id && toForm(editing)) }}
          path={`/api/admin/${resource}${editing._id ? `/${editing._id}` : ''}`}
          method={editing._id ? 'PATCH' : 'POST'}
          prepare={(values) => {
            const body = Object.fromEntries(formFields.map((f) => [f.name, values[f.name]]).filter(([, v]) => v !== undefined));
            return prepare ? prepare(body) : body;
          }}
          onClose={() => setEditing(null)}
          onSaved={list.reload}
        />
      )}
    </>
  );
}
