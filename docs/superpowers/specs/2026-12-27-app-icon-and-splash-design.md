# App icon and splash screen

Status: approved in conversation 2026-12-27 (Hassan). Builder calls are marked _(call)_.

## Why

The app ships with Expo's placeholder icon and a splash with no logo. On a phone it should look
like the app people meet inside: the green leaf on its pale tile.

## Approaches

- **A. Pale tile, green leaf (picked).** The same mark as inside the app and on the site. The
  splash uses the app's own background, so opening the app has no color jump. It looks softer
  beside other pale icons.
- **B. Deep green tile, white leaf.** Easier to spot, but it no longer matches the mark in the app,
  and the screen jumps from green to light on opening.

## What gets built

- **iPhone:** a light icon, a dark one and a tinted one.
- **Android:** an adaptive icon (leaf over the tile) that each phone cuts to its own shape, and a
  one-color leaf for themed icons.
- **Splash:** the leaf alone, centered on the app background. No words: Android draws its splash
  from a small round picture and a color, so a name there would be tiny or cut off.
- The name under the icon stays قلب سليم. The app id does not change.

## How

- `apps/mobile/lib/leaf.ts` holds the leaf's two paths. The app's own mark and the pictures both
  read them, so they cannot drift apart.
- `apps/mobile/scripts/make-brand-images.ts` draws every picture into `apps/mobile/assets/brand/`.
  It uses `@resvg/resvg-js`, a development dependency only _(call)_: nothing new ships in the app.
- Each picture is 1024 by 1024 _(call)_.
- The light icon has no transparency. The Android leaf stays inside the 66 of 108 circle that no
  phone cuts off.
- A test draws the pictures again and compares them with the saved files, so an edited leaf with
  old pictures fails.

## Not in this change

- A dark splash: the app itself is light only.
- The Android install warning. That is its own job.
