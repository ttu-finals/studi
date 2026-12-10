package com.mra.app.data.remote

import com.google.gson.Gson
import com.google.gson.JsonSyntaxException
import com.mra.app.domain.common.AppResult
import retrofit2.HttpException
import java.io.IOException

private val gson = Gson()

private data class ProblemDetails(val title: String?, val detail: String?)

/**
 * Runs a network call and converts thrown exceptions into a friendly [AppResult.Failure].
 * Backend errors are RFC 7807 ProblemDetails, so we surface their `detail` message.
 */
suspend fun <T> apiCall(block: suspend () -> T): AppResult<T> = try {
    AppResult.Success(block())
} catch (e: HttpException) {
    AppResult.Failure(e.friendlyMessage())
} catch (e: IOException) {
    AppResult.Failure("Can't reach the server. Check your connection and try again.")
} catch (e: Exception) {
    AppResult.Failure(e.message ?: "Something went wrong. Please try again.")
}

// TODO: Exams Functions => Extension
private fun HttpException.friendlyMessage(): String {
    val raw = try {
        response()?.errorBody()?.string()
    } catch (e: IOException) {
        null
    }

    val detail = raw?.let {
        try {
            gson.fromJson(it, ProblemDetails::class.java)?.detail
        } catch (e: JsonSyntaxException) {
            null
        }
    }

    return detail ?: when (code()) {
        401 -> "Your session has expired. Please sign in again."
        404 -> "Not found."
        else -> "Request failed (${code()}). Please try again."
    }
}
