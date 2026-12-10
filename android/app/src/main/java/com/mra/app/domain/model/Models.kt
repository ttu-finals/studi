package com.mra.app.domain.model

data class User(
    val id: String,
    val phone: String,
    val username: String?,
    val schoolId: String?,
    val schoolName: String?,
)

data class School(
    val id: String,
    val name: String,
    val shortName: String,
)

/** Result of requesting an OTP: the visible prefix and whether the backend is in mock mode. */
data class OtpChallenge(
    val prefix: String,
    val isMock: Boolean,
)

enum class DocumentStatus { Pending, Processing, Completed, Failed, Unknown }

data class Document(
    val id: String,
    val title: String,
    val type: String,
    val originalFileName: String,
    val status: DocumentStatus,
) {
    companion object {
        fun statusFrom(value: String): DocumentStatus =
            DocumentStatus.entries.firstOrNull { it.name.equals(value, ignoreCase = true) }
                ?: DocumentStatus.Unknown
    }
}

data class ConversationSummary(
    val id: String,
    val title: String,
    val lastMessagePreview: String?,
)

data class ConversationDetail(
    val id: String,
    val title: String,
    val messages: List<ChatMessage>,
)

enum class MessageRole { User, Assistant }

data class ChatMessage(
    val id: String,
    val role: MessageRole,
    val content: String,
    val sources: List<SourceChunk>,
)

data class SourceChunk(
    val documentId: String,
    val chunkText: String,
)

/** Document types the user can pick when uploading. */
enum class DocumentType(val apiValue: String, val label: String) {
    Pasco("Pasco", "Past Questions"),
    Handout("Handout", "Handout"),
    OnePager("OnePager", "One-pager"),
    Manual("Manual", "Manual"),
}
