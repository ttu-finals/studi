package com.mra.app.di

import com.mra.app.data.repository.AuthRepositoryImpl
import com.mra.app.data.repository.ConversationRepositoryImpl
import com.mra.app.data.repository.DocumentRepositoryImpl
import com.mra.app.domain.repository.AuthRepository
import com.mra.app.domain.repository.ConversationRepository
import com.mra.app.domain.repository.DocumentRepository
import dagger.Binds
import dagger.Module
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import javax.inject.Singleton

@Module
@InstallIn(SingletonComponent::class)
abstract class RepositoryModule {

    @Binds
    @Singleton
    abstract fun bindAuthRepository(impl: AuthRepositoryImpl): AuthRepository

    @Binds
    @Singleton
    abstract fun bindDocumentRepository(impl: DocumentRepositoryImpl): DocumentRepository

    @Binds
    @Singleton
    abstract fun bindConversationRepository(impl: ConversationRepositoryImpl): ConversationRepository
}
