package com.mra.app.presentation.screens.chat

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.outlined.ChatBubbleOutline
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.ExtendedFloatingActionButton
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.mra.app.domain.common.AppResult
import com.mra.app.domain.model.ConversationSummary
import com.mra.app.domain.repository.ConversationRepository
import com.mra.app.presentation.components.LoadingOverlay
import com.mra.app.presentation.components.StateMessage
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.launch
import javax.inject.Inject

@HiltViewModel
class ChatListViewModel @Inject constructor(
    private val conversationRepository: ConversationRepository,
) : ViewModel() {
    var conversations by mutableStateOf<List<ConversationSummary>>(emptyList())
        private set
    var loading by mutableStateOf(false)
        private set
    var error by mutableStateOf<String?>(null)
        private set

    fun load() {
        viewModelScope.launch {
            loading = true
            error = null
            when (val result = conversationRepository.getConversations()) {
                is AppResult.Success -> conversations = result.data
                is AppResult.Failure -> error = result.message
            }
            loading = false
        }
    }

    fun startNewChat(onCreated: (String) -> Unit) {
        viewModelScope.launch {
            when (val result = conversationRepository.createConversation(null)) {
                is AppResult.Success -> onCreated(result.data.id)
                is AppResult.Failure -> error = result.message
            }
        }
    }
}

@Composable
fun ChatListScreen(
    onOpenChat: (String) -> Unit,
    modifier: Modifier = Modifier,
    viewModel: ChatListViewModel = hiltViewModel(),
) {
    LaunchedEffect(Unit) { viewModel.load() }

    Box(modifier = modifier.fillMaxSize()) {
        when {
            viewModel.loading && viewModel.conversations.isEmpty() -> LoadingOverlay()

            viewModel.conversations.isEmpty() -> StateMessage(
                icon = Icons.Outlined.ChatBubbleOutline,
                title = "No chats yet",
                subtitle = "Start a new chat and ask a question about your documents.",
            )

            else -> LazyColumn(
                modifier = Modifier.fillMaxSize(),
                contentPadding = PaddingValues(20.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                item {
                    Text(
                        "Chats",
                        style = MaterialTheme.typography.headlineSmall,
                        modifier = Modifier.padding(bottom = 4.dp),
                    )
                }
                items(viewModel.conversations, key = { it.id }) { conversation ->
                    ConversationRow(conversation, onClick = { onOpenChat(conversation.id) })
                }
            }
        }

        ExtendedFloatingActionButton(
            onClick = { viewModel.startNewChat(onOpenChat) },
            icon = { Icon(Icons.Filled.Add, contentDescription = null) },
            text = { Text("New chat") },
            modifier = Modifier
                .align(Alignment.BottomEnd)
                .padding(20.dp),
        )
    }
}

@Composable
private fun ConversationRow(conversation: ConversationSummary, onClick: () -> Unit) {
    Card(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        elevation = CardDefaults.cardElevation(defaultElevation = 1.dp),
    ) {
        Column(modifier = Modifier.padding(16.dp)) {
            Text(
                conversation.title,
                style = MaterialTheme.typography.titleMedium,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            conversation.lastMessagePreview?.let {
                Text(
                    it,
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.padding(top = 4.dp),
                )
            }
        }
    }
}
