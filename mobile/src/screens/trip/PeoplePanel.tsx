import React, { useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import type { LocalMember, LocalTripDetail } from '../../db/models';
import * as repo from '../../db/repository';
import { Button, Card, Chip, EmptyState, Field, Segmented } from '../../ui/components';
import { theme } from '../../ui/theme';
import { MAX_AMOUNT, formatMoney } from '../../util/format';

import { FormSheet, RowAction, panelStyles } from './shared';

const ROLES = [
  { value: 'EDITOR', label: 'Editor' },
  { value: 'VIEWER', label: 'Viewer' },
];

/**
 * Who is on the trip.
 *
 * Adding people offline is what makes the Budget tab useful without a connection: a split needs
 * somebody to split between, and before this the member list could only arrive from a pull.
 */
export default function PeoplePanel({
  trip,
  canEdit,
  mutate,
}: {
  trip: LocalTripDetail;
  canEdit: boolean;
  mutate: (run: () => Promise<unknown>) => Promise<void>;
}) {
  const [form, setForm] = useState<{ mode: 'add' } | { mode: 'edit'; member: LocalMember } | null>(null);

  const isOwner = trip.role === 'OWNER';
  const canManage = canEdit && isOwner;

  const confirmRemove = (member: LocalMember) =>
    Alert.alert(
      'Remove traveller?',
      `${member.name ?? member.email ?? 'This person'} will stop counting towards the split. Expenses they paid keep their name.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => void mutate(() => repo.deleteMember(member.id)),
        },
      ],
    );

  return (
    <>
      {trip.members.length === 0 ? (
        <EmptyState
          title="Just you so far"
          glyph="👥"
          subtitle={
            canManage
              ? 'Add the people you are travelling with so expenses can be split between them.'
              : 'Nobody else has been added to this trip.'
          }
        />
      ) : (
        <Card style={panelStyles.card}>
          {trip.members.map((member) => (
            <View key={member.id} style={panelStyles.row}>
              <View style={panelStyles.flex}>
                <Text style={panelStyles.rowTitle}>{member.name ?? member.email ?? 'Member'}</Text>
                <Text style={panelStyles.meta}>
                  {[
                    member.email && member.name ? member.email : null,
                    member.role?.toLowerCase(),
                    member.advanceAmount
                      ? `advanced ${formatMoney(member.advanceAmount, trip.baseCurrency)}`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              </View>
              {member.registered ? <Chip label="account" /> : <Chip label="guest" tone="muted" />}
              {canManage ? (
                <View style={panelStyles.rowActions}>
                  <RowAction label="Edit" onPress={() => setForm({ mode: 'edit', member })} />
                  <RowAction label="✕" tone="danger" onPress={() => confirmRemove(member)} />
                </View>
              ) : null}
            </View>
          ))}
        </Card>
      )}

      {canManage ? (
        <>
          <Button title="Add traveller" onPress={() => setForm({ mode: 'add' })} />
          <Text style={styles.hint}>
            Someone with just a name is a guest: counted in the split, but they cannot sign in. Add
            an email to invite a registered account once this trip syncs.
          </Text>
        </>
      ) : null}

      <MemberForm
        form={form}
        currency={trip.baseCurrency}
        onClose={() => setForm(null)}
        onSubmit={async (name, email, role, advance) => {
          const current = form;
          setForm(null);
          if (!current) return;
          await mutate(() =>
            current.mode === 'add'
              ? repo.addMember(trip.id, { name, email, role, advanceAmount: advance })
              : repo.updateMember(current.member.id, { name, email, role }),
          );
        }}
      />
    </>
  );
}

function MemberForm({
  form,
  currency,
  onClose,
  onSubmit,
}: {
  form: { mode: 'add' } | { mode: 'edit'; member: LocalMember } | null;
  currency: string | null;
  onClose: () => void;
  onSubmit: (
    name: string | null,
    email: string | null,
    role: string,
    advance: number | null,
  ) => Promise<void>;
}) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('EDITOR');
  const [advance, setAdvance] = useState('');

  useEffect(() => {
    if (!form) return;
    if (form.mode === 'edit') {
      setName(form.member.name ?? '');
      setEmail(form.member.email ?? '');
      setRole(form.member.role ?? 'EDITOR');
      setAdvance('');
    } else {
      setName('');
      setEmail('');
      setRole('EDITOR');
      setAdvance('');
    }
  }, [form]);

  const parsedAdvance = Number.parseFloat(advance);
  const advanceTooLarge = Number.isFinite(parsedAdvance) && parsedAdvance > MAX_AMOUNT;
  const valid = (name.trim().length > 0 || email.trim().length > 0) && !advanceTooLarge;

  return (
    <FormSheet
      visible={!!form}
      title={form?.mode === 'edit' ? 'Edit traveller' : 'Add traveller'}
      submitLabel={form?.mode === 'edit' ? 'Save' : 'Add traveller'}
      canSubmit={valid}
      onClose={onClose}
      onSubmit={() =>
        void onSubmit(
          name.trim() || null,
          email.trim() || null,
          role,
          Number.isFinite(parsedAdvance) && parsedAdvance > 0 ? parsedAdvance : null,
        )
      }
    >
      <Field label="Name" value={name} onChangeText={setName} placeholder="Alex" />
      <Field
        label="Email (optional)"
        value={email}
        onChangeText={setEmail}
        placeholder="alex@example.com"
        autoCapitalize="none"
        keyboardType="email-address"
      />

      <View style={panelStyles.fieldGroup}>
        <Text style={panelStyles.fieldLabel}>Role</Text>
        <Segmented options={ROLES} value={role} onChange={setRole} />
      </View>

      {form?.mode === 'add' ? (
        <Field
          label={`Advance paid (optional)${currency ? ` — ${currency}` : ''}`}
          value={advance}
          onChangeText={setAdvance}
          keyboardType="decimal-pad"
          hint={
            advanceTooLarge
              ? `Advance can't be more than ${formatMoney(MAX_AMOUNT)}.`
              : 'Money they put in up front. Recorded as an advance expense in the budget.'
          }
        />
      ) : null}
    </FormSheet>
  );
}

const styles = StyleSheet.create({
  hint: { ...theme.type.caption, color: theme.colors.muted, lineHeight: 19 },
});
