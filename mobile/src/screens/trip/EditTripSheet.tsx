import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import type { LocalTripDetail } from '../../db/models';
import { DateField, Field, Segmented } from '../../ui/components';
import { CURRENCY_PRESETS, DEFAULT_CURRENCY } from '../../ui/theme';

import { FormSheet, panelStyles } from './shared';

export type TripEdits = {
  title: string;
  destination: string | null;
  description: string | null;
  startDate: string | null;
  endDate: string | null;
  baseCurrency: string | null;
  budgetLimit: number | null;
};

/**
 * Edits every trip field the backend accepts.
 *
 * Blank inputs are submitted as `null` rather than omitted, so clearing a destination or a budget
 * actually clears it — the repository distinguishes "not in the payload" from "set to null".
 */
export default function EditTripSheet({
  trip,
  visible,
  onClose,
  onSubmit,
}: {
  trip: LocalTripDetail;
  visible: boolean;
  onClose: () => void;
  onSubmit: (edits: TripEdits) => void;
}) {
  const [title, setTitle] = useState('');
  const [destination, setDestination] = useState('');
  const [description, setDescription] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [currency, setCurrency] = useState('');
  const [budget, setBudget] = useState('');

  useEffect(() => {
    if (!visible) return;
    setTitle(trip.title ?? '');
    setDestination(trip.destination ?? '');
    setDescription(trip.description ?? '');
    setStartDate(trip.startDate ?? '');
    setEndDate(trip.endDate ?? '');
    setCurrency(trip.baseCurrency ?? DEFAULT_CURRENCY);
    setBudget(trip.budgetLimit != null ? String(trip.budgetLimit) : '');
  }, [visible, trip]);

  const parsedBudget = Number.parseFloat(budget);

  return (
    <FormSheet
      visible={visible}
      title="Edit trip"
      submitLabel="Save changes"
      canSubmit={title.trim().length > 0}
      onClose={onClose}
      onSubmit={() =>
        onSubmit({
          title: title.trim(),
          destination: destination.trim() || null,
          description: description.trim() || null,
          startDate: startDate.trim() || null,
          endDate: endDate.trim() || null,
          baseCurrency: currency.trim().toUpperCase() || null,
          budgetLimit: Number.isFinite(parsedBudget) && parsedBudget > 0 ? parsedBudget : null,
        })
      }
    >
      <Field label="Title" value={title} onChangeText={setTitle} />
      <Field label="Destination" value={destination} onChangeText={setDestination} />
      <Field label="Description" value={description} onChangeText={setDescription} multiline />
      <DateField
        label="Start date"
        value={startDate || null}
        onChange={(value) => setStartDate(value ?? '')}
        maximumDate={endDate || null}
      />
      <DateField
        label="End date"
        value={endDate || null}
        onChange={(value) => setEndDate(value ?? '')}
        minimumDate={startDate || null}
      />

      <View style={panelStyles.fieldGroup}>
        <Text style={panelStyles.fieldLabel}>Currency</Text>
        <Segmented
          scrollable
          options={CURRENCY_PRESETS.map((code) => ({ value: code as string, label: code }))}
          value={currency.toUpperCase()}
          onChange={setCurrency}
        />
      </View>
      <Field
        label="Or another code"
        value={currency}
        onChangeText={setCurrency}
        autoCapitalize="characters"
        maxLength={6}
      />
      <Field
        label="Budget limit"
        value={budget}
        onChangeText={setBudget}
        keyboardType="decimal-pad"
        hint="Leave empty for no budget."
      />
    </FormSheet>
  );
}
