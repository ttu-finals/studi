package com.mra.app.presentation.navigation

import androidx.compose.runtime.Composable
import androidx.navigation.NavHostController
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import com.mra.app.presentation.main.MainScreen
import com.mra.app.presentation.screens.auth.LoginScreen
import com.mra.app.presentation.screens.auth.OtpScreen
import com.mra.app.presentation.screens.auth.SignupProfileScreen
import com.mra.app.presentation.screens.auth.SignupScreen
import com.mra.app.presentation.screens.chat.ChatDetailScreen
import com.mra.app.presentation.screens.hero.HeroScreen
import com.mra.app.presentation.screens.splash.SplashScreen

@Composable
fun MraNavHost(navController: NavHostController = rememberNavController()) {
    NavHost(navController = navController, startDestination = Routes.SPLASH) {

        composable(Routes.SPLASH) {
            SplashScreen(
                onAuthenticated = {
                    navController.navigate(Routes.MAIN) {
                        popUpTo(Routes.SPLASH) { inclusive = true }
                    }
                },
                onUnauthenticated = {
                    navController.navigate(Routes.HERO) {
                        popUpTo(Routes.SPLASH) { inclusive = true }
                    }
                },
            )
        }

        composable(Routes.HERO) {
            HeroScreen(
                onLogin = { navController.navigate(Routes.LOGIN) },
                onSignup = { navController.navigate(Routes.SIGNUP) },
            )
        }

        composable(Routes.LOGIN) {
            LoginScreen(
                onCodeSent = { phone, challenge ->
                    navController.navigate(Routes.loginOtp(phone, challenge.prefix, challenge.isMock))
                },
            )
        }

        composable(
            route = Routes.LOGIN_OTP,
            arguments = listOf(
                navArgument("phone") { type = NavType.StringType },
                navArgument("prefix") { type = NavType.StringType },
                navArgument("mock") { type = NavType.BoolType },
            ),
        ) { entry ->
            OtpScreen(
                phone = entry.arguments?.getString("phone").orEmpty(),
                prefix = entry.arguments?.getString("prefix").orEmpty().let { if (it == "-") "" else it },
                isMock = entry.arguments?.getBoolean("mock") ?: false,
                isSignup = false,
                onLoginVerified = {
                    navController.navigate(Routes.MAIN) {
                        popUpTo(Routes.HERO) { inclusive = true }
                    }
                },
                onSignupVerified = {},
            )
        }

        composable(Routes.SIGNUP) {
            SignupScreen(
                onCodeSent = { phone, challenge ->
                    navController.navigate(Routes.signupOtp(phone, challenge.prefix, challenge.isMock))
                },
            )
        }

        composable(
            route = Routes.SIGNUP_OTP,
            arguments = listOf(
                navArgument("phone") { type = NavType.StringType },
                navArgument("prefix") { type = NavType.StringType },
                navArgument("mock") { type = NavType.BoolType },
            ),
        ) { entry ->
            val phone = entry.arguments?.getString("phone").orEmpty()
            OtpScreen(
                phone = phone,
                prefix = entry.arguments?.getString("prefix").orEmpty().let { if (it == "-") "" else it },
                isMock = entry.arguments?.getBoolean("mock") ?: false,
                isSignup = true,
                onLoginVerified = {},
                onSignupVerified = { token ->
                    navController.navigate(Routes.signupProfile(phone, token))
                },
            )
        }

        composable(
            route = Routes.SIGNUP_PROFILE,
            arguments = listOf(
                navArgument("phone") { type = NavType.StringType },
                navArgument("token") { type = NavType.StringType },
            ),
        ) { entry ->
            SignupProfileScreen(
                signupToken = entry.arguments?.getString("token").orEmpty(),
                onCompleted = {
                    navController.navigate(Routes.MAIN) {
                        popUpTo(Routes.HERO) { inclusive = true }
                    }
                },
            )
        }

        composable(Routes.MAIN) {
            MainScreen(
                onOpenChat = { conversationId -> navController.navigate(Routes.chatDetail(conversationId)) },
                onLoggedOut = {
                    navController.navigate(Routes.HERO) {
                        popUpTo(Routes.MAIN) { inclusive = true }
                    }
                },
            )
        }

        composable(
            route = Routes.CHAT_DETAIL,
            arguments = listOf(navArgument("conversationId") { type = NavType.StringType }),
        ) { entry ->
            ChatDetailScreen(
                conversationId = entry.arguments?.getString("conversationId").orEmpty(),
                onBack = { navController.popBackStack() },
            )
        }
    }
}
