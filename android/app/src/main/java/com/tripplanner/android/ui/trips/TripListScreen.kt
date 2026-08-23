package com.tripplanner.android.ui.trips

import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.automirrored.filled.Logout
import androidx.compose.material.icons.filled.Place
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SuggestionChip
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import coil.compose.AsyncImage
import com.tripplanner.android.data.remote.TripSummary
import com.tripplanner.android.ui.common.EmptyState
import com.tripplanner.android.ui.common.ErrorBanner
import com.tripplanner.android.ui.common.LoadingState
import com.tripplanner.android.ui.common.countdownLabel
import com.tripplanner.android.ui.common.formatDateRange

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun TripListScreen(
    onOpenTrip: (String) -> Unit,
    onSignOut: () -> Unit,
    viewModel: TripListViewModel = viewModel()
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    var showCreate by remember { mutableStateOf(false) }
    var pendingDelete by remember { mutableStateOf<TripSummary?>(null) }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("Your trips") },
                actions = {
                    IconButton(onClick = onSignOut) {
                        Icon(Icons.AutoMirrored.Filled.Logout, contentDescription = "Sign out")
                    }
                }
            )
        },
        floatingActionButton = {
            FloatingActionButton(onClick = { showCreate = true }) {
                Icon(Icons.Filled.Add, contentDescription = "New trip")
            }
        }
    ) { padding ->
        Box(Modifier.fillMaxSize().padding(padding)) {
            when {
                state.loading -> LoadingState()

                state.trips.isEmpty() -> Column(Modifier.fillMaxWidth()) {
                    state.error?.let { ErrorBanner(it, Modifier.padding(16.dp)) }
                    EmptyState(
                        title = if (state.error == null) "No trips yet" else "Nothing to show",
                        subtitle = if (state.error == null) {
                            "Tap + to plan your first trip."
                        } else {
                            "Pull down to try again once the connection is back."
                        }
                    )
                }

                else -> LazyColumn(
                    contentPadding = PaddingValues(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    state.error?.let { message ->
                        item { ErrorBanner(message) }
                    }
                    items(state.trips, key = { it.id }) { trip ->
                        TripCard(
                            trip = trip,
                            onClick = { onOpenTrip(trip.id) },
                            onLongClick = { pendingDelete = trip }
                        )
                    }
                }
            }
        }
    }

    if (showCreate) {
        CreateTripDialog(
            creating = state.creating,
            onDismiss = { showCreate = false },
            onCreate = { title, destination, start, end, currency ->
                viewModel.create(title, destination, start, end, currency) { id ->
                    showCreate = false
                    onOpenTrip(id)
                }
            }
        )
    }

    pendingDelete?.let { trip ->
        AlertDialog(
            onDismissRequest = { pendingDelete = null },
            title = { Text("Delete trip?") },
            text = { Text("\"${trip.title.orEmpty()}\" and everything in it will be removed. This can't be undone.") },
            confirmButton = {
                TextButton(onClick = {
                    viewModel.delete(trip.id)
                    pendingDelete = null
                }) { Text("Delete") }
            },
            dismissButton = {
                TextButton(onClick = { pendingDelete = null }) { Text("Cancel") }
            }
        )
    }
}

@OptIn(ExperimentalFoundationApi::class)
@Composable
private fun TripCard(trip: TripSummary, onClick: () -> Unit, onLongClick: () -> Unit) {
    Card(
        modifier = Modifier
            .fillMaxWidth()
            .combinedClickable(onClick = onClick, onLongClick = onLongClick),
        elevation = CardDefaults.cardElevation(defaultElevation = 1.dp)
    ) {
        Column {
            val cover = trip.coverUrl
            if (!cover.isNullOrBlank()) {
                AsyncImage(
                    model = cover,
                    contentDescription = null,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(140.dp)
                        .background(MaterialTheme.colorScheme.surfaceVariant)
                )
            }
            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text(
                    trip.title.orEmpty().ifBlank { "Untitled trip" },
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.SemiBold
                )
                if (!trip.destination.isNullOrBlank()) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(
                            Icons.Filled.Place,
                            contentDescription = null,
                            modifier = Modifier.height(16.dp),
                            tint = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        Spacer(Modifier.width(4.dp))
                        Text(
                            trip.destination,
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
                Text(
                    formatDateRange(trip.startDate, trip.endDate),
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    countdownLabel(trip.startDate, trip.endDate)?.let {
                        SuggestionChip(onClick = onClick, label = { Text(it) })
                    }
                    trip.role?.takeIf { it.isNotBlank() }?.let {
                        SuggestionChip(onClick = onClick, label = { Text(it.lowercase()) })
                    }
                }
            }
        }
    }
}

@Composable
private fun CreateTripDialog(
    creating: Boolean,
    onDismiss: () -> Unit,
    onCreate: (String, String?, String?, String?, String?) -> Unit
) {
    var title by remember { mutableStateOf("") }
    var destination by remember { mutableStateOf("") }
    var start by remember { mutableStateOf("") }
    var end by remember { mutableStateOf("") }
    var currency by remember { mutableStateOf("USD") }

    AlertDialog(
        onDismissRequest = { if (!creating) onDismiss() },
        title = { Text("New trip") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                OutlinedTextField(
                    value = title,
                    onValueChange = { title = it },
                    label = { Text("Title") },
                    singleLine = true
                )
                OutlinedTextField(
                    value = destination,
                    onValueChange = { destination = it },
                    label = { Text("Destination") },
                    singleLine = true
                )
                OutlinedTextField(
                    value = start,
                    onValueChange = { start = it },
                    label = { Text("Start date") },
                    placeholder = { Text("2026-09-01") },
                    singleLine = true
                )
                OutlinedTextField(
                    value = end,
                    onValueChange = { end = it },
                    label = { Text("End date") },
                    placeholder = { Text("2026-09-08") },
                    singleLine = true
                )
                OutlinedTextField(
                    value = currency,
                    onValueChange = { currency = it },
                    label = { Text("Currency") },
                    singleLine = true
                )
            }
        },
        confirmButton = {
            TextButton(
                enabled = title.isNotBlank() && !creating,
                onClick = { onCreate(title, destination, start, end, currency) }
            ) { Text(if (creating) "Creating…" else "Create") }
        },
        dismissButton = {
            TextButton(onClick = onDismiss, enabled = !creating) { Text("Cancel") }
        },
        shape = RoundedCornerShape(20.dp)
    )
}
