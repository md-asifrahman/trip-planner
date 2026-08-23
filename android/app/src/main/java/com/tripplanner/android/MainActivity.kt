package com.tripplanner.android

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.lifecycle.viewmodel.compose.viewModel
import com.tripplanner.android.ui.auth.SessionViewModel
import com.tripplanner.android.ui.nav.WanderlyNavGraph
import com.tripplanner.android.ui.theme.WanderlyTheme

class MainActivity : ComponentActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            WanderlyTheme {
                // Hoisted to the activity so the session outlives navigation between screens.
                val sessionViewModel: SessionViewModel = viewModel()
                WanderlyNavGraph(sessionViewModel)
            }
        }
    }
}
