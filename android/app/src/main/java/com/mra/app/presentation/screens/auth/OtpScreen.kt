package com.mra.app.presentation.screens.auth

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.mra.app.domain.common.AppResult
import com.mra.app.domain.repository.AuthRepository
import com.mra.app.domain.repository.OtpPurpose
import com.mra.app.presentation.components.CodeField
import com.mra.app.presentation.components.PrimaryButton
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import javax.inject.Inject

private const val RESEND_COOLDOWN_SECONDS = 30

@HiltViewModel
class OtpViewModel @Inject constructor(
    private val authRepository: AuthRepository,
) : ViewModel() {
    var loading by mutableStateOf(false)
        private set
    var error by mutableStateOf<String?>(null)
        private set
    var secondsUntilResend by mutableStateOf(RESEND_COOLDOWN_SECONDS)
        private set

    init {
        startCooldown()
    }

    private fun startCooldown() {
        secondsUntilResend = RESEND_COOLDOWN_SECONDS
        viewModelScope.launch {
            while (secondsUntilResend > 0) {
                delay(1000)
                secondsUntilResend -= 1
            }
        }
    }

    fun verifyLogin(phone: String, code: String, onSuccess: () -> Unit) {
        run(onSuccessUnit = onSuccess) { authRepository.verifyLoginOtp(phone, code) }
    }

    fun verifySignup(phone: String, code: String, onSuccess: (token: String) -> Unit) {
        viewModelScope.launch {
            loading = true
            error = null
            when (val result = authRepository.verifySignupOtp(phone, code)) {
                is AppResult.Success -> onSuccess(result.data)
                is AppResult.Failure -> error = result.message
            }
            loading = false
        }
    }

    fun resend(phone: String, isSignup: Boolean) {
        if (secondsUntilResend > 0) return
        viewModelScope.launch {
            val purpose = if (isSignup) OtpPurpose.SIGNUP else OtpPurpose.LOGIN
            when (val result = authRepository.resendOtp(phone, purpose)) {
                is AppResult.Success -> startCooldown()
                is AppResult.Failure -> error = result.message
            }
        }
    }

    private fun <T> run(onSuccessUnit: () -> Unit, block: suspend () -> AppResult<T>) {
        viewModelScope.launch {
            loading = true
            error = null
            when (val result = block()) {
                is AppResult.Success -> onSuccessUnit()
                is AppResult.Failure -> error = result.message
            }
            loading = false
        }
    }
}

@Composable
fun OtpScreen(
    phone: String,
    prefix: String,
    isMock: Boolean,
    isSignup: Boolean,
    onLoginVerified: () -> Unit,
    onSignupVerified: (token: String) -> Unit,
    viewModel: OtpViewModel = hiltViewModel(),
) {
    var code by rememberSaveable { mutableStateOf("") }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 28.dp, vertical = 40.dp),
        verticalArrangement = Arrangement.Top,
    ) {
        Text("Verify your number", style = MaterialTheme.typography.headlineMedium)
        Text(
            "We sent a code to +233 $phone.",
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            modifier = Modifier.padding(top = 8.dp),
        )

        if (prefix.isNotBlank()) {
            Text(
                "Your code starts with \"$prefix-\". Enter the 4 digits after it.",
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.padding(top = 4.dp),
            )
        }
        if (isMock) {
            Text(
                "Dev mode: use code 1234.",
                style = MaterialTheme.typography.labelMedium,
                color = MaterialTheme.colorScheme.secondary,
                fontWeight = FontWeight.SemiBold,
                modifier = Modifier.padding(top = 4.dp),
            )
        }

        Spacer(Modifier.height(28.dp))
        CodeField(value = code, onValueChange = { code = it }, enabled = !viewModel.loading)

        viewModel.error?.let {
            Text(
                it,
                color = MaterialTheme.colorScheme.error,
                style = MaterialTheme.typography.bodyMedium,
                modifier = Modifier.padding(top = 12.dp),
            )
        }

        Spacer(Modifier.height(24.dp))
        PrimaryButton(
            text = "Verify",
            onClick = {
                if (isSignup) {
                    viewModel.verifySignup(phone, code, onSignupVerified)
                } else {
                    viewModel.verifyLogin(phone, code, onLoginVerified)
                }
            },
            enabled = code.length == 4,
            loading = viewModel.loading,
        )

        Spacer(Modifier.height(8.dp))
        TextButton(
            onClick = { viewModel.resend(phone, isSignup) },
            enabled = viewModel.secondsUntilResend == 0 && !viewModel.loading,
            modifier = Modifier.fillMaxWidth(),
        ) {
            Text(
                if (viewModel.secondsUntilResend > 0) {
                    "Resend code in ${viewModel.secondsUntilResend}s"
                } else {
                    "Resend code"
                },
            )
        }
    }
}
