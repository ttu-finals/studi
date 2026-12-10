package com.mra.app.presentation.main

import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountCircle
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.automirrored.filled.Chat
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import com.mra.app.presentation.navigation.MainTab
import com.mra.app.presentation.screens.account.AccountScreen
import com.mra.app.presentation.screens.chat.ChatListScreen
import com.mra.app.presentation.screens.home.HomeScreen

// TODO: Exams Functions => Composable
@Composable
fun MainScreen(
    onOpenChat: (String) -> Unit,
    onLoggedOut: () -> Unit,
) {
    var selectedTab by rememberSaveable { mutableStateOf(MainTab.Home) }

    Scaffold(
        bottomBar = {
            NavigationBar {
                // TODO: Exams Functions => Lambda
                MainTab.entries.forEach { tab ->
                    NavigationBarItem(
                        selected = selectedTab == tab,
                        onClick = { selectedTab = tab },
                        icon = { Icon(tab.icon(), contentDescription = tab.label) },
                        label = { Text(tab.label) },
                    )
                }
            }
        },
    ) { padding ->
        val contentModifier = Modifier.padding(padding)
        when (selectedTab) {
            MainTab.Home -> HomeScreen(modifier = contentModifier)
            MainTab.Chats -> ChatListScreen(onOpenChat = onOpenChat, modifier = contentModifier)
            MainTab.Account -> AccountScreen(onLoggedOut = onLoggedOut, modifier = contentModifier)
        }
    }
}

private fun MainTab.icon(): ImageVector = when (this) {
    MainTab.Home -> Icons.Filled.Home
    MainTab.Chats -> Icons.AutoMirrored.Filled.Chat
    MainTab.Account -> Icons.Filled.AccountCircle
}
