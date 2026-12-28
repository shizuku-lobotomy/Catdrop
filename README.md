# Catdrop

**English** · [Русский](README.ru.md)

Share files between a computer and a phone on the same local network. Run Catdrop on one computer, open the board on another device, and transfer photos, videos, documents, links or notes in either direction.

Each installation starts empty. Your computer stores the files and serves the board. Catdrop does not use a central account, analytics or a cloud relay.

## From desktop to phone

The same sample wallpaper appears on the desktop board and in the phone's download view. These screenshots use a separate demo installation.

<table>
<tr><td width="76%"><img src="docs/board.png" alt="Desktop board with a wallpaper and a photo album"></td><td width="24%"><img src="docs/phone.png" alt="The same wallpaper on a phone with a Download button"></td></tr>
</table>

## Quick start

1. On GitHub, open **Releases → Latest** and download **Catdrop-v1.0.1.zip** under **Assets**. Extract the entire folder to a writable drive with enough free space for your uploads. For the latest source code, use **Code → Download ZIP**.
2. Start Catdrop using the instructions below. Keep the terminal open while sharing.
3. If prompted, select the network adapter connected to your home router. Avoid VPN and guest networks. Catdrop automatically uses Ethernet when it finds a single suitable address on that interface.
4. Open the address printed in the terminal. The host computer signs in automatically.
5. On the host, select **Connect a device** (the QR icon). Connect your phone to the same network, scan the QR code and enter the six-digit code shown on the host.

| System | Install and start | Stop |
| --- | --- | --- |
| Windows 10/11 | Double-click **Start.cmd**. For setup only, run **Install.cmd**. | **Stop.cmd** or Ctrl+C |
| macOS | Open Terminal in the extracted folder and run `sh start.sh`. You can also use `sh Start.command`. | Ctrl+C or `sh start.sh --stop` |
| Linux | Open a terminal in the extracted folder and run `sh start.sh`. | Ctrl+C or `sh start.sh --stop` |

The launcher checks for Node.js 22 or later. If needed, it downloads [Node.js 24.24.0](https://nodejs.org/dist/v24.24.0/) for your platform, checks its SHA-256 digest against the pinned [official checksums](https://nodejs.org/dist/v24.24.0/SHASUMS256.txt), and installs a portable copy in `.runtime/`. No administrator access, global runtime changes or npm packages are required. The initial download needs internet access. Once Node is available, the board works offline.

Automatic downloads support x64 and ARM64 on Windows, macOS and Linux systems compatible with official Node binaries. The Unix launcher needs a shell, tar, curl or wget, and sha256sum or shasum. Run `sh start.sh --setup` to prepare the runtime without starting the board. If your platform needs a different build, install a compatible [Node.js](https://nodejs.org/) and run `node server.cjs` directly.

## Language

English is the default. Choose **English** or **Русский** from the language menu in the board footer or above the sign-in form. The selection is saved in that browser. Switching languages leaves your filenames, notes and other content intact.

## Change the background

The same wallpaper appears on every device connected to your board, including on the sign-in screen. Choose an image you are comfortable sharing with anyone who can reach the board.

1. Open the Catdrop folder on the host computer. Save a backup of [`web/art.png`](web/art.png) **outside the project folder**.
2. Choose a landscape image. A 16:9 image at 1920 × 1080 or 3840 × 2160 works well. The board covers the middle, and the edges may be cropped on smaller screens.
3. If the image is a JPEG or WebP, use **Save as** or **Export** in an image editor and select **PNG**. Changing the filename extension alone does not convert an image.
4. Save the new image as **`web/art.png`**, replacing the existing file. Use the exact lowercase name and check that it does not end in `.png.png`.
5. Reload the page on each device. If the old image remains, use **Ctrl+Shift+R** on Windows or Linux, **Cmd+Shift+R** on Mac, or reopen the tab on your phone. No server restart is needed.

To restore the default, copy your backup back to `web/art.png` and refresh the page. If you publish a fork, check your changes first so you do not commit a personal wallpaper.

## Share something

- **Add a card.** Click **Add**, select files and optionally add a title, description and link. You can also drop files or paste a screenshot. The first photo or video is the cover. Use ↑ to change the order.
- **Send a video from a phone.** Tap **Add → Photos, videos and files**. A long clip may take time to prepare. Wait for the file name and size, then tap **Add to board**. Keep the tab open during upload. If the photo library does not return a file, save the clip to Files and select it there.
- **Video location tags.** For new MOV and MP4 uploads, Catdrop removes standard QuickTime location tags in your browser by default. Audio and video are not re-encoded. Uncheck **Remove location tags from MOV and MP4** before sending if you need the exact file selected in the browser. If the check fails, the whole card stays unsent. This option does not change existing uploads, photos or videos selected from the board. Other metadata and GPS tracks may remain.
- **Edit a card.** Open a card and select the pencil next to the close button. Change the title or description and choose **Save**. Everyone on the board sees the update. File names, contents and links stay the same.
- **Create an album.** Choose **Media → Create album**, then select at least two photos or videos. Choosing existing media makes independent copies and uses additional disk space.
- **Preview and download.** Open a card, select an image and double-click or double-tap it for full screen. Swipe or use the arrow keys to browse. Choose **Download** to get the file as stored on the board. Video playback depends on browser codec support.
- **Remove items.** Open a card to move it to the host's local trash. In a group, you can remove one photo or video at a time. Changes affect all connected devices.

## Change upload limits

The default is **60 files and 64 GiB per card**, summed across all attachments. To increase both limits, stop the server, open [config.json](config.json) in a text editor, and replace its contents with, for example,

```json
{
  "maxFiles": 120,
  "maxGiB": 128
}
```

Save the file, restart Catdrop and refresh the browser tabs. The editor and server use the same settings. You can change either value independently. Use positive whole numbers. The accepted ranges are 1–10,000 files and 1–1,048,576 GiB. Albums require at least two files. These are configuration bounds. Actual transfers also depend on free space, the file system, the browser and the network. Keep the tab open during uploads.

## Privacy and access

Use Catdrop only on a trusted network. Traffic uses unencrypted HTTP. Everyone who signs in can read, download, add and remove shared content, and edit card titles and descriptions. Do not expose the port to the internet. External links open only when selected.

Restarting changes the sign-in code. A phone browser stays signed in for up to 90 days using a cookie. Signing out revokes its key. To revoke access for other devices, open the QR dialog on the host and select **Forget connected devices**.

If a phone cannot connect, check that the host and phone share a subnet, that client isolation is off, and that your firewall permits the server on the trusted network. Catdrop does not change firewall or router settings. If the host's address changes, scan the new QR code. The host must stay awake with the server running.

## Storage and recovery

| Location | Contents |
| --- | --- |
| `Board/` | Cards, metadata and attachments uploaded through the web app |
| `Files/` | Files placed here manually. Only top-level files appear on the board. |
| `Trash/` | Removed cards and attachments. Empty manually to reclaim disk space. |
| `.trusted-devices.json` | Hashed browser keys and their expiry times |
| `.runtime/` | Portable Node.js, if the launcher downloaded it |

Stop Catdrop before backing up, restoring or updating. Keep a backup of Board, Files and Trash. To restore a card, move its folder from Trash into Board under its original name. Return a loose file from a `file-…` folder to Files. For a single removed attachment, move the numbered binary from `item-<id>-<slot>` back into `Board/<id>/`. Restart the server.

Local data is ignored by Git. To share the program, distribute a clean source archive instead of zipping a working installation.

## Development

The server runs in `server.cjs`. QR codes are generated locally in `qr.cjs`. Edit the interface in `web/`, translations in `web/lang.js`, or replace `web/art.png` with your own wallpaper. Run `node --test test.cjs` with Node.js 22 or later. Tests use a temporary data folder.
