package com.mra.app.domain.repository

import com.mra.app.domain.common.AppResult
import com.mra.app.domain.model.ConversationDetail
import com.mra.app.domain.model.ConversationSummary
import com.mra.app.domain.model.Document
import com.mra.app.domain.model.OtpChallenge
import com.mra.app.domain.model.School
import com.mra.app.domain.model.User
import kotlinx.coroutines.flow.Flow

object OtpPurpose {
    const val LOGIN = "login"
    const val SIGNUP = "signup"
}

interface AuthRepository {
    /** Emits true while a valid access token is stored. */
    val isAuthenticated: Flow<Boolean>

    suspend fun sendLoginOtp(phone: String): AppResult<OtpChallenge>
    suspend fun verifyLoginOtp(phone: String, code: String): AppResult<User>
    suspend fun sendSignupOtp(phone: String): AppResult<OtpChallenge>

    /** Verifies the signup OTP and returns the short-lived signup token. */
    suspend fun verifySignupOtp(phone: String, code: String): AppResult<String>
    suspend fun completeSignup(signupToken: String, username: String, schoolId: String): AppResult<User>
    suspend fun resendOtp(phone: String, purpose: String): AppResult<OtpChallenge>

    suspend fun getMe(): AppResult<User>

    // TODO: Exams Collections
    suspend fun getSchools(): AppResult<List<School>>
    suspend fun logout()
}

interface DocumentRepository {

    // TODO: Exams Collections
    suspend fun getDocuments(): AppResult<List<Document>>
    suspend fun getDocument(id: String): AppResult<Document>
    suspend fun uploadDocument(
        fileName: String,
        fileBytes: ByteArray,
        title: String,
        type: String,
    ): AppResult<String>
}

interface ConversationRepository {
    // TODO: Exams Collections
    suspend fun getConversations(): AppResult<List<ConversationSummary>>
    suspend fun createConversation(title: String?): AppResult<ConversationDetail>
    suspend fun getConversation(id: String): AppResult<ConversationDetail>
    suspend fun ask(conversationId: String, query: String): AppResult<ConversationDetail>
}
