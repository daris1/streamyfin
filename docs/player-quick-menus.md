# Quick menus in the mobile direct player

The React Native controls for phones and tablets put four buttons at the top
left. The separate native player interface (the default on iOS) and TV controls
have their own menus and layouts.

| Button | Choices |
| --- | --- |
| Current speed | Playback rate, using the existing speed presets and scope |
| Speaker | Available audio tracks |
| CC | Subtitle size in 0.1× steps, subtitle tracks including Off, and timing when supported |
| HQ | Streaming quality and technical information |

Tap another button to switch menus. Tap outside, tap the active button again
or use Android Back to dismiss. Opening a menu leaves playback alone. A check
mark identifies the selected row. Picking a row applies it and closes the menu.
The size control stays open for repeated changes and respects server locks.

Downloads keep their recorded tracks and omit streaming quality choices.
When a quality or track change needs a new stream from Jellyfin, playback can
buffer briefly. The player passes the current session position and subtitle
delay to the replacement stream.

Tap the underlined chapter name above the timeline to open the chapter list.
An unnamed chapter uses the Chapters label. Chapter markers and navigation
remain available. The manual rotation button is hidden. Existing orientation
settings still apply.

## Device checks

1. Play a movie with chapters and multiple audio and subtitle tracks. Open each
   menu while playing and while paused. Check the timeline and play state.
2. Rotate with a long list open. Check that the panel stays under its button,
   scrolls to the last row and clears the safe area. On a narrow phone, check
   the right-side controls with an episode that has both neighbours.
3. Adjust subtitle size twice, switch tracks and change quality. Verify timing
   and playback position after the stream reloads.
4. Tap outside over the play button. Only the menu should close. Check chapter
   navigation, picture in picture and zoom after dismissal.
5. Play a download and check its selected tracks and technical information.
