import React, { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import type { LocalNote, LocalTripDetail } from '../../db/models';
import * as repo from '../../db/repository';
import { Button, Card, EmptyState, Field } from '../../ui/components';
import { theme } from '../../ui/theme';

import { FormSheet, RowAction, panelStyles } from './shared';

/** Booking codes, addresses, door codes — the things you need exactly when there is no signal. */
export default function NotesPanel({
  trip,
  canEdit,
  mutate,
}: {
  trip: LocalTripDetail;
  canEdit: boolean;
  mutate: (run: () => Promise<unknown>) => Promise<void>;
}) {
  const [form, setForm] = useState<{ mode: 'add' } | { mode: 'edit'; note: LocalNote } | null>(null);

  const confirmDelete = (note: LocalNote) =>
    Alert.alert('Delete note?', note.title ?? 'This note will be removed.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => void mutate(() => repo.deleteNote(note.id)) },
    ]);

  return (
    <>
      {trip.notes.length === 0 ? (
        <EmptyState
          title="No notes yet"
          glyph="📝"
          subtitle={
            canEdit
              ? 'Keep booking references, door codes, and reminders here — they stay readable offline.'
              : "The owner hasn't added any notes."
          }
        />
      ) : (
        trip.notes.map((note) => (
          <Card key={note.id} style={panelStyles.card}>
            <View style={styles.header}>
              <Text style={styles.title}>{note.title || 'Untitled note'}</Text>
              {canEdit ? (
                <View style={panelStyles.rowActions}>
                  <RowAction label="Edit" onPress={() => setForm({ mode: 'edit', note })} />
                  <RowAction label="Delete" tone="danger" onPress={() => confirmDelete(note)} />
                </View>
              ) : null}
            </View>
            {note.content ? <Text style={styles.body}>{note.content}</Text> : null}
          </Card>
        ))
      )}

      {canEdit ? <Button title="Add note" onPress={() => setForm({ mode: 'add' })} /> : null}

      <NoteForm
        form={form}
        onClose={() => setForm(null)}
        onSubmit={async (title, content) => {
          const current = form;
          setForm(null);
          if (!current) return;
          await mutate(() =>
            current.mode === 'add'
              ? repo.addNote(trip.id, { title, content })
              : repo.updateNote(current.note.id, { title, content }),
          );
        }}
      />
    </>
  );
}

function NoteForm({
  form,
  onClose,
  onSubmit,
}: {
  form: { mode: 'add' } | { mode: 'edit'; note: LocalNote } | null;
  onClose: () => void;
  onSubmit: (title: string, content: string) => Promise<void>;
}) {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');

  useEffect(() => {
    if (!form) return;
    if (form.mode === 'edit') {
      setTitle(form.note.title ?? '');
      setContent(form.note.content ?? '');
    } else {
      setTitle('');
      setContent('');
    }
  }, [form]);

  return (
    <FormSheet
      visible={!!form}
      title={form?.mode === 'edit' ? 'Edit note' : 'Add note'}
      submitLabel={form?.mode === 'edit' ? 'Save note' : 'Add note'}
      canSubmit={title.trim().length > 0}
      onClose={onClose}
      onSubmit={() => void onSubmit(title.trim(), content)}
    >
      <Field label="Title" value={title} onChangeText={setTitle} placeholder="Hotel booking" />
      <Field
        label="Content"
        value={content}
        onChangeText={setContent}
        multiline
        style={styles.contentInput}
        placeholder="Confirmation ABC123, check-in from 15:00"
      />
    </FormSheet>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: theme.spacing(2) },
  title: { ...theme.type.heading, color: theme.colors.text, flexShrink: 1 },
  body: { ...theme.type.body, color: theme.colors.textSoft, lineHeight: 22 },
  contentInput: { minHeight: 160 },
});
