package com.mra.app.data.repository

import com.mra.app.data.local.TokenStore
import com.mra.app.data.remote.MraApi
import com.mra.app.data.remote.apiCall
import com.mra.app.data.remote.dto.CompleteSignupRequestDto
import com.mra.app.data.remote.dto.ResendOtpRequestDto
import com.mra.app.data.remote.dto.SchoolDto
import com.mra.app.data.remote.dto.SendOtpRequestDto
import com.mra.app.data.remote.dto.SendOtpResponseDto
import com.mra.app.data.remote.dto.UserDto
import com.mra.app.data.remote.dto.VerifyOtpRequestDto
import com.mra.app.domain.common.AppResult
import com.mra.app.domain.model.OtpChallenge
import com.mra.app.domain.model.School
import com.mra.app.domain.model.User
import com.mra.app.domain.repository.AuthRepository
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map
import javax.inject.Inject

class AuthRepositoryImpl @Inject constructor(
    private val api: MraApi,
    private val tokenStore: TokenStore,
) : AuthRepository {

    override val isAuthenticated: Flow<Boolean> =
        tokenStore.accessToken.map {
            !it.isNullOrBlank()
        }

    override suspend fun sendLoginOtp(phone: String): AppResult<OtpChallenge> =
        apiCall {
            api.sendLoginOtp(SendOtpRequestDto(phone)).toChallenge()
        }

    override suspend fun verifyLoginOtp(phone: String, code: String): AppResult<User> =
        apiCall {
            val response = api.verifyLoginOtp(VerifyOtpRequestDto(phone, code))
            tokenStore.save(response.accessToken)
            response.user.toUser()
        }

    override suspend fun sendSignupOtp(phone: String): AppResult<OtpChallenge> =
        apiCall {
            api.sendSignupOtp(SendOtpRequestDto(phone)).toChallenge()
        }

    override suspend fun verifySignupOtp(phone: String, code: String): AppResult<String> =
        apiCall {
            api.verifySignupOtp(VerifyOtpRequestDto(phone, code)).signupToken
        }

    override suspend fun completeSignup(
        signupToken: String,
        username: String,
        schoolId: String,
    ): AppResult<User> = apiCall {
        val response = api.completeSignup(
            "Bearer $signupToken",
            CompleteSignupRequestDto(username, schoolId),
        )
        tokenStore.save(response.accessToken)
        response.user.toUser()
    }

    override suspend fun resendOtp(phone: String, purpose: String): AppResult<OtpChallenge> =
        apiCall { api.resendOtp(ResendOtpRequestDto(phone, purpose)).toChallenge() }

    override suspend fun getMe(): AppResult<User> =
        apiCall { api.getMe().toUser() }

    override suspend fun getSchools(): AppResult<List<School>> =
        apiCall {
            val schools: List<SchoolDto> = api.getSchools()
            // TODO: Exams Functions => Lambda
            schools.map { it ->
                School(it.id, it.name, it.shortName)
            }
        }

    override suspend fun logout() {
        runCatching { api.logout() }
        tokenStore.clear()
    }

    private fun SendOtpResponseDto.toChallenge() = OtpChallenge(prefix, isMock)

    private fun UserDto.toUser() = User(id, phone, username, schoolId, schoolName)
}
