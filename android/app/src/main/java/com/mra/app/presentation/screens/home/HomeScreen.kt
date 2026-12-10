package com.mra.app.presentation.screens.home

import android.net.Uri
import android.provider.OpenableColumns
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.outlined.Description
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExtendedFloatingActionButton
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.hilt.navigation.compose.hiltViewModel
import com.mra.app.domain.model.DocumentType
import com.mra.app.presentation.components.DocumentCard
import com.mra.app.presentation.components.LoadingOverlay
import com.mra.app.presentation.components.PrimaryButton
import com.mra.app.presentation.components.StateMessage

private data class PickedFile(val name: String, val bytes: ByteArray)

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun HomeScreen(
    modifier: Modifier = Modifier,
    viewModel: HomeViewModel = hiltViewModel(),
) {
    val context = LocalContext.current
    var picked by remember { mutableStateOf<PickedFile?>(null) }
    var title by remember { mutableStateOf("") }
    var selectedType by remember { mutableStateOf(DocumentType.Pasco) }

    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)

    val picker = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { uri: Uri? ->
        if (uri == null) return@rememberLauncherForActivityResult
        val resolver = context.contentResolver
        val name = resolver.query(uri, null, null, null, null)?.use { cursor ->
            val index = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
            if (index >= 0 && cursor.moveToFirst()) cursor.getString(index) else null
        } ?: "document.pdf"
        val bytes = resolver.openInputStream(uri)?.use { it.readBytes() } ?: return@rememberLauncherForActivityResult
        picked = PickedFile(name, bytes)
        title = name.substringBeforeLast('.')
        viewModel.resetUpload()
    }

    LaunchedEffect(Unit) { viewModel.load() }

    // Close the sheet once an upload starts succeeding.
    LaunchedEffect(viewModel.uploadStage) {
        if (viewModel.uploadStage == UploadStage.Success) {
            picked = null
            sheetState.hide()
        }
    }

    Box(modifier = modifier.fillMaxSize()) {
        when {
            viewModel.loading && viewModel.documents.isEmpty() -> LoadingOverlay()

            viewModel.documents.isEmpty() -> StateMessage(
                icon = Icons.Outlined.Description,
                title = "No documents yet",
                subtitle = "Upload a PDF — past questions, a handout, or notes — to start asking questions.",
            )

            else -> LazyColumn(
                modifier = Modifier.fillMaxSize(),
                contentPadding = androidx.compose.foundation.layout.PaddingValues(20.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                item {
                    Text(
                        "Your documents",
                        style = MaterialTheme.typography.headlineSmall,
                        modifier = Modifier.padding(bottom = 4.dp),
                    )
                }
                items(viewModel.documents, key = { it.id }) { DocumentCard(it) }
            }
        }

        ExtendedFloatingActionButton(
            onClick = { picker.launch("application/pdf") },
            icon = { Icon(Icons.Filled.Add, contentDescription = null) },
            text = { Text("Upload") },
            modifier = Modifier
                .align(Alignment.BottomEnd)
                .padding(20.dp),
        )
    }

    if (picked != null) {
        ModalBottomSheet(
            onDismissRequest = { picked = null },
            sheetState = sheetState,
        ) {
            Column(modifier = Modifier.padding(horizontal = 20.dp, vertical = 8.dp)) {
                Text("Upload document", style = MaterialTheme.typography.titleLarge)
                Text(
                    picked!!.name,
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.padding(top = 4.dp),
                )

                OutlinedTextField(
                    value = title,
                    onValueChange = { title = it },
                    label = { Text("Title") },
                    singleLine = true,
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 16.dp),
                )

                Text("Type", style = MaterialTheme.typography.labelLarge, modifier = Modifier.padding(top = 16.dp))
                FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    DocumentType.entries.forEach { type ->
                        FilterChip(
                            selected = selectedType == type,
                            onClick = { selectedType = type },
                            label = { Text(type.label) },
                        )
                    }
                }

                viewModel.uploadError?.let {
                    Text(
                        it,
                        color = MaterialTheme.colorScheme.error,
                        style = MaterialTheme.typography.bodyMedium,
                        modifier = Modifier.padding(top = 12.dp),
                    )
                }

                PrimaryButton(
                    text = "Upload",
                    onClick = {
                        val file = picked ?: return@PrimaryButton
                        viewModel.upload(file.name, file.bytes, title.trim(), selectedType.apiValue)
                    },
                    enabled = title.trim().isNotEmpty(),
                    loading = viewModel.uploadStage == UploadStage.Uploading,
                    modifier = Modifier.padding(top = 20.dp, bottom = 24.dp),
                )
            }
        }
    }
}
