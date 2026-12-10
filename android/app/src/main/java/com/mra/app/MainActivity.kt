package com.mra.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.Surface
import androidx.compose.ui.Modifier
import com.mra.app.presentation.navigation.MraNavHost
import com.mra.app.presentation.theme.MraTheme
import dagger.hilt.android.AndroidEntryPoint

@AndroidEntryPoint
class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            MraTheme {
                Surface(modifier = Modifier.fillMaxSize()) {
                    MraNavHost()
                }
            }
        }
    }
}
