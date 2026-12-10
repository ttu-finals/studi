# MRA Android

The Android client for **MRA** — upload your PDFs, then ask questions answered from your own
documents. Built with Kotlin, Jetpack Compose, and Clean Architecture.

## Stack

- Kotlin + Jetpack Compose (Material 3)
- Clean Architecture: `data` / `domain` / `presentation`
- Hilt (DI), Retrofit + OkHttp (networking), Gson (JSON)
- DataStore (JWT persistence), Navigation Compose

## Project layout

```
app/src/main/java/com/mra/app/
├── data/
│   ├── local/        TokenStore (DataStore)
│   ├── remote/       MraApi (Retrofit), AuthInterceptor, apiCall, dto/
│   └── repository/   Auth / Document / Conversation repository impls
├── domain/
│   ├── common/       AppResult
│   ├── model/        domain models
│   └── repository/   repository interfaces
├── presentation/
│   ├── components/   reusable UI (buttons, fields, cards, states)
│   ├── navigation/   Routes + MraNavHost
│   ├── screens/      splash, hero, auth, home, chat, account
│   ├── main/         bottom-nav shell
│   └── theme/        colors, type, theme
├── di/               Hilt modules (Network, Repository)
├── MraApplication.kt
└── MainActivity.kt
```

## Configure & run

1. Make sure the RagApi backend is running (see the repo root README). Mock OTP is on by default,
   so no Hubtel credentials are needed for local testing — the verification code is **`1234`**.
2. Set the backend URL in `local.properties`:

   ```properties
   sdk.dir=/path/to/Android/sdk
   MRA_API_BASE_URL=http://10.0.2.2:5235/
   ```

   `10.0.2.2` is the emulator's alias for the host machine. For a physical device, use your
   machine's LAN IP and ensure the backend is reachable.
3. Build / run:

   ```bash
   ./gradlew assembleDebug      # or open in Android Studio and Run
   ```

## Screens

Splash → Hero → Login/Signup (phone + OTP) → profile completion → main shell
(**Home** documents + upload, **Chat** threads + grounded answers, **Account** + logout).
