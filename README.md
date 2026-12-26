# Islamic Center of Aubrey website

This is the handbook for the ICA website: how to change things on it, and how it is kept running.
The first half is for anyone who updates the website. The second half is for the IT team.

**For admins**
- [Signing in](#signing-in)
- [How the admin area works](#how-the-admin-area-works)
- [Inbox](#inbox)
- [Announcements](#announcements)
- [Countdowns](#countdowns)
- [Home page highlight](#home-page-highlight)
- [Prayer times](#prayer-times)
- [Jumuah](#jumuah)
- [Ramadan](#ramadan)
- [TVs](#tvs)
- [TV profiles](#tv-profiles)
- [Slides](#slides)
- [Special screens](#special-screens)
- [Overlays](#overlays)
- [Zeffy links](#zeffy-links)
- [Zelle addresses](#zelle-addresses)
- [Contact](#contact)
- [Social media](#social-media)
- [Short links](#short-links)
- [Change history](#change-history)
- [Things changed outside the admin area](#things-changed-outside-the-admin-area) (events, prayer times, Imam booking)
- [If something goes wrong](#if-something-goes-wrong)

**For the IT team**
- [How the website is built](#how-the-website-is-built)
- [GitHub key (GITHUB_TOKEN)](#github-key-github_token)
- [Other keys and settings](#other-keys-and-settings)
- [Who can sign in](#who-can-sign-in)
- [Working on the code](#working-on-the-code)
- [Undoing a change](#undoing-a-change)
- [Keeping this document up to date](#keeping-this-document-up-to-date)

---

# For admins

## Signing in

1. Open **https://test.aubreymasjid.org/admin/** (after the website moves, also **https://www.aubreymasjid.org/admin/**).
2. Sign in with your masjid Google account.

Only members of the Google groups **admin@** and **it@** can get in. There is no separate password. To give someone access, add them to one of those groups. To remove access, take them out.

## How the admin area works

![The admin area with unsaved changes in two groups](docs/images/admin-save.png)

- **Side menu:** every group of settings is on the left. On a phone, tap the bar under the logo to open it.
- **Show help:** the switch at the top right shows an explanation under every option. Your browser remembers your choice.
- **Edited:** groups with unsaved changes are marked in the menu.
- **Save and publish:** you can change things in several groups and save once. The bar at the bottom lists the groups you changed. The website updates about 2 minutes after you save.
- **Discard:** puts everything back to how it was last saved.
- **Not saved:** if something is wrong, a red box says what to fix and nothing is published. Your text stays on the page.
- **Two people at once:** if another admin changed the same option after you opened the page, your save is refused, so their work is not overwritten. Reload the page and try again.

Please save everything in one go instead of after every small edit. Each save rebuilds the website.

**Prayer times, Jumuah and the pages under Displays work differently.** Each has its own **Save and publish** button and does not rebuild the website. The TVs follow within about a minute, and the website shows new prayer times right away. These saves are not in the change history: each page shows who saved last.

## Inbox

![The inbox](docs/images/admin-inbox.png)

Messages sent through the website's forms: Contact, Volunteers, Specializations and Construction pledges. Press a message to open it.

- The newest 200 messages are shown. Use the buttons at the top to see one form only.
- **Download as spreadsheet (CSV)** saves all messages of the chosen form, for Excel or Google Sheets.
- Each message is also emailed to contact@aubreymasjid.org. If that failed, it is marked **email not sent**, so please reply from here.
- Messages are deleted automatically after 2 years, as the privacy policy promises. Treat downloaded files with the same care.

## Announcements

![Announcements settings](docs/images/admin-announcements.png)

A strip at the top of every page, for news that cannot wait. You can have up to 6. Each one shows a live preview and says whether it is **Showing**, **Scheduled**, **Ended** or **Empty**.

<!-- options:announcements -->
| Option | What it does and what to enter |
|---|---|
| **Type** | Sets the look. Urgent alert is red, always comes first and never rotates away: use it only for safety or a sudden closure. Janazah is a quiet dark strip. |
| **Message** | One or two short sentences, for example "Eid prayer is at 8 AM in the masjid parking lot." For a janazah, give the name (with the family's permission), then the time and place of the prayer. |
| **Link (optional)** | Adds a "Details" link after the message. Paste a full address starting with https://, or a page of this site such as /ramadan/. |
| **Start showing (optional)** | The first day it shows. Leave it empty to start right away. |
| **Hide after (optional)** | The last day it shows. If you leave it empty, it stays until you remove it. |
<!-- /options -->

**The five types**

| Type | Look | Use it for |
|---|---|---|
| General | Soft sand color | Everyday news |
| Urgent alert | Red, starts with "Urgent:" | Safety or a sudden closure only |
| Schedule change | Yellow, starts with "Schedule change:" | Moved or cancelled prayers and classes |
| Janazah | Quiet dark strip, starts with "Inna lillahi wa inna ilayhi raji'un." | When someone has passed away |
| Celebration | Purple | Eid and good news |

**When there is more than one**

- **Show all at once:** stacked, one under the other, in the order of the list. Use **Move up** and **Move down** to change the order.
- **Rotate:** one at a time, changing every 7 seconds. Visitors can pause or step through them. Rotation starts paused for people whose device is set to reduce motion.
- Urgent alerts always come first and never rotate away.

![On a phone: rotating, a highlight with a picture, and stacked](docs/images/site-announcements.png)

## Countdowns

![Countdowns settings](docs/images/admin-countdowns.png)

A card on the home page that counts down to a day, shows progress to a fundraising goal, or both. You can have up to 3.

<!-- options:countdowns -->
| Option | What it does and what to enter |
|---|---|
| **Title** | What people are waiting for, for example "Ramadan 1448 begins" or "Building for Generations dinner". |
| **Date** | The day it happens, or the last day of a fundraiser. The website counts down to it, says "Today" on the day itself, and removes the countdown by itself the next day. Leave it empty for a fundraiser without an end date. |
| **Time (optional)** | Add it to count hours and minutes too. Without a time, only days are counted. Texas time. |
| **Fundraising goal in dollars (optional)** | Shows a progress bar. Whole dollars, for example 250000. Leave it empty if this is not a fundraiser. |
| **Raised so far in dollars** | Shown next to the goal. It does not update by itself: copy the total from Zeffy whenever you want to refresh it, and add gifts made another way, such as Zelle. |
| **Short note (optional)** | One sentence, for example "Expected first day, depending on the moon sighting." |
| **Button text (optional)** | What the button says, for example "Give now". Fill in the button link too, or leave both empty. |
| **Button link (optional)** | The page the button opens. Paste a full address starting with https://, or a page of this site such as /ramadan/. |
| **Show on** | Every countdown is on the home page, under the prayer times. It can also be at the top of the Ramadan page or the Fundraisers page. |
<!-- /options -->

| You want | Fill in |
|---|---|
| Days until Ramadan | Title and date |
| Days, hours and minutes until a dinner | Title, date and time |
| Progress to a fundraising goal | Title, goal and raised so far |
| A fundraiser with a deadline | Title, date, goal and raised so far |

- A countdown with a date removes itself the day after. One with only a goal stays until you remove it.
- **Raised so far is typed by hand.** The website does not read totals from Zeffy or Zelle.
- The Ramadan date here and **Expected first day** in the [Ramadan](#ramadan) group are separate. After the moon sighting, change both if the day moved.

![Countdowns on the website: days only, days with hours, and a fundraising goal](docs/images/site-countdowns.png)

## Home page highlight

![Highlight settings](docs/images/admin-highlight.png)

One big message on the home page, for a campaign or a special event.

<!-- options:highlight -->
| Option | What it does and what to enter |
|---|---|
| **Show as** | Section: a purple band under the prayer times, with a button. Pop-up: a box that opens over the home page. Each visitor sees it once, until you change the message. Use pop-ups rarely, because most people come to check prayer times. Off: nothing shows, and your text is kept for later. |
| **Title** | A few words that say what this is about, for example "Building for Generations dinner". |
| **Message** | One or two sentences: what it is, when it is, and why it matters. |
| **Picture (optional)** | A flyer or photo from your computer or phone. In the section it sits beside the text, and in the pop-up it sits under the title. The whole picture is shown, so tall flyers work too. JPG or PNG. |
| **Picture description** | One sentence that says what the picture shows, including any date or time written on it. It is read aloud to people who cannot see the picture. Needed when there is a picture. |
| **Button text (optional)** | What the button says, for example "Get tickets" or "Donate now". Fill in the button link too, or leave both empty. |
| **Button link (optional)** | The page the button opens. Paste a full address starting with https://, or a page of this site such as /ramadan/. |
| **Start showing (optional)** | The first day it shows. Leave it empty to start right away. |
| **Hide after (optional)** | The last day it shows. If you leave it empty, it stays until you switch it off. |
<!-- /options -->

- A **pop-up** is shown to each visitor until they close it, and not again until you change its title, message, link or picture.
- **Pictures** are made smaller for you, and hidden details such as the photo's location are removed. If an iPhone photo does not open, save it as JPG first.

![The highlight as a section on the home page](docs/images/site-highlight.png)

## Prayer times

![Prayer times](docs/images/displays-prayer-times.png)

The prayer times on this website and on the masjid's TVs. Everything is calculated for Aubrey, to the end of 2050: adhan with the ISNA method (15 degrees) and the standard Asr, and iqamah from the adhan with ICA's own rules.

> The mobile app (MasjidApps) and the donation kiosks (Madina Apps) do not follow these times. The texts under [Ramadan](#ramadan) are typed by hand too.

| Part | What to do |
|---|---|
| **Sunday School days** | Click the Sundays with school, from the calendar the school makes each year. Dhuhr is later on these days. For a weather closure, press **Cancel School This Day** at the top. |
| **Fajr, Asr and Isha Iqamah** | The rules, such as minutes after adhan and the earliest and latest time. Iqamah changes on Sundays only, to a quarter of an hour that is right for the whole week. |
| **Your Own Iqamah Times** | For days that should not follow the rules. Give the first and last day and only the prayers you want to change. |
| **Dhuhr, Jumuah and Maghrib** | These have no start date: a change counts from the day you save it. |
| **Islamic Months** | Each month begins when Chicago Hilal announces it, which is looked up every hour. Until then the date is the expected one. If ICA decides differently, fill in **Our Own First Day**. Ramadan times and the Hijri date follow. |
| **Notices** | How many days before an iqamah change the TVs and the home page announce it. |

- **Next Changes** beside the form shows the coming iqamah changes.
- Before you save, **What Will Change** lists every prayer that moves, and on which dates.
- Times that cannot be right are refused, such as an iqamah before the prayer begins.
- **Coming changes are announced by themselves**, with the same words on the TVs and at the top of the home page, until the prayer begins on that day. This includes Dhuhr on Sunday School days.

## Jumuah

![Jumuah khateebs](docs/images/displays-jumuah.png)

Who gives each khutbah on the coming Fridays, with a topic if you like.

- The home page and the Prayer times page show the names for the coming Friday. The TVs announce them from three days before.
- Leave a name empty while it is not known. Nothing is shown for that khutbah.
- The Jumuah times themselves are under [Prayer times](#prayer-times).

## Ramadan

![Ramadan settings](docs/images/admin-ramadan.png)

<!-- options:ramadan -->
| Option | What it does and what to enter |
|---|---|
| **Expected first day** | Shown on the Ramadan page and the home page. Include the day and year, for example Monday, February 8, 2027. |
| **Taraweeh time** | A full sentence, for example "Taraweeh starts right after Isha, at about 8:15 PM." While this is empty, the page says the start time is to be confirmed. |
| **Daily schedule** | Isha and Taraweeh times, or anything else people should know about the nights. While this is empty, the page says it is to be confirmed. |
| **Eid-ul-Fitr** | Where Eid prayer is, when takbeer starts and when the prayer starts. While this is empty, the page says it is to be confirmed. |
| **Zakat-ul-Fitr organizations** | Names of the organizations people can give Zakat-ul-Fitr through, separated by commas. ICA does not collect it. While this is empty, the page says the list is coming. |
| **Iftar sponsorship link** | The page that opens when someone presses "Sponsor an iftar". Copy the address from Zeffy. |
<!-- /options -->

## TVs

![TVs](docs/images/displays-tvs.png)

- **A new TV** shows a code and waits. It appears here within a few seconds. Compare the code, say where the TV is and what it shows, and press **Approve**. Block a code that is not on a TV you can see.
- **Change** gives a TV another [profile](#tv-profiles). Nothing has to be done on the TV itself.
- **Remove** takes a TV out of use. If it is still on, it asks again with a new code.
- **Not seen** in red means that the TV is off or has no internet. It keeps showing the last times it had.

## TV profiles

![TV profiles](docs/images/displays-profiles.png)

A profile says what a TV shows and when it goes quiet. One profile can be used on many TVs.

- Three are ready: **Prayer Times**, **Slideshow** and **Front Screen (Dark)**. To make another, open the one that is most like it and press **Make a Copy**.
- Switch each part on or off: prayer times, slideshow, overlays, announcements from this website, iqamah changes, and Jumuah khateebs. With prayer times and slideshow both on, they take turns.
- **Quiet** minutes before and after iqamah are set once and follow the prayer times by themselves.
- **Soft Light for the Front** is for a TV that people face while they pray.
- A profile that a TV still uses cannot be removed.

## Slides

![Slides](docs/images/displays-slides.png)

The pictures in the slides folder on Google Drive. A new picture joins the slideshow by itself within about five minutes. It shows all the time, on every TV with a slideshow, until you switch it off or change this:

- **Where to Show:** the TV profiles that show it. For example, a sisters' event only on the sisters' side.

- **When to Show:** first and last day (it expires by itself), days of the week, and hours of the day.
- **When Not to Show:** hide it during Jumuah time, or add any day and time to hide it.
- **Before Iqamah:** show it only in the last minutes before each iqamah, also while the slideshow is quiet.
- **Copy This Schedule to Other Slides:** set one slide, then choose the slides that should get the same.

## Special screens

![Special screens](docs/images/displays-special.png)

The screens around the prayer: the countdown, the reminders to straighten the rows and silence phones, the quiet screen, and the welcome when there is no slide. Change the words, or upload a picture (3840 × 2160 or 1920 × 1080 is best). When each one shows is set in the [TV profile](#tv-profiles).

## Overlays

![Overlays](docs/images/displays-overlays.png)

Short messages beside the slides, one at a time: a QR code for a web page, the guest WiFi, or information without a code such as parking directions. Each can have the same schedule as a slide. How much of the screen they take is set in the [TV profile](#tv-profiles).

Only guest WiFi details belong here, because everyone in the masjid can read them.

## Zeffy links

![Zeffy links](docs/images/admin-zeffy.png)

Where the "Give", "Register" and "Sign up" buttons go. After changing one, open the website and press the button to check it.

<!-- options:zeffy -->
| Option | What it does and what to enter |
|---|---|
| **Masjid operations** | For everyday costs such as rent and utilities. Used on the Donate and Fundraisers pages. |
| **Zakat** | For annual Zakat. Used on the Donate and Ramadan pages. |
| **Sadaqah** | For general charity. Used on the Donate and Ramadan pages. |
| **Construction** | For building our own masjid. Used on the Donate and Fundraisers pages. |
| **Fall fundraiser tickets** | Dinner tickets for the fall fundraiser, Building for Generations. Update it each year on the Zeffy event you create. |
| **Fall fundraiser online giving** | Opens from "Give online now" in the fall fundraiser section. The short link /pledge is separate: change it under Short links. |
| **Membership** | The yearly membership sign-up. Used on the About and Donate pages. |
| **Newsletter** | The email newsletter sign-up. Used at the bottom of every page and on the Donate and Watch pages. |
| **Maktab registration** | Opens from "Register for Maktab" on the Classes page. |
| **Hifdh registration** | Opens from "Register for Hifdh" on the Classes page. |
| **Sponsor educational programs** | Pays for classes and financial assistance. Used on the Classes and Donate pages. |
<!-- /options -->

## Zelle addresses

![Zelle addresses](docs/images/admin-zelle.png)

Shown on the Donate page with Copy buttons. **Check each address twice.** Money sent to a wrong address is hard to get back.

<!-- options:zelle -->
| Option | What it does and what to enter |
|---|---|
| **Masjid operations** | The email enrolled in Zelle for everyday masjid costs. |
| **Zakat** | The email enrolled in Zelle for Zakat. |
| **Sadaqah** | The email enrolled in Zelle for general charity. |
| **Construction** | The email enrolled in Zelle for building our masjid. |
<!-- /options -->

## Contact

![Contact settings](docs/images/admin-contact.png)

<!-- options:contact -->
| Option | What it does and what to enter |
|---|---|
| **Phone** | Shown at the bottom of every page and on the Contact, Donate and Services pages. On a phone, tapping it starts a call. |
| **Main email** | The address visitors see at the bottom of every page and on the Contact page. Messages from the website forms still go to contact@aubreymasjid.org, even if you change this. |
| **Imam booking page** | Opens when someone presses "Book a time with the Imam". Copy the booking page link from the appointments@ Google Calendar. |
<!-- /options -->

## Social media

![Social media settings](docs/images/admin-social.png)

One place for every social media address. Each one is used everywhere on the website: the bottom of every page, the Contact page, the Watch page, and the buttons that mention that network. **Leave a box empty to hide that network everywhere.**

<!-- options:social -->
| Option | What it does and what to enter |
|---|---|
| **WhatsApp group** | Used by every WhatsApp button and by the short link /social-whatsapp. To get it, open the group in WhatsApp, tap its name, then "Invite via link". |
| **YouTube channel** | Also decides which channel the live stream and latest videos come from, and where /social-youtube goes. It must contain the channel code, like https://www.youtube.com/channel/UC... To find the code, sign in to YouTube and open youtube.com/account_advanced. |
| **Instagram** | The address of your profile, for example https://www.instagram.com/islamiccenterofaubrey/. |
| **Facebook** | The address of your page, for example https://www.facebook.com/islamiccenterofaubrey/. |
| **X (Twitter)** | The address of your profile, for example https://x.com/yourname. |
| **TikTok** | The address of your profile, for example https://www.tiktok.com/@yourname. |
| **Telegram** | The address of your channel or group, for example https://t.me/yourname. |
| **LinkedIn** | The address of your page, for example https://www.linkedin.com/company/yourname/. |
<!-- /options -->

- The short links **/social-whatsapp** and **/social-youtube** follow these addresses, so printed QR codes keep working when the address changes.
- Each address must belong to its own network. For example, a Facebook address is not accepted in the Instagram box.

![Social media links on the Contact page and at the bottom of every page](docs/images/site-social.png)

## Short links

![Short links](docs/images/admin-links.png)

Easy addresses for flyers and QR codes. For example, `aubreymasjid.org/pledge` opens the pledge page.

- **Short name:** the part after the slash. Letters, numbers and dashes only.
- **Opens:** a full address starting with `https://`, or a page of this website such as `/ramadan/`.
- **Add a short link** is at the bottom of the list. **Remove** takes one away. Before removing one, check that it is not printed on a flyer.
- Names of real pages, such as `/donate`, cannot be used.

## Change history

![Change history](docs/images/admin-history.png)

Who changed what in the settings and short links, and when, with the old value crossed out and the new one under it. Times are Texas time. Press **Older changes** at the bottom to go further back.

- It covers every save made in the admin area, and changes to the settings made by the website developer.
- Saves made before December 24, 2026 show who and which option, but not the values.
- Nobody can edit it from the admin area. It is kept in GitHub together with the website.
- It does not record who read or downloaded messages in the inbox.

## Things changed outside the admin area

| What | Where to change it | Shows on the website |
|---|---|---|
| Events | The public Google Calendar | Within 1 hour |
| Event flyers | Attach the picture to the calendar event, from the **Flyers** folder in the **Admin** shared drive. That folder is open to anyone with the link. Pictures from other folders do not show. | Within 1 hour |
| Who an event is for | Write a tag in the event description, for example `*App-W*` | Within 1 hour |
| Imam's appointment times | The appointments@ Google Calendar | Right away, on the booking page |
| Videos and live stream | YouTube | Videos within 30 minutes, live within 2 minutes |

Event tags: `G` General, `M` Men, `W` Women, `Y` Youth, `YB` Youth boys, `YG` Youth girls, `K` Kids under 10, `R` Reverts only, `S` Seniors.

Page texts, photos, the board list and the forms are part of the website's code. Ask the website developer to change those.

## If something goes wrong

| What you see | What to do |
|---|---|
| The website still shows the old text | Wait 2 to 3 minutes and reload. If it is still old after 10 minutes, tell the IT team. |
| "Someone else saved a change at the same moment" | Press **Save and publish** again. |
| "... was changed by someone else while this page was open" | Copy your text, reload the page and make the change again. |
| "The website's GitHub key no longer works" or "expires on ..." | Tell the IT team. They need the section [GitHub key](#github-key-github_token). The website itself keeps working. |
| "The website could not be reached, or your sign-in has ended" | Open the admin area in a new tab to sign in, then press Save in the first tab. |
| "This page is only for ICA administrators" | Use the test.aubreymasjid.org or www.aubreymasjid.org address. If it still appears, ask to be added to the admin@ group. |

---

# For the IT team

## How the website is built

| Part | What it does |
|---|---|
| **GitHub**, `kmaslam-ica/ica-website` (private) | Holds the code, the settings and their history |
| **Cloudflare Workers Builds** | Rebuilds and publishes the website after every change to the `main` branch, in 1 to 2 minutes |
| **Cloudflare Worker** `ica-website` | Serves the website, adds prayer times, events and videos, receives forms, and runs the admin area |
| **Cloudflare D1** `ica-forms` | Stores form messages. A daily job deletes those older than 2 years |
| **Cloudflare Worker** `masjid-display-trial` | Runs the masjid's TVs at tv.aubreymasjid.org. The website reads its prayer times there, and the admin pages Prayer times, Jumuah, TVs, TV profiles, Slides, Special screens and Overlays keep their data there |
| **Cloudflare Access** | Asks for the Google sign-in before `/admin/` |
| **Cloudflare Email Sending** | Sends form messages to contact@, from website@aubreymasjid.org |

What happens on **Save and publish**: the Worker checks the values, writes them to `src/data/site.json` and `src/data/links.json` as one commit to `main`, and that commit starts one build.

## GitHub key (GITHUB_TOKEN)

The admin area needs a key to save settings into GitHub and to show the change history. It is a **fine-grained personal access token**, stored in Cloudflare as a secret named `GITHUB_TOKEN`.

**What it is allowed to do:** read and write the contents of this one repository, and nothing else.

**What happens without it:** the public website keeps working. Only Site settings, Short links and Change history stop, and the inbox still works.

**When it expires:** if the key has an end date, the settings page shows a yellow notice during the last 30 days. Put a reminder in the calendar as well.

### Make a new key

1. Sign in to GitHub with the account that owns the repository (`kmaslam-ica`). The key works only as long as that account has access.
2. Press your profile picture, then **Settings**, **Developer settings**, **Personal access tokens**, **Fine-grained tokens**.
3. Press **Generate new token**.
4. **Token name:** for example `ICA website admin`.
5. **Expiration:** pick a date you will remember, such as one year from now.
6. **Resource owner:** `kmaslam-ica`.
7. **Repository access:** choose **Only select repositories**, then `ica-website`.
8. **Permissions:** under the repository permissions, set **Contents** to **Read and write**. GitHub adds **Metadata: Read-only** itself. Leave the rest alone.
9. Press **Generate token** and copy it. GitHub shows it only once.

### Put the key in Cloudflare

1. In the Cloudflare dashboard, open **Workers & Pages**, then **ica-website**, then **Settings**.
2. Under **Variables and Secrets**, press **Add**. If `GITHUB_TOKEN` is already there, edit it instead.
3. Type: **Secret**. Variable name: `GITHUB_TOKEN`. Value: the key.
4. Press **Deploy**.
5. Open the admin area, change something small and save it, to check that it works.
6. Delete the old key on GitHub, on the same **Fine-grained tokens** page.

### Keep it safe

- Never put the key in this repository, an email, a chat or a screenshot. It belongs only in Cloudflare.
- If it may have leaked, delete it on GitHub right away, then make a new one.
- Commits made by the admin area appear under the name of the key's owner. The person who really made the change is in the commit message and in Change history.

## Other keys and settings

| Name | Where | What it is |
|---|---|---|
| `ACCESS_AUD` | `wrangler.jsonc` | Identifies the Cloudflare Access app "ICA Website Admin". Not a secret. |
| `DB` | `wrangler.jsonc` | The D1 database `ica-forms` |
| `EMAIL` | `wrangler.jsonc` | Cloudflare Email Sending |
| `DISPLAYS` | `wrangler.jsonc` | The Worker of the TVs (tv.aubreymasjid.org). It gives the website its prayer times and has the data of the admin pages Prayer times, Jumuah, TVs, TV profiles, Slides, Special screens and Overlays. It checks the sign-in again with the same `ACCESS_AUD` |

Form recipients are in `src/data/forms.json`. New recipient addresses must first be verified in Cloudflare.

## Who can sign in

Cloudflare Access protects `/admin/` on test.aubreymasjid.org and www.aubreymasjid.org, with the policy **Allow Workspace Group Admins** (Google groups admin@ and it@). The Worker checks the sign-in again on every request, so `/admin/` on the workers.dev address is always refused.

## Working on the code

```
npm install
npm run dev        # work on the pages, at http://localhost:4321
npm run build      # outputs dist/
```

Pushing to `main` publishes. Admins also save to `main`, so run `git pull --rebase` before pushing.

| Path | What is in it |
|---|---|
| `src/pages/` | The pages |
| `src/components/` | Reused parts, such as `Announcements`, `Countdowns`, `Highlight` and `SocialLinks` |
| `src/layouts/Base.astro` | Header, footer and menus |
| `src/data/site.json` | Everything set in the admin area. Better changed there |
| `src/data/links.json` | Short links |
| `src/data/forms.json` | Form fields and recipients |
| `src/lib/` | Rules shared by the website and the admin area: announcement types, social networks, short links |
| `public/` | Styles, pictures, PDF files, and `_redirects` for old WordPress addresses |
| `worker/index.js` | Prayer times, events, videos and forms |
| `worker/admin.js` | Admin sign-in check, page frame and inbox |
| `worker/admin-settings.js` | Settings page, saving and change history |
| `worker/displays.js` | The admin pages for the TVs. Their scripts come from the TVs' Worker, their look is in `public/admin-displays.css` |
| `docs/` | Pictures for this document and the script that refreshes them |

**To add a setting:** add a line with a label and help text to `SECTIONS` in `worker/admin-settings.js`, add its value to `site.json`, and use it on the page.
**To add a social network:** add it to `NETWORKS` in `src/lib/social.js`, to `site.json` under `social`, and to the Social media group in `SECTIONS`.
**To add a page:** add its name to `RESERVED` in `src/lib/links.js`, so a short link cannot hide it.

## Undoing a change

- **One setting:** look up the old value in [Change history](#change-history), type it back and save.
- **A whole save:** on GitHub, open the commit and use `git revert`, then push to `main`.
- **The website is broken:** in the Cloudflare dashboard, open the Worker's **Deployments** and roll back to an earlier version. Then fix `main`, because the next save publishes from there.

## Keeping this document up to date

Update this file in the same change as the feature it describes. After changing the admin area, run:

```
npm run build && node docs/update.mjs
```

It rewrites the option tables from the help texts and retakes the `admin-` screenshots, with sample data. The `site-` and `displays-` pictures and the rest of the text are updated by hand.
