package com.mra.app.presentation.screens.home

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.mra.app.domain.common.AppResult
import com.mra.app.domain.model.Document
import com.mra.app.domain.model.DocumentStatus
import com.mra.app.domain.repository.DocumentRepository
import dagger.hilt.android.lifecycle.HiltViewModel
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import javax.inject.Inject

enum class UploadStage { Idle, Uploading, Success, Error }

@HiltViewModel
class HomeViewModel @Inject constructor(
    private val documentRepository: DocumentRepository,
) : ViewModel() {
    var documents by mutableStateOf<List<Document>>(emptyList())
        private set
    var loading by mutableStateOf(false)
        private set
    var error by mutableStateOf<String?>(null)
        private set

    var uploadStage by mutableStateOf(UploadStage.Idle)
        private set
    var uploadError by mutableStateOf<String?>(null)
        private set

    fun load() {
        viewModelScope.launch {
            loading = true
            error = null
            when (val result = documentRepository.getDocuments()) {
                is AppResult.Success -> documents = result.data
                is AppResult.Failure -> error = result.message
            }
            loading = false
        }
    }

    fun resetUpload() {
        uploadStage = UploadStage.Idle
        uploadError = null
    }

    fun upload(fileName: String, bytes: ByteArray, title: String, type: String) {
        viewModelScope.launch {
            uploadStage = UploadStage.Uploading
            uploadError = null
            when (val result = documentRepository.uploadDocument(fileName, bytes, title, type)) {
                is AppResult.Success -> {
                    uploadStage = UploadStage.Success
                    pollUntilSettled(result.data)
                }
                is AppResult.Failure -> {
                    uploadStage = UploadStage.Error
                    uploadError = result.message
                }
            }
        }
    }

    /** Refreshes the list while the freshly uploaded document finishes processing. */
    private suspend fun pollUntilSettled(documentId: String) {
        repeat(15) {
            load()
            val status = documents.firstOrNull { it.id == documentId }?.status
            if (status == DocumentStatus.Completed || status == DocumentStatus.Failed) return
            delay(2000)
        }
    }
}
