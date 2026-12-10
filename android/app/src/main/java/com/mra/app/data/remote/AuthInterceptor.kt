package com.mra.app.data.remote

import com.mra.app.data.local.TokenStore
import kotlinx.coroutines.runBlocking
import okhttp3.Interceptor
import okhttp3.Response
import javax.inject.Inject

/**
 * Attaches the stored access token as a Bearer header. Requests that already carry an
 * Authorization header (e.g. signup completion using the short-lived signup token) are
 * left untouched.
 */
class AuthInterceptor @Inject constructor(
    private val tokenStore: TokenStore,
) : Interceptor {

    // TODO: Exams Conditional logic
    override fun intercept(chain: Interceptor.Chain): Response {
        val request = chain.request()
        if (request.header("Authorization") != null) {
            return chain.proceed(request)
        }

        val token = runBlocking { tokenStore.currentToken() }
        val authorized = if (token.isNullOrBlank()) {
            request
        } else {
            request.newBuilder().addHeader("Authorization", "Bearer $token").build()
        }

        return chain.proceed(authorized)
    }
}
