package com.mra.app.presentation.components

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.mra.app.domain.model.Document
import com.mra.app.domain.model.DocumentStatus
import com.mra.app.presentation.theme.Accent
import com.mra.app.presentation.theme.Error
import com.mra.app.presentation.theme.Success
import com.mra.app.presentation.theme.Warning

@Composable
fun DocumentCard(document: Document, modifier: Modifier = Modifier) {
    Card(
        modifier = modifier.fillMaxWidth(),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        elevation = CardDefaults.cardElevation(defaultElevation = 1.dp),
    ) {
        Column(modifier = Modifier.padding(16.dp)) {
            Text(
                text = document.title,
                style = MaterialTheme.typography.titleMedium,
                color = MaterialTheme.colorScheme.onSurface,
            )
            Text(
                text = document.originalFileName,
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.padding(top = 2.dp),
            )
            Row(
                modifier = Modifier.padding(top = 12.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Pill(text = document.type, color = Accent)
                StatusPill(status = document.status)
            }
        }
    }
}

@Composable
fun StatusPill(status: DocumentStatus) {
    val (label, color) = when (status) {
        DocumentStatus.Completed -> "Ready" to Success
        DocumentStatus.Processing -> "Processing" to Warning
        DocumentStatus.Pending -> "Queued" to Warning
        DocumentStatus.Failed -> "Failed" to Error
        DocumentStatus.Unknown -> "Unknown" to MaterialTheme.colorScheme.onSurfaceVariant
    }
    Pill(text = label, color = color)
}

@Composable
private fun Pill(text: String, color: Color) {
    Text(
        text = text,
        style = MaterialTheme.typography.labelMedium,
        color = color,
        fontWeight = FontWeight.SemiBold,
        modifier = Modifier
            .background(color = color.copy(alpha = 0.12f), shape = RoundedCornerShape(50))
            .padding(horizontal = 10.dp, vertical = 4.dp),
    )
}
