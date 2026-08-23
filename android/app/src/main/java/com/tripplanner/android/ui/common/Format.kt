package com.tripplanner.android.ui.common

import java.time.LocalDate
import java.time.LocalDateTime
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit
import kotlin.math.abs
import kotlin.math.roundToLong

private val dayMonth = DateTimeFormatter.ofPattern("d MMM")
private val dayMonthYear = DateTimeFormatter.ofPattern("d MMM yyyy")

fun parseDate(value: String?): LocalDate? =
    value?.takeIf { it.isNotBlank() }?.let { runCatching { LocalDate.parse(it.take(10)) }.getOrNull() }

fun parseDateTime(value: String?): LocalDateTime? =
    value?.takeIf { it.isNotBlank() }?.let { runCatching { LocalDateTime.parse(it.take(19)) }.getOrNull() }

fun formatDate(value: String?): String = parseDate(value)?.format(dayMonthYear) ?: "—"

/** "12 – 19 Mar 2026", collapsing the repeated month and year the way the web app does. */
fun formatDateRange(start: String?, end: String?): String {
    val from = parseDate(start)
    val to = parseDate(end)
    return when {
        from == null && to == null -> "Dates not set"
        from != null && to == null -> from.format(dayMonthYear)
        from == null && to != null -> "Until ${to.format(dayMonthYear)}"
        from!! == to!! -> from.format(dayMonthYear)
        from.year == to.year && from.month == to.month ->
            "${from.dayOfMonth} – ${to.format(dayMonthYear)}"
        from.year == to.year -> "${from.format(dayMonth)} – ${to.format(dayMonthYear)}"
        else -> "${from.format(dayMonthYear)} – ${to.format(dayMonthYear)}"
    }
}

/** Countdown label for a trip's start date, mirroring the dashboard cards on the web. */
fun countdownLabel(start: String?, end: String?): String? {
    val from = parseDate(start) ?: return null
    val to = parseDate(end) ?: from
    val today = LocalDate.now()
    return when {
        today.isAfter(to) -> "Completed"
        !today.isBefore(from) -> "In progress"
        else -> when (val days = ChronoUnit.DAYS.between(today, from)) {
            0L -> "Starts today"
            1L -> "Tomorrow"
            else -> "In $days days"
        }
    }
}

/**
 * Money formatting without a locale currency lookup: the backend stores free-form currency codes
 * (including ones `java.util.Currency` rejects), so the code is simply prefixed.
 */
fun formatMoney(amount: Double?, currency: String?): String {
    val value = amount ?: 0.0
    val rounded = (value * 100).roundToLong() / 100.0
    val text = if (rounded == rounded.toLong().toDouble()) {
        "%,d".format(rounded.toLong())
    } else {
        "%,.2f".format(rounded)
    }
    val code = currency?.takeIf { it.isNotBlank() } ?: ""
    return if (code.isBlank()) text else "$code $text"
}

fun formatSignedMoney(amount: Double, currency: String?): String {
    val sign = if (amount < 0) "-" else "+"
    return "$sign${formatMoney(abs(amount), currency)}"
}
