package com.mra.app.data.repository

import com.mra.app.data.remote.MraApi
import com.mra.app.data.remote.apiCall
import com.mra.app.data.remote.dto.ConversationAskRequestDto
import com.mra.app.data.remote.dto.ConversationDetailDto
import com.mra.app.data.remote.dto.ConversationSummaryDto
import com.mra.app.data.remote.dto.CreateConversationRequestDto
import com.mra.app.data.remote.dto.MessageDto
import com.mra.app.domain.common.AppResult
import com.mra.app.domain.model.ChatMessage
import com.mra.app.domain.model.ConversationDetail
import com.mra.app.domain.model.ConversationSummary
import com.mra.app.domain.model.MessageRole
import com.mra.app.domain.model.SourceChunk
import com.mra.app.domain.repository.ConversationRepository
import javax.inject.Inject

private const val DEFAULT_TOP_K = 5

class ConversationRepositoryImpl @Inject constructor(
    private val api: MraApi,
) : ConversationRepository {

    override suspend fun getConversations(): AppResult<List<ConversationSummary>> =
        apiCall {
            val conversations: List<ConversationSummaryDto> = api.getConversations()
            // TODO: Exams Functions => Lambda
            conversations.map {
                ConversationSummary(it.id, it.title, it.lastMessagePreview)
            }
        }

    override suspend fun createConversation(title: String?): AppResult<ConversationDetail> =
        apiCall {
            api.createConversation(CreateConversationRequestDto(title)).toDetail()
        }

    override suspend fun getConversation(id: String): AppResult<ConversationDetail> =
        apiCall {
            api.getConversation(id).toDetail()
        }

    override suspend fun ask(conversationId: String, query: String): AppResult<ConversationDetail> =
        apiCall {
            api.ask(conversationId, ConversationAskRequestDto(query, DEFAULT_TOP_K))
            api.getConversation(conversationId).toDetail()
        }

    private fun ConversationDetailDto.toDetail() = ConversationDetail(
        id = id,
        title = title,
        messages = messages.map { it.toMessage() },
    )

    private fun MessageDto.toMessage() = ChatMessage(
        id = id,
        role = if (role.equals("assistant", ignoreCase = true)) MessageRole.Assistant else MessageRole.User,
        content = content,
        sources = sources.map { SourceChunk(it.documentId, it.chunkText) },
    )
}
