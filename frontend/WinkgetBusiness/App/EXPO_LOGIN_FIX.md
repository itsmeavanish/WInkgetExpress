# Expo Anonymous Login Error - Resolution Guide

## Problem
When running `expo start`, you encounter an error when trying to "Proceed anonymously". This usually happens due to:
- Network connectivity issues
- Expo authentication requirements
- Cache corruption
- EAS project configuration

## Solutions

### Solution 1: Use Offline Mode (Recommended)
Run Expo in offline mode to bypass authentication:

```bash
npm run start:offline
```

Or directly:
```bash
expo start --offline
```

### Solution 2: Clear Cache and Restart
Clear Expo cache and start fresh:

```bash
npm run start:clear
```

Or directly:
```bash
expo start --clear
```

### Solution 3: Use Anonymous Mode with Environment Variable
Disable telemetry and use offline mode:

```bash
npm run start:anonymous
```

### Solution 4: Login to Expo (Alternative)
If you prefer to login instead:

1. Install Expo CLI globally (if not already):
```bash
npm install -g expo-cli
```

2. Login to Expo:
```bash
expo login
```

3. Then start normally:
```bash
npm start
```

### Solution 5: Clear All Caches
If issues persist, clear all caches:

```bash
# Clear Expo cache
expo start -c

# Clear npm cache
npm cache clean --force

# Clear Metro bundler cache
watchman watch-del-all (if using watchman)

# Or delete node_modules and reinstall
rm -rf node_modules
npm install
```

### Solution 6: For Windows PowerShell
If you're on Windows, use this format:

```powershell
$env:EXPO_NO_TELEMETRY=1; expo start --offline
```

### Solution 7: Network/Firewall Issues
If you're behind a firewall or corporate network:

1. Check if port 19000, 19001, 19002 are accessible
2. Try using tunnel mode:
```bash
expo start --tunnel
```

3. Use LAN mode explicitly:
```bash
expo start --lan
```

## Quick Fix Commands

**For quick development (recommended):**
```bash
npm run start:offline
```

**For fresh start with cleared cache:**
```bash
npm run start:clear
```

**For Android development:**
```bash
npm run android:offline
```

**For iOS development:**
```bash
npm run ios:offline
```

## Notes
- Offline mode works perfectly fine for local development
- You can still use Expo Go app with offline mode
- QR codes will still work locally
- If you need cloud builds or EAS services, you'll need to login

## Troubleshooting

If none of the above work:

1. **Update Expo CLI:**
```bash
npm install -g expo-cli@latest
```

2. **Check Expo version:**
```bash
expo --version
```

3. **Verify app.json configuration:**
   - Ensure `owner` field is correct
   - Check `extra.eas.projectId` is valid

4. **Check for conflicting processes:**
   - Close other Expo/metro bundler instances
   - Check for processes using ports 19000-19002

5. **Restart terminal/command prompt:**
   - Sometimes environment variables need a fresh terminal

## Environment Variables
You can create a `.env` file (if using dotenv) or set these:
```
EXPO_NO_TELEMETRY=1
EXPO_OFFLINE=1
```

