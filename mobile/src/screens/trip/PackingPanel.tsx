import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import type { LocalPackingItem, LocalTripDetail } from '../../db/models';
import * as repo from '../../db/repository';
import { Button, Card, Checkbox, EmptyState, Field, ProgressBar, Segmented } from '../../ui/components';
import { theme } from '../../ui/theme';
import { PACKING_CATEGORIES, PACKING_TEMPLATES, packingCategoryLabel } from '../../util/packing';

import { FormSheet, RowAction, panelStyles } from './shared';

const CATEGORY_OPTIONS = PACKING_CATEGORIES.map((value) => ({
  value: value as string,
  label: packingCategoryLabel(value),
}));

export default function PackingPanel({
  trip,
  canEdit,
  mutate,
}: {
  trip: LocalTripDetail;
  canEdit: boolean;
  mutate: (run: () => Promise<unknown>) => Promise<void>;
}) {
  const [form, setForm] = useState<{ mode: 'add' } | { mode: 'edit'; item: LocalPackingItem } | null>(null);
  const [showTemplates, setShowTemplates] = useState(false);
  const [hidePacked, setHidePacked] = useState(false);

  const packed = trip.packingItems.filter((item) => item.packed).length;
  const total = trip.packingItems.length;

  /** Grouped by category, in the fixed order the categories are declared, so the list is stable. */
  const grouped = useMemo(() => {
    const visible = hidePacked ? trip.packingItems.filter((i) => !i.packed) : trip.packingItems;
    const buckets = new Map<string, LocalPackingItem[]>();
    for (const item of visible) {
      const key = (item.category ?? 'general').toLowerCase();
      buckets.set(key, [...(buckets.get(key) ?? []), item]);
    }
    const order = [...PACKING_CATEGORIES] as string[];
    return [...buckets.entries()].sort(
      (a, b) => indexOrLast(order, a[0]) - indexOrLast(order, b[0]),
    );
  }, [trip.packingItems, hidePacked]);

  const applyTemplate = (key: string) =>
    void mutate(async () => {
      const template = PACKING_TEMPLATES.find((t) => t.key === key);
      if (!template) return;
      setShowTemplates(false);
      const added = await repo.addPackingItems(trip.id, template.items);
      if (added === 0) Alert.alert('Already there', `Every ${template.label} item is on your list.`);
    });

  return (
    <>
      <Card tone="raised" style={panelStyles.card}>
        <Text style={styles.heading}>
          {total === 0 ? 'Nothing packed yet' : `${packed} of ${total} packed`}
        </Text>
        {total > 0 ? <ProgressBar ratio={packed / total} /> : null}
        {total > 0 ? (
          <View style={styles.toolRow}>
            <RowAction
              label={hidePacked ? 'Show packed' : 'Hide packed'}
              onPress={() => setHidePacked((v) => !v)}
            />
            {canEdit && packed > 0 ? (
              <RowAction label="Uncheck all" onPress={() => void mutate(() => repo.resetPacking(trip.id))} />
            ) : null}
          </View>
        ) : null}
      </Card>

      {total === 0 ? (
        <EmptyState
          title="Your packing list is empty"
          glyph="🎒"
          subtitle={
            canEdit
              ? 'Add items one by one, or start from a template below.'
              : "The owner hasn't added a packing list."
          }
        />
      ) : (
        grouped.map(([category, items]) => (
          <Card key={category} style={panelStyles.card}>
            <Text style={styles.categoryTitle}>{packingCategoryLabel(category)}</Text>
            {items.map((item) => (
              <View key={item.id} style={panelStyles.row}>
                <Checkbox
                  checked={item.packed}
                  disabled={!canEdit}
                  onPress={() => void mutate(() => repo.togglePackingItem(item.id))}
                />
                <Pressable
                  style={panelStyles.flex}
                  onPress={() => canEdit && setForm({ mode: 'edit', item })}
                >
                  <Text style={[panelStyles.rowTitle, item.packed && styles.packedText]}>
                    {item.name}
                    {item.quantity > 1 ? ` ×${item.quantity}` : ''}
                  </Text>
                </Pressable>
                {canEdit ? (
                  <RowAction
                    label="✕"
                    tone="danger"
                    onPress={() => void mutate(() => repo.deletePackingItem(item.id))}
                  />
                ) : null}
              </View>
            ))}
          </Card>
        ))
      )}

      {canEdit ? (
        <>
          <Button title="Add item" onPress={() => setForm({ mode: 'add' })} />
          <Button title="Start from a template" variant="outline" onPress={() => setShowTemplates(true)} />
        </>
      ) : null}

      <ItemForm
        form={form}
        onClose={() => setForm(null)}
        onSubmit={async (name, category, quantity) => {
          const current = form;
          setForm(null);
          if (!current) return;
          await mutate(() =>
            current.mode === 'add'
              ? repo.addPackingItem(trip.id, { name, category, quantity })
              : repo.updatePackingItem(current.item.id, { name, category, quantity }),
          );
        }}
      />

      <FormSheet
        visible={showTemplates}
        title="Packing templates"
        submitLabel="Done"
        onClose={() => setShowTemplates(false)}
        onSubmit={() => setShowTemplates(false)}
      >
        <Text style={panelStyles.meta}>
          Adds the items below to your list. Anything already on it is skipped, so tapping twice is
          harmless.
        </Text>
        {PACKING_TEMPLATES.map((template) => (
          <Pressable key={template.key} onPress={() => applyTemplate(template.key)} style={styles.template}>
            <Text style={panelStyles.rowTitle}>{template.label}</Text>
            <Text style={panelStyles.meta}>
              {template.description} · {template.items.length} items
            </Text>
          </Pressable>
        ))}
      </FormSheet>
    </>
  );
}

function indexOrLast(order: string[], value: string): number {
  const index = order.indexOf(value);
  return index === -1 ? order.length : index;
}

function ItemForm({
  form,
  onClose,
  onSubmit,
}: {
  form: { mode: 'add' } | { mode: 'edit'; item: LocalPackingItem } | null;
  onClose: () => void;
  onSubmit: (name: string, category: string, quantity: number) => Promise<void>;
}) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<string>('general');
  const [quantity, setQuantity] = useState('1');

  useEffect(() => {
    if (!form) return;
    if (form.mode === 'edit') {
      setName(form.item.name);
      setCategory((form.item.category ?? 'general').toLowerCase());
      setQuantity(String(form.item.quantity));
    } else {
      setName('');
      setCategory('general');
      setQuantity('1');
    }
  }, [form]);

  const parsedQuantity = Number.parseInt(quantity, 10);

  return (
    <FormSheet
      visible={!!form}
      title={form?.mode === 'edit' ? 'Edit item' : 'Add item'}
      submitLabel={form?.mode === 'edit' ? 'Save item' : 'Add item'}
      canSubmit={name.trim().length > 0}
      onClose={onClose}
      onSubmit={() =>
        void onSubmit(
          name.trim(),
          category,
          Number.isFinite(parsedQuantity) && parsedQuantity > 0 ? parsedQuantity : 1,
        )
      }
    >
      <Field label="Item" value={name} onChangeText={setName} placeholder="Rain jacket" />
      <View style={panelStyles.fieldGroup}>
        <Text style={panelStyles.fieldLabel}>Category</Text>
        <Segmented options={CATEGORY_OPTIONS} value={category} onChange={setCategory} />
      </View>
      <Field label="Quantity" value={quantity} onChangeText={setQuantity} keyboardType="number-pad" />
    </FormSheet>
  );
}

const styles = StyleSheet.create({
  heading: { ...theme.type.heading, color: theme.colors.text },
  toolRow: { flexDirection: 'row', gap: theme.spacing(2) },
  categoryTitle: { ...theme.type.section, color: theme.colors.muted, textTransform: 'uppercase' },
  packedText: { textDecorationLine: 'line-through', color: theme.colors.muted },
  template: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    padding: theme.spacing(4),
    gap: theme.spacing(1),
  },
});
