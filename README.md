# Cancel All Photos for Telegram on iOS

**Sending photos to the wrong chat?** Long-press any photo while the album is uploading. Choose **Cancel All 5 Photos** to stop the whole upload, or **Cancel This Photo** to remove just one. The number in the menu follows the number of items left in the album.

| Choose photos | Cancel one | Cancel the rest |
| :---: | :---: | :---: |
| ![Six numbered photos in the picker](Screens/Light/04-expanded.png) | ![Album uploading in Saved Messages](Screens/Light/05-upload.png) | ![The new action in the context menu](Screens/Dark/06-menu.png) |

An independent interaction concept. The prototype simulates an upload locally using demo photos. It never connects to Telegram or opens your camera roll.

## Try it

1. [Download the project](https://github.com/lizzzzis/telegram-cancel-all-photos/archive/refs/heads/main.zip), unzip it and open [Cancel-All-Photos.html](Cancel-All-Photos.html) in a browser. The page also works offline.
2. Select several photos and tap the send arrow. Tap the **×** on one photo to leave the others uploading.
3. Long-press a remaining photo, or right-click it on desktop. Choose **Cancel All** to return to the chat. The menu pauses the upload so you can also explore **Select** and **Select All**.

Use **Cancel menu** for a ready-made example, **Gallery** to start over and **D** to switch themes. With only one photo left, the menu offers **Cancel Sending**. Once the upload finishes, these actions disappear.

[Light screens](Screens/Light) · [Dark screens](Screens/Dark) · [Инструкция на русском](README.ru.md)

## Rebuild and test

The standalone page is generated from [Source](Source) using Node.js. The browser checks require Playwright and Google Chrome.

```sh
node Tools/build.cjs
npm install --no-save --package-lock=false playwright
node Tools/check.cjs
node Tools/touch.cjs
node Tools/edges.cjs
```

The checks cover the picker's selection order, captions, long presses, single and group cancellation, both themes, albums of 1–10 items and offline operation. Run `node Tools/export.cjs` to regenerate the stills.

## Recreate the films

The [film source](Film) renders a 15-second loop at 1920 × 1920 and 60 fps. It shows six photos, a single cancellation and then **Cancel All 5 Photos**. The close-up and quick reflection highlight the new action in the film. The interactive menu stays in place.

On a Mac with Metal, Xcode command line tools, Python 3 and the browser dependencies above, run these commands from the project root.

```sh
python3 Film/render.py --theme light Cancel-All-Photos-Light.mp4
python3 Film/render.py --theme dark Cancel-All-Photos.mp4
```

[Timeline.js](Film/Timeline.js) controls the interaction. [Stage.mm](Film/Stage.mm) and [Stage.metal](Film/Stage.metal) handle the camera, touches and reflection. [Verify.swift](Film/Verify.swift) checks frame timing and the loop seam after each export.

## Credits

The icons are adapted from [Telegram for iOS](https://github.com/TelegramMessenger/Telegram-iOS/tree/c2fa911345089a655c84cc4e6fa33ef1c994afbc/submodules/TelegramUI). The new action combines the overlapping rings of Select All with the × from Clear. [Asset notes](README.ru.md#визуальные-ориентиры) list the original paths. The wallpaper uses Telegram’s doodle pattern. The device artwork and backgrounds come from [Chat Restore](https://github.com/lizzzzis/telegram-chat-restore).

[Demo photographs and Unsplash license](Notices/Photos.md) · [Inter font license](Notices/Inter-OFL.txt)
