package com.mra.app.data.local

import android.content.Context
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import dagger.hilt.android.qualifiers.ApplicationContext
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map
import javax.inject.Inject
import javax.inject.Singleton

private val Context.dataStore by preferencesDataStore(name = "mra_session")

/** Persists the JWT access token in DataStore. */
@Singleton
class TokenStore @Inject constructor(
    @ApplicationContext private val context: Context,
) {
    private val accessTokenKey = stringPreferencesKey("access_token")

    val accessToken: Flow<String?> = context.dataStore.data.map { it[accessTokenKey] }

    suspend fun currentToken(): String? = accessToken.first()

    suspend fun save(token: String) {
        context.dataStore.edit { it[accessTokenKey] = token }
    }

    suspend fun clear() {
        context.dataStore.edit { it.remove(accessTokenKey) }
    }
}
