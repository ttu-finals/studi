package com.mra.app.presentation.screens.auth

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.mra.app.domain.common.AppResult
import com.mra.app.domain.model.OtpChallenge
import com.mra.app.domain.repository.AuthRepository
import com.mra.app.presentation.components.PhoneField
import com.mra.app.presentation.components.PrimaryButton
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.launch
import javax.inject.Inject

@HiltViewModel
class SignupViewModel @Inject constructor(
    private val authRepository: AuthRepository,
) : ViewModel() {
    var loading by mutableStateOf(false)
        private set
    var error by mutableStateOf<String?>(null)
        private set

    fun sendOtp(phone: String, onSent: (OtpChallenge) -> Unit) {
        viewModelScope.launch {
            loading = true
            error = null
            when (val result = authRepository.sendSignupOtp(phone)) {
                is AppResult.Success -> onSent(result.data)
                is AppResult.Failure -> error = result.message
            }
            loading = false
        }
    }
}

@Composable
fun SignupScreen(
    onCodeSent: (phone: String, challenge: OtpChallenge) -> Unit,
    viewModel: SignupViewModel = hiltViewModel(),
) {
    var phone by rememberSaveable { mutableStateOf("") }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 28.dp, vertical = 40.dp),
        verticalArrangement = Arrangement.Top,
    ) {
        Text("Create your account", style = MaterialTheme.typography.headlineMedium)
        Text(
            "We'll send a code to verify your phone number.",
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            modifier = Modifier.padding(top = 8.dp),
        )

        Spacer(Modifier.height(28.dp))
        PhoneField(value = phone, onValueChange = { phone = it }, enabled = !viewModel.loading)

        viewModel.error?.let {
            Text(
                it,
                color = MaterialTheme.colorScheme.error,
                style = MaterialTheme.typography.bodyMedium,
                modifier = Modifier.padding(top = 12.dp),
            )
        }

        Spacer(Modifier.height(28.dp))
        PrimaryButton(
            text = "Send code",
            onClick = { viewModel.sendOtp(phone) { challenge -> onCodeSent(phone, challenge) } },
            enabled = phone.length >= 9,
            loading = viewModel.loading,
        )
    }
}
