package com.tripplanner.android.ui.nav

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.tripplanner.android.ui.auth.AuthScreen
import com.tripplanner.android.ui.auth.SessionViewModel
import com.tripplanner.android.ui.common.LoadingState
import com.tripplanner.android.ui.trip.TripDetailScreen
import com.tripplanner.android.ui.trips.TripListScreen

private object Routes {
    const val TRIPS = "trips"
    const val TRIP_DETAIL = "trips/{tripId}"
    fun tripDetail(tripId: String) = "trips/$tripId"
}

/**
 * Auth is a gate rather than a route: signing out anywhere unwinds to [AuthScreen] without needing
 * every screen to know how to navigate there.
 */
@Composable
fun WanderlyNavGraph(sessionViewModel: SessionViewModel) {
    val session by sessionViewModel.state.collectAsStateWithLifecycle()

    when {
        session.restoring -> LoadingState()
        !session.signedIn -> AuthScreen(sessionViewModel)
        else -> {
            val navController = rememberNavController()
            NavHost(navController = navController, startDestination = Routes.TRIPS) {
                composable(Routes.TRIPS) {
                    TripListScreen(
                        onOpenTrip = { navController.navigate(Routes.tripDetail(it)) },
                        onSignOut = sessionViewModel::signOut
                    )
                }
                composable(
                    route = Routes.TRIP_DETAIL,
                    arguments = listOf(navArgument("tripId") { type = NavType.StringType })
                ) { entry ->
                    TripDetailScreen(
                        tripId = entry.arguments?.getString("tripId").orEmpty(),
                        onBack = { navController.popBackStack() }
                    )
                }
            }
        }
    }
}
