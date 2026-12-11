# NikkiCube

<div align="center">
  <img src="img/brand-mark.png" alt="Nikki³ NikkiCube" width="72" height="72">
  <p><strong>Nikki³ · Infinity Nikki Toolkit</strong></p>
  <p>NikkiCube manages albums, outfit codes, home schemes and camera parameters in your browser. Nikki Archive includes resonance records, personal wardrobe and a makeup catalog, alongside backups, optional cloud sync and desktop cleanup.</p>
  <p style="color: orange;">If you run into any issues, please report them through GitHub / Gitee Issues or the author's social platforms.</p>
  <p>
    <a href="https://github.com/sumopenny/Infinity-Nikki-Toolkit/releases">GitHub Releases</a> ·
    <a href="https://gitee.com/sumopenny/Infinity-Nikki-Toolkit/releases">Gitee Releases</a> ·
    <a href="https://github.com/sumopenny/Infinity-Nikki-Toolkit">GitHub</a> ·
    <a href="https://gitee.com/sumopenny/Infinity-Nikki-Toolkit">Gitee</a>
  </p>
  <p><a href="README.md"><strong>简体中文</strong></a></p>
  <p><a href="https://nikkicube.pages.dev/"><strong>Open the toolkit</strong></a> · <a href="https://nikki3.pages.dev/">Project website</a></p>
</div>

<div align="center">
  <h3><a href="#mobile">📱 Phone guide</a> &nbsp; · &nbsp; <a href="#desktop">🖥️ Desktop guide</a> &nbsp; · &nbsp; <a href="#backup-and-transfer">📦 Backup and transfer</a> &nbsp; · &nbsp; <a href="#run-locally-optional">⚙️ Run locally</a></h3>
</div>

Free to use, with no download required. Local features need no account; sign in only for resonance and wardrobe cloud sync.

## Get started

Open [NikkiCube](https://nikkicube.pages.dev/) and choose a feature from the home page. Use the sidebar on desktop, or the home page and bottom navigation on mobile. Detailed instructions are under **More → Help**.

| Feature | Phone / tablet | Desktop |
| --- | --- | --- |
| Save outfit codes, home schemes and camera presets | ✓ | ✓ |
| Browse resonance, wardrobe, makeup and evolution animations | ✓ | ✓ |
| Parse photos or codes, view redeem codes and create avatars | ✓ | ✓ |
| Export backups, transfer data and manually sync archives | ✓ | ✓ |
| Manage game albums, receive outfit codes automatically and clean game files | — | Folder access required |
| Back up collections automatically to a folder | — | Folder access required |

Bookmark a module’s address to open it directly. **More → App maintenance → Install app** explains how to add NikkiCube to your desktop or home screen.

## Mobile

<div align="center">
  <img src="img/screenshots/mobile-home.webp" alt="Mobile home with character lookup, new-code notices and shortcuts" width="320">
</div>

Open NikkiCube in your phone or tablet browser. No computer connection or album selection is needed.

- **Home:** enter your game UID to view your character, check new-code notices and open outfits, home schemes, camera presets or Nikki Archive.
- **Navigation:** use the bottom bar to switch collections and archives. Inside Nikki Archive, choose resonance, wardrobe, makeup or evolution animations.
- **Add and manage:** tap **+** to add data and **⋯** for the current module’s actions. Search from the top bar, or use **View** to adjust the display and theme.
- **Quick tools:** open **Tools** to parse original game photos or codes, check redeem codes, create avatars or view lucky pull times.
- **Bring your desktop collection:** choose **More → Export all data** on desktop, transfer the unchanged ZIP to your phone, then choose **More → Import all data**. You can also sign in with the same account to manually sync resonance and wardrobe.

Folder-based albums, automatic outfit imports, folder backups and targeted cleanup require a desktop browser. Mobile collections stay in the current browser, so back up before switching browsers.

## Desktop

### Home and navigation

Use Chrome or Edge; album management requires folder access. Switch features in the sidebar and search the current module from the top bar. **View** adjusts display settings and themes, **Tools** opens utilities, and **More** includes backups and help.

Home shows character information and supports custom wallpapers, slideshows and ripple effects. Outfits, home schemes, camera presets and Nikki Archive also work on mobile; the guide below uses desktop screenshots.

<div align="center">
  <img src="img/screenshots/desktop-home.webp" alt="Desktop home with wallpaper and feature shortcuts" width="90%">
</div>

### Save outfits and inspiration

#### Outfit codes

Save an outfit with **an image, a code or both**. Add notes, a tag and a source link to find, copy or share it later.

- Parse outfit codes to inspect clothing, makeup, dye requirements and custom accessory settings.
- Open **Outfit summary** to see collection trends, frequently used items and tags.
- Create share images for outfits with a picture, or import and export collections in bulk.

<div align="center">
  <img src="img/screenshots/outfit-library.webp" alt="Saved outfits" width="60%">
  <img src="img/screenshots/outfit-summary.webp" alt="Outfit summary and item statistics" width="36%">
</div>

**Automatic outfit imports on desktop:** authorize the game’s `X6Game` folder from the outfit page. In the game, frame the outfit screenshot and generate a code, then return to NikkiCube. Return after each code: only the latest can be read, and older codes cannot be recovered in bulk. Duplicate codes or unchanged images are skipped. See the [illustrated steps](img/自动更新步骤.webp).

#### Home schemes and camera presets

- **Home schemes:** enter a home or combination code, parse it and save it with a cover, notes and tags for later use.
- **Camera presets:** enter a parameter code or extract it from an original game photo, then save it to copy back into the game camera.

<div align="center">
  <img src="img/screenshots/home-plan.webp" alt="Saved home schemes" width="48%">
  <img src="img/screenshots/camera-favorites.webp" alt="Saved camera presets" width="48%">
</div>

### Nikki Archive

- **Resonance records:** follow the in-app guide to import Pear-Pal data or a backup, then view pull counts and collection progress for the first and second sets.
- **Personal wardrobe:** browse outfits, pieces and evolution forms. Filter by version, rarity or ownership; import wardrobe data to see your collection progress.
- **Makeup catalog:** explore full looks and individual makeup pieces, with large images, components and related outfits.
- **Evolution animations:** browse by version, play videos in the app or watch on Bilibili.

Wardrobe, makeup and animations can be browsed without importing data. Ownership records may be incomplete or inaccurate; check your in-game wardrobe.

<div align="center">
  <img src="img/screenshots/resonance.webp" alt="Resonance records and collection progress" width="48%">
  <img src="img/screenshots/wardrobe.webp" alt="Personal wardrobe" width="48%">
  <img src="img/screenshots/makeup-catalog.webp" alt="Makeup catalog" width="48%">
  <img src="img/screenshots/evolution-animation.webp" alt="Evolution animation browser and player" width="48%">
</div>

### Game albums

Choose **Authorize X6Game** and select the `X6Game` folder in your game installation. NikkiCube finds the high-quality album automatically and lets you switch between accounts. For photos stored elsewhere, choose **Open standalone album**.

```text
…\InfinityNikki Launcher\InfinityNikki\X6Game
```

Browse by date or pose, zoom in, add favorites and notes, and export or delete photos in bulk. Extract camera settings and outfits, or create portrait and landscape share images.

<div align="center">
  <img src="img/screenshots/album-timeline.webp" alt="Game photos arranged by date" width="90%">
</div>

Normal deletion moves photos to **Recently Deleted**, where they stay until you restore or remove them. **Permanent deletion and targeted cleanup delete real files from your computer and cannot be undone.** Favorites and notes are stored in `album-metadata.json` inside the album; keep it with your photo backup.

If folder access fails, try **Compatibility open (read-only)**. You can browse, parse and export photos, but cannot change the original folder. Select it again after refreshing or to see new photos.

#### Read albums through MeowStar

You can also connect through MeowStar on your computer. Select MeowStar as the album source, follow the prompts to install the client and NikkiCube album plugin, start the connection service in the plugin, then choose **Find and connect**. **Get plugin** downloads the latest release from the official marketplace; MeowStar checks compatibility during installation.

Once connected, select an account to browse its high-quality album. For photos stored elsewhere, choose **Standalone album** and select a folder through MeowStar. Standalone albums show photos directly inside that folder, excluding subfolders. You can open the album while scanning and refresh when the scan finishes.

Browse photos, extract camera settings and outfits, create share images, add favorites and notes, or locate the original file from the photo viewer toolbar. NikkiCube remembers the connected album and updates it when photos change or you return to the page. Keep MeowStar and the plugin running while using the album. **Favorites and notes are stored in MeowStar**, separately from the `album-metadata.json` used when opening a folder directly.

Preview and restore deleted photos in MeowStar’s **Recently Deleted**. Permanent deletion removes them from MeowStar’s recovery list and moves files to the system recycle bin by default; related copies of the same photo may also be affected. Importing photos and rotating original files are not yet supported.

For game albums, choose **Targeted cleanup → Low-quality images and screenshots**, select the game installation folder, and review the current account’s low-quality images and the screenshots shared within that installation before confirming. **Cleanup deletes files directly, bypasses the recycle bin and cannot be undone.** High-quality originals are kept. This cleanup method does not yet support standalone albums, logs, crash snapshots or web caches.

### Everyday tools

Open these from the top **Tools** menu:

- **Redeem codes:** view rewards and expiry dates, copy codes and mark usage. Home shows notices for unseen new codes, within the app only. Copying marks a code as redeemed; you still need to redeem it in the game.
- **Avatar simulator:** frame and crop a photo, preview animated frames and export a still PNG avatar.
- **Parameter / outfit-code parser:** select an original game photo or enter a code without saving it to a collection first.
- **Lucky pull times:** an entertainment feature; actual rates follow the game probabilities.

<div align="center">
  <img src="img/screenshots/redeem-codes.webp" alt="Redeem code rewards, expiry dates and usage marks; check the app for current codes" width="48%">
  <img src="img/screenshots/avatar-simulator.webp" alt="Avatar simulator" width="48%">
</div>

### Folder auto backup

Choose a dedicated empty folder in **Data backup** in the sidebar, then enable outfits, home schemes or camera presets. Backups update while the app is running with valid folder access. They keep the latest state, including deletions, without version history. Original album photos, resonance and wardrobe are excluded.

### Targeted cleanup

Open **Tools → Targeted cleanup** and authorize the game folder to remove low-quality images, screenshots, logs and caches. Review the scope before confirming: deleted computer files cannot be recovered.

### Run locally (optional)

For everyday use, simply open the website. To run it on your computer:

1. Install Node.js 22.12.0 or later.
2. Download a release from [GitHub](https://github.com/sumopenny/Infinity-Nikki-Toolkit/releases) or [Gitee](https://gitee.com/sumopenny/Infinity-Nikki-Toolkit/releases) and extract it fully.
3. Double-click `网站启动器.exe`, wait for setup and the browser to open, and leave the server window running. If the launcher does not work, run `start\Start-Remote-D1-Website.bat`.

<details>
<summary>Development and deployment</summary>

Run from the project root:

```bash
npm install
npm run dev               # Local development
npm run build             # Check and build
npm run preview           # Preview the build
npm test                  # Automated tests
npm run resources:update  # Update catalog resources manually
```

Local development and preview connect to the live services at `https://nikkicube.pages.dev` by default. Likes, account actions and cloud sync affect real online data; no local database setup is needed. Tests use isolated databases. Startup and builds do not update resources automatically; you can also run `start\Update-Resources.bat` to update them manually.


</details>

## Backup and transfer

**Collections are saved in the current browser. Back up before changing devices or websites, or clearing site data.** Installing the app does not replace a backup.

| Method | Includes | How to use |
| --- | --- | --- |
| All-data ZIP | Outfits, home schemes, camera presets, resonance, wardrobe and saved collection images | **More → Export all data**, then **Import all data** on the other device or site. Keep the ZIP unchanged |
| Desktop folder backup | Outfits, home schemes and camera presets | See [Folder auto backup](#folder-auto-backup) in the desktop guide |
| Manual cloud sync | Resonance and wardrobe | Sign in, select modules and upload or download. Signing in does not sync automatically |

**None of these includes original game album photos. Back up the photo folder separately.**

Before importing or syncing:

- **Import all data** merges according to each module’s rules; follow the prompts to resolve conflicts.
- **Add data** in Nikki Archive replaces the selected modules in full. Old records missing from the preview are removed.
- Cloud uploads replace the selected cloud saves; downloads replace the corresponding local records without merging.

## Common questions

For more answers, visit the [FAQ on the project website](https://nikki3.pages.dev/#faq).

**Photo parsing fails?** Use the original game image. Cropping, compression or resaving may remove the required data. If asked for a UID, enter the account that took the photo.

**Album missing or inaccessible?** Check the folder, authorize it again or try **Compatibility open (read-only)**. Do not select a drive root.

**Collections empty in another browser?** Data does not transfer automatically. Export all data from the original browser and import it in the new one. Resonance and wardrobe also support manual cloud sync.

**Images or details fail to load?** Check your connection and retry. Keep a backup before troubleshooting data problems; avoid clearing site data as a first step. Report issues through **More → Feedback** or [GitHub Issues](https://github.com/sumopenny/Infinity-Nikki-Toolkit/issues).

## Data and privacy

Photo browsing and photo parameter parsing run locally, without uploading originals. Outfit-code parsing sends the share code to a parsing service. Resonance and wardrobe saves are stored in the cloud only when you upload them manually.

**Clear cache** keeps your collections. **Clear data removes records, images, settings and folder permissions from the current browser and signs you out**, but does not delete computer files or cloud saves. Export a backup first.

## Credits and license

Inspired by [Nikki Albums](https://github.com/RanAxro/nikki_albums) and [Gongeo](https://github.com/dastrokes/gongeo.us-nikki-tracker).

[Project license](LICENSE) · [Chart third-party notices](public/outfit-chart-licenses.txt) · [GitHub](https://github.com/sumopenny/Infinity-Nikki-Toolkit) · [Gitee](https://gitee.com/sumopenny/Infinity-Nikki-Toolkit)

An independent community project, not affiliated with or endorsed by Infinity Nikki or its publisher.
