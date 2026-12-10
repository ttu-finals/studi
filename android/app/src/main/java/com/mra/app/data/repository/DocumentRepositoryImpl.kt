package com.mra.app.data.repository

import com.mra.app.data.remote.MraApi
import com.mra.app.data.remote.apiCall
import com.mra.app.data.remote.dto.DocumentDto
import com.mra.app.domain.common.AppResult
import com.mra.app.domain.model.Document
import com.mra.app.domain.repository.DocumentRepository
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.MultipartBody
import okhttp3.RequestBody.Companion.toRequestBody
import javax.inject.Inject

class DocumentRepositoryImpl @Inject constructor(
    private val api: MraApi,
) : DocumentRepository {

    override suspend fun getDocuments(): AppResult<List<Document>> =
        apiCall {
            val documentsResponse: List<DocumentDto> = api.getDocuments();
            // TODO: Exams Functions => Lambda
            documentsResponse.map {
                Document(it.id, it.title, it.type, it.originalFileName, Document.statusFrom(it.status))
            }
        }

    override suspend fun getDocument(id: String): AppResult<Document> =
        apiCall {
            val dto = api.getDocument(id)
            Document(dto.id, dto.title, dto.type, dto.originalFileName, Document.statusFrom(dto.status))
        }

    override suspend fun uploadDocument(
        fileName: String,
        fileBytes: ByteArray,
        title: String,
        type: String,
    ): AppResult<String> = apiCall {
        val pdfMediaType = "application/pdf".toMediaType()
        val filePart = MultipartBody.Part.createFormData(
            name = "File",
            filename = fileName,
            body = fileBytes.toRequestBody(pdfMediaType),
        )
        val textMediaType = "text/plain".toMediaType()
        api.uploadDocument(
            file = filePart,
            title = title.toRequestBody(textMediaType),
            type = type.toRequestBody(textMediaType),
        ).documentId
    }
}
