package com.mra.app.data.remote.dto

data class CreateConversationRequestDto(val title: String?)

data class ConversationAskRequestDto(val query: String, val topK: Int)

data class ConversationSummaryDto(
    val id: String,
    val title: String,
    val lastMessagePreview: String?,
    val updatedAt: String,
)

data class ConversationDetailDto(
    val id: String,
    val title: String,
    val createdAt: String,
    val updatedAt: String,
    val messages: List<MessageDto>,
)

data class MessageDto(
    val id: String,
    val role: String,
    val content: String,
    val sources: List<SourceChunkDto>,
    val createdAt: String,
)

data class SourceChunkDto(
    val documentId: String,
    val chunkText: String,
)

data class ConversationAskResponseDto(
    val conversationId: String,
    val message: MessageDto,
)
