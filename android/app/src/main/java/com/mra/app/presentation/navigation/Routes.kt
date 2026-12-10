package com.mra.app.presentation.navigation

object Routes {
    const val SPLASH = "splash"
    const val HERO = "hero"

    const val LOGIN = "login"
    const val LOGIN_OTP = "login_otp/{phone}/{prefix}/{mock}"
    const val SIGNUP = "signup"
    const val SIGNUP_OTP = "signup_otp/{phone}/{prefix}/{mock}"
    const val SIGNUP_PROFILE = "signup_profile/{phone}/{token}"

    const val MAIN = "main"
    const val CHAT_DETAIL = "chat_detail/{conversationId}"

    private fun prefixArg(prefix: String) = prefix.ifBlank { "-" }

    fun loginOtp(phone: String, prefix: String, mock: Boolean) =
        "login_otp/$phone/${prefixArg(prefix)}/$mock"

    fun signupOtp(phone: String, prefix: String, mock: Boolean) =
        "signup_otp/$phone/${prefixArg(prefix)}/$mock"

    fun signupProfile(phone: String, token: String) = "signup_profile/$phone/$token"
    fun chatDetail(conversationId: String) = "chat_detail/$conversationId"
}

/** Bottom-navigation destinations within the main shell. */
enum class MainTab(val route: String, val label: String) {
    Home("tab_home", "Home"),
    Chats("tab_chats", "Chat"),
    Account("tab_account", "Account"),
}
