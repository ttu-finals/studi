package com.mra.app.data.remote.dto

data class DocumentDto(
    val id: String,
    val title: String,
    val type: String,
    val originalFileName: String,
    val uploadedAt: String,
    val processedAt: String?,
    val status: String,
)

data class UploadDocumentResponseDto(
    val documentId: String,
    val status: String,
)
