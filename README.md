# Soft Heart (قلب سليم)

An Arabic-first daily worship log: the five prayers, Quran, adhkar and the habits you want to
keep.

**It works fully offline. No account, no sign-in, and your data never leaves your phone.**

<p align="center">
  <img src="docs/media/demo.gif" alt="Answering the first questions, choosing a make-up plan, then logging the five prayers" width="300">
</p>

<p align="center"><a href="docs/media/demo.mp4">Watch the full silent demo (45 seconds, MP4)</a></p>

- A new install opens on a few short questions, then Today. Tap each prayer once you've prayed it.
- Prayers missed in the past get a plan: how many to make up with each prayer, and the day you
  finish in Hijri and Gregorian dates. One tap logs a make-up, and the plan shows what is left of
  each of the five prayers.
- The five-prayers streak grows on every day all five are prayed: in congregation, alone or
  late. Only a missed prayer breaks it.
- Log prayers by hand, with sunnah, Quran and adhkar on the same day.
- Prayer times are computed on the device from your location.
- Steps, levels, badges, streaks and a garden that grow with your days.
- On Android, keep a current copy of your data in a folder you choose. It survives updates and
  uninstalling the app.

The app's interface is Arabic by default; English is available under Profile → Language.

## Screenshots

|                                       First launch                                        |                                              Choosing a plan                                              |                                       All five prayed                                       |                                            Today with a plan                                             |
| :---------------------------------------------------------------------------------------: | :-------------------------------------------------------------------------------------------------------: | :-----------------------------------------------------------------------------------------: | :------------------------------------------------------------------------------------------------------: |
| <img src="docs/media/01-welcome.png" alt="The first screen on a new install" width="180"> | <img src="docs/media/02-plan.png" alt="Plan cards with a finish date in Hijri and Gregorian" width="180"> | <img src="docs/media/03-celebration.png" alt="The all-five-prayed celebration" width="180"> | <img src="docs/media/04-today-kept.png" alt="Today with make-ups logged beside each prayer" width="180"> |

|                                History                                 |                            Badges                             |                              Garden                               |                                   Profile                                    |
| :--------------------------------------------------------------------: | :-----------------------------------------------------------: | :---------------------------------------------------------------: | :--------------------------------------------------------------------------: |
| <img src="docs/media/05-history.png" alt="Weekly history" width="180"> | <img src="docs/media/06-badges.png" alt="Badges" width="180"> | <img src="docs/media/07-garden.png" alt="The garden" width="180"> | <img src="docs/media/08-profile.png" alt="Profile with streaks" width="180"> |

The same app in English, and the About screen:

|                                              Today in English                                               |                                    History in English                                     |                                                        About                                                         |
| :---------------------------------------------------------------------------------------------------------: | :---------------------------------------------------------------------------------------: | :------------------------------------------------------------------------------------------------------------------: |
| <img src="docs/media/09-today-english.png" alt="Today in English with all five prayers logged" width="240"> | <img src="docs/media/10-history-english.png" alt="Weekly history in English" width="240"> | <img src="docs/media/11-about-english.png" alt="The About screen with the version, privacy and license" width="240"> |

## Install

### Android

Download `soft-heart.apk` from the [latest release](../../releases/latest), open it on your phone
and allow installs from that source.

Your phone may say it has not seen this app before and offer to scan it. That is the usual notice
for an app from outside Google Play: let it scan, then install. Soft Heart asks for one thing only,
your location for prayer times, and it works without it.

### iPhone

Each release has an unsigned `soft-heart-unsigned.ipa`. Sign and install it with a sideloading
tool such as [AltStore](https://altstore.io) or [SideStore](https://sidestore.io) and your own
Apple ID.

## Keeping your data

Updates never clear your data: every prayer, score, streak and badge stays on the phone.

- **Backup folder (Android).** On Profile, under Backups, tap "Keep a copy in a folder" and pick a
  folder, for example Documents/Soft Heart. The app keeps `qalb-saleem-backup.json` up to date
  there, plus one dated copy per day for the last 30 days. The folder stays when you uninstall
  the app; only you can delete it.
- **Restore after a reinstall.** A fresh install offers to restore from your backup folder.
- **Save backup now.** Saves a dated file wherever you choose. On iPhone this is the way to keep a
  copy: a backup survives deleting the app only if you save it outside it, for example to iCloud
  Drive.
- **Restore from a file** replaces everything on the phone with the file's contents.

A backup holds your whole record, exemption days included, so keep it somewhere you trust.

## Build from source

Requires Node 24 and npm 12.

```bash
npm ci --include=dev
npm run verify
```

To build an Android APK or an iOS app yourself, see [apps/mobile/BUILD.md](apps/mobile/BUILD.md).
To contribute, see [CONTRIBUTING.md](CONTRIBUTING.md).

## How it is built

- `apps/mobile`: the Expo (React Native) app. `lib/local/` keeps every record in one SQLite
  database on the phone.
- `apps/site`: the [showcase page](https://hassan-kamel.github.io/soft-heart/), static files published
  to GitHub Pages.
- `packages/core`: scoring, streaks, badges, quests, garden and prayer-time rules, shared and
  tested in Node.
- `packages/design-system`: colors, type and spacing.

## License

GPL-3.0. See [LICENSE](LICENSE).
