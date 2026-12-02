import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { LocalExpense, LocalTripDetail } from '../../db/models';
import * as repo from '../../db/repository';
import { Button, Card, Field, ProgressBar, Segmented } from '../../ui/components';
import { theme } from '../../ui/theme';
import { MAX_AMOUNT, formatMoney, formatSignedMoney, nowLocalDateTime } from '../../util/format';
import { computeSettlement } from '../../util/settlement';

import { FormSheet, RowAction, panelStyles } from './shared';

const EXPENSE_CATEGORIES = [
  { value: 'food', label: 'Food' },
  { value: 'transport', label: 'Transport' },
  { value: 'stay', label: 'Stay' },
  { value: 'activity', label: 'Activity' },
  { value: 'shopping', label: 'Shopping' },
  { value: 'other', label: 'Other' },
];

type Filter = 'all' | 'advance';

export default function BudgetPanel({
  trip,
  canEdit,
  mutate,
}: {
  trip: LocalTripDetail;
  canEdit: boolean;
  mutate: (run: () => Promise<unknown>) => Promise<void>;
}) {
  const [form, setForm] = useState<{ mode: 'add' } | { mode: 'edit'; expense: LocalExpense } | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [byCategory, setByCategory] = useState(false);

  const currency = trip.baseCurrency;
  const settlement = useMemo(
    () => computeSettlement(trip.expenses, trip.members),
    [trip.expenses, trip.members],
  );

  const members = useMemo(
    () => trip.members.map((m) => ({ id: m.id, label: m.name ?? m.email ?? 'Member' })),
    [trip.members],
  );

  const visible = useMemo(() => {
    if (filter === 'advance') return trip.expenses.filter((e) => e.advance);
    return trip.expenses;
  }, [trip.expenses, filter]);

  /** Category totals, biggest first — the "where did it all go" question. */
  const categoryTotals = useMemo(() => {
    const totals = new Map<string, number>();
    for (const expense of trip.expenses) {
      const key = expense.category?.trim() || 'uncategorised';
      totals.set(key, (totals.get(key) ?? 0) + (expense.amount ?? 0));
    }
    return [...totals.entries()].sort((a, b) => b[1] - a[1]);
  }, [trip.expenses]);

  const overBudget = !!trip.budgetLimit && settlement.total > trip.budgetLimit;

  return (
    <>
      <Card tone="raised" style={panelStyles.card}>
        <Text style={panelStyles.fieldLabel}>Total spent</Text>
        <Text style={styles.total}>{formatMoney(settlement.total, currency)}</Text>
        {trip.budgetLimit ? (
          <>
            <ProgressBar ratio={settlement.total / trip.budgetLimit} tone={overBudget ? 'danger' : 'primary'} />
            <Text style={[panelStyles.meta, overBudget && { color: theme.colors.danger }]}>
              of {formatMoney(trip.budgetLimit, currency)} budget
            </Text>
          </>
        ) : null}
        {settlement.memberCount > 0 ? (
          <Text style={panelStyles.meta}>
            {formatMoney(settlement.sharePerPerson, currency)} each across {settlement.memberCount}{' '}
            {settlement.memberCount === 1 ? 'traveller' : 'travellers'}
          </Text>
        ) : (
          <Text style={panelStyles.meta}>Add travellers on the People tab to split this.</Text>
        )}
      </Card>

      {settlement.balances.length > 0 ? (
        <Card style={panelStyles.card}>
          <Text style={styles.sectionTitle}>Balances</Text>
          {settlement.balances.map((balance) => (
            <View key={balance.memberId} style={styles.balanceRow}>
              <View style={panelStyles.flex}>
                <Text style={panelStyles.rowTitle}>{balance.name}</Text>
                <Text style={panelStyles.meta}>
                  paid {formatMoney(balance.paid, currency)} · owes {formatMoney(balance.share, currency)}
                </Text>
              </View>
              <Text
                style={[
                  styles.balanceValue,
                  { color: balance.net < 0 ? theme.colors.danger : theme.colors.success },
                ]}
              >
                {formatSignedMoney(balance.net, currency)}
              </Text>
            </View>
          ))}
        </Card>
      ) : null}

      {settlement.transfers.length > 0 ? (
        <Card style={panelStyles.card}>
          <Text style={styles.sectionTitle}>Settle up</Text>
          {settlement.transfers.map((transfer, index) => (
            <Text key={`${transfer.fromName}-${transfer.toName}-${index}`} style={panelStyles.rowTitle}>
              {transfer.fromName} pays {transfer.toName}{' '}
              <Text style={panelStyles.amount}>{formatMoney(transfer.amount, currency)}</Text>
            </Text>
          ))}
        </Card>
      ) : null}

      {categoryTotals.length > 0 ? (
        <Card style={panelStyles.card}>
          <Pressable onPress={() => setByCategory((v) => !v)}>
            <Text style={styles.sectionTitle}>By category {byCategory ? '▾' : '▸'}</Text>
          </Pressable>
          {byCategory
            ? categoryTotals.map(([category, amount]) => (
                <View key={category} style={styles.categoryRow}>
                  <Text style={[panelStyles.flex, panelStyles.rowTitle]}>{category}</Text>
                  <Text style={panelStyles.amount}>{formatMoney(amount, currency)}</Text>
                </View>
              ))
            : null}
        </Card>
      ) : null}

      <Card style={panelStyles.card}>
        <Text style={styles.sectionTitle}>Expenses</Text>
        {trip.expenses.some((e) => e.advance) ? (
          <Segmented
            options={[
              { value: 'all', label: 'All' },
              { value: 'advance', label: 'Advances' },
            ]}
            value={filter}
            onChange={setFilter}
          />
        ) : null}

        {visible.length === 0 ? (
          <Text style={panelStyles.meta}>No expenses recorded yet.</Text>
        ) : (
          visible.map((expense) => (
            <Pressable
              key={expense.id}
              onPress={() => canEdit && setForm({ mode: 'edit', expense })}
              style={panelStyles.row}
            >
              <View style={panelStyles.flex}>
                <Text style={panelStyles.rowTitle}>{expense.title || 'Expense'}</Text>
                <Text style={panelStyles.meta}>
                  {[
                    expense.paidByName ? `paid by ${expense.paidByName}` : null,
                    expense.category,
                    expense.advance ? 'advance' : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              </View>
              <Text style={panelStyles.amount}>
                {formatMoney(expense.amount, expense.currency ?? currency)}
              </Text>
              {canEdit ? (
                <RowAction
                  label="✕"
                  tone="danger"
                  onPress={() => void mutate(() => repo.deleteExpense(expense.id))}
                />
              ) : null}
            </Pressable>
          ))
        )}
      </Card>

      {canEdit ? <Button title="Add expense" onPress={() => setForm({ mode: 'add' })} /> : null}

      <ExpenseForm
        form={form}
        currency={currency}
        members={members}
        onClose={() => setForm(null)}
        onSubmit={async (body) => {
          const current = form;
          setForm(null);
          if (!current) return;
          await mutate(() =>
            current.mode === 'add'
              ? repo.addExpense(trip.id, { ...body, spentAt: body.spentAt ?? nowLocalDateTime() })
              : repo.updateExpense(current.expense.id, body),
          );
        }}
      />
    </>
  );
}

function ExpenseForm({
  form,
  currency,
  members,
  onClose,
  onSubmit,
}: {
  form: { mode: 'add' } | { mode: 'edit'; expense: LocalExpense } | null;
  currency: string | null;
  members: { id: string; label: string }[];
  onClose: () => void;
  onSubmit: (body: {
    title: string;
    amount: number;
    currency: string | null;
    category: string | null;
    spentAt: string | null;
    paidByMemberId: string | null;
    paidByName: string | null;
  }) => Promise<void>;
}) {
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('food');
  const [paidBy, setPaidBy] = useState<string | null>(null);

  useEffect(() => {
    if (!form) return;
    if (form.mode === 'edit') {
      const { expense } = form;
      setTitle(expense.title ?? '');
      setAmount(expense.amount != null ? String(expense.amount) : '');
      setCategory(expense.category ?? 'other');
      setPaidBy(expense.paidByMemberId);
    } else {
      setTitle('');
      setAmount('');
      setCategory('food');
      setPaidBy(members[0]?.id ?? null);
    }
  }, [form, members]);

  const parsedAmount = Number.parseFloat(amount);
  const tooLarge = Number.isFinite(parsedAmount) && parsedAmount > MAX_AMOUNT;
  const valid =
    title.trim().length > 0 && Number.isFinite(parsedAmount) && parsedAmount > 0 && !tooLarge;

  return (
    <FormSheet
      visible={!!form}
      title={form?.mode === 'edit' ? 'Edit expense' : 'Add expense'}
      submitLabel={form?.mode === 'edit' ? 'Save expense' : 'Add expense'}
      canSubmit={valid}
      onClose={onClose}
      onSubmit={() =>
        void onSubmit({
          title: title.trim(),
          amount: parsedAmount,
          currency,
          category: category || null,
          spentAt: form?.mode === 'edit' ? form.expense.spentAt : null,
          paidByMemberId: paidBy,
          paidByName: members.find((m) => m.id === paidBy)?.label ?? null,
        })
      }
    >
      <Field label="What for" value={title} onChangeText={setTitle} placeholder="Dinner" />
      <Field
        label={`Amount${currency ? ` (${currency})` : ''}`}
        value={amount}
        onChangeText={setAmount}
        keyboardType="decimal-pad"
        hint={tooLarge ? `Amount can't be more than ${formatMoney(MAX_AMOUNT)}.` : undefined}
      />

      <View style={panelStyles.fieldGroup}>
        <Text style={panelStyles.fieldLabel}>Category</Text>
        <Segmented options={EXPENSE_CATEGORIES} value={category} onChange={setCategory} />
      </View>

      {members.length > 0 ? (
        <View style={panelStyles.fieldGroup}>
          <Text style={panelStyles.fieldLabel}>Paid by</Text>
          <Segmented
            options={members.map((m) => ({ value: m.id, label: m.label }))}
            value={paidBy ?? ''}
            onChange={setPaidBy}
          />
        </View>
      ) : null}
    </FormSheet>
  );
}

const styles = StyleSheet.create({
  total: { ...theme.type.numeric, color: theme.colors.text },
  sectionTitle: { ...theme.type.heading, color: theme.colors.text },
  balanceRow: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing(2), paddingVertical: theme.spacing(1.5) },
  balanceValue: { ...theme.type.bodyStrong, fontWeight: '800' },
  categoryRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: theme.spacing(1.5) },
});
