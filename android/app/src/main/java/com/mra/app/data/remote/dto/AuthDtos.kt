package com.mra.app.data.remote.dto

data class SendOtpRequestDto(val phone: String)

data class VerifyOtpRequestDto(val phone: String, val code: String)

data class ResendOtpRequestDto(val phone: String, val purpose: String)

data class CompleteSignupRequestDto(val username: String, val schoolId: String)

data class SendOtpResponseDto(
    val prefix: String,
    val expiresAt: String,
    val isMock: Boolean,
)

data class SignupVerifyResponseDto(
    val signupToken: String,
    val expiresAt: String,
)

data class AuthResponseDto(
    val accessToken: String,
    val expiresAt: String,
    val user: UserDto,
)

// TODO: Exams Nullability
data class UserDto(
    val id: String,
    val phone: String,
    val username: String?,
    val schoolId: String?,
    val schoolName: String?,
)

data class SchoolDto(
    val id: String,
    val name: String,
    val shortName: String,
)
