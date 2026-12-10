package com.mra.app.presentation.screens.auth

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Card
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.mra.app.domain.common.AppResult
import com.mra.app.domain.model.School
import com.mra.app.domain.repository.AuthRepository
import com.mra.app.presentation.components.PrimaryButton
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.launch
import javax.inject.Inject

@HiltViewModel
class SignupProfileViewModel @Inject constructor(
    private val authRepository: AuthRepository,
) : ViewModel() {
    var schools by mutableStateOf<List<School>>(emptyList())
        private set
    var loading by mutableStateOf(false)
        private set
    var submitting by mutableStateOf(false)
        private set
    var error by mutableStateOf<String?>(null)
        private set

    init {
        loadSchools()
    }

    private fun loadSchools() {
        viewModelScope.launch {
            loading = true
            when (val result = authRepository.getSchools()) {
                is AppResult.Success -> schools = result.data
                is AppResult.Failure -> error = result.message
            }
            loading = false
        }
    }

    fun complete(token: String, username: String, schoolId: String, onDone: () -> Unit) {
        viewModelScope.launch {
            submitting = true
            error = null
            when (val result = authRepository.completeSignup(token, username, schoolId)) {
                is AppResult.Success -> onDone()
                is AppResult.Failure -> error = result.message
            }
            submitting = false
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SignupProfileScreen(
    signupToken: String,
    onCompleted: () -> Unit,
    viewModel: SignupProfileViewModel = hiltViewModel(),
) {
    var username by rememberSaveable { mutableStateOf("") }
    var schoolQuery by rememberSaveable { mutableStateOf("") }
    var selectedSchool by remember { mutableStateOf<School?>(null) }

    val filtered = remember(viewModel.schools, schoolQuery, selectedSchool) {
        if (selectedSchool != null && schoolQuery == selectedSchool!!.name) {
            emptyList()
        } else {
            viewModel.schools.filter {
                it.name.contains(schoolQuery, ignoreCase = true) ||
                    it.shortName.contains(schoolQuery, ignoreCase = true)
            }
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 28.dp, vertical = 40.dp),
        verticalArrangement = Arrangement.Top,
    ) {
        Text("Almost there", style = MaterialTheme.typography.headlineMedium)
        Text(
            "Pick a username and your school.",
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            modifier = Modifier.padding(top = 8.dp),
        )

        Spacer(Modifier.height(24.dp))
        OutlinedTextField(
            value = username,
            onValueChange = { username = it },
            label = { Text("Username") },
            singleLine = true,
            modifier = Modifier.fillMaxWidth(),
        )

        Spacer(Modifier.height(16.dp))
        OutlinedTextField(
            value = schoolQuery,
            onValueChange = {
                schoolQuery = it
                selectedSchool = null
            },
            label = { Text("School") },
            singleLine = true,
            modifier = Modifier.fillMaxWidth(),
        )

        if (filtered.isNotEmpty()) {
            Card(modifier = Modifier
                .fillMaxWidth()
                .padding(top = 4.dp)) {
                LazyColumn(modifier = Modifier.heightIn(max = 220.dp)) {
                    items(filtered, key = { it.id }) { school ->
                        Text(
                            text = "${school.name} (${school.shortName})",
                            style = MaterialTheme.typography.bodyMedium,
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable {
                                    selectedSchool = school
                                    schoolQuery = school.name
                                }
                                .padding(horizontal = 16.dp, vertical = 12.dp),
                        )
                    }
                }
            }
        }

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
            text = "Finish",
            onClick = {
                selectedSchool?.let { viewModel.complete(signupToken, username.trim(), it.id, onCompleted) }
            },
            enabled = username.trim().length >= 2 && selectedSchool != null,
            loading = viewModel.submitting,
        )
    }
}
