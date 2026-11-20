# Build EzeHub Resident APK

## Steps (run in a fresh terminal):

```bash
cd d:\ezehub\mobile\resident-app

# 1. Delete old android folder (close all file explorers first)
rmdir /s /q android

# 2. Generate native project
npx expo prebuild --platform android

# 3. Build release APK
cd android
.\gradlew.bat app:assembleRelease -x lint -x test

# 4. APK will be at:
# android\app\build\outputs\apk\release\app-release.apk
```

## Or run directly:
```bash
cd d:\ezehub\mobile\resident-app
npx expo run:android
```

## Copy APK to easy location:
```bash
copy android\app\build\outputs\apk\release\app-release.apk ..\..\mobile\apk\EzeHub-Resident.apk
```
