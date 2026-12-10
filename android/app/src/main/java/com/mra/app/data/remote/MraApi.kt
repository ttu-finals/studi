package com.mra.app.data.remote

import com.mra.app.data.remote.dto.AuthResponseDto
import com.mra.app.data.remote.dto.CompleteSignupRequestDto
import com.mra.app.data.remote.dto.ConversationAskRequestDto
import com.mra.app.data.remote.dto.ConversationAskResponseDto
import com.mra.app.data.remote.dto.ConversationDetailDto
import com.mra.app.data.remote.dto.ConversationSummaryDto
import com.mra.app.data.remote.dto.CreateConversationRequestDto
import com.mra.app.data.remote.dto.DocumentDto
import com.mra.app.data.remote.dto.ResendOtpRequestDto
import com.mra.app.data.remote.dto.SchoolDto
import com.mra.app.data.remote.dto.SendOtpRequestDto
import com.mra.app.data.remote.dto.SendOtpResponseDto
import com.mra.app.data.remote.dto.SignupVerifyResponseDto
import com.mra.app.data.remote.dto.UploadDocumentResponseDto
import com.mra.app.data.remote.dto.UserDto
import com.mra.app.data.remote.dto.VerifyOtpRequestDto
import okhttp3.MultipartBody
import okhttp3.RequestBody
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.Header
import retrofit2.http.Multipart
import retrofit2.http.POST
import retrofit2.http.Part
import retrofit2.http.Path

interface MraApi {

    @POST("auth/login/otp/send")
    suspend fun sendLoginOtp(@Body body: SendOtpRequestDto): SendOtpResponseDto

    @POST("auth/login/otp/verify")
    suspend fun verifyLoginOtp(@Body body: VerifyOtpRequestDto): AuthResponseDto

    @POST("auth/signup/otp/send")
    suspend fun sendSignupOtp(@Body body: SendOtpRequestDto): SendOtpResponseDto

    @POST("auth/signup/otp/verify")
    suspend fun verifySignupOtp(@Body body: VerifyOtpRequestDto): SignupVerifyResponseDto

    @POST("auth/signup/complete")
    suspend fun completeSignup(
        @Header("Authorization") signupBearer: String,
        @Body body: CompleteSignupRequestDto,
    ): AuthResponseDto

    @POST("auth/otp/resend")
    suspend fun resendOtp(@Body body: ResendOtpRequestDto): SendOtpResponseDto

    @GET("auth/me")
    suspend fun getMe(): UserDto

    @POST("auth/logout")
    suspend fun logout()

    @GET("schools")
    suspend fun getSchools(): List<SchoolDto>

    @GET("documents")
    suspend fun getDocuments(): List<DocumentDto>

    @GET("documents/{id}")
    suspend fun getDocument(@Path("id") id: String): DocumentDto

    @Multipart
    @POST("documents/upload")
    suspend fun uploadDocument(
        @Part file: MultipartBody.Part,
        @Part("Title") title: RequestBody,
        @Part("Type") type: RequestBody,
    ): UploadDocumentResponseDto

    @GET("conversations")
    suspend fun getConversations(): List<ConversationSummaryDto>

    @POST("conversations")
    suspend fun createConversation(@Body body: CreateConversationRequestDto): ConversationDetailDto

    @GET("conversations/{id}")
    suspend fun getConversation(@Path("id") id: String): ConversationDetailDto

    @POST("conversations/{id}/ask")
    suspend fun ask(
        @Path("id") id: String,
        @Body body: ConversationAskRequestDto,
    ): ConversationAskResponseDto
}
