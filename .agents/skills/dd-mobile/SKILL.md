---
name: dd-mobile
description: Build mobile browser compatibility, PWA and future Capacitor Android/iOS packaging.
---

# dd-mobile

Web-first: Vite static build, responsive landscape canvas, viewport safe areas, touch-action none only on interactive controls, Pointer Events and independent multi-touch.

Test Android Chrome and iOS Safari; desktop Chrome/Firefox.

Provide rotate-device screen if portrait unsuitable; orientation lock is optional and feature-detected, not assumed on Safari.

Prevent accidental page scrolling on HUD; accessible menus and settings.

Handle pause/background/resume, audio unlock, WebGL context loss, device pixel ratio caps and thermal/performance profiling.

PWA manifest/icons and versioned service worker cache static assets; never cache authenticated room responses or WebSockets; provide update notice and offline practice only if dependencies available.

Capacitor later packages the same dist assets; isolate native bridge behind platform adapter, feature-detect fullscreen/haptics/orientation, no React Native rewrite.

Android Studio/SDK and macOS/Xcode for iOS builds; app-store accounts/requirements separate.

Test actual WebViews and physical devices; emulation is not proof.

Verify native lifecycle, network reconnect, safe areas, HUD persistence and asset loading.
