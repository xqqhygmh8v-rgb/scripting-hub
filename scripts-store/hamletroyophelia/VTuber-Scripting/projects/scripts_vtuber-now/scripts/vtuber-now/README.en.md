# VTuber Now

[中文](README.md) · [Install](../../README.en.md#install) · [Screenshots](#gallery) · [Projects and components](../../README.en.md#credits)

VTuber Now brings together live streams, schedules, archives, uploaded videos and multilingual clips, with in-app playback, follows and channel rankings. Select Hololive for the official schedule, or connect Holodex in **Home → Settings (gear icon)** for other organizations.

## First run

1. Choose an organization on Home and tap the heart on a stream card.
2. Switch between live and upcoming streams in Following. Home also lists followed streams first.
3. Enable the bell and allow Scripting notifications. Up to 24 known upcoming streams are scheduled locally. Reminders can fire while the script is closed and reflect the scheduled time, which may differ from the actual start.
4. Add the VTuber Now widget to your Home Screen. On refresh it checks followed members of the selected organization for new announcements, confirmed or changed start times and unscheduled streams. The first check silently records existing announcements. iOS controls refresh timing, so alerts can be late or miss short streams.
5. Optionally create a time-based automation in Shortcuts. Select Scripting’s **Run Script** action, choose VTuber Now and select **Run Immediately**. Each trigger checks once without opening the interface. The Home gear shows the last background check and pending reminder count.
Expand a local notification to see the thumbnail, title and start time. Rescheduled streams show the previous time when known. Tap the notification to open the stream. Banners use the member portrait when available. Text reminders still work without artwork.

## Pages

### Home / Live feed
Browse live and upcoming streams. Filter by status, member or followed creators, refresh the feed, and open an item for details. Organization data can be switched where available.

### Members
Search and filter members (all, followed, live, or inactive). Open a profile for member/channel details and related videos, and follow or unfollow. Channel rankings support subscriber and video-view metrics. Trends depend on available observations. Missing values are not filled with zero.

### Member rankings
Under Members, open Growth or Live rankings. Tap a row to expand its trend or tap an avatar to open the member profile. Home also offers Popular and Clips entries for discovering videos and clips.

### Following
See live and upcoming streams from creators you follow in the selected organization. Browse their archives, videos and clips by category.

### Mac menu bar
The optional menu-bar status entry surfaces live activity. Click it for a compact feed and stream details. The main app remains usable independently.

### Widget
Small, medium and large widgets show up to 1, 2 and 5 live or upcoming streams, prioritizing followed members. Streams are no longer shown as live when the data is over 30 minutes old. Tap an item for details. Refresh timing depends on the system. Separate inline, circular and rectangular layouts are available on the Lock Screen.

Layout and deep link references for these native Scripting widgets include [Apple Widgets](https://developer.apple.com/design/human-interface-guidelines/widgets), [Claude for iOS](https://support.claude.com/en/articles/18999074-make-your-own-home-screen-widgets-with-claude-for-ios), [claude-widget-ios](https://github.com/stanleyswiss/claude-widget-ios), [WidgetExamples](https://github.com/pawello2222/WidgetExamples/tree/main/Widgets/DeepLinkWidget).

## Playback

On iPhone, drag the video or toolbar down to collapse the player or up to expand it. Tap the compact title to reopen the player. Chat and related videos scroll independently. Recent titles, channel links, clip references, thumbnails, avatars and banners are cached locally. The artwork cache holds up to 240 images or 24 MiB. Video files are excluded.

YouTube plays in-app without an outer frame. HTTPS direct MP4, M4V, MOV and M3U8 links use the system player. The More menu can add a direct link, switch back to YouTube or reload. YouTube opens externally only when the user chooses it.

## Live chat

A separate YouTube chat appears below live streams by default. Switch to related clips when desired. It follows the system appearance. Chat availability depends on the stream and network. Tested on Mac. iPhone verification is pending.

## Notes
Availability depends on Holodex and the relevant video platforms. Follows and statistics are stored locally.

## Projects and components

Channel, stream and video data by [Holodex](https://holodex.net/) · [HolodexNet/Holodex](https://github.com/HolodexNet/Holodex) · [API terms and disclaimer](https://docs.holodex.net/). These scripts are independent and unofficial.

[Spool](https://github.com/emoonadev/Spool) · [YoutubeVideoPlayer](https://github.com/SwiftLogic/YoutubeVideoPlayer) · [youtube-clone-swiftui](https://github.com/agisrh/youtube-clone-swiftui)

[Component details and data sources](../../README.en.md#credits) · [License notices](../../THIRD_PARTY_NOTICES.md)

[See the type comparison and in-app previews](../../README.en.md#typography)

<a id="gallery"></a>
## Screenshots

Mac previews use some sample data. Player images illustrate layout only.

| Home | Live now | Upcoming |
|:---:|:---:|:---:|
| <a href="screenshots/0.jpg"><img src="screenshots/0.jpg" width="256" alt="Home"></a> | <a href="screenshots/1.jpg"><img src="screenshots/1.jpg" width="256" alt="Live now"></a> | <a href="screenshots/2.jpg"><img src="screenshots/2.jpg" width="256" alt="Upcoming"></a> |

| Trending | Archives | Videos |
|:---:|:---:|:---:|
| <a href="screenshots/3.jpg"><img src="screenshots/3.jpg" width="256" alt="Trending"></a> | <a href="screenshots/4.jpg"><img src="screenshots/4.jpg" width="256" alt="Archives"></a> | <a href="screenshots/5.jpg"><img src="screenshots/5.jpg" width="256" alt="Videos"></a> |

| Translated clips | Search | Stream details |
|:---:|:---:|:---:|
| <a href="screenshots/6.jpg"><img src="screenshots/6.jpg" width="256" alt="Translated clips"></a> | <a href="screenshots/7.jpg"><img src="screenshots/7.jpg" width="256" alt="Search"></a> | <a href="screenshots/8.jpg"><img src="screenshots/8.jpg" width="256" alt="Stream details"></a> |

| Following | Members | Member profile |
|:---:|:---:|:---:|
| <a href="screenshots/9.jpg"><img src="screenshots/9.jpg" width="256" alt="Following"></a> | <a href="screenshots/10.jpg"><img src="screenshots/10.jpg" width="256" alt="Members"></a> | <a href="screenshots/11.jpg"><img src="screenshots/11.jpg" width="256" alt="Member profile"></a> |

| Subscribers | Channel trend | Video views |
|:---:|:---:|:---:|
| <a href="screenshots/12.jpg"><img src="screenshots/12.jpg" width="256" alt="Subscribers"></a> | <a href="screenshots/13.jpg"><img src="screenshots/13.jpg" width="256" alt="Channel trend"></a> | <a href="screenshots/14.jpg"><img src="screenshots/14.jpg" width="256" alt="Video views"></a> |

| View growth | Stream count | Stream hours |
|:---:|:---:|:---:|
| <a href="screenshots/15.jpg"><img src="screenshots/15.jpg" width="256" alt="View growth"></a> | <a href="screenshots/16.jpg"><img src="screenshots/16.jpg" width="256" alt="Stream count"></a> | <a href="screenshots/17.jpg"><img src="screenshots/17.jpg" width="256" alt="Stream hours"></a> |
