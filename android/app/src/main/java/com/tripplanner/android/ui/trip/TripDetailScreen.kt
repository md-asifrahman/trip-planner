package com.tripplanner.android.ui.trip

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.ArrowDownward
import androidx.compose.material.icons.filled.ArrowUpward
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.AssistChip
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRow
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.tripplanner.android.data.remote.ActivityResponse
import com.tripplanner.android.data.remote.DayResponse
import com.tripplanner.android.data.remote.ExpenseResponse
import com.tripplanner.android.ui.common.EmptyState
import com.tripplanner.android.ui.common.ErrorBanner
import com.tripplanner.android.ui.common.LoadingState
import com.tripplanner.android.ui.common.formatDate
import com.tripplanner.android.ui.common.formatDateRange
import com.tripplanner.android.ui.common.formatMoney
import com.tripplanner.android.ui.common.formatSignedMoney
import java.time.LocalDate

private enum class TripTab(val label: String) { Itinerary("Itinerary"), Budget("Budget") }

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun TripDetailScreen(
    tripId: String,
    onBack: () -> Unit,
    viewModel: TripDetailViewModel = viewModel()
) {
    LaunchedEffect(tripId) { viewModel.start(tripId) }

    val state by viewModel.state.collectAsStateWithLifecycle()
    var tab by remember { mutableIntStateOf(0) }
    var showAddDay by remember { mutableStateOf(false) }
    var addActivityTo by remember { mutableStateOf<DayResponse?>(null) }
    var showAddExpense by remember { mutableStateOf(false) }

    val trip = state.trip
    val tabs = TripTab.entries

    Scaffold(
        topBar = {
            Column {
                TopAppBar(
                    title = {
                        Text(
                            trip?.title.orEmpty().ifBlank { "Trip" },
                            maxLines = 1
                        )
                    },
                    navigationIcon = {
                        IconButton(onClick = onBack) {
                            Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back")
                        }
                    }
                )
                TabRow(selectedTabIndex = tab) {
                    tabs.forEachIndexed { index, item ->
                        Tab(
                            selected = tab == index,
                            onClick = { tab = index },
                            text = { Text(item.label) }
                        )
                    }
                }
                if (state.busy) LinearProgressIndicator(Modifier.fillMaxWidth())
            }
        },
        floatingActionButton = {
            if (state.canEdit) {
                FloatingActionButton(onClick = {
                    if (tabs[tab] == TripTab.Itinerary) showAddDay = true else showAddExpense = true
                }) {
                    Icon(
                        Icons.Filled.Add,
                        contentDescription = if (tabs[tab] == TripTab.Itinerary) "Add day" else "Add expense"
                    )
                }
            }
        }
    ) { padding ->
        Box(Modifier.fillMaxSize().padding(padding)) {
            when {
                state.loading -> LoadingState()
                trip == null -> EmptyState(
                    title = "Couldn't open this trip",
                    subtitle = state.error ?: "It may have been deleted."
                )

                tabs[tab] == TripTab.Itinerary -> ItineraryTab(
                    state = state,
                    onAddActivity = { addActivityTo = it },
                    onMoveActivity = viewModel::moveActivity,
                    onDeleteActivity = viewModel::deleteActivity,
                    onDeleteDay = viewModel::deleteDay
                )

                else -> BudgetTab(state = state, onDeleteExpense = viewModel::deleteExpense)
            }
        }
    }

    if (showAddDay) {
        AddDayDialog(
            defaultDate = trip?.startDate,
            onDismiss = { showAddDay = false },
            onAdd = { date, title ->
                viewModel.addDay(date, title)
                showAddDay = false
            }
        )
    }

    addActivityTo?.let { day ->
        AddActivityDialog(
            dayLabel = dayLabel(day),
            onDismiss = { addActivityTo = null },
            onAdd = { title, time, cost, notes ->
                viewModel.addActivity(day.id, title, time, cost, notes)
                addActivityTo = null
            }
        )
    }

    if (showAddExpense) {
        AddExpenseDialog(
            currency = trip?.baseCurrency,
            members = trip?.members.orEmpty().map { it.id to (it.name ?: it.email ?: "Member") },
            onDismiss = { showAddExpense = false },
            onAdd = { title, amount, category, memberId ->
                viewModel.addExpense(title, amount, category, memberId)
                showAddExpense = false
            }
        )
    }
}

// ------------------------------------------------------------------ itinerary

@Composable
private fun ItineraryTab(
    state: TripDetailState,
    onAddActivity: (DayResponse) -> Unit,
    onMoveActivity: (dayId: String, activityId: String, newIndex: Int) -> Unit,
    onDeleteActivity: (String) -> Unit,
    onDeleteDay: (String) -> Unit
) {
    val trip = state.trip ?: return
    val days = trip.days.sortedBy { it.position }

    if (days.isEmpty()) {
        EmptyState(
            title = "No days yet",
            subtitle = if (state.canEdit) "Tap + to add the first day of the trip."
            else "The trip owner hasn't added any days."
        )
        return
    }

    LazyColumn(
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                state.error?.let { ErrorBanner(it) }
                Text(
                    formatDateRange(trip.startDate, trip.endDate),
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }

        items(days, key = { it.id }) { day ->
            val activities = day.activities.sortedBy { it.position }
            Card(elevation = CardDefaults.cardElevation(defaultElevation = 1.dp)) {
                Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Row(
                        Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column {
                            Text(
                                dayLabel(day),
                                style = MaterialTheme.typography.titleMedium,
                                fontWeight = FontWeight.SemiBold
                            )
                            Text(
                                "${activities.size} ${if (activities.size == 1) "activity" else "activities"}",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                        if (state.canEdit) {
                            Row {
                                IconButton(onClick = { onAddActivity(day) }) {
                                    Icon(Icons.Filled.Add, contentDescription = "Add activity")
                                }
                                IconButton(onClick = { onDeleteDay(day.id) }) {
                                    Icon(Icons.Filled.Delete, contentDescription = "Delete day")
                                }
                            }
                        }
                    }

                    if (activities.isEmpty()) {
                        Text(
                            "Nothing planned yet.",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    } else {
                        activities.forEachIndexed { index, activity ->
                            if (index > 0) HorizontalDivider()
                            ActivityRow(
                                activity = activity,
                                currency = trip.baseCurrency,
                                canEdit = state.canEdit,
                                canMoveUp = index > 0,
                                canMoveDown = index < activities.lastIndex,
                                onMoveUp = { onMoveActivity(day.id, activity.id, index - 1) },
                                onMoveDown = { onMoveActivity(day.id, activity.id, index + 1) },
                                onDelete = { onDeleteActivity(activity.id) }
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun ActivityRow(
    activity: ActivityResponse,
    currency: String?,
    canEdit: Boolean,
    canMoveUp: Boolean,
    canMoveDown: Boolean,
    onMoveUp: () -> Unit,
    onMoveDown: () -> Unit,
    onDelete: () -> Unit
) {
    Row(
        Modifier.fillMaxWidth().padding(vertical = 4.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text(activity.title.orEmpty().ifBlank { "Untitled" }, style = MaterialTheme.typography.bodyLarge)
            val meta = listOfNotNull(
                activity.time?.takeIf { it.isNotBlank() },
                activity.category?.takeIf { it.isNotBlank() },
                activity.cost?.takeIf { it > 0 }?.let { formatMoney(it, currency) }
            ).joinToString(" · ")
            if (meta.isNotBlank()) {
                Text(
                    meta,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
            activity.notes?.takeIf { it.isNotBlank() }?.let {
                Text(it, style = MaterialTheme.typography.bodySmall)
            }
        }
        if (canEdit) {
            IconButton(onClick = onMoveUp, enabled = canMoveUp) {
                Icon(Icons.Filled.ArrowUpward, contentDescription = "Move up")
            }
            IconButton(onClick = onMoveDown, enabled = canMoveDown) {
                Icon(Icons.Filled.ArrowDownward, contentDescription = "Move down")
            }
            IconButton(onClick = onDelete) {
                Icon(Icons.Filled.Delete, contentDescription = "Delete activity")
            }
        }
    }
}

private fun dayLabel(day: DayResponse): String {
    val title = day.title?.takeIf { it.isNotBlank() }
    val date = day.date?.let { formatDate(it) }?.takeIf { it != "—" }
    return listOfNotNull(title, date).joinToString(" · ").ifBlank { "Day ${day.position + 1}" }
}

// ------------------------------------------------------------------ budget

@Composable
private fun BudgetTab(state: TripDetailState, onDeleteExpense: (String) -> Unit) {
    val trip = state.trip ?: return
    val settlement = state.settlement
    val currency = settlement?.currency ?: trip.baseCurrency

    LazyColumn(
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        state.error?.let { item { ErrorBanner(it) } }

        item {
            Card(elevation = CardDefaults.cardElevation(defaultElevation = 1.dp)) {
                Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text("Total spent", style = MaterialTheme.typography.labelMedium)
                    Text(
                        formatMoney(settlement?.total ?: trip.expenses.sumOf { it.amount ?: 0.0 }, currency),
                        style = MaterialTheme.typography.headlineMedium,
                        fontWeight = FontWeight.Bold
                    )
                    trip.budgetLimit?.takeIf { it > 0 }?.let { limit ->
                        val spent = settlement?.total ?: trip.expenses.sumOf { it.amount ?: 0.0 }
                        Text(
                            "of ${formatMoney(limit, currency)} budget",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        LinearProgressIndicator(
                            progress = { (spent / limit).coerceIn(0.0, 1.0).toFloat() },
                            modifier = Modifier.fillMaxWidth().padding(top = 6.dp)
                        )
                    }
                    settlement?.let {
                        Text(
                            "${formatMoney(it.sharePerPerson, currency)} each across ${it.memberCount} " +
                                    if (it.memberCount == 1) "member" else "members",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
            }
        }

        if (!settlement?.balances.isNullOrEmpty()) {
            item { SectionTitle("Balances") }
            items(settlement.balances, key = { it.memberId }) { balance ->
                Row(
                    Modifier.fillMaxWidth().padding(vertical = 4.dp),
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text(balance.name ?: balance.email ?: "Member")
                    Text(
                        formatSignedMoney(balance.net, currency),
                        color = if (balance.net < 0) MaterialTheme.colorScheme.error
                        else MaterialTheme.colorScheme.primary,
                        fontWeight = FontWeight.SemiBold
                    )
                }
            }
        }

        if (!settlement?.transfers.isNullOrEmpty()) {
            item { SectionTitle("Suggested settlement") }
            items(settlement.transfers, key = { it.fromMemberId + it.toMemberId }) { transfer ->
                Text(
                    "${transfer.fromName ?: "Someone"} pays ${transfer.toName ?: "someone"} " +
                            formatMoney(transfer.amount, currency),
                    style = MaterialTheme.typography.bodyMedium,
                    modifier = Modifier.padding(vertical = 2.dp)
                )
            }
        }

        item { SectionTitle("Expenses") }

        if (trip.expenses.isEmpty()) {
            item {
                Text(
                    "No expenses recorded yet.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        } else {
            items(trip.expenses, key = { it.id }) { expense ->
                ExpenseRow(expense, currency, state.canEdit) { onDeleteExpense(expense.id) }
            }
        }
    }
}

@Composable
private fun ExpenseRow(
    expense: ExpenseResponse,
    currency: String?,
    canEdit: Boolean,
    onDelete: () -> Unit
) {
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f)) {
            Text(expense.title.orEmpty().ifBlank { "Expense" })
            val meta = listOfNotNull(
                expense.paidByName?.takeIf { it.isNotBlank() }?.let { "paid by $it" },
                expense.category?.takeIf { it.isNotBlank() },
                if (expense.advance) "advance" else null
            ).joinToString(" · ")
            if (meta.isNotBlank()) {
                Text(
                    meta,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }
        Text(
            formatMoney(expense.amount, expense.currency ?: currency),
            fontWeight = FontWeight.SemiBold
        )
        if (canEdit) {
            Spacer(Modifier.width(4.dp))
            IconButton(onClick = onDelete) {
                Icon(Icons.Filled.Delete, contentDescription = "Delete expense")
            }
        }
    }
}

@Composable
private fun SectionTitle(text: String) {
    Text(
        text,
        style = MaterialTheme.typography.titleSmall,
        fontWeight = FontWeight.SemiBold,
        modifier = Modifier.padding(top = 8.dp)
    )
}

// ------------------------------------------------------------------ dialogs

@Composable
private fun AddDayDialog(
    defaultDate: String?,
    onDismiss: () -> Unit,
    onAdd: (String?, String?) -> Unit
) {
    var date by remember { mutableStateOf(defaultDate ?: LocalDate.now().toString()) }
    var title by remember { mutableStateOf("") }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Add day") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                OutlinedTextField(
                    value = date,
                    onValueChange = { date = it },
                    label = { Text("Date") },
                    placeholder = { Text("2026-09-01") },
                    singleLine = true
                )
                OutlinedTextField(
                    value = title,
                    onValueChange = { title = it },
                    label = { Text("Title (optional)") },
                    singleLine = true
                )
            }
        },
        confirmButton = {
            TextButton(onClick = { onAdd(date.takeIf { it.isNotBlank() }, title) }) { Text("Add") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } }
    )
}

@Composable
private fun AddActivityDialog(
    dayLabel: String,
    onDismiss: () -> Unit,
    onAdd: (String, String?, Double?, String?) -> Unit
) {
    var title by remember { mutableStateOf("") }
    var time by remember { mutableStateOf("") }
    var cost by remember { mutableStateOf("") }
    var notes by remember { mutableStateOf("") }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Add to $dayLabel") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                OutlinedTextField(
                    value = title,
                    onValueChange = { title = it },
                    label = { Text("What") },
                    singleLine = true
                )
                OutlinedTextField(
                    value = time,
                    onValueChange = { time = it },
                    label = { Text("Time (optional)") },
                    placeholder = { Text("09:30") },
                    singleLine = true
                )
                OutlinedTextField(
                    value = cost,
                    onValueChange = { cost = it },
                    label = { Text("Cost (optional)") },
                    singleLine = true
                )
                OutlinedTextField(
                    value = notes,
                    onValueChange = { notes = it },
                    label = { Text("Notes (optional)") }
                )
            }
        },
        confirmButton = {
            TextButton(
                enabled = title.isNotBlank(),
                onClick = { onAdd(title, time, cost.toDoubleOrNull(), notes) }
            ) { Text("Add") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } }
    )
}

@Composable
private fun AddExpenseDialog(
    currency: String?,
    members: List<Pair<String, String>>,
    onDismiss: () -> Unit,
    onAdd: (String, Double, String?, String?) -> Unit
) {
    var title by remember { mutableStateOf("") }
    var amount by remember { mutableStateOf("") }
    var category by remember { mutableStateOf("") }
    var paidBy by remember { mutableStateOf(members.firstOrNull()?.first) }

    val parsedAmount = amount.toDoubleOrNull()

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Add expense") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                OutlinedTextField(
                    value = title,
                    onValueChange = { title = it },
                    label = { Text("What for") },
                    singleLine = true
                )
                OutlinedTextField(
                    value = amount,
                    onValueChange = { amount = it },
                    label = { Text("Amount${currency?.let { " ($it)" }.orEmpty()}") },
                    singleLine = true,
                    isError = amount.isNotBlank() && parsedAmount == null
                )
                OutlinedTextField(
                    value = category,
                    onValueChange = { category = it },
                    label = { Text("Category (optional)") },
                    singleLine = true
                )
                if (members.isNotEmpty()) {
                    Text("Paid by", style = MaterialTheme.typography.labelMedium)
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        members.take(3).forEach { (id, name) ->
                            AssistChip(
                                onClick = { paidBy = id },
                                label = { Text(name, maxLines = 1) },
                                leadingIcon = if (paidBy == id) {
                                    { Text("✓") }
                                } else null
                            )
                        }
                    }
                }
            }
        },
        confirmButton = {
            TextButton(
                enabled = title.isNotBlank() && parsedAmount != null && parsedAmount > 0,
                onClick = { onAdd(title, parsedAmount ?: 0.0, category, paidBy) }
            ) { Text("Add") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } }
    )
}
